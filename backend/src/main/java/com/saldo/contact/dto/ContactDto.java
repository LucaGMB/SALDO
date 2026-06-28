package com.saldo.contact.dto;

import java.time.OffsetDateTime;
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
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {}
