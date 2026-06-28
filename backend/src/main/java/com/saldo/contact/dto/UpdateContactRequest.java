package com.saldo.contact.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;

import java.util.UUID;

@Schema(description = "Request payload for updating a contact")
public record UpdateContactRequest(
        @Size(min = 1, max = 100, message = "El nombre debe tener entre 1 y 100 caracteres")
        @Schema(description = "First name", example = "John")
        String firstName,

        @Size(max = 100)
        @Schema(description = "Last name", example = "Doe")
        String lastName,

        @Size(max = 100)
        @Schema(description = "Nickname")
        String nickname,

        @Email(message = "El correo electrónico no es válido")
        @Schema(description = "Email address")
        String email,

        @Size(max = 30)
        @Schema(description = "Phone number")
        String phone,

        @Size(max = 2000)
        @Schema(description = "Notes about the contact")
        String notes,

        @Schema(description = "ID of an existing user to link to this contact")
        UUID linkedUserId,

        @Schema(description = "Whether to auto-accept debts from this contact")
        Boolean autoAcceptDebts
) {}
