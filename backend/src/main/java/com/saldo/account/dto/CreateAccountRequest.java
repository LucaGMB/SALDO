package com.saldo.account.dto;

import com.saldo.account.model.AccountType;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

@Schema(description = "Payload to create a new financial account")
public record CreateAccountRequest(
        @NotBlank(message = "El nombre de la cuenta es requerido")
        @Schema(description = "Account name", example = "Caja de Ahorro Santander")
        String name,

        @NotNull(message = "El tipo de cuenta es requerido")
        @Schema(description = "Account type", example = "BANK")
        AccountType type,

        @NotBlank(message = "La moneda es requerida")
        @Schema(description = "Account currency", example = "ARS")
        String currency,

        @Schema(description = "Initial balance", example = "50000.00")
        BigDecimal initialBalance,

        @Schema(description = "Hex color code", example = "#3B82F6")
        String color,

        @Schema(description = "Icon identifier", example = "Landmark")
        String icon,

        @Schema(description = "Whether to include this account in net worth calculation", defaultValue = "true")
        Boolean includeInNetWorth,

        Boolean savings
) {}
