package com.saldo.split.controller;

import com.saldo.split.dto.DebtCompensationRequest;
import com.saldo.split.dto.DebtCompensationResultDto;
import com.saldo.split.service.DebtCompensationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/debts")
@RequiredArgsConstructor
@Tag(name = "Debts - Compensation", description = "Settles two debts against each other")
public class DebtCompensationController {

    private final DebtCompensationService compensationService;

    @Operation(summary = "Compensate two debts",
            description = "Applies a reciprocal settlement amount between two debts without moving external cash.")
    @ApiResponse(responseCode = "200", description = "Debts compensated successfully")
    @ApiResponse(responseCode = "400", description = "Validation error or invalid debts")
    @ApiResponse(responseCode = "401", description = "Unauthorized")
    @PostMapping("/compensate")
    public ResponseEntity<DebtCompensationResultDto> compensateDebts(@Valid @RequestBody DebtCompensationRequest request) {
        return ResponseEntity.ok(compensationService.compensateDebts(request));
    }
}
