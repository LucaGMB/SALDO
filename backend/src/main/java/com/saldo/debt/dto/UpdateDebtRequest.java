package com.saldo.debt.dto;

import com.saldo.debt.model.DebtStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Size;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;

import java.math.BigDecimal;
import java.time.LocalDate;

public record UpdateDebtRequest(
        @Size(max = 500)
        String description,

        @DecimalMin(value = "0.0", inclusive = false, message = "El tipo de cambio estimado debe ser positivo")
        BigDecimal estimatedExchangeRate,

        @DecimalMin(value = "0.0", inclusive = false, message = "El tipo de cambio manual debe ser positivo")
        BigDecimal manualExchangeRate,

        LocalDate closingDate,

        LocalDate dueDate,

        @DecimalMin(value = "0.01") BigDecimal originalAmount,

        @Min(1) Integer totalInstallments,

        DebtStatus status,

        @Valid
        InterestConfigDto interestConfig,

        @Valid
        RecurringConfigDto recurringConfig
) {}
