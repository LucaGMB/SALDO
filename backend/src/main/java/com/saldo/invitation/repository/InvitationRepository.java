package com.saldo.invitation.repository;

import com.saldo.invitation.model.Invitation;
import com.saldo.invitation.model.InvitationStatus;
import com.saldo.user.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InvitationRepository extends JpaRepository<Invitation, UUID> {

    Optional<Invitation> findByToken(String token);

    List<Invitation> findByInvitedByOrderByCreatedAtDesc(User user);

    List<Invitation> findByInvitedEmailAndStatusOrderByCreatedAtDesc(String email, InvitationStatus status);
}
