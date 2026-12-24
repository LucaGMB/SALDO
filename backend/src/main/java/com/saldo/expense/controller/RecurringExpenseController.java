package com.saldo.expense.controller;

import com.saldo.expense.dto.*;
import com.saldo.expense.service.RecurringExpenseService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@Tag(name = "Recurring expenses", description = "Monthly fixed expenses")
@RestController
@RequestMapping("/api/v1/recurring-expenses")
@RequiredArgsConstructor
public class RecurringExpenseController {

    private final RecurringExpenseService service;

    @GetMapping
    public List<RecurringExpenseDto> list() {
        return service.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RecurringExpenseDto create(@Valid @RequestBody RecurringExpenseRequest req) {
        return service.create(req);
    }

    @PutMapping("/{id}")
    public RecurringExpenseDto update(@PathVariable UUID id, @Valid @RequestBody RecurringExpenseRequest req) {
        return service.update(id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        service.delete(id);
    }

    @PostMapping("/{id}/pay")
    public ExpenseDto pay(@PathVariable UUID id, @Valid @RequestBody PayRecurringRequest req) {
        return service.pay(id, req);
    }

    @PostMapping("/{id}/skip")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void skip(@PathVariable UUID id) {
        service.skip(id);
    }
}
