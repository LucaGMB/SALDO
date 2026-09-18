package com.saldo.migration.dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Summary of imported data")
public record MigrationSummaryDto(
        @Schema(description = "Number of contacts imported or matched")
        int contactsImported,

        @Schema(description = "Number of cards imported or matched")
        int cardsImported,

        @Schema(description = "Number of accounts imported")
        int accountsImported,

        @Schema(description = "Number of debts imported")
        int debtsImported,

        @Schema(description = "Number of payments imported")
        int paymentsImported,

        @Schema(description = "Status message")
        String message
) {}
