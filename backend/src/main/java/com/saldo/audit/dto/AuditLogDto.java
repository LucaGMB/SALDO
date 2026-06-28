package com.saldo.audit.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.OffsetDateTime;
import java.util.UUID;

@Schema(description = "Audit log entry tracking changes to entities")
public record AuditLogDto(
        @Schema(description = "Audit log ID") UUID id,
        @Schema(description = "ID of the user who performed the action") UUID actorId,
        @Schema(description = "Name of the actor") String actorName,
        @Schema(description = "Entity type: DEBT, PAYMENT, CONTACT, INVITATION") String entityType,
        @Schema(description = "ID of the entity that was changed") UUID entityId,
        @Schema(description = "Name of the field that changed") String fieldName,
        @Schema(description = "Previous value") String oldValue,
        @Schema(description = "New value") String newValue,
        @Schema(description = "Action type: CREATE, UPDATE, DELETE, STATUS_CHANGE") String action,
        @Schema(description = "Timestamp of the change") OffsetDateTime createdAt
) {}
