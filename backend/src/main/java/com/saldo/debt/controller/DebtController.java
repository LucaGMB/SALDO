package com.saldo.debt.controller;

import com.saldo.common.dto.PageResponse;
import com.saldo.debt.dto.*;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.service.DebtService;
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

@RestController
@RequestMapping("/api/debts")
@RequiredArgsConstructor
public class DebtController {

    private final DebtService debtService;

    @GetMapping
    public ResponseEntity<PageResponse<DebtSummaryDto>> list(
            @RequestParam(required = false) DebtStatus status,
            @RequestParam(defaultValue = "false") boolean showArchived,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir) {
        Sort sort = sortDir.equalsIgnoreCase("asc") ? Sort.by(sortBy).ascending() : Sort.by(sortBy).descending();
        Pageable pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(debtService.listForCurrentUser(status, showArchived, pageable));
    }

    @GetMapping("/stats")
    public ResponseEntity<DebtStatsDto> stats() {
        return ResponseEntity.ok(debtService.getStats());
    }

    @GetMapping("/{id}")
    public ResponseEntity<DebtDto> get(@PathVariable UUID id) {
        return ResponseEntity.ok(debtService.getForCurrentUser(id));
    }

    @GetMapping("/{id}/installments")
    public ResponseEntity<List<InstallmentSummaryDto>> listInstallments(@PathVariable UUID id) {
        return ResponseEntity.ok(debtService.listInstallments(id));
    }

    @PostMapping
    public ResponseEntity<DebtDto> create(@Valid @RequestBody CreateDebtRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(debtService.create(request));
    }

    @PatchMapping("/{id}")
    public ResponseEntity<DebtDto> update(@PathVariable UUID id,
                                          @Valid @RequestBody UpdateDebtRequest request) {
        return ResponseEntity.ok(debtService.update(id, request));
    }

    @PostMapping("/{id}/invite")
    public ResponseEntity<Void> sendInvitation(@PathVariable UUID id) {
        debtService.sendInvitation(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/archive")
    public ResponseEntity<Void> archive(@PathVariable UUID id) {
        debtService.archive(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/bulk-pay")
    public ResponseEntity<Void> bulkPay(@Valid @RequestBody BulkPayRequest request) {
        debtService.bulkPay(request.debtIds());
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        debtService.archive(id);
        return ResponseEntity.noContent().build();
    }
}
