package com.saldo.payment.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

@Schema(description = "Payment record details")
public record PaymentDto(
        @Schema(description = "Payment ID") UUID id,
        @Schema(description = "Debt ID this payment belongs to") UUID debtId,
        @Schema(description = "Payment amount") BigDecimal amount,
        @Schema(description = "Payment currency code") String currency,
        @Schema(description = "Exchange rate used") BigDecimal exchangeRate,
        @Schema(description = "Date the payment was made") LocalDate paidAt,
        @Schema(description = "Payment description") String description,
        @Schema(description = "ID of the user who recorded this payment") UUID recordedById,
        @Schema(description = "Creation timestamp") OffsetDateTime createdAt,
        @Schema(description = "Whether the payment has an attachment") boolean hasAttachment,
        @Schema(description = "Associated account ID") UUID accountId,
        @Schema(description = "Associated account name") String accountName
) {}
