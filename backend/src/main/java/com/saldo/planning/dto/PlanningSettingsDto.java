package com.saldo.planning.dto;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

/** nextPayday overrides the usual day for the coming salary only. */
public record PlanningSettingsDto(
        @NotNull(message = "Elegí qué día cobrás")
        @Min(value = 1, message = "El día de cobro va de 1 a 31")
        @Max(value = 31, message = "El día de cobro va de 1 a 31")
        Integer paydayDay,

        LocalDate nextPayday,

        @NotNull(message = "Escribí qué porcentaje querés ahorrar")
        @DecimalMin(value = "0", message = "El porcentaje va de 0 a 100")
        @DecimalMax(value = "100", message = "El porcentaje va de 0 a 100")
        BigDecimal savingsPercent,

        @NotNull(message = "Escribí qué parte del ahorro es para invertir")
        @DecimalMin(value = "0", message = "El porcentaje va de 0 a 100")
        @DecimalMax(value = "100", message = "El porcentaje va de 0 a 100")
        BigDecimal investPercent
) {}
