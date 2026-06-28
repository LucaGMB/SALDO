package com.saldo.user.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Size;

@Schema(description = "Request payload for updating user profile")
public record UpdateUserRequest(
        @Size(min = 1, max = 255, message = "El nombre debe tener entre 1 y 255 caracteres")
        @Schema(description = "Display name", example = "John Doe")
        String displayName,

        @Size(min = 3, max = 10, message = "Código de moneda inválido")
        @Schema(description = "Preferred currency code", example = "USD")
        String preferredCurrency,

        @Schema(description = "Number format preference", example = "LOCALE")
        String numberFormat
) {}
