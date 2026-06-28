package com.saldo.debt.dto;

import com.saldo.debt.model.DebtStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

public record DebtSummaryDto(
        UUID id,
        UUID creatorId,
        UUID creditorUserId,
        UUID creditorContactId,
        UUID debtorUserId,
        UUID debtorContactId,
        String description,
        BigDecimal originalAmount,
        String originalCurrency,
        String settlementCurrency,
        LocalDate closingDate,
        LocalDate dueDate,
        DebtStatus status,
        Integer installmentNumber,
        UUID parentDebtId,
        Integer installmentCount,
        boolean archived,
        boolean recurringEnabled,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        String creditorName,
        String debtorName
) {}
