package com.saldo.user.dto;

import jakarta.validation.constraints.Size;

public record UpdateUserRequest(
        @Size(min = 1, max = 255, message = "El nombre debe tener entre 1 y 255 caracteres")
        String displayName,

        @Size(min = 3, max = 10, message = "Código de moneda inválido")
        String preferredCurrency,

        String numberFormat
) {}
