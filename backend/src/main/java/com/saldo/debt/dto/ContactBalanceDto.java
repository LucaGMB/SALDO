package com.saldo.debt.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.util.UUID;

@Schema(description = "Aggregated balance with a specific contact")
public record ContactBalanceDto(
        @Schema(description = "Contact ID") UUID contactId,
        @Schema(description = "Contact display name") String contactName,
        @Schema(description = "Currency code") String currency,
        @Schema(description = "Active debts: amount owed to me") BigDecimal activeOwedToMe,
        @Schema(description = "Active debts: amount I owe") BigDecimal activeIOwe,
        @Schema(description = "Future debts: amount owed to me") BigDecimal futureOwedToMe,
        @Schema(description = "Future debts: amount I owe") BigDecimal futureIOwe
) {}
