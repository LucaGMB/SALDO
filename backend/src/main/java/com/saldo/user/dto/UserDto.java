package com.saldo.user.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDateTime;
import java.util.UUID;

@Schema(description = "User profile information")
public record UserDto(
        @Schema(description = "User ID") UUID id,
        @Schema(description = "Email address") String email,
        @Schema(description = "Display name") String displayName,
        @Schema(description = "Avatar URL") String avatarUrl,
        @Schema(description = "Preferred currency code") String preferredCurrency,
        @Schema(description = "Number format preference") String numberFormat,
        @Schema(description = "Account creation timestamp") LocalDateTime createdAt
) {}
