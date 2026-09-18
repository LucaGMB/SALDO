package com.saldo.market.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Schema(description = "Market Quote information")
public record MarketQuoteDto(
        String symbol,
        String name,
        String source,
        BigDecimal price,
        BigDecimal bidPrice,
        BigDecimal askPrice,
        String currency,
        BigDecimal variation24h,
        OffsetDateTime updatedAt
) {}
