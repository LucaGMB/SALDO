package com.saldo.planning.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

/** One thing that happened, whether or not it moved money today. */
public record ActivityDto(
        Kind kind,
        UUID id,
        LocalDate date,
        String description,
        BigDecimal amount,
        String currency,
        boolean incoming,
        BigDecimal myShare,
        String methodName,
        UUID accountId,
        UUID destinationAccountId,
        String destinationName,
        UUID categoryId,
        String categoryName,
        int installmentCount,
        String paidByName,
        boolean salary,
        UUID debtId,
        UUID paymentId,
        String notes,
        BigDecimal exchangeRate,
        OffsetDateTime createdAt
) {
    /** EXPENSE ids are expenses; every other id is a movement. OLD_EXPENSE is a plain movement from before expenses existed. */
    public enum Kind { EXPENSE, OLD_EXPENSE, INCOME, TRANSFER, CARD_PAYMENT, DEBT }
}
