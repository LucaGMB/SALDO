package com.saldo.contact.dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Result of inviting a contact to the platform")
public record InviteContactResult(
        @Schema(description = "Result type: already_linked, no_email, no_match, invitation_sent, invitation_pending")
        String type,
        @Schema(description = "The contact that was invited")
        ContactDto contact,
        @Schema(description = "Invitation link (if invitation was sent)")
        String inviteLink
) {}
