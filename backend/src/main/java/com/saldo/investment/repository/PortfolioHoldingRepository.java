package com.saldo.investment.repository;

import com.saldo.investment.model.PortfolioHolding;
import com.saldo.user.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PortfolioHoldingRepository extends JpaRepository<PortfolioHolding, UUID> {
    List<PortfolioHolding> findByUserOrderByCreatedAtDesc(User user);
    List<PortfolioHolding> findByUserAndSector_IdOrderByCreatedAtDesc(User user, UUID sectorId);
    Optional<PortfolioHolding> findByIdAndUser(UUID id, User user);
}
