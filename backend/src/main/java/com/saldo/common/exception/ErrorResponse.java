package com.saldo.common.exception;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDateTime;

@Schema(description = "Standard error response body")
public record ErrorResponse(
        @Schema(description = "HTTP status code") int status,
        @Schema(description = "Error type description") String error,
        @Schema(description = "Human-readable error message") String message,
        @Schema(description = "Timestamp when the error occurred") LocalDateTime timestamp
) {
    public static ErrorResponse of(int status, String error, String message) {
        return new ErrorResponse(status, error, message, LocalDateTime.now());
    }
}
