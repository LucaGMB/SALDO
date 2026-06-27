package com.saldo.contact.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record UpdateContactRequest(
        @Size(min = 1, max = 100, message = "El nombre debe tener entre 1 y 100 caracteres")
        String firstName,

        @Size(max = 100)
        String lastName,

        @Size(max = 100)
        String nickname,

        @Email(message = "El correo electrónico no es válido")
        String email,

        @Size(max = 30)
        String phone,

        @Size(max = 2000)
        String notes,

        UUID linkedUserId,

        Boolean autoAcceptDebts
) {}
