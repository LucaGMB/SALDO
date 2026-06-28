package com.saldo.auth.dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Authentication response containing a JWT access token")
public record AuthResponse(
        @Schema(description = "JWT access token for API authentication")
        String accessToken
) {
}
