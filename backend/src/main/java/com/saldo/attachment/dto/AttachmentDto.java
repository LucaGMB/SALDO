package com.saldo.attachment.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record AttachmentDto(
        UUID id,
        UUID debtId,
        UUID paymentId,
        String originalFilename,
        String contentType,
        Long fileSizeBytes,
        UUID uploadedById,
        OffsetDateTime createdAt
) {}
