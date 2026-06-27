package com.saldo.audit.dto;

import java.time.LocalDateTime;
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
        LocalDateTime createdAt
) {}
