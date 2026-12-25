package com.saldo.expense.dto;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/** Exactly one of accountId and cardId. */
public record RecurringExpenseRequest(
        @NotBlank(message = "Escribí en qué es el gasto")
        @Size(max = 255, message = "La descripción es demasiado larga")
        String description,

        @NotNull(message = "Escribí cuánto es")
        @Positive(message = "El monto tiene que ser mayor a cero")
        @Digits(integer = 12, fraction = 2, message = "El monto admite hasta dos decimales")
        BigDecimal amount,

        @NotNull(message = "Elegí cuándo vence")
        LocalDate nextDue,

        UUID categoryId,
        UUID accountId,
        Long cardId
) {}
