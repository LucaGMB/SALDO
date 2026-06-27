package com.saldo.contact.repository;

import com.saldo.contact.model.Contact;
import com.saldo.user.model.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ContactRepository extends JpaRepository<Contact, UUID> {

    List<Contact> findByOwnerOrderByFirstNameAsc(User owner);

    Page<Contact> findByOwner(User owner, Pageable pageable);

    Optional<Contact> findByIdAndOwner(UUID id, User owner);

    boolean existsByIdAndOwner(UUID id, User owner);

    Optional<Contact> findByOwnerAndLinkedUser(User owner, User linkedUser);
}
