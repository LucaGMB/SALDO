package com.saldo.expense.service;

import com.saldo.category.model.Category;
import com.saldo.expense.model.Expense;
import com.saldo.expense.model.ExpenseInstallment;
import com.saldo.expense.repository.ExpenseInstallmentRepository;
import com.saldo.expense.repository.ExpenseRepository;
import com.saldo.movement.model.Movement;
import com.saldo.movement.model.MovementType;
import com.saldo.movement.repository.MovementRepository;
import com.saldo.common.Money;
import com.saldo.user.model.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * The only place that decides what counts as spent: my share of each expense, once.
 * Card purchases count installment by installment, on the date each one is due.
 */
@Service
@RequiredArgsConstructor
public class SpendingService {

    public static final String PAID_BY_OTHER = "Pagó otra persona";
    public static final String NO_CATEGORY = "Sin categoría";

    private final ExpenseRepository expenseRepository;
    private final ExpenseInstallmentRepository installmentRepository;
    private final MovementRepository movementRepository;

    public record Spent(String category, String method, String currency, BigDecimal amount) {}

    public List<Spent> between(User user, LocalDate start, LocalDate end) {
        List<Spent> spent = new ArrayList<>();
        for (Expense e : expenseRepository.findByUserAndDateBetween(user, start, end)) {
            if (e.getCard() != null) continue;
            spent.add(new Spent(name(e.getCategory()), e.getAccount() != null ? e.getAccount().getName() : PAID_BY_OTHER,
                    e.getCurrency(), e.getMyShare()));
        }
        for (ExpenseInstallment i : installmentRepository.findDueBetween(user, start, end)) {
            Expense e = i.getExpense();
            spent.add(new Spent(name(e.getCategory()), e.getCard().getName(), e.getCurrency(),
                    Money.split(e.getMyShare(), e.getInstallmentCount()).get(i.getNumber() - 1)));
        }
        for (Movement m : movementRepository.findByUserAndDateBetween(user, start, end)) {
            if (isPlainExpense(m)) {
                String method = m.getAccount() != null ? m.getAccount().getName()
                        : m.getCard() != null ? m.getCard().getName() : "Sin medio";
                spent.add(new Spent(name(m.getCategory()), method, m.getCurrency(), m.getAmount()));
            }
        }
        return spent;
    }

    /** Movements that are not the cash side of an expense, a loan, a repayment or a card statement. */
    private static boolean isPlainExpense(Movement m) {
        return m.getType() == MovementType.EXPENSE && m.getExpenseId() == null && m.getDebt() == null && !m.isCardPayment();
    }

    private static String name(Category category) {
        return category != null ? category.getName() : NO_CATEGORY;
    }
}
