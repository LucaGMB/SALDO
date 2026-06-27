package com.saldo.debt.dto;

import java.math.BigDecimal;
import java.util.Map;

public record DebtStatsDto(
        Map<String, BigDecimal> activeOwedToMe,
        Map<String, BigDecimal> activeIOwe,
        Map<String, BigDecimal> futureOwedToMe,
        Map<String, BigDecimal> futureIOwe,
        int activeCount,
        int overdueCount,
        int futureCount
) {}
