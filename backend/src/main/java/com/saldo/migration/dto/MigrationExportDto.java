package com.saldo.migration.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Schema(description = "Full data export schema for migration")
public record MigrationExportDto(
        String version,
        OffsetDateTime exportedAt,
        String userEmail,
        List<ExportContactDto> contacts,
        List<ExportCardDto> cards,
        List<ExportAccountDto> accounts,
        List<ExportDebtDto> debts,
        List<ExportPaymentDto> payments
) {
    public record ExportContactDto(
            UUID id,
            String firstName,
            String lastName,
            String nickname,
            String email,
            String phone,
            String notes
    ) {}

    public record ExportCardDto(
            Long id,
            String name,
            String lastFourDigits,
            BigDecimal limitAmount,
            String currency,
            Integer closingDay,
            Integer dueDay,
            String color
    ) {}

    public record ExportAccountDto(
            UUID id,
            String name,
            String type,
            String currency,
            BigDecimal initialBalance,
            BigDecimal currentBalance,
            String color,
            String icon,
            boolean includeInNetWorth
    ) {}

    public record ExportDebtDto(
            UUID id,
            String description,
            BigDecimal originalAmount,
            String originalCurrency,
            String settlementCurrency,
            BigDecimal estimatedExchangeRate,
            BigDecimal manualExchangeRate,
            LocalDate closingDate,
            LocalDate dueDate,
            String status,
            Integer installmentCount,
            Integer installmentNumber,
            UUID parentDebtId,
            Long cardId,
            UUID creditorContactId,
            UUID debtorContactId,
            boolean isUserCreditor,
            boolean isUserDebtor
    ) {}

    public record ExportPaymentDto(
            UUID id,
            UUID debtId,
            BigDecimal amount,
            String currency,
            BigDecimal exchangeRate,
            LocalDate paidAt,
            String description,
            UUID accountId
    ) {}
}
