package com.saldo.debt.dto;

import com.saldo.debt.model.AccrualFrequency;
import com.saldo.debt.model.InterestType;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;

import java.math.BigDecimal;
import java.time.LocalDate;

public record InterestConfigDto(
        Boolean interestEnabled,

        @DecimalMin(value = "0.0", message = "La tasa de interés no puede ser negativa")
        @DecimalMax(value = "100.0", message = "La tasa de interés no puede superar el 100%")
        BigDecimal rate,

        InterestType interestType,
        AccrualFrequency accrualFrequency,
        LocalDate startDate
) {}
