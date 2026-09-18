package com.saldo.auth.dto;

import com.saldo.user.dto.UserDto;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Authentication response containing a JWT access token and user info")
public record AuthResponse(
        @Schema(description = "JWT access token for API authentication")
        String accessToken,
        @Schema(description = "Authenticated user profile")
        UserDto user
) {
    public AuthResponse(String accessToken) {
        this(accessToken, null);
    }
}
