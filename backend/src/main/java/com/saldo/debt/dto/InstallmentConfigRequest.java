package com.saldo.debt.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.List;

public record InstallmentConfigRequest(
        boolean enabled,

        @NotBlank String dateMode,

        @NotNull @Min(2) Integer totalInstallments,

        LocalDate firstClosingDate,
        LocalDate firstDueDate,

        @Valid List<InstallmentItemRequest> items
) {}
