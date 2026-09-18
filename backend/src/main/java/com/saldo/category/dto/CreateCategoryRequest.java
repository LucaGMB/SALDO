package com.saldo.category.dto;

import com.saldo.category.model.CategoryType;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

@Schema(description = "Payload to create a custom category")
public record CreateCategoryRequest(
        @NotBlank(message = "El nombre de la categoría es requerido")
        String name,

        @NotNull(message = "El tipo de categoría es requerido")
        CategoryType type,

        String icon,
        String color
) {}
