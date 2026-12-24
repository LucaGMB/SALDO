package com.saldo.planning.dto;

import com.saldo.expense.dto.ExpenseDto;

import java.math.BigDecimal;

/** What would change if the expense were saved. */
public record ExpensePreviewDto(
        ExpenseDto expense,
        BigDecimal freeBefore,
        BigDecimal freeAfter,
        BigDecimal nextDueAfter
) {}
