package com.saldo.payment.repository;

import com.saldo.debt.model.Debt;
import com.saldo.payment.model.Payment;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public interface PaymentRepository extends JpaRepository<Payment, UUID> {

    List<Payment> findByDebtOrderByPaidAtAsc(Debt debt);

    List<Payment> findByMovementIdIn(List<UUID> movementIds);

    Page<Payment> findByDebt(Debt debt, Pageable pageable);

    List<Payment> findByDebtIdOrderByPaidAtAsc(UUID debtId);

    @Query("SELECT p.debt.id, SUM(p.amount) FROM Payment p WHERE p.debt.id IN :debtIds GROUP BY p.debt.id")
    List<Object[]> getPaymentTotalsByDebtIds(@Param("debtIds") List<UUID> debtIds);

    @Query("SELECT COALESCE(SUM(p.amount), 0) FROM Payment p WHERE p.debt = :debt")
    BigDecimal getTotalPaidByDebt(@Param("debt") Debt debt);

    List<Payment> findByDebtIn(List<Debt> debts);
}
