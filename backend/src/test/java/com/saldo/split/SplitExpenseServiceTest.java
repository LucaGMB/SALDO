package com.saldo.split;

import com.saldo.account.model.Account;
import com.saldo.account.model.AccountType;
import com.saldo.account.repository.AccountRepository;
import com.saldo.audit.service.AuditService;
import com.saldo.card.repository.CardRepository;
import com.saldo.category.repository.CategoryRepository;
import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.BadRequestException;
import com.saldo.contact.model.Contact;
import com.saldo.contact.repository.ContactRepository;
import com.saldo.debt.dto.DebtDto;
import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.debt.service.DebtService;
import com.saldo.movement.model.Movement;
import com.saldo.movement.repository.MovementRepository;
import com.saldo.payment.model.Payment;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.payment.service.BalanceCalculator;
import com.saldo.split.dto.*;
import com.saldo.split.service.SplitExpenseService;
import com.saldo.user.model.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SplitExpenseServiceTest {

    @Mock private DebtService debtService;
    @Mock private DebtRepository debtRepository;
    @Mock private PaymentRepository paymentRepository;
    @Mock private ContactRepository contactRepository;
    @Mock private AccountRepository accountRepository;
    @Mock private CardRepository cardRepository;
    @Mock private CategoryRepository categoryRepository;
    @Mock private MovementRepository movementRepository;
    @Mock private BalanceCalculator balanceCalculator;
    @Mock private AuditService auditService;
    @Mock private SecurityUtils securityUtils;

    @InjectMocks
    private SplitExpenseService splitExpenseService;

    private User currentUser;
    private Contact friend1;
    private Contact friend2;
    private Account account;

    @BeforeEach
    void setUp() {
        currentUser = User.builder()
                .id(UUID.randomUUID())
                .email("test@example.com")
                .displayName("Test User")
                .build();

        friend1 = Contact.builder()
                .id(UUID.randomUUID())
                .owner(currentUser)
                .firstName("Friend")
                .lastName("One")
                .build();

        friend2 = Contact.builder()
                .id(UUID.randomUUID())
                .owner(currentUser)
                .firstName("Friend")
                .lastName("Two")
                .build();

        account = Account.builder()
                .id(UUID.randomUUID())
                .user(currentUser)
                .name("Banco")
                .type(AccountType.BANK)
                .currency("ARS")
                .initialBalance(new BigDecimal("100000.00"))
                .currentBalance(new BigDecimal("100000.00"))
                .build();
    }

    @Test
    void splitExpense_whenCurrentUserPaid_createsMovementAndDebts() {
        when(securityUtils.getCurrentUser()).thenReturn(currentUser);
        when(accountRepository.findByIdAndUser(account.getId(), currentUser)).thenReturn(Optional.of(account));
        when(contactRepository.findByIdAndOwner(friend1.getId(), currentUser)).thenReturn(Optional.of(friend1));
        when(contactRepository.findByIdAndOwner(friend2.getId(), currentUser)).thenReturn(Optional.of(friend2));

        Movement mockMovement = Movement.builder().id(UUID.randomUUID()).build();
        when(movementRepository.save(any())).thenReturn(mockMovement);

        DebtDto mockDebtDto1 = new DebtDto(
                UUID.randomUUID(), currentUser.getId(), currentUser.getId(), null, null, friend1.getId(),
                "Cena", new BigDecimal("20000.00"), "ARS", null, null, null, null, null,
                DebtStatus.ACTIVA, null, null, null, null, null, null, false,
                new BigDecimal("20000.00"), BigDecimal.ZERO, OffsetDateTime.now(), OffsetDateTime.now(),
                "Test User", "Friend One", null, null, null, null
        );
        DebtDto mockDebtDto2 = new DebtDto(
                UUID.randomUUID(), currentUser.getId(), currentUser.getId(), null, null, friend2.getId(),
                "Cena", new BigDecimal("20000.00"), "ARS", null, null, null, null, null,
                DebtStatus.ACTIVA, null, null, null, null, null, null, false,
                new BigDecimal("20000.00"), BigDecimal.ZERO, OffsetDateTime.now(), OffsetDateTime.now(),
                "Test User", "Friend Two", null, null, null, null
        );
        when(debtService.create(any())).thenReturn(mockDebtDto1, mockDebtDto2);

        SplitExpenseRequest req = new SplitExpenseRequest(
                "Cena",
                new BigDecimal("60000.00"),
                "ARS",
                LocalDate.now(),
                null, // user paid
                account.getId(),
                null,
                null,
                1,
                LocalDate.now().plusMonths(1),
                List.of(
                        new SplitParticipantRequest(null, true, new BigDecimal("20000.00"), false),
                        new SplitParticipantRequest(friend1.getId(), false, new BigDecimal("20000.00"), false),
                        new SplitParticipantRequest(friend2.getId(), false, new BigDecimal("20000.00"), false)
                )
        );

        SplitExpenseResultDto result = splitExpenseService.splitExpense(req);

        assertThat(result).isNotNull();
        assertThat(result.movementId()).isEqualTo(mockMovement.getId());
        assertThat(result.createdDebtIds()).hasSize(2);
        assertThat(account.getCurrentBalance()).isEqualByComparingTo(new BigDecimal("40000.00")); // 100k - 60k
        verify(accountRepository).save(account);
        verify(debtService, times(2)).create(any());
    }

    @Test
    void splitExpense_whenContactPaidWithTriangulation_createsDebtsProperly() {
        when(securityUtils.getCurrentUser()).thenReturn(currentUser);
        when(contactRepository.findByIdAndOwner(friend1.getId(), currentUser)).thenReturn(Optional.of(friend1)); // Payer
        when(contactRepository.findByIdAndOwner(friend2.getId(), currentUser)).thenReturn(Optional.of(friend2)); // Triangulated

        DebtDto mockTriangulatedDebt = new DebtDto(
                UUID.randomUUID(), currentUser.getId(), currentUser.getId(), null, null, friend2.getId(),
                "Libros", new BigDecimal("20000.00"), "ARS", null, null, null, null, null,
                DebtStatus.ACTIVA, null, null, null, null, 3, null, false,
                new BigDecimal("20000.00"), BigDecimal.ZERO, OffsetDateTime.now(), OffsetDateTime.now(),
                "Test User", "Friend Two", null, null, null, null
        );
        DebtDto mockUserToPayerDebt = new DebtDto(
                UUID.randomUUID(), currentUser.getId(), null, friend1.getId(), currentUser.getId(), null,
                "Libros", new BigDecimal("40000.00"), "ARS", null, null, null, null, null,
                DebtStatus.ACTIVA, null, null, null, null, 3, null, false,
                new BigDecimal("40000.00"), BigDecimal.ZERO, OffsetDateTime.now(), OffsetDateTime.now(),
                "Friend One", "Test User", null, null, null, null
        );
        when(debtService.create(any())).thenReturn(mockTriangulatedDebt, mockUserToPayerDebt);

        SplitExpenseRequest req = new SplitExpenseRequest(
                "Libros",
                new BigDecimal("60000.00"),
                "ARS",
                LocalDate.now(),
                friend1.getId(), // Friend 1 paid
                null,
                null,
                null,
                3, // in 3 installments
                LocalDate.now().plusMonths(1),
                List.of(
                        new SplitParticipantRequest(friend1.getId(), false, new BigDecimal("20000.00"), false),
                        new SplitParticipantRequest(null, true, new BigDecimal("20000.00"), false), // user share
                        new SplitParticipantRequest(friend2.getId(), false, new BigDecimal("20000.00"), true) // friend 2 triangulated to user
                )
        );

        SplitExpenseResultDto result = splitExpenseService.splitExpense(req);

        assertThat(result).isNotNull();
        assertThat(result.createdDebtIds()).hasSize(2);
        verify(debtService, times(2)).create(any());
    }

    @Test
    void splitExpense_mismatchedAmount_throwsBadRequestException() {
        when(securityUtils.getCurrentUser()).thenReturn(currentUser);

        SplitExpenseRequest req = new SplitExpenseRequest(
                "Error Split",
                new BigDecimal("60000.00"),
                "ARS",
                LocalDate.now(),
                null,
                null, null, null, 1, null,
                List.of(
                        new SplitParticipantRequest(null, true, new BigDecimal("20000.00"), false),
                        new SplitParticipantRequest(friend1.getId(), false, new BigDecimal("10000.00"), false)
                )
        );

        assertThatThrownBy(() -> splitExpenseService.splitExpense(req))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("no coincide con el total");
    }

    @Test
    void compensateDebts_validDebts_recordsReciprocalPayments() {
        when(securityUtils.getCurrentUser()).thenReturn(currentUser);

        Debt debt1 = Debt.builder()
                .id(UUID.randomUUID())
                .description("Deuda 1")
                .originalAmount(new BigDecimal("10000.00"))
                .originalCurrency("ARS")
                .status(DebtStatus.ACTIVA)
                .build();

        Debt debt2 = Debt.builder()
                .id(UUID.randomUUID())
                .description("Deuda 2")
                .originalAmount(new BigDecimal("15000.00"))
                .originalCurrency("ARS")
                .status(DebtStatus.ACTIVA)
                .build();

        when(debtRepository.findByIdForUserWithLock(debt1.getId(), currentUser)).thenReturn(Optional.of(debt1));
        when(debtRepository.findByIdForUserWithLock(debt2.getId(), currentUser)).thenReturn(Optional.of(debt2));

        when(paymentRepository.findByDebtOrderByPaidAtAsc(debt1)).thenReturn(List.of());
        when(paymentRepository.findByDebtOrderByPaidAtAsc(debt2)).thenReturn(List.of());
        when(balanceCalculator.calculate(eq(debt1), any())).thenReturn(new BigDecimal("10000.00"), new BigDecimal("5000.00"));
        when(balanceCalculator.calculate(eq(debt2), any())).thenReturn(new BigDecimal("15000.00"), new BigDecimal("10000.00"));

        when(paymentRepository.save(any())).thenAnswer(inv -> {
            Payment p = inv.getArgument(0);
            return Payment.builder().id(UUID.randomUUID()).debt(p.getDebt()).amount(p.getAmount()).currency(p.getCurrency()).build();
        });

        DebtCompensationRequest req = new DebtCompensationRequest(debt1.getId(), debt2.getId(), new BigDecimal("5000.00"));
        DebtCompensationResultDto result = splitExpenseService.compensateDebts(req);

        assertThat(result).isNotNull();
        assertThat(result.amountCompensated()).isEqualByComparingTo(new BigDecimal("5000.00"));
        verify(paymentRepository, times(2)).save(any());
        verify(debtRepository, times(2)).save(any());
    }
}
