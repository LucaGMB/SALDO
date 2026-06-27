package com.saldo.contact.dto;

public record InviteContactResult(
        String type,
        ContactDto contact,
        String inviteLink
) {}
