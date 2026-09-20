package com.saldo.account.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record AccountReconciliationDto(
        UUID accountId,
        String accountName,
        String currency,
        BigDecimal storedBalance,
        BigDecimal computedBalance,
        BigDecimal difference,
        boolean inSync
) {}
