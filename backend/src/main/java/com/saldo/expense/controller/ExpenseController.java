package com.saldo.expense.controller;

import com.saldo.expense.dto.*;
import com.saldo.expense.service.ExpenseService;
import com.saldo.planning.dto.ExpensePreviewDto;
import com.saldo.planning.service.PlanningService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@Tag(name = "Expenses", description = "Purchases: own, shared, in installments or paid by someone else")
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ExpenseController {

    private final ExpenseService expenseService;
    private final PlanningService planningService;

    @PostMapping("/expenses")
    @ResponseStatus(HttpStatus.CREATED)
    public ExpenseDto create(@Valid @RequestBody ExpenseRequest req) {
        return expenseService.create(req);
    }

    /** With an id, previews the correction of that expense. Nothing is saved. */
    @PostMapping("/expenses/preview")
    public ExpensePreviewDto preview(@RequestParam(required = false) UUID id, @Valid @RequestBody ExpenseRequest req) {
        return planningService.preview(id, req);
    }

    @GetMapping("/expenses/installments")
    public List<ExpenseDto> listInInstallments() {
        return expenseService.listInInstallments();
    }

    @GetMapping("/expenses/{id}")
    public ExpenseDto get(@PathVariable UUID id) {
        return expenseService.get(id);
    }

    @PutMapping("/expenses/{id}")
    public ExpenseDto update(@PathVariable UUID id, @Valid @RequestBody ExpenseRequest req) {
        return expenseService.update(id, req);
    }

    @DeleteMapping("/expenses/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        expenseService.delete(id);
    }

    @GetMapping("/cards/statements")
    public List<StatementDto> statements() {
        return expenseService.listStatements();
    }

    /** Records a payment already made elsewhere: it moves no real money. */
    @PostMapping("/cards/{cardId}/statement-payments")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void payStatement(@PathVariable Long cardId, @Valid @RequestBody PayStatementRequest req) {
        expenseService.payStatement(cardId, req);
    }
}
