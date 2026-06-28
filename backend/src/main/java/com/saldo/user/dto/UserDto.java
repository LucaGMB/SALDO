package com.saldo.user.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.OffsetDateTime;
import java.util.UUID;

@Schema(description = "User profile information")
public record UserDto(
        UUID id,
        String email,
        String displayName,
        String avatarUrl,
        String preferredCurrency,
        String numberFormat,
        boolean installmentsExpandedDefault,
        OffsetDateTime createdAt
) {}
