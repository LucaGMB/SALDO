package com.saldo.debt.dto;

import com.saldo.debt.model.DebtStatus;
import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

@Schema(description = "Debt item associated with a contact")
public record ContactDebtItemDto(
        @Schema(description = "Debt ID") UUID id,
        @Schema(description = "Debt description") String description,
        @Schema(description = "Original amount") BigDecimal originalAmount,
        @Schema(description = "Original currency code") String originalCurrency,
        @Schema(description = "Settlement currency code") String settlementCurrency,
        @Schema(description = "Estimated exchange rate") BigDecimal estimatedExchangeRate,
        @Schema(description = "Manual exchange rate override") BigDecimal manualExchangeRate,
        @Schema(description = "Debt status") DebtStatus status,
        @Schema(description = "Due date") LocalDate dueDate,
        @Schema(description = "Closing date") LocalDate closingDate,
        @Schema(description = "Creditor user ID") UUID creditorUserId,
        @Schema(description = "Creditor contact ID") UUID creditorContactId,
        @Schema(description = "Debtor user ID") UUID debtorUserId,
        @Schema(description = "Debtor contact ID") UUID debtorContactId,
        @Schema(description = "Remaining balance") BigDecimal remainingBalance,
        @Schema(description = "Installment count") Integer installmentCount,
        @Schema(description = "Whether archived") boolean archived,
        @Schema(description = "Creation timestamp") OffsetDateTime createdAt,
        @Schema(description = "Last update timestamp") OffsetDateTime updatedAt,
        @Schema(description = "Creditor display name") String creditorName,
        @Schema(description = "Debtor display name") String debtorName,
        @Schema(description = "Associated card ID") Long cardId,
        @Schema(description = "Associated card name") String cardName
) {}
