package com.saldo.card.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.math.BigDecimal;
import java.time.LocalDate;

public record CreateCardRequest(
        @NotBlank(message = "El nombre de la tarjeta es requerido")
        String name,
        String lastFourDigits,
        BigDecimal limitAmount,
        String currency,
        @Min(value = 1, message = "El día de cierre va de 1 a 31")
        @Max(value = 31, message = "El día de cierre va de 1 a 31")
        Integer closingDay,
        @Min(value = 1, message = "El día de vencimiento va de 1 a 31")
        @Max(value = 31, message = "El día de vencimiento va de 1 a 31")
        Integer dueDay,
        String color,
        LocalDate currentClosingDate,
        LocalDate currentDueDate
) {}
