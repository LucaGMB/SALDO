package com.saldo.debt.controller;

import com.saldo.debt.dto.CreateDebtRequest;
import com.saldo.debt.dto.DebtDto;
import com.saldo.debt.dto.UpdateDebtRequest;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.service.DebtService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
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
    public ResponseEntity<List<DebtDto>> list(@RequestParam(required = false) DebtStatus status) {
        return ResponseEntity.ok(debtService.listForCurrentUser(status));
    }

    @GetMapping("/{id}")
    public ResponseEntity<DebtDto> get(@PathVariable UUID id) {
        return ResponseEntity.ok(debtService.getForCurrentUser(id));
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

    @PostMapping("/{id}/archive")
    public ResponseEntity<Void> archive(@PathVariable UUID id) {
        debtService.archive(id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        debtService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
