package com.saldo.card.dto;

import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record UpdateCardRequest(
        @Size(max = 100)
        String name,

        LocalDate currentClosingDate,
        LocalDate currentDueDate
) {}
