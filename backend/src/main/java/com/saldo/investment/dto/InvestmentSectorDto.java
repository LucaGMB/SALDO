package com.saldo.investment.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.util.UUID;

@Schema(description = "Investment Sector / Asset Class")
public record InvestmentSectorDto(
        UUID id,
        String name,
        String description,
        BigDecimal targetAllocationPct,
        BigDecimal actualAllocationPct,
        BigDecimal totalValueUsd,
        BigDecimal totalValueArs,
        String color,
        int holdingsCount
) {}
