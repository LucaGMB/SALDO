package com.saldo.movement.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.util.Map;

@Schema(description = "Aggregated monthly cashflow statistics")
public record MovementStatsDto(
        Map<String, BigDecimal> totalIncomeByCurrency,
        Map<String, BigDecimal> totalExpenseByCurrency,
        Map<String, BigDecimal> netCashFlowByCurrency,
        Map<String, BigDecimal> expensesByCategory
) {}
