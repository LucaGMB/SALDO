package com.saldo.debt.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDate;

@Schema(description = "A single manual installment definition")
public record InstallmentItemRequest(
        @NotNull
        @Schema(description = "Installment number", example = "1")
        Integer number,
        @NotNull @DecimalMin("0.01")
        @Schema(description = "Installment amount", example = "500.00")
        BigDecimal amount,
        @NotNull
        @Schema(description = "Closing date")
        LocalDate closingDate,
        @NotNull
        @Schema(description = "Due date")
        LocalDate dueDate
) {}
