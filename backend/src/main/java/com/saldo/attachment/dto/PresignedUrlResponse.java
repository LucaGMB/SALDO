package com.saldo.attachment.dto;

import java.util.UUID;

public record PresignedUrlResponse(
        UUID attachmentId,
        String uploadUrl,
        String fileKey
) {}
