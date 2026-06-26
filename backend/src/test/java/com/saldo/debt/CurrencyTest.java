package com.saldo.debt;

import com.saldo.currency.Currency;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class CurrencyTest {

    @Test
    void validCodes() {
        assertThat(Currency.isValid("ARS")).isTrue();
        assertThat(Currency.isValid("USD")).isTrue();
        assertThat(Currency.isValid("EUR")).isTrue();
        assertThat(Currency.isValid("BRL")).isTrue();
        assertThat(Currency.isValid("UYU")).isTrue();
        assertThat(Currency.isValid("USDT")).isTrue();
    }

    @Test
    void caseInsensitive() {
        assertThat(Currency.isValid("ars")).isTrue();
        assertThat(Currency.isValid("Usd")).isTrue();
    }

    @Test
    void invalidCodes() {
        assertThat(Currency.isValid("XYZ")).isFalse();
        assertThat(Currency.isValid(null)).isFalse();
        assertThat(Currency.isValid("")).isFalse();
    }
}
