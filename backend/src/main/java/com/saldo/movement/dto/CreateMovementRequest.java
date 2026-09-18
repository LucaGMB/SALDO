package com.saldo.movement.dto;

import com.saldo.movement.model.MovementType;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Schema(description = "Payload to record a new transaction/movement")
public record CreateMovementRequest(
        @NotNull(message = "El tipo de movimiento es requerido")
        MovementType type,

        @NotNull(message = "El monto es requerido")
        @Positive(message = "El monto debe ser positivo")
        BigDecimal amount,

        @NotBlank(message = "La moneda es requerida")
        String currency,

        UUID accountId, // required for EXPENSE, INCOME, TRANSFER (source)

        UUID destinationAccountId, // required for TRANSFER (target)

        UUID categoryId,

        Long cardId,

        @NotNull(message = "La fecha es requerida")
        LocalDate date,

        @NotBlank(message = "La descripción es requerida")
        String description,

        String notes,

        Integer installmentCount,

        Integer installmentNumber,

        BigDecimal exchangeRate,

        UUID debtId
) {}
