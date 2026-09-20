package com.saldo.dashboard.dto;

import java.math.BigDecimal;

public record DashboardSummaryDto(
        BigDecimal totalNetWorthUsd,
        BigDecimal totalNetWorthArs,
        BigDecimal accountsTotalUsd,
        BigDecimal investmentsTotalUsd,
        BigDecimal owedToMeUsd,
        BigDecimal iOweUsd,
        BigDecimal mepRate,
        long pendingInvitationsCount,
        long overdueDebtsCount
) {}
