package com.saldo.invitation.repository;

import com.saldo.contact.model.Contact;
import com.saldo.debt.model.Debt;
import com.saldo.invitation.model.Invitation;
import com.saldo.invitation.model.InvitationStatus;
import com.saldo.user.model.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InvitationRepository extends JpaRepository<Invitation, UUID> {

    Optional<Invitation> findByToken(String token);

    List<Invitation> findByInvitedByOrderByCreatedAtDesc(User user);

    @Query("""
            SELECT i FROM Invitation i
            LEFT JOIN FETCH i.debt d
            LEFT JOIN FETCH d.creditorContact cc
            LEFT JOIN FETCH cc.linkedUser
            LEFT JOIN FETCH d.creditorUser
            LEFT JOIN FETCH d.debtorContact dc
            LEFT JOIN FETCH dc.linkedUser
            LEFT JOIN FETCH d.debtorUser
            LEFT JOIN FETCH i.contact c
            LEFT JOIN FETCH i.invitedUser
            LEFT JOIN FETCH i.acceptedBy
            WHERE i.invitedBy = :user
            ORDER BY i.createdAt DESC
            """)
    List<Invitation> findByInvitedByWithFetch(@Param("user") User user);

    Page<Invitation> findByInvitedBy(User user, Pageable pageable);

    List<Invitation> findByInvitedEmailAndStatusOrderByCreatedAtDesc(String email, InvitationStatus status);

    Page<Invitation> findByInvitedEmailAndStatus(String email, InvitationStatus status, Pageable pageable);

    boolean existsByDebtAndInvitedEmailAndStatus(Debt debt, String invitedEmail, InvitationStatus status);

    boolean existsByContactAndStatus(Contact contact, InvitationStatus status);

    boolean existsByContactAndInvitedUserAndStatus(Contact contact, User invitedUser, InvitationStatus status);

    boolean existsByDebtAndInvitedUserAndStatus(Debt debt, User invitedUser, InvitationStatus status);

    List<Invitation> findByInvitedUserOrderByCreatedAtDesc(User user);

    Page<Invitation> findByInvitedUser(User user, Pageable pageable);

    @Query("""
            SELECT COUNT(i) FROM Invitation i
            WHERE i.status = :status
              AND (i.invitedEmail = :email OR i.invitedUser.id = :userId)
            """)
    long countByStatusAndInvitedEmailOrInvitedUser(@Param("status") InvitationStatus status,
                                                    @Param("email") String email,
                                                    @Param("userId") UUID userId);

    void deleteByContact(Contact contact);
}
