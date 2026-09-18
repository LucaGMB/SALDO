package com.saldo.auth.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Schema(description = "Account registration payload")
public record RegisterRequest(
        @NotBlank(message = "El email es requerido")
        @Email(message = "Formato de email inválido")
        @Schema(description = "User email address", example = "admin@saldo.local")
        String email,

        @NotBlank(message = "La contraseña es requerida")
        @Size(min = 6, message = "La contraseña debe tener al menos 6 caracteres")
        @Schema(description = "Account password (min 6 characters)")
        String password,

        @NotBlank(message = "El nombre es requerido")
        @Schema(description = "Display name", example = "Usuario Principal")
        String displayName,

        @Schema(description = "Moneda preferida (default: ARS)", example = "ARS")
        String preferredCurrency
) {}
