package com.saldo.planning.repository;

import com.saldo.planning.model.SavingsEntry;
import com.saldo.user.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SavingsEntryRepository extends JpaRepository<SavingsEntry, UUID> {

    List<SavingsEntry> findByUserOrderByDate(User user);

    Optional<SavingsEntry> findByIdAndUser(UUID id, User user);
}
