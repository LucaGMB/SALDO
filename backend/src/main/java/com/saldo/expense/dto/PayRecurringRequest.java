package com.saldo.expense.dto;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

public record PayRecurringRequest(
        @NotNull(message = "Escribí cuánto fue")
        @Positive(message = "El monto tiene que ser mayor a cero")
        @Digits(integer = 12, fraction = 2, message = "El monto admite hasta dos decimales")
        BigDecimal amount,

        @NotNull(message = "Elegí la fecha")
        LocalDate date
) {}
