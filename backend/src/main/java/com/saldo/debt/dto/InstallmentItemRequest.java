package com.saldo.debt.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDate;

public record InstallmentItemRequest(
        @NotNull Integer number,
        @NotNull @DecimalMin("0.01") BigDecimal amount,
        @NotNull LocalDate closingDate,
        @NotNull LocalDate dueDate
) {}
