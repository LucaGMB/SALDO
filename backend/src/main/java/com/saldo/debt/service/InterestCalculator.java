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

        double t = days / 365.0;
        double r = config.getRate().doubleValue() / 100.0;
        double p = principal.doubleValue();

        double interest;
        if (config.getInterestType() == InterestType.COMPOUND) {
            int n = periodsPerYear(config.getAccrualFrequency());
            interest = p * (Math.pow(1.0 + r / n, n * t) - 1.0);
        } else {
            interest = p * r * t;
        }

        if (Double.isNaN(interest) || Double.isInfinite(interest)) {
            return BigDecimal.ZERO;
        }

        return BigDecimal.valueOf(interest).setScale(4, RoundingMode.HALF_UP);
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
