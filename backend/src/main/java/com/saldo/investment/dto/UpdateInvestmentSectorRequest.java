package com.saldo.investment.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

@Schema(description = "Request to update an investment sector")
public record UpdateInvestmentSectorRequest(
        @NotBlank(message = "El nombre del sector es obligatorio")
        String name,

        String description,

        @NotNull(message = "El porcentaje objetivo de asignación es obligatorio")
        BigDecimal targetAllocationPct,

        String color
) {}
