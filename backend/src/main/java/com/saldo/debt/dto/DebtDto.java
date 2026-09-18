package com.saldo.debt.dto;

import com.saldo.debt.model.DebtStatus;
import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Schema(description = "Full debt details including balance, interest, and installments")
public record DebtDto(
        @Schema(description = "Debt ID") UUID id,
        @Schema(description = "ID of the user who created the debt") UUID creatorId,
        @Schema(description = "ID of the user who is the creditor") UUID creditorUserId,
        @Schema(description = "ID of the contact who is the creditor") UUID creditorContactId,
        @Schema(description = "ID of the user who is the debtor") UUID debtorUserId,
        @Schema(description = "ID of the contact who is the debtor") UUID debtorContactId,
        @Schema(description = "Debt description") String description,
        @Schema(description = "Original debt amount") BigDecimal originalAmount,
        @Schema(description = "Original currency code") String originalCurrency,
        @Schema(description = "Settlement currency code") String settlementCurrency,
        @Schema(description = "Estimated exchange rate") BigDecimal estimatedExchangeRate,
        @Schema(description = "Manual exchange rate override") BigDecimal manualExchangeRate,
        @Schema(description = "Closing date") LocalDate closingDate,
        @Schema(description = "Due date") LocalDate dueDate,
        @Schema(description = "Current debt status") DebtStatus status,
        @Schema(description = "Interest configuration") InterestConfigDto interestConfig,
        @Schema(description = "Recurring configuration") RecurringConfigDto recurringConfig,
        @Schema(description = "Installment number (for installment-based debts)") Integer installmentNumber,
        @Schema(description = "Parent debt ID (for installments)") UUID parentDebtId,
        @Schema(description = "Total installment count") Integer installmentCount,
        @Schema(description = "List of installments") List<InstallmentSummaryDto> installments,
        @Schema(description = "Whether the debt is archived") boolean archived,
        @Schema(description = "Remaining balance") BigDecimal balance,
        @Schema(description = "Accrued interest amount") BigDecimal accruedInterest,
        @Schema(description = "Creation timestamp") OffsetDateTime createdAt,
        @Schema(description = "Last update timestamp") OffsetDateTime updatedAt,
        @Schema(description = "Creditor display name") String creditorName,
        @Schema(description = "Debtor display name") String debtorName,
        @Schema(description = "Associated card ID") Long cardId,
        @Schema(description = "Associated card name") String cardName,
        @Schema(description = "Associated account ID") UUID accountId,
        @Schema(description = "Associated account name") String accountName
) {}
