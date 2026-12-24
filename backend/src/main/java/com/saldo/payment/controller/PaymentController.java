package com.saldo.payment.controller;

import com.saldo.common.dto.PageResponse;
import com.saldo.payment.dto.CreatePaymentRequest;
import com.saldo.payment.dto.PaymentDto;
import com.saldo.payment.service.PaymentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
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

import java.util.UUID;

@Tag(name = "Payments", description = "Endpoints for managing payments on debts")
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;

    @Operation(summary = "List payments for debt",
            description = "Returns a paginated list of payments for a specific debt.")
    @ApiResponse(responseCode = "200", description = "Paginated list of payments")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Debt not found")
    @GetMapping("/debts/{debtId}/payments")
    public ResponseEntity<PageResponse<PaymentDto>> listForDebt(
            @PathVariable @Parameter(description = "Debt ID") UUID debtId,
            @RequestParam(defaultValue = "0") @Parameter(description = "Page number (0-indexed)") int page,
            @RequestParam(defaultValue = "20") @Parameter(description = "Page size") int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by("paidAt").ascending());
        return ResponseEntity.ok(paymentService.listForDebtPaged(debtId, pageable));
    }

    @Operation(summary = "Record payment",
            description = "Records a payment against a specific debt.")
    @ApiResponse(responseCode = "201", description = "Payment recorded")
    @ApiResponse(responseCode = "400", description = "Validation error")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Debt not found")
    @PostMapping("/debts/{debtId}/payments")
    public ResponseEntity<PaymentDto> record(@PathVariable @Parameter(description = "Debt ID") UUID debtId,
                                             @Valid @RequestBody CreatePaymentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(paymentService.record(debtId, request));
    }

    @Operation(summary = "Get payment by ID",
            description = "Returns a single payment by its ID.")
    @ApiResponse(responseCode = "200", description = "Payment found")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Payment not found")
    @DeleteMapping("/payments/{id}")
    public ResponseEntity<Void> undo(@PathVariable UUID id) {
        paymentService.undo(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/payments/{id}")
    public ResponseEntity<PaymentDto> get(@PathVariable @Parameter(description = "Payment ID") UUID id) {
        return ResponseEntity.ok(paymentService.get(id));
    }
}
