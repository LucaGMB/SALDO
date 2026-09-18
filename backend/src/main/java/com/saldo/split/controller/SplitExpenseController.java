package com.saldo.split.controller;

import com.saldo.split.dto.DebtCompensationRequest;
import com.saldo.split.dto.DebtCompensationResultDto;
import com.saldo.split.dto.SplitExpenseRequest;
import com.saldo.split.dto.SplitExpenseResultDto;
import com.saldo.split.service.SplitExpenseService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/debts")
@RequiredArgsConstructor
@Tag(name = "Debts - Split & Compensation", description = "Endpoints for splitting shared expenses and compensating debts")
public class SplitExpenseController {

    private final SplitExpenseService splitExpenseService;

    @Operation(summary = "Split a shared expense",
            description = "Records a shared bill and automatically creates debt records and installments for participants.")
    @ApiResponse(responseCode = "201", description = "Split expense registered and debts created")
    @ApiResponse(responseCode = "400", description = "Validation error")
    @ApiResponse(responseCode = "401", description = "Unauthorized")
    @PostMapping("/split")
    public ResponseEntity<SplitExpenseResultDto> splitExpense(@Valid @RequestBody SplitExpenseRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(splitExpenseService.splitExpense(request));
    }

    @Operation(summary = "Compensate two debts",
            description = "Applies a reciprocal settlement amount between two debts without moving external cash.")
    @ApiResponse(responseCode = "200", description = "Debts compensated successfully")
    @ApiResponse(responseCode = "400", description = "Validation error or invalid debts")
    @ApiResponse(responseCode = "401", description = "Unauthorized")
    @PostMapping("/compensate")
    public ResponseEntity<DebtCompensationResultDto> compensateDebts(@Valid @RequestBody DebtCompensationRequest request) {
        return ResponseEntity.ok(splitExpenseService.compensateDebts(request));
    }
}
