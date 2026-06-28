package com.saldo.invitation.dto;

import com.saldo.invitation.model.InvitationStatus;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

public record InvitationDto(
        UUID id,
        String type,
        UUID debtId,
        UUID contactId,
        UUID invitedById,
        String invitedByName,
        String invitedByEmail,
        UUID invitedUserId,
        String invitedEmail,
        UUID acceptedById,
        String token,
        InvitationStatus status,
        OffsetDateTime expiresAt,
        OffsetDateTime createdAt,
        OffsetDateTime respondedAt,
        // contact invitation context
        String contactName,
        // debt invitation context
        String debtDescription,
        BigDecimal debtAmount,
        String debtCurrency,
        String debtRole
) {}
