package com.saldo.split.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Schema(description = "Request to create a split expense and corresponding debts")
public record SplitExpenseRequest(
        @NotBlank(message = "El título o descripción del gasto es obligatorio")
        @Schema(description = "Title or description of the expense", example = "Cena fin de año")
        String title,

        @NotNull(message = "El monto total es obligatorio")
        @DecimalMin(value = "0.01", message = "El monto total debe ser mayor a cero")
        @Schema(description = "Total amount of the bill", example = "60000.00")
        BigDecimal totalAmount,

        @NotBlank(message = "La moneda es obligatoria")
        @Schema(description = "Currency code (ARS, USD, etc.)", example = "ARS")
        String currency,

        @Schema(description = "Date the expense was made (defaults to today)")
        LocalDate date,

        @Schema(description = "Contact ID who paid the whole bill (null if current user paid)")
        UUID paidByContactId,

        @Schema(description = "Account ID used by current user to pay (e.g. Bank or Cash)")
        UUID accountId,

        @Schema(description = "Credit card ID used by current user to pay")
        Long cardId,

        @Schema(description = "Category ID for the movement")
        UUID categoryId,

        @Schema(description = "Number of installments if paid with card/cuotas", example = "3")
        Integer installments,

        @Schema(description = "First due date for installments or repayment")
        LocalDate firstDueDate,

        @NotEmpty(message = "Debe incluirse al menos un participante")
        @Valid
        @Schema(description = "List of participant shares")
        List<SplitParticipantRequest> participants
) {}
