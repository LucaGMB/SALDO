package com.saldo.debt.dto;

import com.saldo.debt.model.AccrualFrequency;
import com.saldo.debt.model.InterestType;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;

import java.math.BigDecimal;
import java.time.LocalDate;

@Schema(description = "Interest configuration for a debt")
public record InterestConfigDto(
        @Schema(description = "Whether interest is enabled")
        Boolean interestEnabled,

        @DecimalMin(value = "0.0", message = "La tasa de interés no puede ser negativa")
        @DecimalMax(value = "100.0", message = "La tasa de interés no puede superar el 100%")
        @Schema(description = "Interest rate (percentage)", example = "5.0")
        BigDecimal rate,

        @Schema(description = "Type of interest (SIMPLE, COMPOUND)")
        InterestType interestType,
        @Schema(description = "Accrual frequency (DAILY, MONTHLY, YEARLY)")
        AccrualFrequency accrualFrequency,
        @Schema(description = "Start date for interest calculation")
        LocalDate startDate
) {}
