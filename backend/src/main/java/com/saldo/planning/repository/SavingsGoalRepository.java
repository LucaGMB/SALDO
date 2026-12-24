package com.saldo.planning.repository;

import com.saldo.planning.model.SavingsGoal;
import com.saldo.user.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SavingsGoalRepository extends JpaRepository<SavingsGoal, UUID> {

    List<SavingsGoal> findByUserOrderByPriority(User user);

    Optional<SavingsGoal> findByIdAndUser(UUID id, User user);
}
