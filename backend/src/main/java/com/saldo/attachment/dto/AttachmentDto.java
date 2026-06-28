package com.saldo.attachment.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.OffsetDateTime;
import java.util.UUID;

@Schema(description = "File attachment metadata")
public record AttachmentDto(
        @Schema(description = "Attachment ID") UUID id,
        @Schema(description = "Associated debt ID") UUID debtId,
        @Schema(description = "Associated payment ID") UUID paymentId,
        @Schema(description = "Original filename") String originalFilename,
        @Schema(description = "MIME content type") String contentType,
        @Schema(description = "File size in bytes") Long fileSizeBytes,
        @Schema(description = "ID of the user who uploaded the file") UUID uploadedById,
        @Schema(description = "Upload timestamp") OffsetDateTime createdAt
) {}
