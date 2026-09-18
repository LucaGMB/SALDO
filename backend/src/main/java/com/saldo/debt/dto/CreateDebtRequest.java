package com.saldo.debt.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Schema(description = "Request payload for creating a new debt")
public record CreateDebtRequest(
        @Size(max = 500, message = "La descripción no puede superar los 500 caracteres")
        @Schema(description = "Debt description", maxLength = 500)
        String description,

        @NotNull(message = "El monto original es obligatorio")
        @DecimalMin(value = "0.01", message = "El monto debe ser mayor a cero")
        @Schema(description = "Original debt amount", example = "1500.00")
        BigDecimal originalAmount,

        @NotBlank(message = "La moneda original es obligatoria")
        @Size(min = 2, max = 10)
        @Schema(description = "Original currency code (ISO 4217)", example = "USD")
        String originalCurrency,

        @Size(min = 2, max = 10)
        @Schema(description = "Settlement currency code (ISO 4217)", example = "ARS")
        String settlementCurrency,

        @DecimalMin(value = "0.0", inclusive = false, message = "El tipo de cambio estimado debe ser positivo")
        @Schema(description = "Estimated exchange rate to settlement currency")
        BigDecimal estimatedExchangeRate,

        @DecimalMin(value = "0.0", inclusive = false, message = "El tipo de cambio manual debe ser positivo")
        @Schema(description = "Manual exchange rate override")
        BigDecimal manualExchangeRate,

        @Schema(description = "Due date for the debt")
        LocalDate dueDate,

        @Schema(description = "ID of the user who is the creditor")
        UUID creditorUserId,
        @Schema(description = "ID of the contact who is the creditor")
        UUID creditorContactId,
        @Schema(description = "ID of the user who is the debtor")
        UUID debtorUserId,
        @Schema(description = "ID of the contact who is the debtor")
        UUID debtorContactId,

        @Schema(description = "Interest configuration (optional)")
        InterestConfigDto interestConfig,

        @Schema(description = "Recurring configuration (optional)")
        RecurringConfigDto recurringConfig,

        @Schema(description = "Installment configuration (optional)")
        InstallmentConfigRequest installmentConfig,

        @Schema(description = "Account linked to this loan/debt (optional)")
        UUID accountId
) {
    public CreateDebtRequest(String description, BigDecimal originalAmount, String originalCurrency,
                             String settlementCurrency, BigDecimal estimatedExchangeRate, BigDecimal manualExchangeRate,
                             LocalDate dueDate, UUID creditorUserId, UUID creditorContactId,
                             UUID debtorUserId, UUID debtorContactId,
                             InterestConfigDto interestConfig, RecurringConfigDto recurringConfig,
                             InstallmentConfigRequest installmentConfig) {
        this(description, originalAmount, originalCurrency, settlementCurrency, estimatedExchangeRate, manualExchangeRate,
             dueDate, creditorUserId, creditorContactId, debtorUserId, debtorContactId,
             interestConfig, recurringConfig, installmentConfig, null);
    }
}
