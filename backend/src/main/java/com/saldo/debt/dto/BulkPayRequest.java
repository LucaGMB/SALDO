package com.saldo.debt.dto;

import jakarta.validation.constraints.NotEmpty;

import java.util.List;
import java.util.UUID;

public record BulkPayRequest(
        @NotEmpty List<UUID> debtIds
) {}
