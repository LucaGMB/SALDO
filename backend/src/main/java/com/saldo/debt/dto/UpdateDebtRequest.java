package com.saldo.debt.dto;

import com.saldo.debt.model.DebtStatus;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Size;

import jakarta.validation.constraints.Min;

import java.math.BigDecimal;
import java.time.LocalDate;

@Schema(description = "Request payload for updating an existing debt (partial update)")
public record UpdateDebtRequest(
        @Size(max = 500)
        @Schema(description = "Debt description", maxLength = 500)
        String description,

        @Size(max = 10)
        @Schema(description = "Settlement currency code (moneda de liquidación)")
        String settlementCurrency,

        @DecimalMin(value = "0.0", inclusive = false, message = "El tipo de cambio estimado debe ser positivo")
        @Schema(description = "Estimated exchange rate to settlement currency")
        BigDecimal estimatedExchangeRate,

        @DecimalMin(value = "0.0", inclusive = false, message = "El tipo de cambio manual debe ser positivo")
        @Schema(description = "Manual exchange rate override")
        BigDecimal manualExchangeRate,

        @Schema(description = "Closing date (for installment-based debts)")
        LocalDate closingDate,

        @Schema(description = "Due date")
        LocalDate dueDate,

        @DecimalMin(value = "0.01")
        @Schema(description = "Original debt amount", example = "1500.00")
        BigDecimal originalAmount,

        @Min(1)
        @Schema(description = "Total number of installments")
        Integer totalInstallments,

        @Schema(description = "New debt status (set to ARCHIVADA to archive)")
        DebtStatus status,

        @Valid
        @Schema(description = "Interest configuration (optional)")
        InterestConfigDto interestConfig,

        @Valid
        @Schema(description = "Recurring configuration (optional)")
        RecurringConfigDto recurringConfig
) {}
