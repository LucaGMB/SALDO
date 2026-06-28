package com.saldo.invitation.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

@Schema(description = "Request payload for creating a new invitation")
public record CreateInvitationRequest(
        @NotNull(message = "El ID de la deuda es obligatorio")
        @Schema(description = "ID of the debt to invite to")
        UUID debtId,

        @Email(message = "El correo electrónico no es válido")
        @Schema(description = "Email of the user to invite (optional)")
        String invitedEmail
) {}
