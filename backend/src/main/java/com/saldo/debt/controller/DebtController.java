package com.saldo.debt.controller;

import com.saldo.common.dto.PageResponse;
import com.saldo.debt.dto.*;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.service.DebtService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@Tag(name = "Debts", description = "Endpoints for managing debts, installments, and bulk operations")
@RestController
@RequestMapping("/api/v1/debts")
@RequiredArgsConstructor
public class DebtController {

    private final DebtService debtService;

    @Operation(summary = "List debts",
            description = "Returns a paginated list of debts for the current user, optionally filtered by status and archived flag.")
    @ApiResponse(responseCode = "200", description = "Paginated list of debts")
    @ApiResponse(responseCode = "400", description = "Invalid filter parameters")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @GetMapping
    public ResponseEntity<PageResponse<DebtSummaryDto>> list(
            @RequestParam(required = false) DebtStatus status,
            @RequestParam(defaultValue = "false") boolean showArchived,
            @RequestParam(defaultValue = "false") boolean childOnly,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir) {
        Sort sort = sortDir.equalsIgnoreCase("asc") ? Sort.by(sortBy).ascending() : Sort.by(sortBy).descending();
        Pageable pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(debtService.listForCurrentUser(status, showArchived, childOnly, pageable));
    }

    @Operation(summary = "Get debt statistics",
            description = "Returns aggregated statistics about the current user's debts (active, overdue, future).")
    @ApiResponse(responseCode = "200", description = "Debt statistics")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @GetMapping("/stats")
    public ResponseEntity<DebtStatsDto> stats() {
        return ResponseEntity.ok(debtService.getStats());
    }

    @Operation(summary = "Get debt by ID",
            description = "Returns a single debt with full details including balance, interest, and installments.")
    @ApiResponse(responseCode = "200", description = "Debt found")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Debt not found")
    @GetMapping("/{id}")
    public ResponseEntity<DebtDto> get(@PathVariable @Parameter(description = "Debt ID") UUID id) {
        return ResponseEntity.ok(debtService.getForCurrentUser(id));
    }

    @Operation(summary = "List debt installments",
            description = "Returns all installments for a given parent debt.")
    @ApiResponse(responseCode = "200", description = "List of installments")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Debt not found")
    @GetMapping("/{id}/installments")
    public ResponseEntity<List<InstallmentSummaryDto>> listInstallments(@PathVariable @Parameter(description = "Parent debt ID") UUID id) {
        return ResponseEntity.ok(debtService.listInstallments(id));
    }

    @Operation(summary = "Create debt",
            description = "Creates a new debt with optional installment config, interest, and recurring settings.")
    @ApiResponse(responseCode = "201", description = "Debt created")
    @ApiResponse(responseCode = "400", description = "Validation error or invalid request")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @PostMapping
    public ResponseEntity<DebtDto> create(@Valid @RequestBody @io.swagger.v3.oas.annotations.parameters.RequestBody(description = "Debt creation payload") CreateDebtRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(debtService.create(request));
    }

    @Operation(summary = "Update debt",
            description = "Updates an existing debt. Supports partial updates. Set status to ARCHIVADA to archive.")
    @ApiResponse(responseCode = "200", description = "Debt updated")
    @ApiResponse(responseCode = "400", description = "Validation error")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Debt not found")
    @PatchMapping("/{id}")
    public ResponseEntity<DebtDto> update(@PathVariable @Parameter(description = "Debt ID") UUID id,
                                          @Valid @RequestBody @io.swagger.v3.oas.annotations.parameters.RequestBody(description = "Debt update payload") UpdateDebtRequest request) {
        return ResponseEntity.ok(debtService.update(id, request));
    }

    @Operation(summary = "Archive debt",
            description = "Archives a debt and its installments. Use PATCH with status=ARCHIVADA instead if full update is needed.")
    @ApiResponse(responseCode = "204", description = "Debt archived")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Debt not found")
    @PatchMapping("/{id}/archive")
    public ResponseEntity<Void> archive(@PathVariable @Parameter(description = "Debt ID") UUID id) {
        debtService.archive(id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Bulk pay debts",
            description = "Marks multiple debts as paid in a single operation.")
    @ApiResponse(responseCode = "204", description = "Bulk payment processed")
    @ApiResponse(responseCode = "400", description = "Invalid request")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @PostMapping("/bulk-payments")
    public ResponseEntity<Void> bulkPay(@Valid @RequestBody BulkPayRequest request) {
        debtService.bulkPay(request.debtIds(), request.accountId());
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Bulk archive or unarchive debts")
    @PostMapping("/bulk-archive")
    public ResponseEntity<Void> bulkArchive(@Valid @RequestBody BulkArchiveRequest request) {
        debtService.bulkArchive(request.debtIds(), request.archive());
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Delete debt",
            description = "Soft-deletes a debt (archives it).")
    @ApiResponse(responseCode = "204", description = "Debt deleted")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Debt not found")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable @Parameter(description = "Debt ID") UUID id) {
        debtService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
