package com.saldo.audit.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record AuditLogDto(
        UUID id,
        UUID actorId,
        String actorName,
        String entityType,
        UUID entityId,
        String fieldName,
        String oldValue,
        String newValue,
        String action,
        OffsetDateTime createdAt
) {}
