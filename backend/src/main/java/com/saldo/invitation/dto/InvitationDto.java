package com.saldo.invitation.dto;

import com.saldo.invitation.model.InvitationStatus;
import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Schema(description = "Invitation details (debt or contact sharing)")
public record InvitationDto(
        @Schema(description = "Invitation ID") UUID id,
        @Schema(description = "Invitation type: DEBT or CONTACT") String type,
        @Schema(description = "Related debt ID") UUID debtId,
        @Schema(description = "Related contact ID") UUID contactId,
        @Schema(description = "ID of the user who sent the invitation") UUID invitedById,
        @Schema(description = "Name of the inviter") String invitedByName,
        @Schema(description = "Email of the inviter") String invitedByEmail,
        @Schema(description = "ID of the invited user") UUID invitedUserId,
        @Schema(description = "Email of the invited user") String invitedEmail,
        @Schema(description = "ID of the user who accepted") UUID acceptedById,
        @Schema(description = "Invitation token") String token,
        @Schema(description = "Current status: PENDIENTE, ACEPTADA, DECLINADA, CANCELADA") InvitationStatus status,
        @Schema(description = "Expiration timestamp") OffsetDateTime expiresAt,
        @Schema(description = "Creation timestamp") OffsetDateTime createdAt,
        @Schema(description = "Response timestamp") OffsetDateTime respondedAt,
        @Schema(description = "Contact name (for contact invitations)") String contactName,
        @Schema(description = "Debt description (for debt invitations)") String debtDescription,
        @Schema(description = "Debt amount (for debt invitations)") BigDecimal debtAmount,
        @Schema(description = "Debt currency (for debt invitations)") String debtCurrency,
        @Schema(description = "Role in the debt: creditor or debtor") String debtRole
) {}
