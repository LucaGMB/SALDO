package com.saldo.debt.dto;

import com.saldo.debt.model.DebtStatus;
import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Schema(description = "Summary of a single installment within a debt")
public record InstallmentSummaryDto(
        @Schema(description = "Installment ID") UUID id,
        @Schema(description = "Installment number") int number,
        @Schema(description = "Installment amount") BigDecimal amount,
        @Schema(description = "Installment currency") String currency,
        @Schema(description = "Closing date") LocalDate closingDate,
        @Schema(description = "Due date") LocalDate dueDate,
        @Schema(description = "Installment status") DebtStatus status,
        @Schema(description = "Total amount paid toward this installment") BigDecimal amountPaid
) {}
