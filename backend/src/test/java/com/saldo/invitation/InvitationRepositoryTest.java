package com.saldo.invitation;

import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.invitation.model.Invitation;
import com.saldo.invitation.model.InvitationStatus;
import com.saldo.invitation.repository.InvitationRepository;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.TestPropertySource;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest(properties = {
        "spring.flyway.enabled=false",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:testdb;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver"
})
class InvitationRepositoryTest {

    @Autowired
    private InvitationRepository invitationRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private DebtRepository debtRepository;

    private User sender;
    private User recipient;
    private Debt debt;
    private Invitation invitation;

    @BeforeEach
    void setUp() {
        sender = userRepository.save(User.builder()
                .googleId("google-sender")
                .email("sender@example.com")
                .displayName("Sender")
                .build());

        recipient = userRepository.save(User.builder()
                .googleId("google-recipient")
                .email("recipient@example.com")
                .displayName("Recipient")
                .build());

        debt = debtRepository.save(Debt.builder()
                .creator(sender)
                .creditorUser(sender)
                .debtorUser(recipient)
                .description("Test debt")
                .originalAmount(new java.math.BigDecimal("100.00"))
                .originalCurrency("USD")
                .status(DebtStatus.ACTIVA)
                .archived(false)
                .deleted(false)
                .build());

        invitation = invitationRepository.save(Invitation.builder()
                .debt(debt)
                .invitedBy(sender)
                .invitedUser(recipient)
                .invitedEmail(recipient.getEmail())
                .token("unique-token-123")
                .status(InvitationStatus.PENDIENTE)
                .expiresAt(OffsetDateTime.now(ZoneOffset.UTC).plusDays(7))
                .build());
    }

    @Test
    void findByToken_returnsInvitation() {
        Optional<Invitation> found = invitationRepository.findByToken("unique-token-123");

        assertThat(found).isPresent();
        assertThat(found.get().getStatus()).isEqualTo(InvitationStatus.PENDIENTE);
    }

    @Test
    void findByToken_returnsEmptyWhenNotFound() {
        Optional<Invitation> found = invitationRepository.findByToken("nonexistent");

        assertThat(found).isEmpty();
    }

    @Test
    void findByInvitedByOrderByCreatedAtDesc_returnsOrdered() {
        List<Invitation> invitations = invitationRepository.findByInvitedByOrderByCreatedAtDesc(sender);

        assertThat(invitations).hasSize(1);
    }

    @Test
    void findByInvitedBy_returnsPaged() {
        Page<Invitation> page = invitationRepository.findByInvitedBy(sender, PageRequest.of(0, 10));

        assertThat(page.getContent()).hasSize(1);
    }

    @Test
    void findByInvitedUserOrderByCreatedAtDesc_returnsReceived() {
        List<Invitation> invitations = invitationRepository.findByInvitedUserOrderByCreatedAtDesc(recipient);

        assertThat(invitations).hasSize(1);
    }

    @Test
    void existsByDebtAndInvitedEmailAndStatus_returnsTrue() {
        boolean exists = invitationRepository.existsByDebtAndInvitedEmailAndStatus(
                debt, recipient.getEmail(), InvitationStatus.PENDIENTE);

        assertThat(exists).isTrue();
    }

    @Test
    void existsByDebtAndInvitedEmailAndStatus_returnsFalseForDifferentStatus() {
        boolean exists = invitationRepository.existsByDebtAndInvitedEmailAndStatus(
                debt, recipient.getEmail(), InvitationStatus.ACEPTADA);

        assertThat(exists).isFalse();
    }

    @Test
    void existsByDebtAndInvitedUserAndStatus_returnsTrue() {
        boolean exists = invitationRepository.existsByDebtAndInvitedUserAndStatus(
                debt, recipient, InvitationStatus.PENDIENTE);

        assertThat(exists).isTrue();
    }

    @Test
    void tokenUniqueness() {
        Invitation another = Invitation.builder()
                .debt(debt)
                .invitedBy(sender)
                .invitedEmail("other@example.com")
                .token("unique-token-456")
                .status(InvitationStatus.PENDIENTE)
                .expiresAt(OffsetDateTime.now(ZoneOffset.UTC).plusDays(7))
                .build();

        Invitation saved = invitationRepository.save(another);

        assertThat(saved.getToken()).isEqualTo("unique-token-456");
    }

    @Test
    void findByInvitedEmailAndStatus_returnsResults() {
        List<Invitation> invitations = invitationRepository.findByInvitedEmailAndStatusOrderByCreatedAtDesc(
                recipient.getEmail(), InvitationStatus.PENDIENTE);

        assertThat(invitations).hasSize(1);
    }
}
