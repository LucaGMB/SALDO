package com.saldo.expense.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record RecurringExpenseDto(
        UUID id,
        String description,
        BigDecimal amount,
        String currency,
        int dayOfMonth,
        LocalDate nextDue,
        UUID categoryId,
        String categoryName,
        UUID accountId,
        Long cardId,
        String methodName
) {}
