package com.saldo.investment.repository;

import com.saldo.investment.model.InvestmentSector;
import com.saldo.user.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InvestmentSectorRepository extends JpaRepository<InvestmentSector, UUID> {
    List<InvestmentSector> findByUserOrderByCreatedAtAsc(User user);
    Optional<InvestmentSector> findByIdAndUser(UUID id, User user);

    boolean existsByUser(User user);
}
