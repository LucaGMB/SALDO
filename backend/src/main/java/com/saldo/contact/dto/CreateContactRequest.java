package com.saldo.contact.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record CreateContactRequest(
        @NotBlank(message = "El nombre es obligatorio")
        @Size(max = 100, message = "El nombre no puede superar los 100 caracteres")
        String firstName,

        @Size(max = 100, message = "El apellido no puede superar los 100 caracteres")
        String lastName,

        @Size(max = 100, message = "El apodo no puede superar los 100 caracteres")
        String nickname,

        @Email(message = "El correo electrónico no es válido")
        String email,

        @Size(max = 30, message = "El teléfono no puede superar los 30 caracteres")
        String phone,

        @Size(max = 2000, message = "Las notas no pueden superar los 2000 caracteres")
        String notes,

        UUID linkedUserId,

        Boolean autoAcceptDebts
) {}
