package com.saldo.account.repository;

import com.saldo.account.model.Account;
import com.saldo.account.model.AccountType;
import com.saldo.user.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AccountRepository extends JpaRepository<Account, UUID> {

    List<Account> findByUserOrderByCreatedAtAsc(User user);

    List<Account> findByUserAndArchivedFalseOrderByCreatedAtAsc(User user);

    List<Account> findByUserAndTypeAndArchivedFalseOrderByCreatedAtAsc(User user, AccountType type);

    @Query("SELECT a FROM Account a WHERE a.id = :id AND a.user = :user")
    Optional<Account> findByIdAndUser(@Param("id") UUID id, @Param("user") User user);
}
