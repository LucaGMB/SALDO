package com.saldo.debt.dto;

import com.saldo.debt.model.DebtStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record InstallmentSummaryDto(
        UUID id,
        int number,
        BigDecimal amount,
        String currency,
        LocalDate closingDate,
        LocalDate dueDate,
        DebtStatus status,
        BigDecimal amountPaid
) {}
