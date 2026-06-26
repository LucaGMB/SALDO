package com.saldo.invitation.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record CreateInvitationRequest(
        @NotNull(message = "El ID de la deuda es obligatorio")
        UUID debtId,

        @Email(message = "El correo electrónico no es válido")
        @NotNull(message = "El correo electrónico del invitado es obligatorio")
        String invitedEmail
) {}
