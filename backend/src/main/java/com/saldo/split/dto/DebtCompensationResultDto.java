package com.saldo.split.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.util.UUID;

@Schema(description = "Result of compensating two debts")
public record DebtCompensationResultDto(
        @Schema(description = "Payment ID created on first debt")
        UUID payment1Id,

        @Schema(description = "Payment ID created on second debt")
        UUID payment2Id,

        @Schema(description = "Compensated amount")
        BigDecimal amountCompensated,

        @Schema(description = "Result message")
        String message
) {}
