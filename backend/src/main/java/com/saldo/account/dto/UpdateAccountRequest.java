package com.saldo.account.dto;

import com.saldo.account.model.AccountType;
import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;

@Schema(description = "Payload to update an existing account")
public record UpdateAccountRequest(
        String name,
        AccountType type,
        String currency,
        BigDecimal initialBalance,
        String color,
        String icon,
        Boolean includeInNetWorth,
        Boolean savings,
        Boolean archived
) {}
