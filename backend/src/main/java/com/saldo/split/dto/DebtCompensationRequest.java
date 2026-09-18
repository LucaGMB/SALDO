package com.saldo.split.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.UUID;

@Schema(description = "Request to compensate/offset two debts reciprocally")
public record DebtCompensationRequest(
        @NotNull(message = "El ID de la primera deuda es obligatorio")
        @Schema(description = "First debt ID")
        UUID debtId1,

        @NotNull(message = "El ID de la segunda deuda es obligatorio")
        @Schema(description = "Second debt ID")
        UUID debtId2,

        @NotNull(message = "El monto a compensar es obligatorio")
        @DecimalMin(value = "0.01", message = "El monto debe ser mayor a cero")
        @Schema(description = "Amount to compensate between debts", example = "5000.00")
        BigDecimal amount
) {}
