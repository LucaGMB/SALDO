package com.saldo.card.dto;

import java.time.LocalDate;
import java.time.OffsetDateTime;

public record CardDto(
        Long id,
        String name,
        LocalDate currentClosingDate,
        LocalDate currentDueDate,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {}
