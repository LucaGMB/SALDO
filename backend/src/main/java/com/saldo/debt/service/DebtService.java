package com.saldo.debt.service;

import com.saldo.account.model.Account;
import com.saldo.account.repository.AccountRepository;
import com.saldo.audit.service.AuditService;
import com.saldo.card.model.Card;
import com.saldo.card.repository.CardRepository;
import com.saldo.category.model.Category;
import com.saldo.category.repository.CategoryRepository;
import com.saldo.common.DebtUtils;
import com.saldo.common.FormatUtils;
import com.saldo.common.Money;
import com.saldo.common.SecurityUtils;
import com.saldo.common.TokenUtils;
import com.saldo.common.dto.PageResponse;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.contact.model.Contact;
import com.saldo.contact.repository.ContactRepository;
import com.saldo.currency.Currency;
import com.saldo.debt.dto.*;
import com.saldo.debt.model.*;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.invitation.model.Invitation;
import com.saldo.invitation.model.InvitationStatus;
import com.saldo.invitation.repository.InvitationRepository;
import com.saldo.movement.model.Movement;
import com.saldo.movement.model.MovementType;
import com.saldo.movement.repository.MovementRepository;
import com.saldo.movement.service.MovementService;
import com.saldo.payment.model.Payment;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.payment.service.BalanceCalculator;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class DebtService {

    private final DebtRepository debtRepository;
    private final PaymentRepository paymentRepository;
    private final UserRepository userRepository;
    private final ContactRepository contactRepository;
    private final InvitationRepository invitationRepository;
    private final CardRepository cardRepository;
    private final AccountRepository accountRepository;
    private final MovementRepository movementRepository;
    private final MovementService movementService;
    private final CategoryRepository categoryRepository;
    private final AuditService auditService;
    private final InterestCalculator interestCalculator;
    private final BalanceCalculator balanceCalculator;
    private final SecurityUtils securityUtils;

    @Transactional(readOnly = true)
    public PageResponse<DebtSummaryDto> listForCurrentUser(DebtStatus status, boolean showArchived, boolean childOnly, Pageable pageable) {
        User user = securityUtils.getCurrentUser();
        if (childOnly) {
            return PageResponse.from(
                    debtRepository.findChildInstallmentsForUser(user, pageable)
                                  .map(this::toSummaryDto)
            );
        }
        boolean effectiveShowArchived = showArchived || (status == DebtStatus.ARCHIVADA);
        return PageResponse.from(
                debtRepository.findPageForUserFiltered(user, status, effectiveShowArchived, pageable)
                              .map(this::toSummaryDto)
        );
    }

    @Transactional(readOnly = true)
    public DebtDto getForCurrentUser(UUID id) {
        User user = securityUtils.getCurrentUser();
        Debt debt = debtRepository.findByIdForUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Deuda no encontrada"));
        return toDto(debt);
    }

    @Transactional(readOnly = true)
    public List<InstallmentSummaryDto> listInstallments(UUID parentId) {
        User user = securityUtils.getCurrentUser();
        Debt parent = debtRepository.findByIdForUser(parentId, user)
                .orElseThrow(() -> new ResourceNotFoundException("Deuda no encontrada"));
        return debtRepository.findByParentDebtAndDeletedFalseOrderByInstallmentNumberAsc(parent)
                .stream()
                .filter(inst -> inst.getStatus() != DebtStatus.PAGADA && inst.getStatus() != DebtStatus.ARCHIVADA)
                .map(this::toInstallmentSummaryDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public DebtStatsDto getStats() {
        User user = securityUtils.getCurrentUser();
        List<Debt> debts = debtRepository.findActiveAndFutureForUser(user);

        StatsAccumulator acc = new StatsAccumulator();

        for (Debt d : debts) {
            // Card debts are standalone; only real installment parents expand into children.
            if (d.getInstallmentCount() != null && d.getInstallmentCount() > 0 && d.getCard() == null) {
                List<Debt> children = debtRepository.findByParentDebtAndDeletedFalseOrderByInstallmentNumberAsc(d);
                for (Debt child : children) {
                    if (child.getStatus() == DebtStatus.PAGADA || child.getStatus() == DebtStatus.ARCHIVADA) continue;
                    acc.accumulateFrom(child, pending(child), user);
                }
            } else {
                acc.accumulateFrom(d, pending(d), user);
            }
        }

        return acc.toDto();
    }

    private BigDecimal pending(Debt debt) {
        return balanceCalculator.calculate(debt, paymentRepository.findByDebtOrderByPaidAtAsc(debt));
    }

    private static class StatsAccumulator {
        Map<String, BigDecimal> activeOwedToMe = new LinkedHashMap<>();
        Map<String, BigDecimal> activeIOwe = new LinkedHashMap<>();
        Map<String, BigDecimal> futureOwedToMe = new LinkedHashMap<>();
        Map<String, BigDecimal> futureIOwe = new LinkedHashMap<>();
        Map<String, BigDecimal> nextMonthOwedToMe = new LinkedHashMap<>();
        Map<String, BigDecimal> nextMonthIOwe = new LinkedHashMap<>();
        int activeCount = 0;
        int overdueCount = 0;
        int futureCount = 0;

        LocalDate today = LocalDate.now();
        LocalDate nextMonthStart = today.plusMonths(1).withDayOfMonth(1);
        LocalDate nextMonthEnd = nextMonthStart.plusMonths(1).minusDays(1);

        void accumulateFrom(Debt d, BigDecimal pending, User user) {
            String currency = d.getOriginalCurrency();
            boolean isFuture = d.getStatus() == DebtStatus.FUTURA;
            boolean isOverdue = d.getStatus() == DebtStatus.VENCIDA;
            boolean isCreditor = user.getId().equals(d.getCreditorUser() != null ? d.getCreditorUser().getId() : null);
            boolean isDebtor = user.getId().equals(d.getDebtorUser() != null ? d.getDebtorUser().getId() : null);

            BigDecimal amount = pending;

            if (isFuture) {
                futureCount++;
                if (isCreditor) futureOwedToMe.merge(currency, amount, BigDecimal::add);
                if (isDebtor) futureIOwe.merge(currency, amount, BigDecimal::add);

                if (d.getDueDate() != null
                        && !d.getDueDate().isBefore(nextMonthStart)
                        && !d.getDueDate().isAfter(nextMonthEnd)) {
                    if (isCreditor) nextMonthOwedToMe.merge(currency, amount, BigDecimal::add);
                    if (isDebtor) nextMonthIOwe.merge(currency, amount, BigDecimal::add);
                }
            } else {
                if (isOverdue) overdueCount++;
                else activeCount++;
                if (isCreditor) activeOwedToMe.merge(currency, amount, BigDecimal::add);
                if (isDebtor) activeIOwe.merge(currency, amount, BigDecimal::add);
            }
        }

        DebtStatsDto toDto() {
            return new DebtStatsDto(activeOwedToMe, activeIOwe, futureOwedToMe, futureIOwe,
                    nextMonthOwedToMe, nextMonthIOwe, activeCount, overdueCount, futureCount);
        }
    }

    @Transactional
    public DebtDto create(CreateDebtRequest req) {
        User creator = securityUtils.getCurrentUser();

        validateCurrency(req.originalCurrency());
        if (req.settlementCurrency() != null) validateCurrency(req.settlementCurrency());
        validateParticipants(req.creditorUserId(), req.creditorContactId(),
                req.debtorUserId(), req.debtorContactId());

        InstallmentConfigRequest instCfg = req.installmentConfig();
        boolean isInstallmentParent = instCfg != null && instCfg.enabled();

        Card card = null;
        if (isInstallmentParent && instCfg.cardId() != null) {
            card = cardRepository.findByIdAndUser(instCfg.cardId(), creator)
                    .orElseThrow(() -> new ResourceNotFoundException("Tarjeta no encontrada"));
        }

        Account account = null;
        if (req.accountId() != null) {
            account = accountRepository.findByIdAndUser(req.accountId(), creator)
                    .orElseThrow(() -> new ResourceNotFoundException("Cuenta no encontrada"));
        }

        // A card debt behaves as a SINGLE independent debt: it carries the card and the
        // installment count as informational metadata, but it does NOT spawn child installments.
        boolean isCardDebt = isInstallmentParent && card != null;

        LocalDate cardClosingDate = isCardDebt ? instCfg.firstClosingDate() : null;
        LocalDate cardDueDate = isCardDebt ? instCfg.firstDueDate() : null;
        DebtStatus initialStatus = isCardDebt && cardClosingDate != null && cardClosingDate.isAfter(LocalDate.now())
                ? DebtStatus.FUTURA
                : DebtStatus.ACTIVA;

        Debt.DebtBuilder builder = Debt.builder()
                .creator(creator)
                .description(req.description())
                .originalAmount(req.originalAmount())
                .originalCurrency(req.originalCurrency().toUpperCase())
                .settlementCurrency(req.settlementCurrency() != null ? req.settlementCurrency().toUpperCase() : null)
                .estimatedExchangeRate(req.estimatedExchangeRate())
                .manualExchangeRate(req.manualExchangeRate())
                .closingDate(cardClosingDate)
                .dueDate(isCardDebt ? cardDueDate : (isInstallmentParent ? null : req.dueDate()))
                .status(initialStatus)
                .installmentCount(isInstallmentParent ? instCfg.totalInstallments() : null)
                .card(card)
                .account(account)
                .archived(false)
                .deleted(false);

        resolveCreditor(builder, req.creditorUserId(), req.creditorContactId(), creator);
        resolveDebtor(builder, req.debtorUserId(), req.debtorContactId(), creator);

        if (req.interestConfig() != null) builder.interestConfig(toInterestConfig(req.interestConfig()));
        if (req.recurringConfig() != null) builder.recurringConfig(toRecurringConfig(req.recurringConfig()));

        Debt saved = debtRepository.save(builder.build());
        auditService.log(creator, "DEBT", saved.getId(), "status", null, initialStatus.name(), "CREATE");

        if (account != null) {
            boolean isCreditor = creator.getId().equals(saved.getCreditorUser() != null ? saved.getCreditorUser().getId() : null);
            boolean isDebtor = creator.getId().equals(saved.getDebtorUser() != null ? saved.getDebtorUser().getId() : null);

            if (isCreditor || isDebtor) {
                MovementType type = isCreditor ? MovementType.EXPENSE : MovementType.INCOME;
                String catName = isCreditor ? "Préstamos y Deudas" : "Cobro de Deudas";
                Category cat = categoryRepository.findSystemCategoryByName(catName).orElse(null);

                String counterparty = isCreditor
                        ? DebtUtils.resolveParticipantName(saved.getDebtorUser(), saved.getDebtorContact())
                        : DebtUtils.resolveParticipantName(saved.getCreditorUser(), saved.getCreditorContact());
                String desc = (isCreditor ? "Préstamo otorgado a: " : "Préstamo recibido de: ")
                        + (counterparty != null && !counterparty.isBlank() ? counterparty : "")
                        + (saved.getDescription() != null && !saved.getDescription().isBlank() ? " - " + saved.getDescription() : "");

                if (isCreditor) {
                    account.setCurrentBalance(account.getCurrentBalance().subtract(saved.getOriginalAmount()));
                } else {
                    account.setCurrentBalance(account.getCurrentBalance().add(saved.getOriginalAmount()));
                }
                accountRepository.save(account);

                Movement m = Movement.builder()
                        .user(creator)
                        .type(type)
                        .amount(saved.getOriginalAmount())
                        .currency(saved.getOriginalCurrency())
                        .account(account)
                        .category(cat)
                        .date(LocalDate.now())
                        .description(desc)
                        .debt(saved)
                        .deleted(false)
                        .build();
                movementRepository.save(m);
            }
        }

        if (isInstallmentParent && !isCardDebt) {
            generateInstallments(saved, instCfg);
        } else if (req.recurringConfig() != null && Boolean.TRUE.equals(req.recurringConfig().recurringEnabled())) {
            generateRecurringInstallments(saved, req.recurringConfig());
        }

        sendDebtInvitationIfNeeded(saved, creator);

        return toDto(saved);
    }

    private void generateInstallments(Debt parent, InstallmentConfigRequest cfg) {
        List<Debt> installments = new ArrayList<>();
        LocalDate today = LocalDate.now();

        if ("MANUAL".equalsIgnoreCase(cfg.dateMode()) && cfg.items() != null && !cfg.items().isEmpty()) {
            for (InstallmentItemRequest item : cfg.items()) {
                DebtStatus status = item.closingDate().isAfter(today) ? DebtStatus.FUTURA : DebtStatus.ACTIVA;
                installments.add(buildInstallment(parent, item.number(), item.amount(), item.closingDate(), item.dueDate(), status));
            }
        } else {
            LocalDate closingDate = cfg.firstClosingDate();
            LocalDate dueDate = cfg.firstDueDate();

            if (closingDate == null || dueDate == null) {
                throw new BadRequestException("Se requieren las fechas del primer cierre y vencimiento para el modo automatico");
            }

            List<BigDecimal> amounts = Money.split(parent.getOriginalAmount(), cfg.totalInstallments());

            for (int i = 1; i <= cfg.totalInstallments(); i++) {
                DebtStatus status = closingDate.isAfter(today) ? DebtStatus.FUTURA : DebtStatus.ACTIVA;
                installments.add(buildInstallment(parent, i, amounts.get(i - 1), closingDate, dueDate, status));

                closingDate = advanceOneMonth(closingDate);
                dueDate = advanceOneMonth(dueDate);
            }
        }

        debtRepository.saveAll(installments);
    }

    private Debt buildInstallment(Debt parent, int number, BigDecimal amount,
                                   LocalDate closingDate, LocalDate dueDate, DebtStatus status) {
        return Debt.builder()
                .creator(parent.getCreator())
                .creditorUser(parent.getCreditorUser())
                .creditorContact(parent.getCreditorContact())
                .debtorUser(parent.getDebtorUser())
                .debtorContact(parent.getDebtorContact())
                .description(parent.getDescription())
                .originalAmount(amount)
                .originalCurrency(parent.getOriginalCurrency())
                .settlementCurrency(parent.getSettlementCurrency())
                .closingDate(closingDate)
                .dueDate(dueDate)
                .status(status)
                .parentDebt(parent)
                .installmentNumber(number)
                .archived(false)
                .deleted(false)
                .build();
    }

    private LocalDate advanceOneMonth(LocalDate date) {
        int dayOfMonth = date.getDayOfMonth();
        LocalDate advanced = date.plusMonths(1);
        int maxDay = advanced.getMonth().length(advanced.isLeapYear());
        return advanced.withDayOfMonth(Math.min(dayOfMonth, maxDay));
    }

    private void generateRecurringInstallments(Debt parent, RecurringConfigDto cfg) {
        if (cfg.frequency() == null || cfg.startDate() == null) return;

        int interval = cfg.intervalValue() != null ? cfg.intervalValue() : 1;
        LocalDate cursor = cfg.startDate();
        LocalDate endDate = cfg.endDate();
        int maxInstallments = endDate != null ? Integer.MAX_VALUE : 12;
        List<Debt> installments = new ArrayList<>();
        int num = 1;

        while (num <= maxInstallments && (endDate == null || !cursor.isAfter(endDate))) {
            LocalDate dueDate = advance(cursor, cfg.frequency(), interval);
            Debt installment = Debt.builder()
                    .creator(parent.getCreator())
                    .creditorUser(parent.getCreditorUser())
                    .creditorContact(parent.getCreditorContact())
                    .debtorUser(parent.getDebtorUser())
                    .debtorContact(parent.getDebtorContact())
                    .description(parent.getDescription())
                    .originalAmount(parent.getOriginalAmount())
                    .originalCurrency(parent.getOriginalCurrency())
                    .settlementCurrency(parent.getSettlementCurrency())
                    .dueDate(dueDate)
                    .status(DebtStatus.ACTIVA)
                    .interestConfig(parent.getInterestConfig())
                    .parentDebt(parent)
                    .installmentNumber(num)
                    .archived(false)
                    .deleted(false)
                    .build();
            installments.add(installment);
            cursor = dueDate;
            num++;
        }

        debtRepository.saveAll(installments);
    }

    private LocalDate advance(LocalDate date, RecurringFrequency frequency, int interval) {
        return switch (frequency) {
            case WEEKLY -> date.plusWeeks(interval);
            case MONTHLY -> date.plusMonths(interval);
            case YEARLY -> date.plusYears(interval);
        };
    }

    @Transactional
    public void sendInvitation(UUID debtId) {
        User user = securityUtils.getCurrentUser();
        Debt debt = debtRepository.findByIdForUser(debtId, user)
                .orElseThrow(() -> new ResourceNotFoundException("Deuda no encontrada"));

        Contact contact = debt.getCreditorContact() != null ? debt.getCreditorContact() : debt.getDebtorContact();
        if (contact == null) {
            throw new BadRequestException("Esta deuda no tiene un contacto participante");
        }
        if (contact.getLinkedUser() == null) {
            throw new BadRequestException("El contacto no tiene una cuenta vinculada");
        }

        User linkedUser = contact.getLinkedUser();
        if (invitationRepository.existsByDebtAndInvitedUserAndStatus(debt, linkedUser, InvitationStatus.PENDIENTE)) {
            throw new BadRequestException("Ya existe una solicitud pendiente para esta deuda con ese usuario");
        }

        sendDebtInvitationToContact(debt, user, contact);
    }

    private void sendDebtInvitationIfNeeded(Debt debt, User creator) {
        sendDebtInvitationToContact(debt, creator, debt.getCreditorContact());
        sendDebtInvitationToContact(debt, creator, debt.getDebtorContact());
    }

    private void sendDebtInvitationToContact(Debt debt, User creator, Contact contact) {
        if (contact == null || contact.getLinkedUser() == null) return;
        User linkedUser = contact.getLinkedUser();

        if (invitationRepository.existsByDebtAndInvitedUserAndStatus(debt, linkedUser, InvitationStatus.PENDIENTE)) {
            return;
        }

        String token = TokenUtils.generateSecureToken();

        Invitation invitation = invitationRepository.save(Invitation.builder()
                .debt(debt)
                .invitedBy(creator)
                .invitedUser(linkedUser)
                .invitedEmail(linkedUser.getEmail())
                .token(token)
                .status(InvitationStatus.PENDIENTE)
                .expiresAt(OffsetDateTime.now(ZoneOffset.UTC).plusDays(30))
                .build());

        auditService.log(creator, "INVITATION", invitation.getId(), "status",
                null, InvitationStatus.PENDIENTE.name(), "CREATE");

        contactRepository.findByOwnerAndLinkedUser(linkedUser, creator).ifPresent(mirrorContact -> {
            if (mirrorContact.isAutoAcceptDebts()) {
                invitation.setStatus(InvitationStatus.ACEPTADA);
                invitation.setAcceptedBy(linkedUser);
                invitation.setRespondedAt(OffsetDateTime.now(ZoneOffset.UTC));
                invitationRepository.save(invitation);
                auditService.log(linkedUser, "INVITATION", invitation.getId(), "status",
                        InvitationStatus.PENDIENTE.name(), InvitationStatus.ACEPTADA.name(), "AUTO_ACCEPT");

                DebtUtils.linkAcceptorToDebt(debt, linkedUser);
                debt.setStatus(DebtStatus.ACTIVA);
                debtRepository.save(debt);
                auditService.log(linkedUser, "DEBT", debt.getId(), "status",
                        null, DebtStatus.ACTIVA.name(), "AUTO_ACCEPT");
            }
        });
    }

    private static final Set<DebtStatus> EDITABLE_STATUSES = Set.of(
            DebtStatus.FUTURA, DebtStatus.ACTIVA, DebtStatus.PARCIALMENTE_PAGADA, DebtStatus.VENCIDA
    );

    @Transactional
    public DebtDto update(UUID id, UpdateDebtRequest req) {
        User user = securityUtils.getCurrentUser();
        Debt debt = debtRepository.findByIdForUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Deuda no encontrada"));

        if (!EDITABLE_STATUSES.contains(debt.getStatus())) {
            throw new BadRequestException("Solo se pueden editar deudas activas, futuras, parcialmente pagadas o vencidas");
        }

        if (req.description() != null) {
            auditService.log(user, "DEBT", id, "description", debt.getDescription(), req.description(), "UPDATE");
            debt.setDescription(req.description());
        }
        if (req.settlementCurrency() != null) {
            String newSettlement = req.settlementCurrency().toUpperCase();
            validateCurrency(newSettlement);
            auditService.log(user, "DEBT", id, "settlementCurrency", debt.getSettlementCurrency(), newSettlement, "UPDATE");
            debt.setSettlementCurrency(newSettlement);
        }
        if (req.originalAmount() != null) {
            if (debt.getExpenseId() != null) {
                throw new BadRequestException("Esta deuda sale de un gasto compartido: corregí el gasto");
            }
            auditService.log(user, "DEBT", id, "originalAmount", FormatUtils.str(debt.getOriginalAmount()), FormatUtils.str(req.originalAmount()), "UPDATE");
            debt.setOriginalAmount(req.originalAmount());
        }
        if (req.estimatedExchangeRate() != null) {
            auditService.log(user, "DEBT", id, "estimatedExchangeRate",
                    FormatUtils.str(debt.getEstimatedExchangeRate()), FormatUtils.str(req.estimatedExchangeRate()), "UPDATE");
            debt.setEstimatedExchangeRate(req.estimatedExchangeRate());
        }
        if (req.manualExchangeRate() != null) {
            auditService.log(user, "DEBT", id, "manualExchangeRate",
                    FormatUtils.str(debt.getManualExchangeRate()), FormatUtils.str(req.manualExchangeRate()), "UPDATE");
            debt.setManualExchangeRate(req.manualExchangeRate());
        }
        if (req.closingDate() != null) {
            auditService.log(user, "DEBT", id, "closingDate", FormatUtils.str(debt.getClosingDate()), FormatUtils.str(req.closingDate()), "UPDATE");
            debt.setClosingDate(req.closingDate());
        }
        if (req.dueDate() != null) {
            if (debt.getCard() == null && debt.getInstallmentCount() != null && debt.getInstallmentCount() > 0) {
                throw new BadRequestException("No se puede asignar fecha de vencimiento a una deuda con cuotas");
            }
            auditService.log(user, "DEBT", id, "dueDate", FormatUtils.str(debt.getDueDate()), FormatUtils.str(req.dueDate()), "UPDATE");
            debt.setDueDate(req.dueDate());
        }
        if (req.status() != null) {
            auditService.log(user, "DEBT", id, "status", debt.getStatus().name(), req.status().name(), "STATUS_CHANGE");
            debt.setStatus(req.status());

            if (req.status() == DebtStatus.ARCHIVADA || req.status() == DebtStatus.PAGADA) {
                cascadeStatusToInstallments(debt, req.status(), user);
            }
        }
        if (req.interestConfig() != null) {
            debt.setInterestConfig(toInterestConfig(req.interestConfig()));
            auditService.log(user, "DEBT", id, "interestConfig", null, "actualizado", "UPDATE");
        }
        if (req.recurringConfig() != null) {
            debt.setRecurringConfig(toRecurringConfig(req.recurringConfig()));
            auditService.log(user, "DEBT", id, "recurringConfig", null, "actualizado", "UPDATE");
        }

        boolean isInstallmentParent = debt.getInstallmentCount() != null && debt.getInstallmentCount() > 0;
        boolean isCardDebt = debt.getCard() != null;
        if (isCardDebt) {
            // Card debts are a single standalone debt: no child installments to recalculate.
            // The installment count is purely informational, so update it directly.
            if (req.totalInstallments() != null) {
                auditService.log(user, "DEBT", id, "installmentCount", FormatUtils.str(debt.getInstallmentCount()), FormatUtils.str(req.totalInstallments()), "UPDATE");
                debt.setInstallmentCount(req.totalInstallments());
            }
        } else if (isInstallmentParent && (req.originalAmount() != null || req.totalInstallments() != null)) {
            int newCount = req.totalInstallments() != null ? req.totalInstallments() : debt.getInstallmentCount();
            recalculateInstallments(debt, newCount, req.originalAmount() != null ? req.originalAmount() : debt.getOriginalAmount(), user);
            if (req.totalInstallments() != null) {
                auditService.log(user, "DEBT", id, "installmentCount", FormatUtils.str(debt.getInstallmentCount()), FormatUtils.str(newCount), "UPDATE");
                debt.setInstallmentCount(newCount);
            }
        }

        return toDto(debtRepository.save(debt));
    }

    private void recalculateInstallments(Debt parent, int newCount, BigDecimal newTotalAmount, User actor) {
        List<Debt> all = debtRepository.findByParentDebtAndDeletedFalseOrderByInstallmentNumberAsc(parent);
        List<Debt> paid = all.stream().filter(d -> d.getStatus() == DebtStatus.PAGADA).toList();
        List<Debt> pending = all.stream().filter(d -> d.getStatus() != DebtStatus.PAGADA).collect(java.util.stream.Collectors.toCollection(ArrayList::new));

        if (paid.size() > newCount) {
            throw new BadRequestException("No se puede reducir las cuotas a " + newCount + " porque ya hay " + paid.size() + " pagadas");
        }

        int pendingTarget = newCount - paid.size();
        BigDecimal alreadyPaid = paid.stream().map(Debt::getOriginalAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        if (pendingTarget > 0 && newTotalAmount.compareTo(alreadyPaid) <= 0) {
            throw new BadRequestException("El total no puede ser menor a lo que ya está pagado");
        }
        List<BigDecimal> amounts = pendingTarget > 0 ? Money.split(newTotalAmount.subtract(alreadyPaid), pendingTarget) : List.of();
        LocalDate today = LocalDate.now();

        if (pending.size() > pendingTarget) {
            List<Debt> toRemove = pending.subList(pendingTarget, pending.size());
            for (Debt d : toRemove) {
                auditService.log(actor, "DEBT", d.getId(), "deleted", "false", "true", "RECALCULATE");
                d.setDeleted(true);
            }
            debtRepository.saveAll(toRemove);
            pending = pending.subList(0, pendingTarget);
        } else if (pending.size() < pendingTarget) {
            Debt last = all.isEmpty() ? null : all.get(all.size() - 1);
            LocalDate nextClosing = last != null && last.getClosingDate() != null ? advanceOneMonth(last.getClosingDate()) : today;
            LocalDate nextDue = last != null && last.getDueDate() != null ? advanceOneMonth(last.getDueDate()) : today;
            int nextNumber = all.isEmpty() ? paid.size() + pending.size() + 1 : all.get(all.size() - 1).getInstallmentNumber() + 1;

            List<Debt> toAdd = new ArrayList<>();
            for (int i = pending.size(); i < pendingTarget; i++) {
                DebtStatus status = nextClosing.isAfter(today) ? DebtStatus.FUTURA : DebtStatus.ACTIVA;
                toAdd.add(buildInstallment(parent, nextNumber++, amounts.get(i), nextClosing, nextDue, status));
                nextClosing = advanceOneMonth(nextClosing);
                nextDue = advanceOneMonth(nextDue);
            }
            List<Debt> savedNew = debtRepository.saveAll(toAdd);
            for (Debt d : savedNew) {
                auditService.log(actor, "DEBT", d.getId(), "installmentNumber", null, FormatUtils.str(d.getInstallmentNumber()), "RECALCULATE");
            }
            pending.addAll(savedNew);
        }

        for (int i = 0; i < pending.size(); i++) {
            pending.get(i).setOriginalAmount(amounts.get(i));
        }
        debtRepository.saveAll(pending);
    }

    private void cascadeStatusToInstallments(Debt parent, DebtStatus newStatus, User user) {
        List<Debt> children = debtRepository.findByParentDebtAndDeletedFalseOrderByInstallmentNumberAsc(parent);
        for (Debt child : children) {
            if (child.getStatus() != DebtStatus.PAGADA) {
                auditService.log(user, "DEBT", child.getId(), "status",
                        child.getStatus().name(), newStatus.name(), "CASCADE");
                child.setStatus(newStatus);
                if (newStatus == DebtStatus.ARCHIVADA) child.setArchived(true);
            }
        }
        debtRepository.saveAll(children);
    }

    @Transactional
    public void archive(UUID id) {
        User user = securityUtils.getCurrentUser();
        Debt debt = debtRepository.findByIdForUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Deuda no encontrada"));
        auditService.log(user, "DEBT", id, "archived", "false", "true", "STATUS_CHANGE");
        debt.setArchived(true);
        debt.setStatus(DebtStatus.ARCHIVADA);
        debtRepository.save(debt);

        List<Debt> children = debtRepository.findByParentDebtAndDeletedFalseOrderByInstallmentNumberAsc(debt);
        for (Debt child : children) {
            if (child.getStatus() == DebtStatus.PAGADA) continue;
            auditService.log(user, "DEBT", child.getId(), "archived", "false", "true", "CASCADE");
            child.setArchived(true);
            child.setStatus(DebtStatus.ARCHIVADA);
        }
        debtRepository.saveAll(children);
    }

    @Transactional
    public void delete(UUID id) {
        User user = securityUtils.getCurrentUser();
        Debt debt = debtRepository.findByIdForUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Deuda no encontrada"));
        if (debt.getExpenseId() != null) {
            throw new BadRequestException("Esta deuda sale de un gasto compartido: corregí o borrá el gasto");
        }
        List<Debt> withInstallments = new ArrayList<>(debtRepository.findByParentDebtAndDeletedFalseOrderByInstallmentNumberAsc(debt));
        withInstallments.add(debt);
        if (paymentRepository.findByDebtIn(withInstallments).stream().anyMatch(p -> p.getMovementId() != null)) {
            throw new BadRequestException("Esta deuda tiene pagos que pasaron por tus cuentas. Deshacelos primero o archivala");
        }
        // The loan itself also came out of (or into) an account.
        for (Movement m : movementRepository.findByDebt(debt)) movementService.undo(m);
        auditService.log(user, "DEBT", id, "deleted", "false", "true", "DELETE");
        debt.setDeleted(true);
        debtRepository.save(debt);

        List<Debt> children = debtRepository.findByParentDebtAndDeletedFalseOrderByInstallmentNumberAsc(debt);
        for (Debt child : children) {
            auditService.log(user, "DEBT", child.getId(), "deleted", "false", "true", "CASCADE_DELETE");
            child.setDeleted(true);
        }
        debtRepository.saveAll(children);
    }

    @Transactional
    public void bulkPay(List<UUID> debtIds) {
        bulkPay(debtIds, null);
    }

    @Transactional
    public void bulkPay(List<UUID> debtIds, UUID accountId) {
        User user = securityUtils.getCurrentUser();
        LocalDate today = LocalDate.now();

        Account account = null;
        if (accountId != null) {
            account = accountRepository.findByIdAndUser(accountId, user)
                    .orElseThrow(() -> new ResourceNotFoundException("Cuenta no encontrada"));
        }

        for (UUID debtId : debtIds) {
            Debt debt = debtRepository.findByIdForUserWithLock(debtId, user)
                    .orElseThrow(() -> new ResourceNotFoundException("Deuda no encontrada: " + debtId));

            // Skip real installment parents (their children are paid individually).
            // Card debts are single standalone debts and ARE payable directly.
            if (debt.getInstallmentCount() != null && debt.getInstallmentCount() > 0 && debt.getCard() == null) continue;

            List<com.saldo.payment.model.Payment> payments = paymentRepository.findByDebtOrderByPaidAtAsc(debt);
            BigDecimal remaining = balanceCalculator.calculate(debt, payments);
            if (remaining.compareTo(BigDecimal.ZERO) <= 0) continue;

            String currency = debt.getSettlementCurrency() != null ? debt.getSettlementCurrency() : debt.getOriginalCurrency();

            UUID movementId = null;
            if (account != null) {
                boolean isCreditor = user.getId().equals(debt.getCreditorUser() != null ? debt.getCreditorUser().getId() : null);
                MovementType movType = isCreditor ? MovementType.INCOME : MovementType.EXPENSE;
                String catName = isCreditor ? "Cobro de Deudas" : "Préstamos y Deudas";
                Category cat = categoryRepository.findSystemCategoryByName(catName).orElse(null);

                String counterparty = isCreditor
                        ? DebtUtils.resolveParticipantName(debt.getDebtorUser(), debt.getDebtorContact())
                        : DebtUtils.resolveParticipantName(debt.getCreditorUser(), debt.getCreditorContact());
                String desc = (isCreditor ? "Cobro de deuda: " : "Pago de deuda: ")
                        + (debt.getDescription() != null ? debt.getDescription() : "")
                        + (counterparty != null && !counterparty.isBlank() ? " (" + counterparty + ")" : "");

                if (isCreditor) {
                    account.setCurrentBalance(account.getCurrentBalance().add(remaining));
                } else {
                    account.setCurrentBalance(account.getCurrentBalance().subtract(remaining));
                }
                accountRepository.save(account);

                Movement m = Movement.builder()
                        .user(user)
                        .type(movType)
                        .amount(remaining)
                        .currency(currency)
                        .account(account)
                        .category(cat)
                        .date(today)
                        .description(desc)
                        .debt(debt)
                        .deleted(false)
                        .build();
                movementId = movementRepository.save(m).getId();
            }

            com.saldo.payment.model.Payment payment = com.saldo.payment.model.Payment.builder()
                    .debt(debt)
                    .amount(remaining)
                    .currency(currency)
                    .paidAt(today)
                    .account(account)
                    .movementId(movementId)
                    .recordedBy(user)
                    .build();
            com.saldo.payment.model.Payment saved = paymentRepository.save(payment);
            auditService.log(user, "PAYMENT", saved.getId(), "amount", null, remaining.toPlainString(), "BULK_PAY");

            debt.setStatus(DebtStatus.PAGADA);
            debtRepository.save(debt);
            auditService.log(user, "DEBT", debtId, "status", null, DebtStatus.PAGADA.name(), "BULK_PAY");
        }
    }

    @Transactional
    public void bulkArchive(List<UUID> debtIds, boolean archive) {
        User user = securityUtils.getCurrentUser();
        for (UUID id : debtIds) {
            Debt debt = debtRepository.findByIdForUser(id, user).orElse(null);
            if (debt != null) {
                debt.setArchived(archive);
                if (debt.getParentDebt() == null && debt.getInstallmentCount() != null
                        && debt.getInstallmentCount() > 0 && debt.getCard() == null) {
                    List<Debt> installments = debtRepository.findByParentDebt(debt);
                    installments.forEach(installment -> installment.setArchived(archive));
                    debtRepository.saveAll(installments);
                }
                debtRepository.save(debt);
            }
        }
    }

    private void validateCurrency(String code) {
        if (!Currency.isValid(code)) {
            throw new BadRequestException("Moneda inválida: " + code);
        }
    }

    private void validateParticipants(UUID creditorUserId, UUID creditorContactId,
                                      UUID debtorUserId, UUID debtorContactId) {
        if (creditorUserId == null && creditorContactId == null) {
            throw new BadRequestException("Se requiere un acreedor");
        }
        if (debtorUserId == null && debtorContactId == null) {
            throw new BadRequestException("Se requiere un deudor");
        }
        if (creditorUserId != null && creditorContactId != null) {
            throw new BadRequestException("El acreedor no puede ser usuario y contacto al mismo tiempo");
        }
        if (debtorUserId != null && debtorContactId != null) {
            throw new BadRequestException("El deudor no puede ser usuario y contacto al mismo tiempo");
        }
        if (creditorUserId != null && creditorUserId.equals(debtorUserId)) {
            throw new BadRequestException("El acreedor y el deudor no pueden ser el mismo usuario");
        }
    }

    private void resolveCreditor(Debt.DebtBuilder builder, UUID userId, UUID contactId, User owner) {
        if (userId != null) {
            User u = userRepository.findById(userId)
                    .orElseThrow(() -> new ResourceNotFoundException("Usuario acreedor no encontrado"));
            builder.creditorUser(u);
        } else {
            Contact c = contactRepository.findByIdAndOwner(contactId, owner)
                    .orElseThrow(() -> new ResourceNotFoundException("Contacto acreedor no encontrado"));
            builder.creditorContact(c);
        }
    }

    private void resolveDebtor(Debt.DebtBuilder builder, UUID userId, UUID contactId, User owner) {
        if (userId != null) {
            User u = userRepository.findById(userId)
                    .orElseThrow(() -> new ResourceNotFoundException("Usuario deudor no encontrado"));
            builder.debtorUser(u);
        } else {
            Contact c = contactRepository.findByIdAndOwner(contactId, owner)
                    .orElseThrow(() -> new ResourceNotFoundException("Contacto deudor no encontrado"));
            builder.debtorContact(c);
        }
    }

    private InterestConfig toInterestConfig(InterestConfigDto dto) {
        return InterestConfig.builder()
                .interestEnabled(dto.interestEnabled())
                .rate(dto.rate())
                .interestType(dto.interestType())
                .accrualFrequency(dto.accrualFrequency())
                .startDate(dto.startDate())
                .build();
    }

    private RecurringConfig toRecurringConfig(RecurringConfigDto dto) {
        return RecurringConfig.builder()
                .recurringEnabled(dto.recurringEnabled())
                .frequency(dto.frequency())
                .intervalValue(dto.intervalValue())
                .startDate(dto.startDate())
                .endDate(dto.endDate())
                .build();
    }

    public DebtSummaryDto toSummaryDto(Debt debt) {
        return new DebtSummaryDto(
                debt.getId(),
                debt.getCreator().getId(),
                debt.getCreditorUser() != null ? debt.getCreditorUser().getId() : null,
                debt.getCreditorContact() != null ? debt.getCreditorContact().getId() : null,
                debt.getDebtorUser() != null ? debt.getDebtorUser().getId() : null,
                debt.getDebtorContact() != null ? debt.getDebtorContact().getId() : null,
                debt.getDescription(),
                debt.getOriginalAmount(),
                debt.getOriginalCurrency(),
                debt.getSettlementCurrency(),
                debt.getClosingDate(),
                debt.getDueDate(),
                debt.getStatus(),
                debt.getInstallmentNumber(),
                debt.getParentDebt() != null ? debt.getParentDebt().getId() : null,
                debt.getInstallmentCount(),
                debt.isArchived(),
                debt.getRecurringConfig() != null && Boolean.TRUE.equals(debt.getRecurringConfig().getRecurringEnabled()),
                debt.getCreatedAt(),
                debt.getUpdatedAt(),
                DebtUtils.resolveParticipantName(debt.getCreditorUser(), debt.getCreditorContact()),
                DebtUtils.resolveParticipantName(debt.getDebtorUser(), debt.getDebtorContact()),
                debt.getCard() != null ? debt.getCard().getId() : null,
                debt.getCard() != null ? debt.getCard().getName() : null,
                debt.getAccount() != null ? debt.getAccount().getId() : null,
                debt.getAccount() != null ? debt.getAccount().getName() : null
        );
    }

    public DebtDto toDto(Debt debt) {
        List<Payment> payments = paymentRepository.findByDebtOrderByPaidAtAsc(debt);
        var balance = balanceCalculator.calculate(debt, payments);
        var accrued = interestCalculator.calculate(debt.getInterestConfig(), balance, LocalDate.now());

        List<InstallmentSummaryDto> installments = null;
        if (debt.getInstallmentCount() != null && debt.getInstallmentCount() > 0 && debt.getCard() == null) {
            List<Debt> children = debtRepository.findByParentDebtAndDeletedFalseOrderByInstallmentNumberAsc(debt);
            List<UUID> childIds = children.stream().map(Debt::getId).toList();
            Map<UUID, BigDecimal> paymentTotals = paymentRepository.getPaymentTotalsByDebtIds(childIds)
                    .stream().collect(Collectors.toMap(
                            row -> (UUID) row[0],
                            row -> (BigDecimal) row[1]
                    ));
            installments = children.stream()
                    .filter(inst -> inst.getStatus() != DebtStatus.PAGADA && inst.getStatus() != DebtStatus.ARCHIVADA)
                    .map(inst -> toInstallmentSummaryDto(inst, paymentTotals.getOrDefault(inst.getId(), BigDecimal.ZERO)))
                    .toList();
        }

        return new DebtDto(
                debt.getId(),
                debt.getCreator().getId(),
                debt.getCreditorUser() != null ? debt.getCreditorUser().getId() : null,
                debt.getCreditorContact() != null ? debt.getCreditorContact().getId() : null,
                debt.getDebtorUser() != null ? debt.getDebtorUser().getId() : null,
                debt.getDebtorContact() != null ? debt.getDebtorContact().getId() : null,
                debt.getDescription(),
                debt.getOriginalAmount(),
                debt.getOriginalCurrency(),
                debt.getSettlementCurrency(),
                debt.getEstimatedExchangeRate(),
                debt.getManualExchangeRate(),
                debt.getClosingDate(),
                debt.getDueDate(),
                debt.getStatus(),
                debt.getInterestConfig() != null ? toInterestConfigDto(debt.getInterestConfig()) : null,
                debt.getRecurringConfig() != null ? toRecurringConfigDto(debt.getRecurringConfig()) : null,
                debt.getInstallmentNumber(),
                debt.getParentDebt() != null ? debt.getParentDebt().getId() : null,
                debt.getInstallmentCount(),
                installments,
                debt.isArchived(),
                balance,
                accrued,
                debt.getCreatedAt(),
                debt.getUpdatedAt(),
                DebtUtils.resolveParticipantName(debt.getCreditorUser(), debt.getCreditorContact()),
                DebtUtils.resolveParticipantName(debt.getDebtorUser(), debt.getDebtorContact()),
                debt.getCard() != null ? debt.getCard().getId() : null,
                debt.getCard() != null ? debt.getCard().getName() : null,
                debt.getAccount() != null ? debt.getAccount().getId() : null,
                debt.getAccount() != null ? debt.getAccount().getName() : null
        );
    }

    private InstallmentSummaryDto toInstallmentSummaryDto(Debt installment) {
        BigDecimal paid = paymentRepository.getTotalPaidByDebt(installment);
        return new InstallmentSummaryDto(
                installment.getId(),
                installment.getInstallmentNumber(),
                installment.getOriginalAmount(),
                installment.getOriginalCurrency(),
                installment.getClosingDate(),
                installment.getDueDate(),
                installment.getStatus(),
                paid
        );
    }

    private InstallmentSummaryDto toInstallmentSummaryDto(Debt installment, BigDecimal paid) {
        return new InstallmentSummaryDto(
                installment.getId(),
                installment.getInstallmentNumber(),
                installment.getOriginalAmount(),
                installment.getOriginalCurrency(),
                installment.getClosingDate(),
                installment.getDueDate(),
                installment.getStatus(),
                paid
        );
    }

    private InterestConfigDto toInterestConfigDto(InterestConfig c) {
        return new InterestConfigDto(c.getInterestEnabled(), c.getRate(), c.getInterestType(), c.getAccrualFrequency(), c.getStartDate());
    }

    private RecurringConfigDto toRecurringConfigDto(RecurringConfig c) {
        return new RecurringConfigDto(c.getRecurringEnabled(), c.getFrequency(), c.getIntervalValue(), c.getStartDate(), c.getEndDate());
    }

}
