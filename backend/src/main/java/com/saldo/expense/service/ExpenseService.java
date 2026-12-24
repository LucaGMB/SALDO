package com.saldo.expense.service;

import com.saldo.account.model.Account;
import com.saldo.account.repository.AccountRepository;
import com.saldo.card.model.Card;
import com.saldo.card.repository.CardRepository;
import com.saldo.card.service.CardCalendar;
import com.saldo.category.model.Category;
import com.saldo.category.repository.CategoryRepository;
import com.saldo.common.DebtUtils;
import com.saldo.common.Money;
import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.ApiException;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.contact.model.Contact;
import com.saldo.contact.repository.ContactRepository;
import com.saldo.debt.dto.CreateDebtRequest;
import com.saldo.debt.model.Debt;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.debt.service.DebtService;
import com.saldo.expense.dto.ExpenseDto;
import com.saldo.expense.dto.ExpenseRequest;
import com.saldo.expense.dto.PayStatementRequest;
import com.saldo.expense.dto.StatementDto;
import com.saldo.expense.model.Expense;
import com.saldo.expense.model.ExpenseInstallment;
import com.saldo.expense.model.ExpenseParticipant;
import com.saldo.expense.repository.ExpenseInstallmentRepository;
import com.saldo.expense.repository.ExpenseRepository;
import com.saldo.movement.model.Movement;
import com.saldo.movement.model.MovementType;
import com.saldo.movement.repository.MovementRepository;
import com.saldo.movement.service.MovementService;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.payment.service.PaymentService;
import com.saldo.user.model.User;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
public class ExpenseService {

    private static final int DUPLICATE_DAYS = 2;

    private final ExpenseRepository expenseRepository;
    private final ExpenseInstallmentRepository installmentRepository;
    private final AccountRepository accountRepository;
    private final CardRepository cardRepository;
    private final CategoryRepository categoryRepository;
    private final ContactRepository contactRepository;
    private final DebtRepository debtRepository;
    private final DebtService debtService;
    private final MovementRepository movementRepository;
    private final MovementService movementService;
    private final PaymentRepository paymentRepository;
    private final PaymentService paymentService;
    private final SecurityUtils securityUtils;

    @Transactional
    public ExpenseDto create(ExpenseRequest req) {
        User user = securityUtils.getCurrentUser();
        Expense expense = Expense.builder().user(user).build();
        fill(expense, req);
        if (!req.allowDuplicate()) rejectDuplicate(expense);
        buildInstallments(expense, req.firstDueDate(), req.paidInstallments() != null ? req.paidInstallments() : 0);
        expenseRepository.save(expense);
        syncMovement(expense);
        syncDebts(expense);
        return toDto(expense);
    }

    @Transactional
    public ExpenseDto update(UUID id, ExpenseRequest req) {
        Expense expense = find(id);
        BigDecimal total = expense.getTotalAmount();
        LocalDate date = expense.getDate();
        Card card = expense.getCard();
        int count = expense.getInstallmentCount();
        int paid = (int) expense.getInstallments().stream().filter(ExpenseInstallment::isPaid).count();
        LocalDate firstDue = expense.getInstallments().isEmpty() ? null : expense.getInstallments().get(0).getDueDate();

        fill(expense, req);

        boolean samePurchase = date.equals(expense.getDate()) && Objects.equals(id(card), id(expense.getCard()));
        LocalDate newFirstDue = req.firstDueDate() != null ? req.firstDueDate() : samePurchase ? firstDue : null;
        int newPaid = req.paidInstallments() != null ? req.paidInstallments()
                : expense.getCard() == null ? 0 : Math.min(paid, expense.getInstallmentCount());
        boolean sameInstallments = samePurchase && total.compareTo(expense.getTotalAmount()) == 0
                && count == expense.getInstallmentCount() && Objects.equals(firstDue, newFirstDue) && paid == newPaid;
        if (!sameInstallments) {
            if (hasStatementPayment(expense)) {
                throw new BadRequestException("Ya pagaste un resumen con este gasto. Deshacé ese pago antes de cambiar el monto, la fecha, la tarjeta o las cuotas");
            }
            expense.getInstallments().clear();
            buildInstallments(expense, newFirstDue, newPaid);
        }
        expenseRepository.save(expense);
        syncMovement(expense);
        syncDebts(expense);
        return toDto(expense);
    }

    @Transactional
    public void delete(UUID id) {
        Expense expense = find(id);
        if (hasStatementPayment(expense)) {
            throw new BadRequestException("Ya pagaste un resumen con este gasto. Deshacé ese pago antes de borrarlo");
        }
        for (Debt debt : debtRepository.findByExpenseId(id)) removeDebt(debt);
        movementRepository.findFirstByExpenseId(id).ifPresent(movementService::undo);
        expense.setDeleted(true);
        expenseRepository.save(expense);
    }

    @Transactional(readOnly = true)
    public ExpenseDto get(UUID id) {
        return toDto(find(id));
    }

    @Transactional(readOnly = true)
    public List<ExpenseDto> listInInstallments() {
        return expenseRepository.findInInstallments(securityUtils.getCurrentUser()).stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public List<StatementDto> listStatements() {
        return statements(securityUtils.getCurrentUser());
    }

    public List<StatementDto> statements(User user) {
        record Key(Long cardId, LocalDate due) {}
        return installmentRepository.findUnpaid(user).stream()
                .collect(Collectors.groupingBy(i -> new Key(i.getExpense().getCard().getId(), i.getDueDate()),
                        LinkedHashMap::new, Collectors.toList()))
                .values().stream()
                .map(group -> {
                    Expense first = group.get(0).getExpense();
                    return new StatementDto(first.getCard().getId(), first.getCard().getName(), first.getCurrency(),
                            group.get(0).getDueDate(), sum(group.stream().map(ExpenseInstallment::getAmount)),
                            group.stream().map(i -> new StatementDto.Item(i.getExpense().getId(), i.getExpense().getDescription(),
                                    i.getNumber(), i.getExpense().getInstallmentCount(), i.getAmount())).toList());
                }).toList();
    }

    /** Records that the statement was paid. shortcut: only the full statement, add partial payments if they are needed. */
    @Transactional
    public void payStatement(Long cardId, PayStatementRequest req) {
        User user = securityUtils.getCurrentUser();
        Card card = cardRepository.findByIdAndUser(cardId, user)
                .orElseThrow(() -> new ResourceNotFoundException("Tarjeta no encontrada"));
        Account account = accountRepository.findByIdAndUser(req.accountId(), user)
                .orElseThrow(() -> new ResourceNotFoundException("Cuenta no encontrada"));
        List<ExpenseInstallment> due = installmentRepository.findUnpaid(user).stream()
                .filter(i -> i.getExpense().getCard().getId().equals(cardId) && i.getDueDate().equals(req.dueDate()))
                .toList();
        if (due.isEmpty()) throw new BadRequestException("Ese resumen no tiene nada pendiente");
        String currency = due.get(0).getExpense().getCurrency();
        if (!currency.equals(account.getCurrency())) {
            throw new BadRequestException("La cuenta tiene que ser en " + currency + ", como el resumen");
        }

        Movement payment = movementRepository.save(Movement.builder()
                .user(user).type(MovementType.EXPENSE).cardPayment(true)
                .amount(sum(due.stream().map(ExpenseInstallment::getAmount))).currency(currency)
                .account(account).card(card).date(req.date())
                .description("Resumen de " + card.getName())
                .build());
        movementService.applyBalanceImpact(payment);
        for (ExpenseInstallment i : due) {
            i.setPaid(true);
            i.setPaymentMovement(payment);
        }
        installmentRepository.saveAll(due);
    }

    private Expense find(UUID id) {
        return expenseRepository.findByIdAndUser(id, securityUtils.getCurrentUser())
                .orElseThrow(() -> new ResourceNotFoundException("Gasto no encontrado"));
    }

    private void fill(Expense expense, ExpenseRequest req) {
        User user = expense.getUser();
        if (Stream.of(req.accountId(), req.cardId(), req.paidByContactId()).filter(Objects::nonNull).count() != 1) {
            throw new BadRequestException("Elegí con qué pagaste o quién pagó");
        }
        Account account = req.accountId() == null ? null : accountRepository.findByIdAndUser(req.accountId(), user)
                .orElseThrow(() -> new ResourceNotFoundException("Cuenta no encontrada"));
        Card card = req.cardId() == null ? null : cardRepository.findByIdAndUser(req.cardId(), user)
                .orElseThrow(() -> new ResourceNotFoundException("Tarjeta no encontrada"));
        Contact payer = req.paidByContactId() == null ? null : contact(req.paidByContactId(), user);
        Category category = req.categoryId() == null ? null : categoryRepository.findAvailable(req.categoryId(), user)
                .orElseThrow(() -> new ResourceNotFoundException("Categoría no encontrada"));

        int installments = req.installments() != null ? req.installments() : 1;
        if (card == null && installments > 1) {
            throw new BadRequestException("Las cuotas son para compras con tarjeta");
        }
        if (req.paidInstallments() != null && req.paidInstallments() > installments) {
            throw new BadRequestException("Las cuotas pagadas no pueden ser más que el total");
        }

        List<ExpenseParticipant> participants = participants(req, user);
        BigDecimal myShare = req.totalAmount().subtract(sum(participants.stream().map(ExpenseParticipant::getAmount)));
        if (myShare.signum() < 0) throw new BadRequestException("Las partes de los demás suman más que el gasto");

        expense.setDescription(req.description().trim());
        expense.setTotalAmount(Money.round(req.totalAmount()));
        expense.setMyShare(Money.round(myShare));
        expense.setCurrency(account != null ? account.getCurrency()
                : card != null && card.getCurrency() != null ? card.getCurrency() : user.mainCurrency());
        expense.setDate(req.date());
        expense.setCategory(category);
        expense.setAccount(account);
        expense.setCard(card);
        expense.setPaidBy(payer);
        expense.setInstallmentCount(installments);
        expense.getParticipants().clear();
        expense.getParticipants().addAll(participants);
    }

    private List<ExpenseParticipant> participants(ExpenseRequest req, User user) {
        List<ExpenseRequest.Participant> requested = req.participants() != null ? req.participants() : List.of();
        if (requested.stream().map(ExpenseRequest.Participant::contactId).distinct().count() != requested.size()) {
            throw new BadRequestException("Hay una persona repetida");
        }
        long withAmount = requested.stream().filter(p -> p.amount() != null).count();
        if (withAmount != 0 && withAmount != requested.size()) {
            throw new BadRequestException("Escribí la parte de cada persona");
        }
        BigDecimal equalPart = req.totalAmount().divide(BigDecimal.valueOf(requested.size() + 1L), 2, RoundingMode.DOWN);
        return requested.stream().map(p -> new ExpenseParticipant(
                contact(p.contactId(), user),
                p.amount() != null ? p.amount() : equalPart,
                req.paidByContactId() == null || (p.owesMe() && !p.contactId().equals(req.paidByContactId())))).toList();
    }

    private Contact contact(UUID id, User user) {
        return contactRepository.findByIdAndOwner(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Contacto no encontrado"));
    }

    private void rejectDuplicate(Expense e) {
        expenseRepository.findByUserAndDateBetween(e.getUser(), e.getDate().minusDays(DUPLICATE_DAYS), e.getDate().plusDays(DUPLICATE_DAYS))
                .stream()
                .filter(o -> o.getTotalAmount().compareTo(e.getTotalAmount()) == 0 && o.getCurrency().equals(e.getCurrency()))
                .filter(o -> o.getDescription().equalsIgnoreCase(e.getDescription())
                        || (e.getCategory() != null && o.getCategory() != null && o.getCategory().getId().equals(e.getCategory().getId())))
                .findFirst()
                .ifPresent(o -> {
                    throw new ApiException(HttpStatus.CONFLICT, "Ya cargaste «" + o.getDescription() + "» por el mismo monto el "
                            + o.getDate().getDayOfMonth() + "/" + o.getDate().getMonthValue());
                });
    }

    private void buildInstallments(Expense e, LocalDate firstDueDate, int alreadyPaid) {
        if (e.getCard() == null) return;
        LocalDate firstDue = firstDueDate != null ? firstDueDate : CardCalendar.firstDue(e.getCard(), e.getDate());
        List<BigDecimal> amounts = Money.split(e.getTotalAmount(), e.getInstallmentCount());
        for (int i = 0; i < amounts.size(); i++) {
            e.getInstallments().add(ExpenseInstallment.builder().expense(e).number(i + 1).amount(amounts.get(i))
                    .dueDate(firstDue.plusMonths(i)).paid(i < alreadyPaid).build());
        }
    }

    private static boolean hasStatementPayment(Expense e) {
        return e.getInstallments().stream().anyMatch(i -> i.getPaymentMovement() != null);
    }

    /** Keeps the cash movement of the expense in step: the whole amount leaves the account, not only my share. */
    private void syncMovement(Expense e) {
        Optional<Movement> existing = movementRepository.findFirstByExpenseId(e.getId());
        if (e.getAccount() == null) {
            existing.ifPresent(movementService::undo);
            return;
        }
        Movement m = existing.orElseGet(() -> Movement.builder().user(e.getUser()).type(MovementType.EXPENSE).expenseId(e.getId()).build());
        existing.ifPresent(movementService::revertBalanceImpact);
        m.setAmount(e.getTotalAmount());
        m.setCurrency(e.getCurrency());
        m.setAccount(e.getAccount());
        m.setCategory(e.getCategory());
        m.setDate(e.getDate());
        m.setDescription(e.getDescription());
        movementService.applyBalanceImpact(m);
        movementRepository.save(m);
    }

    /** One debt per person who owes me, plus mine with whoever paid. Existing ones keep their payments. */
    private void syncDebts(Expense e) {
        List<Debt> existing = new ArrayList<>(debtRepository.findByExpenseId(e.getId()));
        BigDecimal iOwe = e.getMyShare();
        for (ExpenseParticipant p : e.getParticipants()) {
            if (!p.isOwesMe()) continue;
            iOwe = iOwe.add(p.getAmount());
            syncDebt(e, existing, p.getContact(), true, p.getAmount());
        }
        if (e.getPaidBy() != null) syncDebt(e, existing, e.getPaidBy(), false, iOwe);
        existing.forEach(this::removeDebt);
    }

    private void syncDebt(Expense e, List<Debt> existing, Contact contact, boolean owesMe, BigDecimal amount) {
        if (amount.signum() == 0) return;
        Debt debt = existing.stream().filter(d -> isWith(d, contact, owesMe)).findFirst().orElse(null);
        if (debt == null) {
            UUID me = e.getUser().getId();
            UUID other = contact.getId();
            UUID id = debtService.create(new CreateDebtRequest(e.getDescription(), amount, e.getCurrency(), null, null, null, null,
                    owesMe ? me : null, owesMe ? null : other, owesMe ? null : me, owesMe ? other : null, null, null, null)).id();
            debt = debtRepository.findById(id).orElseThrow();
            debt.setExpenseId(e.getId());
        } else {
            existing.remove(debt);
            BigDecimal paid = paymentRepository.getTotalPaidByDebt(debt);
            if (paid.compareTo(amount) > 0 || (paid.signum() > 0 && !debt.getOriginalCurrency().equals(e.getCurrency()))) {
                throw new BadRequestException("Con " + name(contact) + " ya hay $" + paid.stripTrailingZeros().toPlainString()
                        + " devueltos. Deshacé esa devolución antes de bajar su parte");
            }
            debt.setDescription(e.getDescription());
            debt.setOriginalAmount(amount);
            debt.setOriginalCurrency(e.getCurrency());
            paymentService.updateDebtStatus(debt);
        }
        debtRepository.save(debt);
    }

    /** The other side stops being a contact once they accept the debt with their own user. */
    private static boolean isWith(Debt d, Contact c, boolean owesMe) {
        Contact other = owesMe ? d.getDebtorContact() : d.getCreditorContact();
        User otherUser = owesMe ? d.getDebtorUser() : d.getCreditorUser();
        return (other != null && other.getId().equals(c.getId()))
                || (otherUser != null && c.getLinkedUser() != null && otherUser.getId().equals(c.getLinkedUser().getId()));
    }

    private void removeDebt(Debt debt) {
        if (paymentRepository.getTotalPaidByDebt(debt).signum() > 0) {
            String who = Stream.of(DebtUtils.resolveParticipantName(null, debt.getDebtorContact()),
                    DebtUtils.resolveParticipantName(null, debt.getCreditorContact())).filter(Objects::nonNull).findFirst().orElse("esa persona");
            throw new BadRequestException("Ya hay devoluciones con " + who + " por este gasto. Deshacelas primero");
        }
        debt.setDeleted(true);
        debtRepository.save(debt);
    }

    private static Long id(Card card) {
        return card != null ? card.getId() : null;
    }

    private static String name(Contact contact) {
        return DebtUtils.resolveParticipantName(null, contact);
    }

    private static BigDecimal sum(Stream<BigDecimal> amounts) {
        return amounts.reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    public ExpenseDto toDto(Expense e) {
        List<ExpenseInstallment> installments = e.getInstallments();
        return new ExpenseDto(
                e.getId(), e.getDescription(), e.getTotalAmount(), e.getMyShare(), e.getCurrency(), e.getDate(),
                e.getCategory() != null ? e.getCategory().getId() : null,
                e.getCategory() != null ? e.getCategory().getName() : null,
                e.getAccount() != null ? e.getAccount().getId() : null,
                id(e.getCard()),
                e.getPaidBy() != null ? e.getPaidBy().getId() : null,
                name(e.getPaidBy()),
                e.methodName(),
                e.getInstallmentCount(),
                (int) installments.stream().filter(ExpenseInstallment::isPaid).count(),
                sum(installments.stream().filter(i -> !i.isPaid()).map(ExpenseInstallment::getAmount)),
                e.getParticipants().stream().map(p -> new ExpenseDto.Participant(
                        p.getContact().getId(), name(p.getContact()), p.getAmount(), p.isOwesMe())).toList(),
                installments.stream().map(i -> new ExpenseDto.Installment(
                        i.getNumber(), i.getAmount(), i.getDueDate(), i.isPaid())).toList()
        );
    }
}
