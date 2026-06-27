package com.saldo.payment.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

public record PaymentDto(
        UUID id,
        UUID debtId,
        BigDecimal amount,
        String currency,
        BigDecimal exchangeRate,
        LocalDate paidAt,
        String description,
        UUID recordedById,
        LocalDateTime createdAt,
        boolean hasAttachment
) {}
