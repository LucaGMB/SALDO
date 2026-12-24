package com.saldo.planning.dto;

import com.saldo.account.dto.AccountDto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Everything the home screen shows. Totals are in {@code currency}; other currencies are listed but never added. */
public record SummaryDto(
        String currency,
        LocalDate today,
        LocalDate periodStart,
        LocalDate payday,
        boolean salaryLate,
        List<AccountDto> accounts,
        BigDecimal available,
        List<Due> due,
        BigDecimal dueTotal,
        Savings savings,
        BigDecimal free,
        List<Due> nextDue,
        BigDecimal nextDueTotal,
        BigDecimal spentThisMonth,
        List<Slice> spentByCategory,
        List<Slice> spentByMethod,
        List<Slice> spentInOtherCurrencies,
        List<Balance> owedToMe,
        BigDecimal owedToMeTotal,
        List<Balance> iOwe,
        BigDecimal iOweTotal,
        List<ActivityDto> recent
) {
    public enum DueKind { CARD, RECURRING, DEBT }

    /** A null date means it has no due date, so it is subtracted from today. */
    public record Due(DueKind kind, String id, String name, LocalDate date, BigDecimal amount, String currency) {}

    /** total = before + fromIncome + adjustments - moved, never below zero. */
    public record Savings(BigDecimal percent, List<Income> incomes, BigDecimal fromIncome, BigDecimal before,
                          BigDecimal adjustments, BigDecimal moved, BigDecimal total) {}

    public record Income(UUID id, String name, LocalDate date, BigDecimal amount, BigDecimal saved) {}

    public record Slice(String name, BigDecimal amount) {}

    public record Balance(UUID debtId, UUID expenseId, UUID contactId, String name, String description, LocalDate dueDate,
                          BigDecimal original, BigDecimal pending, String currency) {}
}
