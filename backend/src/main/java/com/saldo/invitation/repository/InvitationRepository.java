package com.saldo.invitation.repository;

import com.saldo.contact.model.Contact;
import com.saldo.debt.model.Debt;
import com.saldo.invitation.model.Invitation;
import com.saldo.invitation.model.InvitationStatus;
import com.saldo.user.model.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InvitationRepository extends JpaRepository<Invitation, UUID> {

    Optional<Invitation> findByToken(String token);

    List<Invitation> findByInvitedByOrderByCreatedAtDesc(User user);

    Page<Invitation> findByInvitedBy(User user, Pageable pageable);

    List<Invitation> findByInvitedEmailAndStatusOrderByCreatedAtDesc(String email, InvitationStatus status);

    Page<Invitation> findByInvitedEmailAndStatus(String email, InvitationStatus status, Pageable pageable);

    boolean existsByDebtAndInvitedEmailAndStatus(Debt debt, String invitedEmail, InvitationStatus status);

    boolean existsByContactAndStatus(Contact contact, InvitationStatus status);

    boolean existsByContactAndInvitedUserAndStatus(Contact contact, User invitedUser, InvitationStatus status);

    boolean existsByDebtAndInvitedUserAndStatus(Debt debt, User invitedUser, InvitationStatus status);

    List<Invitation> findByInvitedUserOrderByCreatedAtDesc(User user);

    Page<Invitation> findByInvitedUser(User user, Pageable pageable);

    void deleteByContact(Contact contact);
}
