package com.saldo.expense.repository;

import com.saldo.expense.model.RecurringExpense;
import com.saldo.user.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RecurringExpenseRepository extends JpaRepository<RecurringExpense, UUID> {

    List<RecurringExpense> findByUserOrderByNextDue(User user);

    Optional<RecurringExpense> findByIdAndUser(UUID id, User user);
}
