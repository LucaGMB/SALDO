package com.saldo.movement.dto;

import com.saldo.movement.model.MovementType;
import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Schema(description = "Payload to update an existing movement")
public record UpdateMovementRequest(
        MovementType type,
        @Positive(message = "El monto debe ser positivo")
        BigDecimal amount,
        String currency,
        UUID accountId,
        UUID destinationAccountId,
        UUID categoryId,
        Long cardId,
        LocalDate date,
        String description,
        String notes,
        BigDecimal exchangeRate,
        Boolean salary
) {}
