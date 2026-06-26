package com.saldo.debt.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record CreateDebtRequest(
        @Size(max = 500, message = "La descripción no puede superar los 500 caracteres")
        String description,

        @NotNull(message = "El monto original es obligatorio")
        @DecimalMin(value = "0.01", message = "El monto debe ser mayor a cero")
        BigDecimal originalAmount,

        @NotBlank(message = "La moneda original es obligatoria")
        @Size(min = 2, max = 10)
        String originalCurrency,

        @Size(min = 2, max = 10)
        String settlementCurrency,

        @DecimalMin(value = "0.0", inclusive = false, message = "El tipo de cambio estimado debe ser positivo")
        BigDecimal estimatedExchangeRate,

        @DecimalMin(value = "0.0", inclusive = false, message = "El tipo de cambio manual debe ser positivo")
        BigDecimal manualExchangeRate,

        LocalDate dueDate,

        UUID creditorUserId,
        UUID creditorContactId,
        UUID debtorUserId,
        UUID debtorContactId,

        @Valid
        InterestConfigDto interestConfig,

        @Valid
        RecurringConfigDto recurringConfig
) {}
