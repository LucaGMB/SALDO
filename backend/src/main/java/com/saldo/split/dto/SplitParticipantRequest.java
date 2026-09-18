package com.saldo.split.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.UUID;

@Schema(description = "Participant share in a split expense")
public record SplitParticipantRequest(
        @Schema(description = "Contact ID (null if current user)")
        UUID contactId,

        @Schema(description = "Whether this participant is the current logged-in user")
        boolean isCurrentUser,

        @NotNull
        @DecimalMin(value = "0.01", message = "El monto del participante debe ser mayor a cero")
        @Schema(description = "Participant's share of the expense")
        BigDecimal amount,

        @Schema(description = "When a third party paid, indicates this participant should pay the current user (triangulated)")
        boolean owesCurrentUser
) {}
