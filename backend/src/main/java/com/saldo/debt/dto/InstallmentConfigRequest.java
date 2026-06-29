package com.saldo.debt.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.List;

@Schema(description = "Installment configuration for creating a debt with installments")
public record InstallmentConfigRequest(
        @Schema(description = "Whether installment mode is enabled")
        boolean enabled,

        @Schema(description = "Date mode: MANUAL or AUTO", example = "AUTO")
        String dateMode,

        @NotNull @Min(1)
        @Schema(description = "Total number of installments", example = "1")
        Integer totalInstallments,

        @Schema(description = "First closing date (for AUTO mode)")
        LocalDate firstClosingDate,
        @Schema(description = "First due date (for AUTO mode)")
        LocalDate firstDueDate,

        @Valid
        @Schema(description = "Manual installment items (for MANUAL mode)")
        List<InstallmentItemRequest> items,

        @Schema(description = "ID of the credit card associated with this installment plan")
        Long cardId
) {}
