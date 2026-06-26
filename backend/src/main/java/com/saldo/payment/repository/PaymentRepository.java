package com.saldo.payment.repository;

import com.saldo.debt.model.Debt;
import com.saldo.payment.model.Payment;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface PaymentRepository extends JpaRepository<Payment, UUID> {

    List<Payment> findByDebtOrderByPaidAtAsc(Debt debt);

    Page<Payment> findByDebt(Debt debt, Pageable pageable);

    List<Payment> findByDebtIdOrderByPaidAtAsc(UUID debtId);
}
