package com.saldo.payment.controller;

import com.saldo.common.dto.PageResponse;
import com.saldo.payment.dto.CreatePaymentRequest;
import com.saldo.payment.dto.PaymentDto;
import com.saldo.payment.service.PaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;

    @GetMapping("/api/debts/{debtId}/payments")
    public ResponseEntity<PageResponse<PaymentDto>> listForDebt(
            @PathVariable UUID debtId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by("paidAt").ascending());
        return ResponseEntity.ok(paymentService.listForDebtPaged(debtId, pageable));
    }

    @PostMapping("/api/debts/{debtId}/payments")
    public ResponseEntity<PaymentDto> record(@PathVariable UUID debtId,
                                             @Valid @RequestBody CreatePaymentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(paymentService.record(debtId, request));
    }

    @GetMapping("/api/payments/{id}")
    public ResponseEntity<PaymentDto> get(@PathVariable UUID id) {
        return ResponseEntity.ok(paymentService.get(id));
    }
}
