package com.saldo.auth.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

@Schema(description = "Credentials for local authentication")
public record LoginRequest(
        @NotBlank(message = "El email o usuario es requerido")
        @Schema(description = "User email or identifier", example = "admin@saldo.local")
        String email,

        @NotBlank(message = "La contraseña es requerida")
        @Schema(description = "Account password")
        String password
) {}
