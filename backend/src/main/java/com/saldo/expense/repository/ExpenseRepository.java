package com.saldo.expense.repository;

import com.saldo.expense.model.Expense;
import com.saldo.user.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExpenseRepository extends JpaRepository<Expense, UUID> {

    Optional<Expense> findByIdAndUser(UUID id, User user);

    List<Expense> findByUserAndDateBetween(User user, LocalDate start, LocalDate end);

    @Query("SELECT e FROM Expense e WHERE e.user = :user AND e.installmentCount > 1 ORDER BY e.date DESC, e.createdAt DESC")
    List<Expense> findInInstallments(@Param("user") User user);
}
