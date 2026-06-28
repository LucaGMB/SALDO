package com.saldo.debt.dto;

import com.saldo.debt.model.DebtStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

public record ContactDebtItemDto(
        UUID id,
        String description,
        BigDecimal originalAmount,
        String originalCurrency,
        String settlementCurrency,
        DebtStatus status,
        LocalDate dueDate,
        LocalDate closingDate,
        UUID creditorUserId,
        UUID creditorContactId,
        UUID debtorUserId,
        UUID debtorContactId,
        BigDecimal remainingBalance,
        Integer installmentCount,
        boolean archived,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        String creditorName,
        String debtorName
) {}
