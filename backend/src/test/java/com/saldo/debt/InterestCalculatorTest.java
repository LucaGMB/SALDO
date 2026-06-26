package com.saldo.debt;

import com.saldo.debt.model.AccrualFrequency;
import com.saldo.debt.model.InterestConfig;
import com.saldo.debt.model.InterestType;
import com.saldo.debt.service.InterestCalculator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;
import static org.assertj.core.data.Offset.offset;

class InterestCalculatorTest {

    private InterestCalculator calculator;

    @BeforeEach
    void setUp() {
        calculator = new InterestCalculator();
    }

    @Test
    void returnsZeroWhenInterestDisabled() {
        InterestConfig config = InterestConfig.builder()
                .interestEnabled(false)
                .rate(BigDecimal.TEN)
                .build();

        BigDecimal result = calculator.calculate(config, BigDecimal.valueOf(1000), LocalDate.now());
        assertThat(result).isEqualByComparingTo(BigDecimal.ZERO);
    }

    @Test
    void returnsZeroWhenConfigIsNull() {
        BigDecimal result = calculator.calculate(null, BigDecimal.valueOf(1000), LocalDate.now());
        assertThat(result).isEqualByComparingTo(BigDecimal.ZERO);
    }

    @Test
    void simpleInterest_oneYear_10percent() {
        LocalDate start = LocalDate.of(2025, 1, 1);
        LocalDate end = LocalDate.of(2026, 1, 1);

        InterestConfig config = InterestConfig.builder()
                .interestEnabled(true)
                .rate(BigDecimal.TEN)
                .interestType(InterestType.SIMPLE)
                .accrualFrequency(AccrualFrequency.YEARLY)
                .startDate(start)
                .build();

        BigDecimal result = calculator.calculate(config, BigDecimal.valueOf(1000), end);

        // 1000 * 0.10 * (365/365) ~= 100
        assertThat(result.doubleValue()).isCloseTo(100.0, offset(0.5));
    }

    @Test
    void compoundInterest_oneYear_12percentMonthly() {
        LocalDate start = LocalDate.of(2025, 1, 1);
        LocalDate end = LocalDate.of(2026, 1, 1);

        InterestConfig config = InterestConfig.builder()
                .interestEnabled(true)
                .rate(BigDecimal.valueOf(12))
                .interestType(InterestType.COMPOUND)
                .accrualFrequency(AccrualFrequency.MONTHLY)
                .startDate(start)
                .build();

        BigDecimal result = calculator.calculate(config, BigDecimal.valueOf(1000), end);

        // 1000 * ((1 + 0.12/12)^12 - 1) ~= 126.83
        assertThat(result.doubleValue()).isCloseTo(126.83, offset(1.0));
    }

    @Test
    void returnsZeroForFutureStartDate() {
        InterestConfig config = InterestConfig.builder()
                .interestEnabled(true)
                .rate(BigDecimal.TEN)
                .interestType(InterestType.SIMPLE)
                .startDate(LocalDate.now().plusDays(10))
                .build();

        BigDecimal result = calculator.calculate(config, BigDecimal.valueOf(1000), LocalDate.now());
        assertThat(result).isEqualByComparingTo(BigDecimal.ZERO);
    }
}
