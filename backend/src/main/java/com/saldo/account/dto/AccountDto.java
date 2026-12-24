package com.saldo.account.dto;

import com.saldo.account.model.AccountType;
import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Schema(description = "Account details including current balance and type")
public record AccountDto(
        UUID id,
        String name,
        AccountType type,
        String currency,
        BigDecimal initialBalance,
        BigDecimal currentBalance,
        String color,
        String icon,
        boolean includeInNetWorth,
        boolean savings,
        boolean archived,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {}
