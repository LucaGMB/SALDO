package com.saldo.movement.controller;

import com.saldo.common.dto.PageResponse;
import com.saldo.movement.dto.*;
import com.saldo.movement.model.MovementType;
import com.saldo.movement.service.MovementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.UUID;

@Tag(name = "Movements", description = "Endpoints for transactions, cashflow, and internal transfers")
@RestController
@RequestMapping("/api/v1/movements")
@RequiredArgsConstructor
public class MovementController {

    private final MovementService movementService;

    @Operation(summary = "List movements", description = "Returns paginated list of movements with optional filters")
    @GetMapping
    public ResponseEntity<PageResponse<MovementDto>> list(
            @RequestParam(required = false) MovementType type,
            @RequestParam(required = false) UUID accountId,
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) LocalDate startDate,
            @RequestParam(required = false) LocalDate endDate,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "date") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        Sort sort = sortDir.equalsIgnoreCase("asc") ? Sort.by(sortBy).ascending() : Sort.by(sortBy).descending();
        Pageable pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(movementService.listFiltered(type, accountId, categoryId, startDate, endDate, pageable));
    }

    @Operation(summary = "Get cashflow statistics", description = "Returns aggregated income, expense, and category breakdowns")
    @GetMapping("/stats")
    public ResponseEntity<MovementStatsDto> stats(
            @RequestParam(required = false) LocalDate startDate,
            @RequestParam(required = false) LocalDate endDate
    ) {
        return ResponseEntity.ok(movementService.getStats(startDate, endDate));
    }

    @Operation(summary = "Export movements as CSV")
    @GetMapping(value = "/export", produces = "text/csv; charset=UTF-8")
    public ResponseEntity<byte[]> export(
            @RequestParam(required = false) MovementType type,
            @RequestParam(required = false) UUID accountId,
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) LocalDate startDate,
            @RequestParam(required = false) LocalDate endDate
    ) {
        byte[] csv = movementService.exportMovementsCsv(type, accountId, categoryId, startDate, endDate);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"movements.csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csv);
    }

    @Operation(summary = "Get movement by ID")
    @GetMapping("/{id}")
    public ResponseEntity<MovementDto> getById(@PathVariable UUID id) {
        return ResponseEntity.ok(movementService.getById(id));
    }

    @Operation(summary = "Create movement")
    @PostMapping
    public ResponseEntity<MovementDto> create(@Valid @RequestBody CreateMovementRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(movementService.create(req));
    }

    @Operation(summary = "Update movement")
    @PatchMapping("/{id}")
    public ResponseEntity<MovementDto> update(@PathVariable UUID id, @Valid @RequestBody UpdateMovementRequest req) {
        return ResponseEntity.ok(movementService.update(id, req));
    }

    @Operation(summary = "Delete movement")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        movementService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
