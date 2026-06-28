package com.saldo.debt.dto;

import com.saldo.debt.model.RecurringFrequency;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Min;

import java.time.LocalDate;

@Schema(description = "Recurring configuration for a debt")
public record RecurringConfigDto(
        @Schema(description = "Whether recurring is enabled")
        Boolean recurringEnabled,
        @Schema(description = "Recurring frequency (WEEKLY, MONTHLY, YEARLY)")
        RecurringFrequency frequency,

        @Min(value = 1, message = "El intervalo de recurrencia debe ser mayor a cero")
        @Schema(description = "Interval between recurrences", example = "1")
        Integer intervalValue,

        @Schema(description = "Start date for recurring")
        LocalDate startDate,
        @Schema(description = "End date for recurring (optional)")
        LocalDate endDate
) {}
