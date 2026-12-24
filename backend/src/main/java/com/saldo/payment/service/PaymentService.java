package com.saldo.payment.service;

import com.saldo.account.model.Account;
import com.saldo.account.repository.AccountRepository;
import com.saldo.attachment.repository.AttachmentRepository;
import com.saldo.audit.service.AuditService;
import com.saldo.category.model.Category;
import com.saldo.category.repository.CategoryRepository;
import com.saldo.common.DebtUtils;
import com.saldo.common.SecurityUtils;
import com.saldo.common.dto.PageResponse;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.currency.Currency;
import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.movement.model.Movement;
import com.saldo.movement.model.MovementType;
import com.saldo.movement.repository.MovementRepository;
import com.saldo.movement.service.MovementService;
import com.saldo.payment.dto.CreatePaymentRequest;
import com.saldo.payment.dto.PaymentDto;
import com.saldo.payment.model.Payment;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.user.model.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentService {

    private final PaymentRepository paymentRepository;
    private final DebtRepository debtRepository;
    private final AccountRepository accountRepository;
    private final MovementRepository movementRepository;
    private final MovementService movementService;
    private final CategoryRepository categoryRepository;
    private final AttachmentRepository attachmentRepository;
    private final BalanceCalculator balanceCalculator;
    private final AuditService auditService;
    private final SecurityUtils securityUtils;

    @Transactional(readOnly = true)
    public List<PaymentDto> listForDebt(UUID debtId) {
        User user = securityUtils.getCurrentUser();
        Debt debt = debtRepository.findByIdForUser(debtId, user)
                .orElseThrow(() -> new ResourceNotFoundException("Deuda no encontrada"));
        return paymentRepository.findByDebtOrderByPaidAtAsc(debt)
                .stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<PaymentDto> listForDebtPaged(UUID debtId, Pageable pageable) {
        User user = securityUtils.getCurrentUser();
        Debt debt = debtRepository.findByIdForUser(debtId, user)
                .orElseThrow(() -> new ResourceNotFoundException("Deuda no encontrada"));
        return PageResponse.from(
                paymentRepository.findByDebt(debt, pageable).map(this::toDto)
        );
    }

    @Transactional
    public PaymentDto record(UUID debtId, CreatePaymentRequest req) {
        User user = securityUtils.getCurrentUser();
        Debt debt = debtRepository.findByIdForUserWithLock(debtId, user)
                .orElseThrow(() -> new ResourceNotFoundException("Deuda no encontrada"));

        if (debt.getCard() == null && debt.getInstallmentCount() != null && debt.getInstallmentCount() > 0) {
            throw new BadRequestException("Los pagos deben registrarse en las cuotas individuales, no en la deuda padre");
        }

        if (!Currency.isValid(req.currency())) {
            throw new BadRequestException("Moneda inválida: " + req.currency());
        }

        BigDecimal pending = balanceCalculator.calculate(debt, paymentRepository.findByDebtOrderByPaidAtAsc(debt));
        if (req.currency().equalsIgnoreCase(debt.getOriginalCurrency()) && req.amount().compareTo(pending) > 0) {
            throw new BadRequestException("Lo pendiente es " + pending.setScale(2, RoundingMode.HALF_UP).toPlainString()
                    + ": no se puede registrar más que eso");
        }

        Account account = null;
        if (req.accountId() != null) {
            account = accountRepository.findByIdAndUser(req.accountId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Cuenta no encontrada"));
        }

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
                account.setCurrentBalance(account.getCurrentBalance().add(req.amount()));
            } else {
                account.setCurrentBalance(account.getCurrentBalance().subtract(req.amount()));
            }
            accountRepository.save(account);

            Movement movement = Movement.builder()
                    .user(user)
                    .type(movType)
                    .amount(req.amount())
                    .currency(req.currency().toUpperCase())
                    .account(account)
                    .category(cat)
                    .date(req.paidAt())
                    .description(desc)
                    .debt(debt)
                    .deleted(false)
                    .build();
            movementId = movementRepository.save(movement).getId();
        }

        Payment payment = Payment.builder()
                .debt(debt)
                .amount(req.amount())
                .currency(req.currency().toUpperCase())
                .exchangeRate(req.exchangeRate())
                .paidAt(req.paidAt())
                .description(req.description())
                .account(account)
                .movementId(movementId)
                .recordedBy(user)
                .build();

        Payment saved = paymentRepository.save(payment);
        auditService.log(user, "PAYMENT", saved.getId(), "amount",
                null, req.amount().toPlainString(), "CREATE");

        updateDebtStatus(debt);

        return toDto(saved);
    }

    /** Removes a payment recorded by mistake, together with the cash movement it created. */
    @Transactional
    public void undo(UUID paymentId) {
        User user = securityUtils.getCurrentUser();
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResourceNotFoundException("Pago no encontrado"));
        Debt debt = debtRepository.findByIdForUserWithLock(payment.getDebt().getId(), user)
                .orElseThrow(() -> new ResourceNotFoundException("Pago no encontrado"));
        if (payment.getRecordedBy() != null && !payment.getRecordedBy().getId().equals(user.getId())) {
            throw new BadRequestException("Este pago lo registró la otra persona");
        }
        if (payment.getMovementId() != null) {
            movementRepository.findByIdAndUser(payment.getMovementId(), user).ifPresent(movementService::undo);
        }
        paymentRepository.delete(payment);
        paymentRepository.flush();
        updateDebtStatus(debt);
        auditService.log(user, "PAYMENT", paymentId, "amount", payment.getAmount().toPlainString(), null, "DELETE");
    }

    @Transactional(readOnly = true)
    public PaymentDto get(UUID paymentId) {
        User user = securityUtils.getCurrentUser();
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResourceNotFoundException("Pago no encontrado"));
        debtRepository.findByIdForUser(payment.getDebt().getId(), user)
                .orElseThrow(() -> new ResourceNotFoundException("Pago no encontrado"));
        return toDto(payment);
    }

    public void updateDebtStatus(Debt debt) {
        List<Payment> payments = paymentRepository.findByDebtOrderByPaidAtAsc(debt);
        BigDecimal balance = balanceCalculator.calculate(debt, payments);

        DebtStatus newStatus;
        if (balance.compareTo(BigDecimal.ZERO) <= 0) {
            newStatus = DebtStatus.PAGADA;
        } else if (balance.compareTo(debt.getOriginalAmount()) < 0) {
            BigDecimal paidRatio = debt.getOriginalAmount().subtract(balance)
                    .divide(debt.getOriginalAmount(), 4, RoundingMode.HALF_UP);
            if (paidRatio.compareTo(new BigDecimal("0.01")) < 0) {
                return;
            }
            newStatus = DebtStatus.PARCIALMENTE_PAGADA;
        } else if (debt.getStatus() == DebtStatus.PAGADA || debt.getStatus() == DebtStatus.PARCIALMENTE_PAGADA) {
            newStatus = DebtStatus.ACTIVA; // its payments were undone or its amount grew
        } else {
            return;
        }

        if (debt.getStatus() != newStatus) {
            debt.setStatus(newStatus);
            debtRepository.save(debt);
        }
    }

    public PaymentDto toDto(Payment p) {
        return new PaymentDto(
                p.getId(),
                p.getDebt().getId(),
                p.getAmount(),
                p.getCurrency(),
                p.getExchangeRate(),
                p.getPaidAt(),
                p.getDescription(),
                p.getRecordedBy() != null ? p.getRecordedBy().getId() : null,
                p.getCreatedAt(),
                attachmentRepository.existsByPaymentId(p.getId()),
                p.getAccount() != null ? p.getAccount().getId() : null,
                p.getAccount() != null ? p.getAccount().getName() : null
        );
    }
}
