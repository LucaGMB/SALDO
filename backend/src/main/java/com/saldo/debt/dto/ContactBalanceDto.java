package com.saldo.debt.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record ContactBalanceDto(
        UUID contactId,
        String contactName,
        String currency,
        BigDecimal activeOwedToMe,
        BigDecimal activeIOwe,
        BigDecimal futureOwedToMe,
        BigDecimal futureIOwe
) {}
