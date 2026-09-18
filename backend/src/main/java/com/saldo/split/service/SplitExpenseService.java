package com.saldo.split.service;

import com.saldo.account.model.Account;
import com.saldo.account.repository.AccountRepository;
import com.saldo.audit.service.AuditService;
import com.saldo.card.model.Card;
import com.saldo.card.repository.CardRepository;
import com.saldo.category.model.Category;
import com.saldo.category.repository.CategoryRepository;
import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.contact.model.Contact;
import com.saldo.contact.repository.ContactRepository;
import com.saldo.currency.Currency;
import com.saldo.debt.dto.CreateDebtRequest;
import com.saldo.debt.dto.DebtDto;
import com.saldo.debt.dto.InstallmentConfigRequest;
import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.debt.service.DebtService;
import com.saldo.movement.model.Movement;
import com.saldo.movement.model.MovementType;
import com.saldo.movement.repository.MovementRepository;
import com.saldo.payment.model.Payment;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.payment.service.BalanceCalculator;
import com.saldo.split.dto.*;
import com.saldo.user.model.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class SplitExpenseService {

    private final DebtService debtService;
    private final DebtRepository debtRepository;
    private final PaymentRepository paymentRepository;
    private final ContactRepository contactRepository;
    private final AccountRepository accountRepository;
    private final CardRepository cardRepository;
    private final CategoryRepository categoryRepository;
    private final MovementRepository movementRepository;
    private final BalanceCalculator balanceCalculator;
    private final AuditService auditService;
    private final SecurityUtils securityUtils;

    @Transactional
    public SplitExpenseResultDto splitExpense(SplitExpenseRequest req) {
        User user = securityUtils.getCurrentUser();

        if (!Currency.isValid(req.currency())) {
            throw new BadRequestException("Moneda inválida: " + req.currency());
        }

        BigDecimal sumOfParts = req.participants().stream()
                .map(SplitParticipantRequest::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (sumOfParts.subtract(req.totalAmount()).abs().compareTo(new BigDecimal("0.10")) > 0) {
            throw new BadRequestException(String.format(
                    "La suma de las partes (%s) no coincide con el total (%s)",
                    sumOfParts.toPlainString(), req.totalAmount().toPlainString()
            ));
        }

        LocalDate effectiveDate = req.date() != null ? req.date() : LocalDate.now();
        LocalDate effectiveDueDate = req.firstDueDate() != null ? req.firstDueDate() : effectiveDate.plusMonths(1);
        boolean hasInstallments = req.installments() != null && req.installments() > 1;

        UUID movementId = null;
        List<UUID> createdDebtIds = new ArrayList<>();

        if (req.paidByContactId() == null) {
            // Case 1: Current user paid
            Category category = null;
            if (req.categoryId() != null) {
                category = categoryRepository.findById(req.categoryId()).orElse(null);
            }

            if (req.accountId() != null) {
                Account account = accountRepository.findByIdAndUser(req.accountId(), user)
                        .orElseThrow(() -> new ResourceNotFoundException("Cuenta no encontrada"));
                account.setCurrentBalance(account.getCurrentBalance().subtract(req.totalAmount()));
                accountRepository.save(account);

                Movement mov = Movement.builder()
                        .user(user)
                        .type(MovementType.EXPENSE)
                        .amount(req.totalAmount())
                        .currency(req.currency().toUpperCase())
                        .account(account)
                        .category(category)
                        .date(effectiveDate)
                        .description("Gasto compartido: " + req.title().trim())
                        .deleted(false)
                        .build();
                movementId = movementRepository.save(mov).getId();
            } else if (req.cardId() != null) {
                Card card = cardRepository.findByIdAndUser(req.cardId(), user)
                        .orElseThrow(() -> new ResourceNotFoundException("Tarjeta no encontrada"));

                Movement mov = Movement.builder()
                        .user(user)
                        .type(MovementType.EXPENSE)
                        .amount(req.totalAmount())
                        .currency(req.currency().toUpperCase())
                        .card(card)
                        .category(category)
                        .date(effectiveDate)
                        .installmentCount(req.installments())
                        .description("Gasto compartido tarjeta: " + req.title().trim())
                        .deleted(false)
                        .build();
                movementId = movementRepository.save(mov).getId();
            }

            for (SplitParticipantRequest p : req.participants()) {
                if (p.isCurrentUser()) continue;

                Contact contact = contactRepository.findByIdAndOwner(p.contactId(), user)
                        .orElseThrow(() -> new ResourceNotFoundException("Contacto participante no encontrado"));

                InstallmentConfigRequest instCfg = hasInstallments
                        ? new InstallmentConfigRequest(true, "AUTO", req.installments(), null, effectiveDueDate, null, null)
                        : null;

                CreateDebtRequest debtReq = new CreateDebtRequest(
                        req.title().trim(),
                        p.amount(),
                        req.currency().toUpperCase(),
                        null, null, null,
                        hasInstallments ? null : effectiveDueDate,
                        user.getId(), null,
                        null, contact.getId(),
                        null, null, instCfg, null
                );

                DebtDto created = debtService.create(debtReq);
                createdDebtIds.add(created.id());
            }

        } else {
            // Case 2: Contact paid
            Contact payer = contactRepository.findByIdAndOwner(req.paidByContactId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Contacto pagador no encontrado"));

            BigDecimal userDirectShare = req.participants().stream()
                    .filter(SplitParticipantRequest::isCurrentUser)
                    .map(SplitParticipantRequest::amount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            BigDecimal triangulatedOwedToUser = BigDecimal.ZERO;

            for (SplitParticipantRequest p : req.participants()) {
                if (p.isCurrentUser()) continue;

                if (p.owesCurrentUser()) {
                    Contact triangulatedContact = contactRepository.findByIdAndOwner(p.contactId(), user)
                            .orElseThrow(() -> new ResourceNotFoundException("Contacto participante no encontrado"));

                    triangulatedOwedToUser = triangulatedOwedToUser.add(p.amount());

                    InstallmentConfigRequest instCfg = hasInstallments
                            ? new InstallmentConfigRequest(true, "AUTO", req.installments(), null, effectiveDueDate, null, null)
                            : null;

                    CreateDebtRequest debtFromFriend = new CreateDebtRequest(
                            req.title().trim() + " (Compensación con " + payer.getFirstName() + ")",
                            p.amount(),
                            req.currency().toUpperCase(),
                            null, null, null,
                            hasInstallments ? null : effectiveDueDate,
                            user.getId(), null,
                            null, triangulatedContact.getId(),
                            null, null, instCfg, null
                    );

                    DebtDto created = debtService.create(debtFromFriend);
                    createdDebtIds.add(created.id());
                }
            }

            BigDecimal totalUserOwesPayer = userDirectShare.add(triangulatedOwedToUser);

            if (totalUserOwesPayer.compareTo(BigDecimal.ZERO) > 0) {
                InstallmentConfigRequest instCfg = hasInstallments
                        ? new InstallmentConfigRequest(true, "AUTO", req.installments(), null, effectiveDueDate, null, null)
                        : null;

                CreateDebtRequest debtToPayer = new CreateDebtRequest(
                        req.title().trim(),
                        totalUserOwesPayer,
                        req.currency().toUpperCase(),
                        null, null, null,
                        hasInstallments ? null : effectiveDueDate,
                        null, payer.getId(),
                        user.getId(), null,
                        null, null, instCfg, null
                );

                DebtDto created = debtService.create(debtToPayer);
                createdDebtIds.add(created.id());
            }
        }

        String summary = String.format(
                "Gasto compartido '%s' registrado exitosamente. Se crearon %d deuda(s)%s.",
                req.title(),
                createdDebtIds.size(),
                movementId != null ? " y 1 movimiento de cuenta/tarjeta" : ""
        );

        return new SplitExpenseResultDto(movementId, createdDebtIds, summary);
    }

    @Transactional
    public DebtCompensationResultDto compensateDebts(DebtCompensationRequest req) {
        User user = securityUtils.getCurrentUser();

        Debt debt1 = debtRepository.findByIdForUserWithLock(req.debtId1(), user)
                .orElseThrow(() -> new ResourceNotFoundException("Primera deuda no encontrada"));
        Debt debt2 = debtRepository.findByIdForUserWithLock(req.debtId2(), user)
                .orElseThrow(() -> new ResourceNotFoundException("Segunda deuda no encontrada"));

        if (!debt1.getOriginalCurrency().equalsIgnoreCase(debt2.getOriginalCurrency())) {
            throw new BadRequestException("Ambas deudas deben estar en la misma moneda para compensar directamente");
        }

        List<Payment> p1 = paymentRepository.findByDebtOrderByPaidAtAsc(debt1);
        BigDecimal rem1 = balanceCalculator.calculate(debt1, p1);

        List<Payment> p2 = paymentRepository.findByDebtOrderByPaidAtAsc(debt2);
        BigDecimal rem2 = balanceCalculator.calculate(debt2, p2);

        if (req.amount().compareTo(rem1) > 0 || req.amount().compareTo(rem2) > 0) {
            throw new BadRequestException("El monto a compensar supera el saldo pendiente de alguna de las deudas");
        }

        LocalDate today = LocalDate.now();

        Payment pay1 = paymentRepository.save(Payment.builder()
                .debt(debt1)
                .amount(req.amount())
                .currency(debt1.getOriginalCurrency())
                .paidAt(today)
                .description("Compensación cruzada con: " + debt2.getDescription())
                .recordedBy(user)
                .build());

        Payment pay2 = paymentRepository.save(Payment.builder()
                .debt(debt2)
                .amount(req.amount())
                .currency(debt2.getOriginalCurrency())
                .paidAt(today)
                .description("Compensación cruzada con: " + debt1.getDescription())
                .recordedBy(user)
                .build());

        updateDebtStatus(debt1);
        updateDebtStatus(debt2);

        auditService.log(user, "COMPENSATION", debt1.getId(), "amount", null, req.amount().toPlainString(), "COMPENSATE");
        auditService.log(user, "COMPENSATION", debt2.getId(), "amount", null, req.amount().toPlainString(), "COMPENSATE");

        return new DebtCompensationResultDto(
                pay1.getId(),
                pay2.getId(),
                req.amount(),
                "Deudas compensadas exitosamente por " + req.amount() + " " + debt1.getOriginalCurrency()
        );
    }

    private void updateDebtStatus(Debt debt) {
        List<Payment> payments = paymentRepository.findByDebtOrderByPaidAtAsc(debt);
        BigDecimal balance = balanceCalculator.calculate(debt, payments);

        DebtStatus newStatus;
        if (balance.compareTo(BigDecimal.ZERO) <= 0) {
            newStatus = DebtStatus.PAGADA;
        } else if (balance.compareTo(debt.getOriginalAmount()) < 0) {
            newStatus = DebtStatus.PARCIALMENTE_PAGADA;
        } else {
            return;
        }

        if (debt.getStatus() != newStatus) {
            debt.setStatus(newStatus);
            debtRepository.save(debt);
        }
    }
}
