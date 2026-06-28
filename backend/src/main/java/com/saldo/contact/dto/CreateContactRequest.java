package com.saldo.contact.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.UUID;

@Schema(description = "Request payload for creating a new contact")
public record CreateContactRequest(
        @NotBlank(message = "El nombre es obligatorio")
        @Size(max = 100, message = "El nombre no puede superar los 100 caracteres")
        @Schema(description = "First name", example = "John")
        String firstName,

        @Size(max = 100, message = "El apellido no puede superar los 100 caracteres")
        @Schema(description = "Last name", example = "Doe")
        String lastName,

        @Size(max = 100, message = "El apodo no puede superar los 100 caracteres")
        @Schema(description = "Nickname")
        String nickname,

        @Email(message = "El correo electrónico no es válido")
        @Schema(description = "Email address", example = "john@example.com")
        String email,

        @Size(max = 30, message = "El teléfono no puede superar los 30 caracteres")
        @Schema(description = "Phone number")
        String phone,

        @Size(max = 2000, message = "Las notas no pueden superar los 2000 caracteres")
        @Schema(description = "Notes about the contact")
        String notes,

        @Schema(description = "ID of an existing user to link to this contact")
        UUID linkedUserId,

        @Schema(description = "Whether to auto-accept debts from this contact")
        Boolean autoAcceptDebts
) {}
