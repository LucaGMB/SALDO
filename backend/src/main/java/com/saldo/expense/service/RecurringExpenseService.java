package com.saldo.expense.service;

import com.saldo.account.repository.AccountRepository;
import com.saldo.card.repository.CardRepository;
import com.saldo.card.service.CardCalendar;
import com.saldo.category.repository.CategoryRepository;
import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.expense.dto.*;
import com.saldo.expense.model.RecurringExpense;
import com.saldo.expense.repository.RecurringExpenseRepository;
import com.saldo.user.model.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RecurringExpenseService {

    private final RecurringExpenseRepository repository;
    private final AccountRepository accountRepository;
    private final CardRepository cardRepository;
    private final CategoryRepository categoryRepository;
    private final ExpenseService expenseService;
    private final SecurityUtils securityUtils;

    @Transactional(readOnly = true)
    public List<RecurringExpenseDto> list() {
        return repository.findByUserOrderByNextDue(securityUtils.getCurrentUser()).stream().map(this::toDto).toList();
    }

    @Transactional
    public RecurringExpenseDto create(RecurringExpenseRequest req) {
        return save(RecurringExpense.builder().user(securityUtils.getCurrentUser()).build(), req);
    }

    @Transactional
    public RecurringExpenseDto update(UUID id, RecurringExpenseRequest req) {
        return save(find(id), req);
    }

    @Transactional
    public void delete(UUID id) {
        repository.delete(find(id));
    }

    /** Turns the pending occurrence into a real expense and moves on to the next month. */
    @Transactional
    public ExpenseDto pay(UUID id, PayRecurringRequest req) {
        RecurringExpense r = find(id);
        ExpenseDto paid = expenseService.create(new ExpenseRequest(r.getDescription(), req.amount(), req.date(),
                r.getCategory() != null ? r.getCategory().getId() : null,
                r.getAccount() != null ? r.getAccount().getId() : null,
                r.getCard() != null ? r.getCard().getId() : null,
                null, 1, null, null, null, true));
        skip(id);
        return paid;
    }

    @Transactional
    public void skip(UUID id) {
        RecurringExpense r = find(id);
        r.setNextDue(following(r, r.getNextDue()));
        repository.save(r);
    }

    public static LocalDate following(RecurringExpense r, LocalDate date) {
        return CardCalendar.atDay(YearMonth.from(date).plusMonths(1), r.getDayOfMonth());
    }

    private RecurringExpense find(UUID id) {
        return repository.findByIdAndUser(id, securityUtils.getCurrentUser())
                .orElseThrow(() -> new ResourceNotFoundException("Gasto fijo no encontrado"));
    }

    private RecurringExpenseDto save(RecurringExpense r, RecurringExpenseRequest req) {
        User user = r.getUser();
        if ((req.accountId() == null) == (req.cardId() == null)) {
            throw new BadRequestException("Elegí con qué lo pagás");
        }
        // Keeps "the 31st" when only the amount of a February occurrence is being changed.
        if (!req.nextDue().equals(r.getNextDue())) r.setDayOfMonth(req.nextDue().getDayOfMonth());
        r.setDescription(req.description().trim());
        r.setAmount(req.amount());
        r.setNextDue(req.nextDue());
        r.setCategory(req.categoryId() == null ? null : categoryRepository.findAvailable(req.categoryId(), user)
                .orElseThrow(() -> new ResourceNotFoundException("Categoría no encontrada")));
        r.setAccount(req.accountId() == null ? null : accountRepository.findByIdAndUser(req.accountId(), user)
                .orElseThrow(() -> new ResourceNotFoundException("Cuenta no encontrada")));
        r.setCard(req.cardId() == null ? null : cardRepository.findByIdAndUser(req.cardId(), user)
                .orElseThrow(() -> new ResourceNotFoundException("Tarjeta no encontrada")));
        return toDto(repository.save(r));
    }

    private RecurringExpenseDto toDto(RecurringExpense r) {
        return new RecurringExpenseDto(r.getId(), r.getDescription(), r.getAmount(), r.currency(), r.getDayOfMonth(), r.getNextDue(),
                r.getCategory() != null ? r.getCategory().getId() : null,
                r.getCategory() != null ? r.getCategory().getName() : null,
                r.getAccount() != null ? r.getAccount().getId() : null,
                r.getCard() != null ? r.getCard().getId() : null,
                r.getAccount() != null ? r.getAccount().getName() : r.getCard().getName());
    }
}
