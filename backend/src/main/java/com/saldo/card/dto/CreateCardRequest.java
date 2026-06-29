package com.saldo.card.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record CreateCardRequest(
        @NotBlank(message = "El nombre de la tarjeta es obligatorio")
        @Size(max = 100)
        String name,

        LocalDate currentClosingDate,
        LocalDate currentDueDate
) {}
