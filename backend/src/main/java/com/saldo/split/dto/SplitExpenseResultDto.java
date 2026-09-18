package com.saldo.split.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;
import java.util.UUID;

@Schema(description = "Result of processing a split expense")
public record SplitExpenseResultDto(
        @Schema(description = "Movement ID created (if an account or card was affected)")
        UUID movementId,

        @Schema(description = "List of created debt IDs")
        List<UUID> createdDebtIds,

        @Schema(description = "Human-readable summary of actions taken")
        String summary
) {}
