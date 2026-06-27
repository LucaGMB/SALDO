package com.saldo.contact.dto;

import java.time.LocalDateTime;
import java.util.UUID;

public record ContactDto(
        UUID id,
        String firstName,
        String lastName,
        String nickname,
        String email,
        String phone,
        String notes,
        UUID linkedUserId,
        boolean autoAcceptDebts,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {}
