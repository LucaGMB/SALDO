package com.saldo.category.controller;

import com.saldo.category.dto.CategoryDto;
import com.saldo.category.dto.CreateCategoryRequest;
import com.saldo.category.model.CategoryType;
import com.saldo.category.service.CategoryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Categories", description = "Endpoints for movement categories")
@RestController
@RequestMapping("/api/v1/categories")
@RequiredArgsConstructor
public class CategoryController {

    private final CategoryService categoryService;

    @Operation(summary = "List categories", description = "Returns system presets and user custom categories")
    @GetMapping
    public ResponseEntity<List<CategoryDto>> list(@RequestParam(required = false) CategoryType type) {
        return ResponseEntity.ok(categoryService.listAvailable(type));
    }

    @Operation(summary = "Create custom category")
    @PostMapping
    public ResponseEntity<CategoryDto> create(@Valid @RequestBody CreateCategoryRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(categoryService.create(req));
    }
}
