package com.saldo.category.dto;

import com.saldo.category.model.CategoryType;
import io.swagger.v3.oas.annotations.media.Schema;

import java.util.UUID;

@Schema(description = "Category details for movement classification")
public record CategoryDto(
        UUID id,
        String name,
        CategoryType type,
        String icon,
        String color,
        boolean isSystemDefault
) {}
