package com.saldo.invitation.dto;

import com.saldo.invitation.model.InvitationStatus;

import java.time.LocalDateTime;
import java.util.UUID;

public record InvitationDto(
        UUID id,
        String type,
        UUID debtId,
        UUID contactId,
        UUID invitedById,
        UUID invitedUserId,
        String invitedEmail,
        UUID acceptedById,
        String token,
        InvitationStatus status,
        LocalDateTime expiresAt,
        LocalDateTime createdAt,
        LocalDateTime respondedAt
) {}
