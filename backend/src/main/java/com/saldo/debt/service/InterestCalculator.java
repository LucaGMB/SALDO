package com.saldo.debt.service;

import com.saldo.debt.model.AccrualFrequency;
import com.saldo.debt.model.InterestConfig;
import com.saldo.debt.model.InterestType;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

@Component
public class InterestCalculator {

    private static final MathContext MC = MathContext.DECIMAL64;
    private static final BigDecimal ONE = BigDecimal.ONE;
    private static final BigDecimal ONE_HUNDRED = new BigDecimal("100");
    private static final BigDecimal DAYS_IN_YEAR = new BigDecimal("365");

    public BigDecimal calculate(InterestConfig config, BigDecimal principal, LocalDate to) {
        if (config == null || !Boolean.TRUE.equals(config.getInterestEnabled())) {
            return BigDecimal.ZERO;
        }
        if (config.getRate() == null || config.getRate().compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO;
        }

        LocalDate from = config.getStartDate() != null ? config.getStartDate() : LocalDate.now();
        long days = ChronoUnit.DAYS.between(from, to);
        if (days <= 0) return BigDecimal.ZERO;

        BigDecimal t = BigDecimal.valueOf(days).divide(DAYS_IN_YEAR, MC);
        BigDecimal r = config.getRate().divide(ONE_HUNDRED, MC);

        BigDecimal interest;
        if (config.getInterestType() == InterestType.COMPOUND) {
            int n = periodsPerYear(config.getAccrualFrequency());
            BigDecimal nBD = BigDecimal.valueOf(n);
            BigDecimal base = ONE.add(r.divide(nBD, MC));
            BigDecimal exponent = nBD.multiply(t, MC);
            BigDecimal factor = pow(base, exponent);
            interest = principal.multiply(factor.subtract(ONE, MC), MC);
        } else {
            interest = principal.multiply(r, MC).multiply(t, MC);
        }

        return interest.setScale(4, RoundingMode.HALF_UP);
    }

    private BigDecimal pow(BigDecimal base, BigDecimal exponent) {
        try {
            return base.pow(exponent.intValueExact(), MC);
        } catch (ArithmeticException e) {
            return BigDecimal.valueOf(
                Math.pow(base.doubleValue(), exponent.doubleValue())
            );
        }
    }

    private int periodsPerYear(AccrualFrequency frequency) {
        if (frequency == null) return 12;
        return switch (frequency) {
            case DAILY -> 365;
            case MONTHLY -> 12;
            case YEARLY -> 1;
        };
    }
}
