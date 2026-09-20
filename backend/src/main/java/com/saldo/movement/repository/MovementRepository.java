package com.saldo.movement.repository;

import com.saldo.movement.model.Movement;
import com.saldo.movement.model.MovementType;
import com.saldo.user.model.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MovementRepository extends JpaRepository<Movement, UUID> {

    @Query("SELECT m FROM Movement m WHERE m.id = :id AND m.user = :user")
    Optional<Movement> findByIdAndUser(@Param("id") UUID id, @Param("user") User user);

    @Query("SELECT m FROM Movement m WHERE m.user = :user " +
           "AND (:type IS NULL OR m.type = :type) " +
           "AND (:accountId IS NULL OR m.account.id = :accountId OR m.destinationAccount.id = :accountId) " +
           "AND (:categoryId IS NULL OR m.category.id = :categoryId) " +
           "AND (cast(:startDate as date) IS NULL OR m.date >= :startDate) " +
           "AND (cast(:endDate as date) IS NULL OR m.date <= :endDate) " +
           "ORDER BY m.date DESC, m.createdAt DESC")
    Page<Movement> findFiltered(
            @Param("user") User user,
            @Param("type") MovementType type,
            @Param("accountId") UUID accountId,
            @Param("categoryId") UUID categoryId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate,
            Pageable pageable
    );

    @Query("SELECT m FROM Movement m WHERE m.user = :user AND m.date >= :startDate AND m.date <= :endDate")
    List<Movement> findByUserAndDateBetween(
            @Param("user") User user,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    @Query("SELECT m FROM Movement m WHERE m.user = :user AND m.deleted = false AND (m.account.id = :accountId OR m.destinationAccount.id = :accountId)")
    List<Movement> findAllActiveByAccount(@Param("user") User user, @Param("accountId") UUID accountId);
}
