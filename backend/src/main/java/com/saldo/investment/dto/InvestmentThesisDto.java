package com.saldo.investment.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Schema(description = "Investment Thesis details")
public record InvestmentThesisDto(
        UUID id,
        UUID sectorId,
        String sectorName,
        String title,
        String assetType,
        String currency,
        BigDecimal expectedReturnRate,
        String returnRateType,
        String riskLevel,
        String liquidityHorizon,
        String currencyHedge,
        String thesisSummary,
        String pros,
        String risksAndCons,
        String status,
        Integer recommendedMinHorizonMonths,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {}
