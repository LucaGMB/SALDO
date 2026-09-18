package com.saldo.payment.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Schema(description = "Request payload for recording a payment")
public record CreatePaymentRequest(
        @NotNull(message = "El monto es obligatorio")
        @DecimalMin(value = "0.01", message = "El monto debe ser mayor a cero")
        @Schema(description = "Payment amount", example = "500.00")
        BigDecimal amount,

        @NotBlank(message = "La moneda es obligatoria")
        @Size(min = 2, max = 10)
        @Schema(description = "Payment currency code", example = "USD")
        String currency,

        @DecimalMin(value = "0.0", inclusive = false, message = "El tipo de cambio debe ser positivo")
        @Schema(description = "Exchange rate to settlement currency")
        BigDecimal exchangeRate,

        @NotNull(message = "La fecha de pago es obligatoria")
        @Schema(description = "Date the payment was made", example = "2026-06-15")
        LocalDate paidAt,

        @Size(max = 500)
        @Schema(description = "Payment description")
        String description,

        @Schema(description = "Account linked to this payment (to debit or credit balance)")
        UUID accountId
) {
    public CreatePaymentRequest(BigDecimal amount, String currency, BigDecimal exchangeRate, LocalDate paidAt, String description) {
        this(amount, currency, exchangeRate, paidAt, description, null);
    }
}
