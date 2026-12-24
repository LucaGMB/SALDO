package com.saldo.expense.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Exactly one of accountId, cardId and paidByContactId says who or what paid. */
public record ExpenseRequest(
        @NotBlank(message = "Escribí en qué fue el gasto")
        @Size(max = 255, message = "La descripción es demasiado larga")
        String description,

        @NotNull(message = "Escribí cuánto fue")
        @Positive(message = "El monto tiene que ser mayor a cero")
        @Digits(integer = 12, fraction = 2, message = "El monto admite hasta dos decimales")
        BigDecimal totalAmount,

        @NotNull(message = "Elegí la fecha")
        LocalDate date,

        UUID categoryId,
        UUID accountId,
        Long cardId,
        UUID paidByContactId,

        @Min(value = 1, message = "Tiene que haber al menos una cuota")
        @Max(value = 60, message = "El máximo es 60 cuotas")
        Integer installments,

        @Min(value = 0, message = "Las cuotas pagadas no pueden ser negativas")
        Integer paidInstallments,

        LocalDate firstDueDate,

        @Valid
        List<Participant> participants,

        boolean allowDuplicate
) {
    /** Without amounts, the expense is split in equal parts between them and the user. */
    public record Participant(
            @NotNull(message = "Elegí con quién lo compartiste")
            UUID contactId,

            @PositiveOrZero(message = "Las partes no pueden ser negativas")
            @Digits(integer = 12, fraction = 2, message = "Las partes admiten hasta dos decimales")
            BigDecimal amount,

            boolean owesMe
    ) {}
}
