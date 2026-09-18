package com.saldo.debt.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;
import java.util.UUID;

@Schema(description = "Request payload for bulk-paying multiple debts")
public record BulkPayRequest(
        @NotEmpty
        @Schema(description = "List of debt IDs to mark as paid")
        List<UUID> debtIds,

        @Schema(description = "Optional account ID to debit payments from")
        UUID accountId
) {
    public BulkPayRequest(List<UUID> debtIds) {
        this(debtIds, null);
    }
}
