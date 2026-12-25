package com.saldo.movement.service;

import com.saldo.common.Money;
import com.saldo.account.model.Account;
import com.saldo.account.repository.AccountRepository;
import com.saldo.card.model.Card;
import com.saldo.card.repository.CardRepository;
import com.saldo.category.model.Category;
import com.saldo.category.repository.CategoryRepository;
import com.saldo.common.SecurityUtils;
import com.saldo.common.dto.PageResponse;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.debt.model.Debt;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.movement.dto.*;
import com.saldo.movement.model.Movement;
import com.saldo.movement.model.MovementType;
import com.saldo.movement.repository.MovementRepository;
import com.saldo.expense.model.ExpenseInstallment;
import com.saldo.expense.repository.ExpenseInstallmentRepository;
import com.saldo.expense.service.SpendingService;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.user.model.User;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.*;

@Service
@RequiredArgsConstructor
public class MovementService {

    private final MovementRepository movementRepository;
    private final AccountRepository accountRepository;
    private final CategoryRepository categoryRepository;
    private final CardRepository cardRepository;
    private final DebtRepository debtRepository;
    private final PaymentRepository paymentRepository;
    private final ExpenseInstallmentRepository installmentRepository;
    private final SpendingService spendingService;
    private final SecurityUtils securityUtils;

    @Transactional(readOnly = true)
    public PageResponse<MovementDto> listFiltered(
            MovementType type,
            UUID accountId,
            UUID categoryId,
            LocalDate startDate,
            LocalDate endDate,
            Pageable pageable) {
        User user = securityUtils.getCurrentUser();
        var page = movementRepository.findFiltered(user, type, accountId, categoryId, startDate, endDate, pageable);
        return PageResponse.from(page.map(this::toDto));
    }

    @Transactional(readOnly = true)
    public byte[] exportMovementsCsv(
            MovementType type,
            UUID accountId,
            UUID categoryId,
            LocalDate startDate,
            LocalDate endDate) {
        User user = securityUtils.getCurrentUser();
        List<Movement> movements = movementRepository
                .findFiltered(user, type, accountId, categoryId, startDate, endDate, Pageable.unpaged())
                .getContent();

        StringBuilder sb = new StringBuilder();
        sb.append("Date,Type,Description,Amount,Currency,Account,Category,Notes\n");
        for (Movement m : movements) {
            String accountName = m.getAccount() != null
                    ? m.getAccount().getName()
                    : (m.getDestinationAccount() != null ? m.getDestinationAccount().getName() : "");
            String amount = m.getAmount() != null
                    ? m.getAmount().setScale(2, RoundingMode.HALF_UP).toPlainString()
                    : "";
            sb.append(csvField(m.getDate() != null ? m.getDate().toString() : "")).append(',')
                    .append(csvField(m.getType() != null ? m.getType().name() : "")).append(',')
                    .append(csvField(m.getDescription())).append(',')
                    .append(csvField(amount)).append(',')
                    .append(csvField(m.getCurrency())).append(',')
                    .append(csvField(accountName)).append(',')
                    .append(csvField(m.getCategory() != null ? m.getCategory().getName() : "")).append(',')
                    .append(csvField(m.getNotes())).append('\n');
        }
        return ("\ufeff" + sb).getBytes(StandardCharsets.UTF_8);
    }

    private static String csvField(String value) {
        if (value == null) {
            return "";
        }
        boolean needsQuoting = value.indexOf(',') >= 0 || value.indexOf('"') >= 0
                || value.indexOf('\n') >= 0 || value.indexOf('\r') >= 0;
        if (!needsQuoting) {
            return value;
        }
        return '"' + value.replace("\"", "\"\"") + '"';
    }

    @Transactional(readOnly = true)
    public MovementDto getById(UUID id) {
        User user = securityUtils.getCurrentUser();
        Movement m = movementRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Movimiento no encontrado"));
        return toDto(m);
    }

    @Transactional
    public MovementDto create(CreateMovementRequest req) {
        User user = securityUtils.getCurrentUser();

        Account sourceAccount = null;
        if (req.accountId() != null) {
            sourceAccount = accountRepository.findByIdAndUser(req.accountId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Cuenta origen no encontrada"));
        }

        Account destAccount = null;
        if (req.destinationAccountId() != null) {
            destAccount = accountRepository.findByIdAndUser(req.destinationAccountId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Cuenta destino no encontrada"));
        }

        Category category = null;
        if (req.categoryId() != null) {
            category = categoryRepository.findAvailable(req.categoryId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Categoría no encontrada"));
        }

        Card card = null;
        if (req.cardId() != null) {
            card = cardRepository.findByIdAndUser(req.cardId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Tarjeta no encontrada"));
        }

        Debt debt = null;
        if (req.debtId() != null) {
            debt = debtRepository.findByIdForUser(req.debtId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Deuda no encontrada"));
        }

        if (req.type() == MovementType.TRANSFER) {
            if (sourceAccount == null || destAccount == null) {
                throw new BadRequestException("Una transferencia requiere cuenta origen y cuenta destino");
            }
            if (sourceAccount.getId().equals(destAccount.getId())) {
                throw new BadRequestException("La cuenta origen y destino no pueden ser la misma");
            }
        }

        Movement movement = Movement.builder()
                .user(user)
                .type(req.type())
                .amount(req.amount())
                .currency(req.currency().trim().toUpperCase())
                .account(sourceAccount)
                .destinationAccount(destAccount)
                .category(category)
                .card(card)
                .date(req.date())
                .description(req.description().trim())
                .notes(req.notes())
                .installmentCount(req.installmentCount())
                .installmentNumber(req.installmentNumber())
                .exchangeRate(req.exchangeRate())
                .debt(debt)
                .deleted(false)
                .build();
        if (req.type() == MovementType.INCOME) {
            movement.setSalary(Boolean.TRUE.equals(req.salary()));
            movement.setSavingsPercent(savingsPercentFor(movement, user));
        }

        applyBalanceImpact(movement);

        Movement saved = movementRepository.save(movement);
        return toDto(saved);
    }

    @Transactional
    public MovementDto update(UUID id, UpdateMovementRequest req) {
        User user = securityUtils.getCurrentUser();
        Movement movement = movementRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Movimiento no encontrado"));

        rejectIfDerived(movement);
        if (movement.isCardPayment()) {
            throw new BadRequestException("Para corregir el pago de un resumen, deshacelo y registralo de nuevo");
        }

        // Revert previous impact
        revertBalanceImpact(movement);
        MovementType previousType = movement.getType();
        Account previousAccount = movement.getAccount();

        if (req.type() != null) movement.setType(req.type());
        if (req.amount() != null) movement.setAmount(req.amount());
        if (req.currency() != null) movement.setCurrency(req.currency().trim().toUpperCase());
        if (req.date() != null) movement.setDate(req.date());
        if (req.description() != null) movement.setDescription(req.description().trim());
        if (req.notes() != null) movement.setNotes(req.notes());
        if (req.exchangeRate() != null) movement.setExchangeRate(req.exchangeRate());

        if (req.accountId() != null) {
            Account acc = accountRepository.findByIdAndUser(req.accountId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Cuenta no encontrada"));
            movement.setAccount(acc);
        }

        if (req.destinationAccountId() != null) {
            Account dest = accountRepository.findByIdAndUser(req.destinationAccountId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Cuenta destino no encontrada"));
            movement.setDestinationAccount(dest);
        }

        if (req.categoryId() != null) {
            Category cat = categoryRepository.findAvailable(req.categoryId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Categoría no encontrada"));
            movement.setCategory(cat);
        }

        if (req.cardId() != null) {
            Card card = cardRepository.findByIdAndUser(req.cardId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Tarjeta no encontrada"));
            movement.setCard(card);
        }

        if (movement.getType() != MovementType.INCOME) {
            movement.setSalary(false);
            movement.setSavingsPercent(BigDecimal.ZERO);
        } else {
            if (req.salary() != null) movement.setSalary(req.salary());
            if (previousType != MovementType.INCOME || previousAccount != movement.getAccount()) {
                movement.setSavingsPercent(savingsPercentFor(movement, user));
            }
        }

        // Apply new impact
        applyBalanceImpact(movement);

        return toDto(movementRepository.save(movement));
    }

    @Transactional
    public void delete(UUID id) {
        User user = securityUtils.getCurrentUser();
        Movement movement = movementRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Movimiento no encontrado"));

        rejectIfDerived(movement);
        if (movement.isCardPayment()) {
            for (ExpenseInstallment i : installmentRepository.findByPaymentMovement(movement)) {
                i.setPaid(false);
                i.setPaymentMovement(null);
            }
        }
        undo(movement);
    }

    /** Takes a movement back out of its account. */
    public void undo(Movement movement) {
        revertBalanceImpact(movement);
        movement.setDeleted(true);
        movementRepository.save(movement);
    }

    private void rejectIfDerived(Movement movement) {
        if (movement.getExpenseId() != null) {
            throw new BadRequestException("Este movimiento sale de un gasto: corregí el gasto");
        }
        if (!paymentRepository.findByMovementIdIn(List.of(movement.getId())).isEmpty()) {
            throw new BadRequestException("Este movimiento sale de un pago entre personas: deshacé ese pago");
        }
    }

    /** Repayments, loans, other currencies and money that goes straight to savings set nothing aside. */
    public static BigDecimal savingsPercentFor(Movement income, User user) {
        boolean counts = income.getDebt() == null && income.getAccount() != null && !income.getAccount().isSavings()
                && user.mainCurrency().equalsIgnoreCase(income.getCurrency());
        return counts ? user.getSavingsPercent() : BigDecimal.ZERO;
    }

    @Transactional(readOnly = true)
    public MovementStatsDto getStats(LocalDate startDate, LocalDate endDate) {
        User user = securityUtils.getCurrentUser();
        LocalDate start = (startDate != null) ? startDate : LocalDate.now().withDayOfMonth(1);
        LocalDate end = (endDate != null) ? endDate : LocalDate.now();

        List<Movement> movements = movementRepository.findByUserAndDateBetween(user, start, end);

        Map<String, BigDecimal> totalIncome = new LinkedHashMap<>();
        Map<String, BigDecimal> totalExpense = new LinkedHashMap<>();
        Map<String, BigDecimal> netCashFlow = new LinkedHashMap<>();
        Map<String, BigDecimal> expensesByCategory = new LinkedHashMap<>();

        for (Movement m : movements) {
            // Loans and repayments move cash but are neither income nor spending.
            if (m.getType() == MovementType.INCOME && m.getDebt() == null) {
                totalIncome.merge(m.getCurrency(), m.getAmount(), BigDecimal::add);
                netCashFlow.merge(m.getCurrency(), m.getAmount(), BigDecimal::add);
            }
        }
        for (SpendingService.Spent spent : spendingService.between(user, start, end)) {
            totalExpense.merge(spent.currency(), spent.amount(), BigDecimal::add);
            netCashFlow.merge(spent.currency(), spent.amount().negate(), BigDecimal::add);
            expensesByCategory.merge(spent.category(), spent.amount(), BigDecimal::add);
        }

        return new MovementStatsDto(totalIncome, totalExpense, netCashFlow, expensesByCategory);
    }

    public void applyBalanceImpact(Movement m) {
        BigDecimal amt = m.getAmount();
        if (m.getType() == MovementType.EXPENSE && m.getAccount() != null) {
            Account acc = m.getAccount();
            acc.setCurrentBalance(acc.getCurrentBalance().subtract(amt));
            accountRepository.save(acc);
        } else if (m.getType() == MovementType.INCOME && m.getAccount() != null) {
            Account acc = m.getAccount();
            acc.setCurrentBalance(acc.getCurrentBalance().add(amt));
            accountRepository.save(acc);
        } else if (m.getType() == MovementType.TRANSFER) {
            if (m.getAccount() != null) {
                Account src = m.getAccount();
                src.setCurrentBalance(src.getCurrentBalance().subtract(amt));
                accountRepository.save(src);
            }
            if (m.getDestinationAccount() != null) {
                Account dst = m.getDestinationAccount();
                BigDecimal received = amt;
                if (m.getExchangeRate() != null && m.getExchangeRate().compareTo(BigDecimal.ZERO) > 0) {
                    received = Money.round(amt.multiply(m.getExchangeRate()));
                }
                dst.setCurrentBalance(dst.getCurrentBalance().add(received));
                accountRepository.save(dst);
            }
        }
    }

    public void revertBalanceImpact(Movement m) {
        BigDecimal amt = m.getAmount();
        if (m.getType() == MovementType.EXPENSE && m.getAccount() != null) {
            Account acc = m.getAccount();
            acc.setCurrentBalance(acc.getCurrentBalance().add(amt));
            accountRepository.save(acc);
        } else if (m.getType() == MovementType.INCOME && m.getAccount() != null) {
            Account acc = m.getAccount();
            acc.setCurrentBalance(acc.getCurrentBalance().subtract(amt));
            accountRepository.save(acc);
        } else if (m.getType() == MovementType.TRANSFER) {
            if (m.getAccount() != null) {
                Account src = m.getAccount();
                src.setCurrentBalance(src.getCurrentBalance().add(amt));
                accountRepository.save(src);
            }
            if (m.getDestinationAccount() != null) {
                Account dst = m.getDestinationAccount();
                BigDecimal received = amt;
                if (m.getExchangeRate() != null && m.getExchangeRate().compareTo(BigDecimal.ZERO) > 0) {
                    received = Money.round(amt.multiply(m.getExchangeRate()));
                }
                dst.setCurrentBalance(dst.getCurrentBalance().subtract(received));
                accountRepository.save(dst);
            }
        }
    }

    public MovementDto toDto(Movement m) {
        return new MovementDto(
                m.getId(),
                m.getType(),
                m.getAmount(),
                m.getCurrency(),
                m.getAccount() != null ? m.getAccount().getId() : null,
                m.getAccount() != null ? m.getAccount().getName() : null,
                m.getDestinationAccount() != null ? m.getDestinationAccount().getId() : null,
                m.getDestinationAccount() != null ? m.getDestinationAccount().getName() : null,
                m.getCategory() != null ? m.getCategory().getId() : null,
                m.getCategory() != null ? m.getCategory().getName() : null,
                m.getCategory() != null ? m.getCategory().getIcon() : null,
                m.getCategory() != null ? m.getCategory().getColor() : null,
                m.getCard() != null ? m.getCard().getId() : null,
                m.getCard() != null ? m.getCard().getName() : null,
                m.getDate(),
                m.getDescription(),
                m.getNotes(),
                m.getInstallmentCount(),
                m.getInstallmentNumber(),
                m.getExchangeRate(),
                m.getDebt() != null ? m.getDebt().getId() : null,
                m.getCreatedAt()
        );
    }
}
