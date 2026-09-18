package com.saldo.migration.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;

@Schema(description = "Request to import directly from remote SALDO instance")
public record MigrationRemoteRequest(
        @NotBlank(message = "La URL del servidor remoto es obligatoria")
        @Schema(description = "Remote SALDO instance URL", example = "https://saldo.example.com")
        String remoteUrl,

        @Schema(description = "Bearer JWT token from remote instance (optional if providing credentials)")
        String token,

        @Schema(description = "Email on remote instance (if token not provided)")
        String email,

        @Schema(description = "Password on remote instance (if token not provided)")
        String password
) {}
