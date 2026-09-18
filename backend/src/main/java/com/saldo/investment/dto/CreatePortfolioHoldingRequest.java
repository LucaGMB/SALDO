package com.saldo.investment.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;
import java.util.UUID;

@Schema(description = "Request to create a portfolio holding")
public record CreatePortfolioHoldingRequest(
        UUID sectorId,

        UUID thesisId,

        UUID accountId,

        @NotBlank(message = "El ticker o símbolo es obligatorio")
        String ticker,

        @NotBlank(message = "El nombre del activo es obligatorio")
        String name,

        @NotBlank(message = "El tipo de activo es obligatorio")
        String assetType,

        @NotBlank(message = "La moneda es obligatoria")
        String currency,

        @NotNull(message = "La cantidad es obligatoria")
        @Positive(message = "La cantidad debe ser mayor a 0")
        BigDecimal quantity,

        @NotNull(message = "El precio promedio de compra es obligatorio")
        @Positive(message = "El precio de compra debe ser mayor a 0")
        BigDecimal averageBuyPrice,

        @NotNull(message = "El precio actual es obligatorio")
        @Positive(message = "El precio actual debe ser mayor a 0")
        BigDecimal currentPrice,

        String notes,

        Boolean deductFromAccountBalance
) {}
