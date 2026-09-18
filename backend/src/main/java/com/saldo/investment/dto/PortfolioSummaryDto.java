package com.saldo.investment.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.util.List;

@Schema(description = "Overall Portfolio Summary")
public record PortfolioSummaryDto(
        BigDecimal totalValueUsd,
        BigDecimal totalValueArs,
        BigDecimal totalCostUsd,
        BigDecimal totalCostArs,
        BigDecimal unrealizedPnlUsd,
        BigDecimal unrealizedPnlArs,
        BigDecimal unrealizedPnlPct,
        List<InvestmentSectorDto> sectors,
        List<PortfolioHoldingDto> holdings
) {}
