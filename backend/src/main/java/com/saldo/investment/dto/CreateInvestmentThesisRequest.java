package com.saldo.investment.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.UUID;

@Schema(description = "Request to create an investment thesis")
public record CreateInvestmentThesisRequest(
        UUID sectorId,

        @NotBlank(message = "El título de la tesis es obligatorio")
        String title,

        @NotBlank(message = "El tipo de activo es obligatorio")
        String assetType,

        @NotBlank(message = "La moneda es obligatoria")
        String currency,

        BigDecimal expectedReturnRate,

        String returnRateType,

        @NotBlank(message = "El nivel de riesgo es obligatorio")
        String riskLevel,

        @NotBlank(message = "El horizonte de liquidez es obligatorio")
        String liquidityHorizon,

        String currencyHedge,

        @NotBlank(message = "El análisis o justificación es obligatorio")
        String thesisSummary,

        String pros,

        String risksAndCons,

        String status,

        Integer recommendedMinHorizonMonths
) {}
