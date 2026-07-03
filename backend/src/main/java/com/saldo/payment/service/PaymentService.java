package com.saldo.payment.service;

import com.saldo.attachment.repository.AttachmentRepository;
import com.saldo.audit.service.AuditService;
import com.saldo.common.SecurityUtils;
import com.saldo.common.dto.PageResponse;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.currency.Currency;
import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.repository.DebtRepository;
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

        Payment payment = Payment.builder()
                .debt(debt)
                .amount(req.amount())
                .currency(req.currency().toUpperCase())
                .exchangeRate(req.exchangeRate())
                .paidAt(req.paidAt())
                .description(req.description())
                .recordedBy(user)
                .build();

        Payment saved = paymentRepository.save(payment);
        auditService.log(user, "PAYMENT", saved.getId(), "amount",
                null, req.amount().toPlainString(), "CREATE");

        updateDebtStatus(debt);

        return toDto(saved);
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

    private void updateDebtStatus(Debt debt) {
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
                attachmentRepository.existsByPaymentId(p.getId())
        );
    }
}
