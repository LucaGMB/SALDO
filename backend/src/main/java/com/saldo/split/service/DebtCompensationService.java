package com.saldo.split.service;

import com.saldo.audit.service.AuditService;
import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.debt.model.Debt;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.payment.model.Payment;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.payment.service.BalanceCalculator;
import com.saldo.payment.service.PaymentService;
import com.saldo.split.dto.*;
import com.saldo.user.model.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class DebtCompensationService {

    private final DebtRepository debtRepository;
    private final PaymentRepository paymentRepository;
    private final PaymentService paymentService;
    private final BalanceCalculator balanceCalculator;
    private final AuditService auditService;
    private final SecurityUtils securityUtils;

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

        paymentService.updateDebtStatus(debt1);
        paymentService.updateDebtStatus(debt2);

        auditService.log(user, "COMPENSATION", debt1.getId(), "amount", null, req.amount().toPlainString(), "COMPENSATE");
        auditService.log(user, "COMPENSATION", debt2.getId(), "amount", null, req.amount().toPlainString(), "COMPENSATE");

        return new DebtCompensationResultDto(
                pay1.getId(),
                pay2.getId(),
                req.amount(),
                "Deudas compensadas exitosamente por " + req.amount() + " " + debt1.getOriginalCurrency()
        );
    }
}
