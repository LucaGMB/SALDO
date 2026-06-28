package com.saldo.debt.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.util.Map;

@Schema(description = "Aggregated debt statistics for the current user")
public record DebtStatsDto(
        @Schema(description = "Active debts: amounts owed to me by currency") Map<String, BigDecimal> activeOwedToMe,
        @Schema(description = "Active debts: amounts I owe by currency") Map<String, BigDecimal> activeIOwe,
        @Schema(description = "Future debts: amounts owed to me by currency") Map<String, BigDecimal> futureOwedToMe,
        @Schema(description = "Future debts: amounts I owe by currency") Map<String, BigDecimal> futureIOwe,
        @Schema(description = "Next month: amounts owed to me by currency") Map<String, BigDecimal> nextMonthOwedToMe,
        @Schema(description = "Next month: amounts I owe by currency") Map<String, BigDecimal> nextMonthIOwe,
        @Schema(description = "Number of active debts") int activeCount,
        @Schema(description = "Number of overdue debts") int overdueCount,
        @Schema(description = "Number of future debts") int futureCount
) {}
