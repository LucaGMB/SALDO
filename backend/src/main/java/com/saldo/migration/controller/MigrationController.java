package com.saldo.migration.controller;

import com.saldo.migration.dto.MigrationExportDto;
import com.saldo.migration.dto.MigrationRemoteRequest;
import com.saldo.migration.dto.MigrationSummaryDto;
import com.saldo.migration.service.MigrationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/v1/migration")
@RequiredArgsConstructor
@Tag(name = "Migration", description = "Endpoints for exporting, importing, and synchronizing SALDO data")
public class MigrationController {

    private final MigrationService migrationService;

    @Operation(summary = "Export full user data",
            description = "Exports all contacts, cards, debts, installments, payments, and accounts in JSON format.")
    @ApiResponse(responseCode = "200", description = "Full data export")
    @ApiResponse(responseCode = "401", description = "Unauthorized")
    @GetMapping("/export")
    public ResponseEntity<MigrationExportDto> exportData() {
        MigrationExportDto export = migrationService.exportData();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"saldo-export-" + LocalDate.now() + ".json\"")
                .contentType(MediaType.APPLICATION_JSON)
                .body(export);
    }

    @Operation(summary = "Import data from JSON payload",
            description = "Imports or reconciles contacts, cards, debts, and payments from a JSON backup.")
    @ApiResponse(responseCode = "200", description = "Migration summary")
    @ApiResponse(responseCode = "400", description = "Invalid JSON data")
    @ApiResponse(responseCode = "401", description = "Unauthorized")
    @PostMapping("/import")
    public ResponseEntity<MigrationSummaryDto> importData(@RequestBody MigrationExportDto dto) {
        return ResponseEntity.ok(migrationService.importData(dto));
    }

    @Operation(summary = "Remote Migration from another SALDO instance",
            description = "Directly connects to a remote instance and migrates all data automatically.")
    @ApiResponse(responseCode = "200", description = "Migration summary")
    @ApiResponse(responseCode = "400", description = "Remote connection or authentication error")
    @ApiResponse(responseCode = "401", description = "Unauthorized")
    @PostMapping("/import-remote")
    public ResponseEntity<MigrationSummaryDto> importRemote(@Valid @RequestBody MigrationRemoteRequest req) {
        return ResponseEntity.ok(migrationService.importRemote(req));
    }
}
