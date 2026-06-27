package com.saldo.user.dto;

import java.time.LocalDateTime;
import java.util.UUID;

public record UserDto(
        UUID id,
        String email,
        String displayName,
        String avatarUrl,
        String preferredCurrency,
        String numberFormat,
        LocalDateTime createdAt
) {}
