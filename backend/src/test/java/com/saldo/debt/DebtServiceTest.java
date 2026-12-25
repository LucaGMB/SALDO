package com.saldo.debt;

import com.saldo.audit.service.AuditService;
import com.saldo.card.model.Card;
import com.saldo.card.repository.CardRepository;
import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.contact.model.Contact;
import com.saldo.contact.repository.ContactRepository;
import com.saldo.debt.dto.*;
import com.saldo.debt.model.*;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.debt.service.DebtService;
import com.saldo.debt.service.InterestCalculator;
import com.saldo.invitation.model.Invitation;
import com.saldo.invitation.model.InvitationStatus;
import com.saldo.invitation.repository.InvitationRepository;
import com.saldo.payment.model.Payment;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.payment.service.BalanceCalculator;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

// Note: These tests use mockito-inline for final class support

@ExtendWith(MockitoExtension.class)
class DebtServiceTest {

    @Mock private DebtRepository debtRepository;
    @Mock private PaymentRepository paymentRepository;
    @Mock private UserRepository userRepository;
    @Mock private ContactRepository contactRepository;
    @Mock private InvitationRepository invitationRepository;
    @Mock private AuditService auditService;
    @Mock private InterestCalculator interestCalculator;
    @Mock private BalanceCalculator balanceCalculator;
    @Mock private CardRepository cardRepository;
    @Mock private SecurityUtils securityUtils;

    @InjectMocks
    private DebtService debtService;

    private User currentUser;
    private User otherUser;
    private Contact contact;
    private Debt debt;

    @BeforeEach
    void setUp() {
        currentUser = User.builder()
                .id(UUID.randomUUID())
                .email("me@example.com")
                .displayName("Current User")
                .googleId("google-current")
                .build();

        otherUser = User.builder()
                .id(UUID.randomUUID())
                .email("other@example.com")
                .displayName("Other User")
                .googleId("google-other")
                .build();

        contact = Contact.builder()
                .id(UUID.randomUUID())
                .owner(currentUser)
                .firstName("Juan")
                .lastName("Perez")
                .build();

        debt = Debt.builder()
                .id(UUID.randomUUID())
                .creator(currentUser)
                .creditorUser(currentUser)
                .debtorContact(contact)
                .description("Test debt")
                .originalAmount(new BigDecimal("1000.00"))
                .originalCurrency("USD")
                .dueDate(LocalDate.now().plusDays(30))
                .status(DebtStatus.ACTIVA)
                .archived(false)
                .deleted(false)
                .build();

        when(securityUtils.getCurrentUser()).thenReturn(currentUser);
    }

    @Test
    void listForCurrentUser_returnsPagedResults() {
        Pageable pageable = PageRequest.of(0, 10);
        List<Debt> debts = List.of(debt);
        Page<Debt> page = new PageImpl<>(debts, pageable, 1);

        when(debtRepository.findPageForUserFiltered(currentUser, null, false, pageable))
                .thenReturn(page);

        var result = debtService.listForCurrentUser(null, false, false, pageable);

        assertThat(result.content()).hasSize(1);
        assertThat(result.content().get(0).description()).isEqualTo("Test debt");
    }

    @Test
    void getForCurrentUser_throwsWhenNotFound() {
        when(debtRepository.findByIdForUser(debt.getId(), currentUser))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> debtService.getForCurrentUser(debt.getId()))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void create_savesDebtWithValidData() {
        var req = new CreateDebtRequest(
                "New debt", new BigDecimal("500.00"), "USD", null,
                null, null, LocalDate.now().plusDays(15),
                currentUser.getId(), null, otherUser.getId(), null,
                null, null, null
        );

        when(userRepository.findById(currentUser.getId())).thenReturn(Optional.of(currentUser));
        when(userRepository.findById(otherUser.getId())).thenReturn(Optional.of(otherUser));
        when(debtRepository.save(any(Debt.class))).thenAnswer(inv -> {
            Debt d = inv.getArgument(0);
            d.setId(UUID.randomUUID());
            return d;
        });
        doNothing().when(auditService).log(any(), any(), any(), any(), any(), any(), any());

        var result = debtService.create(req);

        assertThat(result.description()).isEqualTo("New debt");
        assertThat(result.originalAmount()).isEqualByComparingTo(new BigDecimal("500.00"));
        verify(debtRepository).save(any(Debt.class));
    }

    @Test
    void create_throwsWhenDuplicateParticipantTypes() {
        var req = new CreateDebtRequest(
                "Test", new BigDecimal("100"), "USD", null,
                null, null, null,
                currentUser.getId(), UUID.randomUUID(), otherUser.getId(), null,
                null, null, null
        );

        assertThatThrownBy(() -> debtService.create(req))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void create_throwsWhenSameUserIsCreditorAndDebtor() {
        var req = new CreateDebtRequest(
                "Test", new BigDecimal("100"), "USD", null,
                null, null, null,
                currentUser.getId(), null, currentUser.getId(), null,
                null, null, null
        );

        assertThatThrownBy(() -> debtService.create(req))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void create_withInstallments_generatesChildren() {
        var items = List.of(
                new InstallmentItemRequest(1, new BigDecimal("250.00"), LocalDate.now().plusDays(30), LocalDate.now().plusDays(45)),
                new InstallmentItemRequest(2, new BigDecimal("250.00"), LocalDate.now().plusDays(60), LocalDate.now().plusDays(75))
        );
        var instCfg = new InstallmentConfigRequest(true, "MANUAL", 2, null, null, items, null);

        var req = new CreateDebtRequest(
                "Installment debt", new BigDecimal("500.00"), "USD", null,
                null, null, null,
                currentUser.getId(), null, otherUser.getId(), null,
                null, null, instCfg
        );

        when(userRepository.findById(currentUser.getId())).thenReturn(Optional.of(currentUser));
        when(userRepository.findById(otherUser.getId())).thenReturn(Optional.of(otherUser));
        when(debtRepository.save(any(Debt.class))).thenAnswer(inv -> {
            Debt d = inv.getArgument(0);
            d.setId(UUID.randomUUID());
            return d;
        });
        when(debtRepository.saveAll(anyList())).thenAnswer(inv -> inv.getArgument(0));
        doNothing().when(auditService).log(any(), any(), any(), any(), any(), any(), any());

        var result = debtService.create(req);

        assertThat(result.installmentCount()).isEqualTo(2);
        verify(debtRepository).saveAll(anyList());
    }

    @Test
    void update_changesDescription() {
        var updateReq = new UpdateDebtRequest(
                "Updated description", null, null, null, null, null, null, null, null, null, null
        );

        when(debtRepository.findByIdForUser(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));
        when(debtRepository.save(any(Debt.class))).thenReturn(debt);
        when(paymentRepository.findByDebtOrderByPaidAtAsc(debt)).thenReturn(List.of());
        when(balanceCalculator.calculate(eq(debt), any())).thenReturn(BigDecimal.ZERO);
        when(interestCalculator.calculate(any(), any(), any())).thenReturn(BigDecimal.ZERO);
        doNothing().when(auditService).log(any(), any(), any(), any(), any(), any(), any());

        var result = debtService.update(debt.getId(), updateReq);

        assertThat(result.description()).isEqualTo("Updated description");
    }

    @Test
    void update_throwsForArchivedDebt() {
        debt.setStatus(DebtStatus.ARCHIVADA);
        when(debtRepository.findByIdForUser(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));

        var updateReq = new UpdateDebtRequest(
                "Updated", null, null, null, null, null, null, null, null, null, null
        );

        assertThatThrownBy(() -> debtService.update(debt.getId(), updateReq))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void archive_setsArchivedAndCascades() {
        Debt child = Debt.builder()
                .id(UUID.randomUUID())
                .parentDebt(debt)
                .status(DebtStatus.ACTIVA)
                .archived(false)
                .deleted(false)
                .build();

        when(debtRepository.findByIdForUser(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));
        when(debtRepository.findByParentDebtAndDeletedFalseOrderByInstallmentNumberAsc(debt))
                .thenReturn(List.of(child));
        doNothing().when(auditService).log(any(), any(), any(), any(), any(), any(), any());

        debtService.archive(debt.getId());

        assertThat(debt.isArchived()).isTrue();
        assertThat(debt.getStatus()).isEqualTo(DebtStatus.ARCHIVADA);
        assertThat(child.isArchived()).isTrue();
        assertThat(child.getStatus()).isEqualTo(DebtStatus.ARCHIVADA);
        verify(debtRepository).save(debt);
        verify(debtRepository).saveAll(List.of(child));
    }

    @Test
    void bulkPay_paysAllDebts() {
        Payment payment = Payment.builder()
                .id(UUID.randomUUID())
                .amount(new BigDecimal("400.00"))
                .currency("USD")
                .build();

        when(debtRepository.findByIdForUserWithLock(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));
        when(paymentRepository.findByDebtOrderByPaidAtAsc(debt))
                .thenReturn(List.of(payment));
        when(balanceCalculator.calculate(eq(debt), any()))
                .thenReturn(new BigDecimal("600.00"));
        when(paymentRepository.save(any(Payment.class))).thenAnswer(inv -> inv.getArgument(0));
        when(debtRepository.save(any(Debt.class))).thenReturn(debt);
        doNothing().when(auditService).log(any(), any(), any(), any(), any(), any(), any());

        debtService.bulkPay(List.of(debt.getId()));

        assertThat(debt.getStatus()).isEqualTo(DebtStatus.PAGADA);
        verify(paymentRepository).save(any(Payment.class));
    }

    @Test
    void bulkPay_skipsInstallmentParent() {
        debt.setInstallmentCount(3);
        when(debtRepository.findByIdForUserWithLock(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));

        debtService.bulkPay(List.of(debt.getId()));

        verify(paymentRepository, never()).save(any(Payment.class));
    }

    @Test
    void bulkArchive_archivesParentAndInstallments() {
        debt.setInstallmentCount(2);
        Debt firstInstallment = Debt.builder()
                .id(UUID.randomUUID())
                .parentDebt(debt)
                .archived(false)
                .build();
        Debt secondInstallment = Debt.builder()
                .id(UUID.randomUUID())
                .parentDebt(debt)
                .archived(false)
                .build();

        when(debtRepository.findByIdForUser(debt.getId(), currentUser)).thenReturn(Optional.of(debt));
        when(debtRepository.findByParentDebt(debt)).thenReturn(List.of(firstInstallment, secondInstallment));

        debtService.bulkArchive(List.of(debt.getId()), true);

        assertThat(debt.isArchived()).isTrue();
        assertThat(firstInstallment.isArchived()).isTrue();
        assertThat(secondInstallment.isArchived()).isTrue();
        verify(debtRepository).saveAll(List.of(firstInstallment, secondInstallment));
        verify(debtRepository).save(debt);
    }

    @Test
    void bulkArchive_unarchivesParentAndInstallments() {
        debt.setInstallmentCount(2);
        debt.setArchived(true);
        Debt installment = Debt.builder()
                .id(UUID.randomUUID())
                .parentDebt(debt)
                .archived(true)
                .build();

        when(debtRepository.findByIdForUser(debt.getId(), currentUser)).thenReturn(Optional.of(debt));
        when(debtRepository.findByParentDebt(debt)).thenReturn(List.of(installment));

        debtService.bulkArchive(List.of(debt.getId()), false);

        assertThat(debt.isArchived()).isFalse();
        assertThat(installment.isArchived()).isFalse();
        verify(debtRepository).saveAll(List.of(installment));
        verify(debtRepository).save(debt);
    }

    @Test
    void create_withCard_createsSingleDebtNoChildren() {
        Card card = Card.builder().id(1L).user(currentUser).name("Visa").build();
        var instCfg = new InstallmentConfigRequest(
                true, "AUTO", 1, LocalDate.now().plusDays(10), LocalDate.now().plusDays(25), null, 1L);

        var req = new CreateDebtRequest(
                "Card debt", new BigDecimal("500.00"), "USD", null,
                null, null, null,
                currentUser.getId(), null, otherUser.getId(), null,
                null, null, instCfg
        );

        when(userRepository.findById(currentUser.getId())).thenReturn(Optional.of(currentUser));
        when(userRepository.findById(otherUser.getId())).thenReturn(Optional.of(otherUser));
        when(cardRepository.findByIdAndUser(1L, currentUser)).thenReturn(Optional.of(card));
        when(debtRepository.save(any(Debt.class))).thenAnswer(inv -> {
            Debt d = inv.getArgument(0);
            d.setId(UUID.randomUUID());
            return d;
        });
        doNothing().when(auditService).log(any(), any(), any(), any(), any(), any(), any());

        var result = debtService.create(req);

        // Card debt keeps the installment count as info but generates NO child installments.
        assertThat(result.installmentCount()).isEqualTo(1);
        assertThat(result.cardId()).isEqualTo(1L);
        verify(debtRepository, never()).saveAll(anyList());
    }

    @Test
    void bulkPay_paysCardDebtDirectly() {
        Card card = Card.builder().id(1L).user(currentUser).name("Visa").build();
        debt.setInstallmentCount(1);
        debt.setCard(card);
        when(debtRepository.findByIdForUserWithLock(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));
        when(paymentRepository.findByDebtOrderByPaidAtAsc(debt)).thenReturn(List.of());
        when(balanceCalculator.calculate(eq(debt), anyList())).thenReturn(new BigDecimal("1000.00"));
        when(paymentRepository.save(any(Payment.class))).thenAnswer(inv -> inv.getArgument(0));

        debtService.bulkPay(List.of(debt.getId()));

        verify(paymentRepository).save(any(Payment.class));
        assertThat(debt.getStatus()).isEqualTo(DebtStatus.PAGADA);
    }

    @Test
    void sendInvitation_throwsWhenNoContact() {
        debt.setCreditorContact(null);
        debt.setDebtorContact(null);
        when(debtRepository.findByIdForUser(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));

        assertThatThrownBy(() -> debtService.sendInvitation(debt.getId()))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void sendInvitation_throwsWhenContactNotLinked() {
        contact.setLinkedUser(null);
        when(debtRepository.findByIdForUser(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));

        assertThatThrownBy(() -> debtService.sendInvitation(debt.getId()))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void sendInvitation_throwsWhenPendingInviteExists() {
        contact.setLinkedUser(otherUser);
        when(debtRepository.findByIdForUser(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));
        when(invitationRepository.existsByDebtAndInvitedUserAndStatus(debt, otherUser, InvitationStatus.PENDIENTE))
                .thenReturn(true);

        assertThatThrownBy(() -> debtService.sendInvitation(debt.getId()))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void listInstallments_returnsChildren() {
        Debt child = Debt.builder()
                .id(UUID.randomUUID())
                .parentDebt(debt)
                .installmentNumber(1)
                .originalAmount(new BigDecimal("500.00"))
                .originalCurrency("USD")
                .status(DebtStatus.ACTIVA)
                .build();

        when(debtRepository.findByIdForUser(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));
        when(debtRepository.findByParentDebtAndDeletedFalseOrderByInstallmentNumberAsc(debt))
                .thenReturn(List.of(child));

        var result = debtService.listInstallments(debt.getId());

        assertThat(result).hasSize(1);
        assertThat(result.get(0).number()).isEqualTo(1);
    }

    @Test
    void getStats_returnsCorrectCounts() {
        Debt activeDebt = Debt.builder()
                .id(UUID.randomUUID())
                .creator(currentUser)
                .creditorUser(currentUser)
                .description("Active")
                .originalAmount(new BigDecimal("500.00"))
                .originalCurrency("USD")
                .status(DebtStatus.ACTIVA)
                .build();

        Debt overdueDebt = Debt.builder()
                .id(UUID.randomUUID())
                .creator(currentUser)
                .debtorUser(currentUser)
                .description("Overdue")
                .originalAmount(new BigDecimal("200.00"))
                .originalCurrency("EUR")
                .status(DebtStatus.VENCIDA)
                .build();

        when(debtRepository.findActiveAndFutureForUser(currentUser))
                .thenReturn(List.of(activeDebt, overdueDebt));
        when(balanceCalculator.calculate(eq(activeDebt), any())).thenReturn(new BigDecimal("300.00"));
        when(balanceCalculator.calculate(eq(overdueDebt), any())).thenReturn(new BigDecimal("200.00"));

        var stats = debtService.getStats();

        assertThat(stats.activeCount()).isEqualTo(1);
        assertThat(stats.overdueCount()).isEqualTo(1);
        assertThat(stats.activeOwedToMe().get("USD")).as("what is left, not the original amount").isEqualByComparingTo("300");
        assertThat(stats.activeIOwe()).containsKey("EUR");
    }

    @Test
    void getStats_skipsInstallmentParents() {
        Debt parent = Debt.builder()
                .id(UUID.randomUUID())
                .creator(currentUser)
                .creditorUser(currentUser)
                .originalAmount(new BigDecimal("1000.00"))
                .originalCurrency("USD")
                .status(DebtStatus.ACTIVA)
                .installmentCount(3)
                .build();

        when(debtRepository.findActiveAndFutureForUser(currentUser))
                .thenReturn(List.of(parent));

        var stats = debtService.getStats();

        assertThat(stats.activeCount()).isEqualTo(0);
    }
}
