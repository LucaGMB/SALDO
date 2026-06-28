package com.saldo.contact.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.OffsetDateTime;
import java.util.UUID;

@Schema(description = "Contact information")
public record ContactDto(
        @Schema(description = "Contact ID") UUID id,
        @Schema(description = "First name") String firstName,
        @Schema(description = "Last name") String lastName,
        @Schema(description = "Nickname") String nickname,
        @Schema(description = "Email address") String email,
        @Schema(description = "Phone number") String phone,
        @Schema(description = "Notes") String notes,
        @Schema(description = "Linked user ID (if contact has an account)") UUID linkedUserId,
        @Schema(description = "Whether to auto-accept debts from this contact") boolean autoAcceptDebts,
        @Schema(description = "Creation timestamp") OffsetDateTime createdAt,
        @Schema(description = "Last update timestamp") OffsetDateTime updatedAt
) {}
