package com.saldo.planning.dto;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record SavingsGoalRequest(
        @NotBlank(message = "Escribí para qué es")
        @Size(max = 100, message = "El nombre es demasiado largo")
        String name,

        @NotNull(message = "Escribí cuánto necesitás")
        @Positive(message = "El monto tiene que ser mayor a cero")
        @Digits(integer = 12, fraction = 2, message = "El monto admite hasta dos decimales")
        BigDecimal target
) {}
