package com.saldo.payment;

import com.saldo.debt.model.Debt;
import com.saldo.payment.model.Payment;
import com.saldo.payment.service.BalanceCalculator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class BalanceCalculatorTest {

    private BalanceCalculator calculator;

    @BeforeEach
    void setUp() {
        calculator = new BalanceCalculator();
    }

    private Debt debtOf(BigDecimal amount, String currency) {
        Debt debt = mock(Debt.class);
        when(debt.getOriginalAmount()).thenReturn(amount);
        when(debt.getOriginalCurrency()).thenReturn(currency);
        return debt;
    }

    private Payment paymentOf(BigDecimal amount, String currency, BigDecimal rate) {
        Payment payment = mock(Payment.class);
        when(payment.getAmount()).thenReturn(amount);
        when(payment.getCurrency()).thenReturn(currency);
        when(payment.getExchangeRate()).thenReturn(rate);
        when(payment.getPaidAt()).thenReturn(LocalDate.now());
        return payment;
    }

    @Test
    void noPayments_balanceEqualsOriginal() {
        Debt debt = debtOf(BigDecimal.valueOf(1000), "ARS");

        BigDecimal result = calculator.calculate(debt, List.of());
        assertThat(result).isEqualByComparingTo(BigDecimal.valueOf(1000));
    }

    @Test
    void fullPaymentSameCurrency() {
        Debt debt = debtOf(BigDecimal.valueOf(1000), "ARS");
        Payment payment = paymentOf(BigDecimal.valueOf(1000), "ARS", null);

        BigDecimal result = calculator.calculate(debt, List.of(payment));
        assertThat(result).isEqualByComparingTo(BigDecimal.ZERO);
    }

    @Test
    void partialPaymentSameCurrency() {
        Debt debt = debtOf(BigDecimal.valueOf(1000), "ARS");
        Payment payment = paymentOf(BigDecimal.valueOf(400), "ARS", null);

        BigDecimal result = calculator.calculate(debt, List.of(payment));
        assertThat(result).isEqualByComparingTo(BigDecimal.valueOf(600));
    }

    @Test
    void paymentDifferentCurrency_appliesExchangeRate() {
        Debt debt = debtOf(BigDecimal.valueOf(1000), "ARS");
        // 10 USD at rate 950 ARS/USD = 9500 ARS
        Payment payment = paymentOf(BigDecimal.valueOf(10), "USD", BigDecimal.valueOf(950));

        BigDecimal result = calculator.calculate(debt, List.of(payment));
        // balance = 1000 - 9500 = -8500
        assertThat(result).isEqualByComparingTo(BigDecimal.valueOf(-8500));
    }

    @Test
    void multiplePayments() {
        Debt debt = debtOf(BigDecimal.valueOf(1000), "ARS");
        Payment p1 = paymentOf(BigDecimal.valueOf(300), "ARS", null);
        Payment p2 = paymentOf(BigDecimal.valueOf(200), "ARS", null);

        BigDecimal result = calculator.calculate(debt, List.of(p1, p2));
        assertThat(result).isEqualByComparingTo(BigDecimal.valueOf(500));
    }
}
