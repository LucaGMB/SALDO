package com.saldo.card.repository;

import com.saldo.card.model.Card;
import com.saldo.user.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CardRepository extends JpaRepository<Card, Long> {

    List<Card> findByUserOrderByNameAsc(User user);

    Optional<Card> findByIdAndUser(Long id, User user);
}
