package com.saldo.card.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

public record CardDto(
        Long id,
        String name,
        String lastFourDigits,
        BigDecimal limitAmount,
        String currency,
        Integer closingDay,
        Integer dueDay,
        String color,
        LocalDate currentClosingDate,
        LocalDate currentDueDate,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {
    public CardDto(Long id, String name, LocalDate currentClosingDate, LocalDate currentDueDate, OffsetDateTime createdAt, OffsetDateTime updatedAt) {
        this(id, name, null, null, "ARS", null, null, null, currentClosingDate, currentDueDate, createdAt, updatedAt);
    }
}
