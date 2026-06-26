package com.saldo.payment.service;

import com.saldo.debt.model.Debt;
import com.saldo.payment.model.Payment;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Component
public class BalanceCalculator {

    public BigDecimal calculate(Debt debt, List<Payment> payments) {
        BigDecimal totalPaid = payments.stream()
                .map(p -> convertToDebtCurrency(p, debt.getOriginalCurrency()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return debt.getOriginalAmount().subtract(totalPaid).setScale(4, RoundingMode.HALF_UP);
    }

    private BigDecimal convertToDebtCurrency(Payment payment, String debtCurrency) {
        if (payment.getCurrency().equalsIgnoreCase(debtCurrency)) {
            return payment.getAmount();
        }
        BigDecimal rate = payment.getExchangeRate();
        if (rate == null || rate.compareTo(BigDecimal.ZERO) == 0) {
            return payment.getAmount();
        }
        return payment.getAmount().multiply(rate).setScale(4, RoundingMode.HALF_UP);
    }
}
