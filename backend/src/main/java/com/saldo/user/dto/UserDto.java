package com.saldo.user.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record UserDto(
        UUID id,
        String email,
        String displayName,
        String avatarUrl,
        String preferredCurrency,
        String numberFormat,
        OffsetDateTime createdAt
) {}
