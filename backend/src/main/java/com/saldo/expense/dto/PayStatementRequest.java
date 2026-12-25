package com.saldo.expense.dto;

import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.UUID;

public record PayStatementRequest(
        @NotNull(message = "Elegí de qué cuenta sale") UUID accountId,
        @NotNull(message = "Falta el vencimiento del resumen") LocalDate dueDate,
        @NotNull(message = "Elegí la fecha") LocalDate date
) {}
