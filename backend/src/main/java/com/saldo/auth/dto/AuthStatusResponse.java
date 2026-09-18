package com.saldo.auth.dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Information about system initialization and existing accounts")
public record AuthStatusResponse(
        @Schema(description = "Whether at least one user account exists in the system")
        boolean hasUsers
) {}
