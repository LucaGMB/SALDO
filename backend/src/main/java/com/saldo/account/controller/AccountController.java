package com.saldo.account.controller;

import com.saldo.account.dto.AccountDto;
import com.saldo.account.dto.AccountReconciliationDto;
import com.saldo.account.dto.CreateAccountRequest;
import com.saldo.account.dto.UpdateAccountRequest;
import com.saldo.account.service.AccountService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@Tag(name = "Accounts", description = "Endpoints for managing financial accounts and balances")
@RestController
@RequestMapping("/api/v1/accounts")
@RequiredArgsConstructor
public class AccountController {

    private final AccountService accountService;

    @Operation(summary = "List accounts", description = "Returns all accounts for the current authenticated user")
    @GetMapping
    public ResponseEntity<List<AccountDto>> list(@RequestParam(defaultValue = "false") boolean includeArchived) {
        return ResponseEntity.ok(accountService.listForCurrentUser(includeArchived));
    }

    @Operation(summary = "Get account by ID")
    @GetMapping("/{id}")
    public ResponseEntity<AccountDto> getById(@PathVariable UUID id) {
        return ResponseEntity.ok(accountService.getById(id));
    }

    @Operation(summary = "Create account")
    @PostMapping
    public ResponseEntity<AccountDto> create(@Valid @RequestBody CreateAccountRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(accountService.create(req));
    }

    @Operation(summary = "Update account")
    @PatchMapping("/{id}")
    public ResponseEntity<AccountDto> update(@PathVariable UUID id, @Valid @RequestBody UpdateAccountRequest req) {
        return ResponseEntity.ok(accountService.update(id, req));
    }

    @Operation(summary = "Delete account")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        accountService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Reconcile account balance with movement ledger")
    @PostMapping("/{id}/reconcile")
    public ResponseEntity<AccountReconciliationDto> reconcile(
            @PathVariable UUID id,
            @RequestParam(defaultValue = "false") boolean autoFix
    ) {
        return ResponseEntity.ok(accountService.reconcile(id, autoFix));
    }
}
