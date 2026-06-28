package com.saldo.debt.dto;

import com.saldo.debt.model.DebtStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record DebtDto(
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
        BigDecimal estimatedExchangeRate,
        BigDecimal manualExchangeRate,
        LocalDate closingDate,
        LocalDate dueDate,
        DebtStatus status,
        InterestConfigDto interestConfig,
        RecurringConfigDto recurringConfig,
        Integer installmentNumber,
        UUID parentDebtId,
        Integer installmentCount,
        List<InstallmentSummaryDto> installments,
        boolean archived,
        BigDecimal balance,
        BigDecimal accruedInterest,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        String creditorName,
        String debtorName
) {}
