package com.saldo.card.dto;

import jakarta.validation.constraints.NotBlank;
import java.math.BigDecimal;
import java.time.LocalDate;

public record CreateCardRequest(
        @NotBlank(message = "El nombre de la tarjeta es requerido")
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
