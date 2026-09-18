package com.saldo.investment.repository;

import com.saldo.investment.model.InvestmentThesis;
import com.saldo.user.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InvestmentThesisRepository extends JpaRepository<InvestmentThesis, UUID> {
    List<InvestmentThesis> findByUserOrderByCreatedAtDesc(User user);
    List<InvestmentThesis> findByUserAndSector_IdOrderByCreatedAtDesc(User user, UUID sectorId);
    Optional<InvestmentThesis> findByIdAndUser(UUID id, User user);
}
