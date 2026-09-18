package com.saldo.card.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record UpdateCardRequest(
        String name,
        String lastFourDigits,
        BigDecimal limitAmount,
        String currency,
        Integer closingDay,
        Integer dueDay,
        String color,
        LocalDate currentClosingDate,
        LocalDate currentDueDate
) {}
