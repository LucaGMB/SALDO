package com.saldo.expense.repository;

import com.saldo.expense.model.ExpenseInstallment;
import com.saldo.movement.model.Movement;
import com.saldo.user.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface ExpenseInstallmentRepository extends JpaRepository<ExpenseInstallment, UUID> {

    @Query("SELECT i FROM ExpenseInstallment i JOIN FETCH i.expense e JOIN FETCH e.card " +
           "WHERE e.user = :user AND e.deleted = false AND i.paid = false ORDER BY i.dueDate, e.date")
    List<ExpenseInstallment> findUnpaid(@Param("user") User user);

    @Query("SELECT i FROM ExpenseInstallment i JOIN FETCH i.expense e JOIN FETCH e.card " +
           "WHERE e.user = :user AND e.deleted = false AND i.dueDate BETWEEN :start AND :end")
    List<ExpenseInstallment> findDueBetween(@Param("user") User user, @Param("start") LocalDate start, @Param("end") LocalDate end);

    List<ExpenseInstallment> findByPaymentMovement(Movement movement);
}
