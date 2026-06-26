package com.saldo.payment.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record CreatePaymentRequest(
        @NotNull(message = "El monto es obligatorio")
        @DecimalMin(value = "0.01", message = "El monto debe ser mayor a cero")
        BigDecimal amount,

        @NotBlank(message = "La moneda es obligatoria")
        @Size(min = 2, max = 10)
        String currency,

        @DecimalMin(value = "0.0", inclusive = false, message = "El tipo de cambio debe ser positivo")
        BigDecimal exchangeRate,

        @NotNull(message = "La fecha de pago es obligatoria")
        LocalDate paidAt,

        @Size(max = 500)
        String description
) {}
