package com.saldo.expense.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Everything unpaid on a card that is due on the same date. */
public record StatementDto(
        Long cardId,
        String cardName,
        String currency,
        LocalDate dueDate,
        BigDecimal total,
        List<Item> items
) {
    public record Item(UUID expenseId, String description, int number, int count, BigDecimal amount) {}
}
