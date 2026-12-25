package com.saldo.expense.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record ExpenseDto(
        UUID id,
        String description,
        BigDecimal totalAmount,
        BigDecimal myShare,
        String currency,
        LocalDate date,
        UUID categoryId,
        String categoryName,
        UUID accountId,
        Long cardId,
        UUID paidByContactId,
        String paidByName,
        String methodName,
        int installmentCount,
        int paidInstallments,
        BigDecimal remainingAmount,
        List<Participant> participants,
        List<Installment> installments
) {
    public record Participant(UUID contactId, String name, BigDecimal amount, boolean owesMe) {}

    public record Installment(int number, BigDecimal amount, LocalDate dueDate, boolean paid) {}
}
