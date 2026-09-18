package com.saldo.movement.dto;

import com.saldo.movement.model.MovementType;
import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

@Schema(description = "Movement/transaction details")
public record MovementDto(
        UUID id,
        MovementType type,
        BigDecimal amount,
        String currency,
        UUID accountId,
        String accountName,
        UUID destinationAccountId,
        String destinationAccountName,
        UUID categoryId,
        String categoryName,
        String categoryIcon,
        String categoryColor,
        Long cardId,
        String cardName,
        LocalDate date,
        String description,
        String notes,
        Integer installmentCount,
        Integer installmentNumber,
        BigDecimal exchangeRate,
        UUID debtId,
        OffsetDateTime createdAt
) {}
