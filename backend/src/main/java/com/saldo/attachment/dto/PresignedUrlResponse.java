package com.saldo.attachment.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.util.UUID;

@Schema(description = "Presigned URL response for uploading a file")
public record PresignedUrlResponse(
        @Schema(description = "ID of the created attachment record")
        UUID attachmentId,
        @Schema(description = "Presigned URL to upload the file to")
        String uploadUrl,
        @Schema(description = "Object storage key for the uploaded file")
        String fileKey
) {}
