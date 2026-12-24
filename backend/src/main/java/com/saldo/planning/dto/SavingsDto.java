package com.saldo.planning.dto;

import com.saldo.account.dto.AccountDto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record SavingsDto(
        String currency,
        BigDecimal percent,
        BigDecimal setAside,
        List<AccountDto> accounts,
        BigDecimal total,
        BigDecimal investPercent,
        BigDecimal forInvesting,
        List<Goal> goals,
        List<Entry> entries
) {
    public record Goal(UUID id, String name, BigDecimal target, BigDecimal saved) {}

    public record Entry(UUID id, LocalDate date, BigDecimal amount, String note) {}
}
