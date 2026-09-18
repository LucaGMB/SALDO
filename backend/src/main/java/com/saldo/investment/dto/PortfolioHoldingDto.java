package com.saldo.investment.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Schema(description = "Portfolio Holding details")
public record PortfolioHoldingDto(
        UUID id,
        UUID sectorId,
        String sectorName,
        UUID thesisId,
        String thesisTitle,
        UUID accountId,
        String accountName,
        String ticker,
        String name,
        String assetType,
        String currency,
        BigDecimal quantity,
        BigDecimal averageBuyPrice,
        BigDecimal currentPrice,
        BigDecimal totalCost,
        BigDecimal currentValue,
        BigDecimal unrealizedPnlAmount,
        BigDecimal unrealizedPnlPct,
        String notes,
        OffsetDateTime lastPriceUpdatedAt,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {}
