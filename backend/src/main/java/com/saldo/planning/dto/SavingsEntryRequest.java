package com.saldo.planning.dto;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Positive sets more money aside, negative uses it. */
public record SavingsEntryRequest(
        @NotNull(message = "Escribí cuánto")
        @Digits(integer = 12, fraction = 2, message = "El monto admite hasta dos decimales")
        BigDecimal amount,

        @NotNull(message = "Elegí la fecha")
        LocalDate date,

        @Size(max = 255, message = "La nota es demasiado larga")
        String note
) {}
