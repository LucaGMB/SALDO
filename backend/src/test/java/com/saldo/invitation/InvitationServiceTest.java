package com.saldo.invitation;

import com.saldo.audit.service.AuditService;
import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.contact.model.Contact;
import com.saldo.contact.repository.ContactRepository;
import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.invitation.dto.CreateInvitationRequest;
import com.saldo.invitation.dto.InvitationDto;
import com.saldo.invitation.model.Invitation;
import com.saldo.invitation.model.InvitationStatus;
import com.saldo.invitation.repository.InvitationRepository;
import com.saldo.invitation.service.InvitationService;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class InvitationServiceTest {

    @Mock private InvitationRepository invitationRepository;
    @Mock private DebtRepository debtRepository;
    @Mock private ContactRepository contactRepository;
    @Mock private UserRepository userRepository;
    @Mock private AuditService auditService;
    @Mock private SecurityUtils securityUtils;

    @InjectMocks
    private InvitationService invitationService;

    @Captor
    private ArgumentCaptor<Invitation> invitationCaptor;

    private User currentUser;
    private User invitedUser;
    private Debt debt;
    private Contact contact;
    private Invitation invitation;

    @BeforeEach
    void setUp() {
        currentUser = User.builder()
                .id(UUID.randomUUID())
                .email("sender@example.com")
                .displayName("Sender")
                .googleId("google-sender")
                .build();

        invitedUser = User.builder()
                .id(UUID.randomUUID())
                .email("invited@example.com")
                .displayName("Invited")
                .googleId("google-invited")
                .build();

        debt = Debt.builder()
                .id(UUID.randomUUID())
                .creator(currentUser)
                .creditorUser(currentUser)
                .debtorUser(invitedUser)
                .description("Test debt")
                .originalAmount(new java.math.BigDecimal("500.00"))
                .originalCurrency("USD")
                .status(DebtStatus.ACTIVA)
                .build();

        contact = Contact.builder()
                .id(UUID.randomUUID())
                .owner(currentUser)
                .firstName("Juan")
                .build();

        invitation = Invitation.builder()
                .id(UUID.randomUUID())
                .debt(debt)
                .invitedBy(currentUser)
                .invitedUser(invitedUser)
                .invitedEmail(invitedUser.getEmail())
                .token("test-token-123")
                .status(InvitationStatus.PENDIENTE)
                .expiresAt(OffsetDateTime.now(ZoneOffset.UTC).plusDays(6))
                .build();

        when(securityUtils.getCurrentUser()).thenReturn(currentUser);
    }

    @Test
    void create_savesInvitation() {
        var req = new CreateInvitationRequest(debt.getId(), "invited@example.com");

        when(debtRepository.findByIdForUser(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));
        when(invitationRepository.existsByDebtAndInvitedEmailAndStatus(debt, "invited@example.com", InvitationStatus.PENDIENTE))
                .thenReturn(false);
        when(invitationRepository.save(any(Invitation.class))).thenAnswer(inv -> {
            Invitation i = inv.getArgument(0);
            i.setId(UUID.randomUUID());
            return i;
        });
        doNothing().when(auditService).log(any(), any(), any(), any(), any(), any(), any());

        InvitationDto result = invitationService.create(req);

        assertThat(result.status()).isEqualTo(InvitationStatus.PENDIENTE);
        assertThat(result.invitedEmail()).isEqualTo("invited@example.com");
        verify(invitationRepository).save(any(Invitation.class));
    }

    @Test
    void create_throwsWhenDebtNotFound() {
        var req = new CreateInvitationRequest(debt.getId(), "invited@example.com");

        when(debtRepository.findByIdForUser(debt.getId(), currentUser))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> invitationService.create(req))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void create_throwsWhenDuplicatePending() {
        var req = new CreateInvitationRequest(debt.getId(), "invited@example.com");

        when(debtRepository.findByIdForUser(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));
        when(invitationRepository.existsByDebtAndInvitedEmailAndStatus(debt, "invited@example.com", InvitationStatus.PENDIENTE))
                .thenReturn(true);

        assertThatThrownBy(() -> invitationService.create(req))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void getByToken_returnsInvitation() {
        when(invitationRepository.findByToken("test-token")).thenReturn(Optional.of(invitation));

        InvitationDto result = invitationService.getByToken("test-token");

        assertThat(result.status()).isEqualTo(InvitationStatus.PENDIENTE);
    }

    @Test
    void getByToken_throwsWhenNotFound() {
        when(invitationRepository.findByToken("invalid")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> invitationService.getByToken("invalid"))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void accept_acceptsInvitationAndLinksDebt() {
        invitation.setContact(null);

        when(securityUtils.getCurrentUser()).thenReturn(invitedUser);
        when(invitationRepository.findByToken("test-token")).thenReturn(Optional.of(invitation));
        when(invitationRepository.save(any(Invitation.class))).thenReturn(invitation);
        doNothing().when(auditService).log(any(), any(), any(), any(), any(), any(), any());

        InvitationDto result = invitationService.accept("test-token");

        assertThat(result.status()).isEqualTo(InvitationStatus.ACEPTADA);
        verify(invitationRepository).save(any(Invitation.class));
        verify(debtRepository).save(debt);
    }

    @Test
    void accept_acceptsWithContactAndCreatesMirror() {
        contact.setLinkedUser(invitedUser);
        invitation.setContact(contact);

        when(securityUtils.getCurrentUser()).thenReturn(invitedUser);
        when(invitationRepository.findByToken("test-token")).thenReturn(Optional.of(invitation));
        when(invitationRepository.save(any(Invitation.class))).thenReturn(invitation);
        when(contactRepository.save(any(Contact.class))).thenAnswer(inv -> inv.getArgument(0));
        when(contactRepository.findByOwnerAndLinkedUser(invitedUser, currentUser)).thenReturn(Optional.empty());
        doNothing().when(auditService).log(any(), any(), any(), any(), any(), any(), any());

        InvitationDto result = invitationService.accept("test-token");

        assertThat(result.status()).isEqualTo(InvitationStatus.ACEPTADA);
        verify(contactRepository, times(2)).save(any(Contact.class));
    }

    @Test
    void accept_throwsWhenAlreadyResponded() {
        invitation.setStatus(InvitationStatus.ACEPTADA);

        when(invitationRepository.findByToken("test-token")).thenReturn(Optional.of(invitation));

        assertThatThrownBy(() -> invitationService.accept("test-token"))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void accept_throwsWhenExpired() {
        invitation.setExpiresAt(OffsetDateTime.now(ZoneOffset.UTC).minusDays(1));

        when(securityUtils.getCurrentUser()).thenReturn(invitedUser);
        when(invitationRepository.findByToken("test-token")).thenReturn(Optional.of(invitation));

        assertThatThrownBy(() -> invitationService.accept("test-token"))
                .isInstanceOf(BadRequestException.class);

        assertThat(invitation.getStatus()).isEqualTo(InvitationStatus.EXPIRADA);
    }

    @Test
    void decline_setsRechazada() {
        when(securityUtils.getCurrentUser()).thenReturn(invitedUser);
        when(invitationRepository.findByToken("test-token")).thenReturn(Optional.of(invitation));
        when(invitationRepository.save(any(Invitation.class))).thenReturn(invitation);
        doNothing().when(auditService).log(any(), any(), any(), any(), any(), any(), any());

        InvitationDto result = invitationService.decline("test-token");

        assertThat(result.status()).isEqualTo(InvitationStatus.RECHAZADA);
    }

    @Test
    void cancel_cancelsOwnPendingInvitation() {
        when(invitationRepository.findById(invitation.getId())).thenReturn(Optional.of(invitation));
        when(invitationRepository.save(any(Invitation.class))).thenReturn(invitation);
        doNothing().when(auditService).log(any(), any(), any(), any(), any(), any(), any());

        invitationService.cancel(invitation.getId());

        assertThat(invitation.getStatus()).isEqualTo(InvitationStatus.CANCELADA);
    }

    @Test
    void cancel_throwsWhenNotOwn() {
        User otherUser = User.builder()
                .id(UUID.randomUUID())
                .email("other@example.com")
                .build();
        invitation.setInvitedBy(otherUser);

        when(invitationRepository.findById(invitation.getId())).thenReturn(Optional.of(invitation));

        assertThatThrownBy(() -> invitationService.cancel(invitation.getId()))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void cancel_throwsWhenNotPending() {
        invitation.setStatus(InvitationStatus.ACEPTADA);

        when(invitationRepository.findById(invitation.getId())).thenReturn(Optional.of(invitation));

        assertThatThrownBy(() -> invitationService.cancel(invitation.getId()))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void listSent_returnsSentInvitations() {
        when(invitationRepository.findByInvitedByOrderByCreatedAtDesc(currentUser))
                .thenReturn(List.of(invitation));

        var result = invitationService.listSent();

        assertThat(result).hasSize(1);
    }

    @Test
    void listSentPaged_returnsPaged() {
        var pageable = PageRequest.of(0, 10);
        var page = new PageImpl<>(List.of(invitation), pageable, 1);

        when(invitationRepository.findByInvitedBy(currentUser, pageable)).thenReturn(page);

        var result = invitationService.listSentPaged(pageable);

        assertThat(result.content()).hasSize(1);
    }

    @Test
    void listReceived_returnsReceived() {
        when(invitationRepository.findByInvitedUserOrderByCreatedAtDesc(invitedUser))
                .thenReturn(List.of(invitation));
        when(securityUtils.getCurrentUser()).thenReturn(invitedUser);

        invitation.setInvitedUser(invitedUser);

        var result = invitationService.listReceived();

        assertThat(result).hasSize(1);
    }

    @Test
    void toDto_returnsCorrectMapping() {
        InvitationDto dto = invitationService.toDto(invitation);

        assertThat(dto.type()).isEqualTo("DEBT");
        assertThat(dto.token()).isEqualTo("test-token-123");
        assertThat(dto.invitedByEmail()).isEqualTo("sender@example.com");
    }
}
