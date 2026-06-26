package com.saldo.debt.dto;

import com.saldo.debt.model.RecurringFrequency;
import jakarta.validation.constraints.Min;

import java.time.LocalDate;

public record RecurringConfigDto(
        Boolean recurringEnabled,
        RecurringFrequency frequency,

        @Min(value = 1, message = "El intervalo de recurrencia debe ser mayor a cero")
        Integer intervalValue,

        LocalDate startDate,
        LocalDate endDate
) {}
