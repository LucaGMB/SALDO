package com.saldo.movement;

import com.saldo.account.model.Account;
import com.saldo.account.model.AccountType;
import com.saldo.account.repository.AccountRepository;
import com.saldo.category.model.Category;
import com.saldo.category.model.CategoryType;
import com.saldo.category.repository.CategoryRepository;
import com.saldo.common.SecurityUtils;
import com.saldo.movement.dto.CreateMovementRequest;
import com.saldo.movement.dto.MovementDto;
import com.saldo.movement.dto.MovementStatsDto;
import com.saldo.movement.model.Movement;
import com.saldo.movement.model.MovementType;
import com.saldo.movement.repository.MovementRepository;
import com.saldo.movement.service.MovementService;
import com.saldo.expense.service.SpendingService;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.user.model.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MovementServiceTest {

    @Mock private MovementRepository movementRepository;
    @Mock private AccountRepository accountRepository;
    @Mock private CategoryRepository categoryRepository;
    @Mock private PaymentRepository paymentRepository;
    @Mock private SpendingService spendingService;
    @Mock private SecurityUtils securityUtils;

    @InjectMocks
    private MovementService movementService;

    private User user;
    private Account account;
    private Account destAccount;
    private Category category;

    @BeforeEach
    void setUp() {
        user = User.builder().id(UUID.randomUUID()).email("user@test.local").displayName("Test User").build();
        account = Account.builder()
                .id(UUID.randomUUID())
                .user(user)
                .name("Banco Galicia")
                .type(AccountType.BANK)
                .currency("ARS")
                .currentBalance(new BigDecimal("10000.00"))
                .build();

        destAccount = Account.builder()
                .id(UUID.randomUUID())
                .user(user)
                .name("Mercado Pago")
                .type(AccountType.DIGITAL_WALLET)
                .currency("ARS")
                .currentBalance(new BigDecimal("2000.00"))
                .build();

        category = Category.builder()
                .id(UUID.randomUUID())
                .name("Alimentación")
                .type(CategoryType.EXPENSE)
                .build();
    }

    @Test
    void createExpense_deductsFromAccountBalance() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(accountRepository.findByIdAndUser(account.getId(), user)).thenReturn(Optional.of(account));
        when(categoryRepository.findAvailable(category.getId(), user)).thenReturn(Optional.of(category));
        when(movementRepository.save(any(Movement.class))).thenAnswer(inv -> inv.getArgument(0));

        CreateMovementRequest req = new CreateMovementRequest(
                MovementType.EXPENSE,
                new BigDecimal("2500.00"),
                "ARS",
                account.getId(),
                null,
                category.getId(),
                null,
                LocalDate.now(),
                "Supermercado",
                null,
                null,
                null,
                null,
                null
        );

        MovementDto result = movementService.create(req);

        assertThat(result).isNotNull();
        assertThat(result.amount()).isEqualByComparingTo("2500.00");
        assertThat(account.getCurrentBalance()).isEqualByComparingTo("7500.00");
        verify(accountRepository).save(account);
    }

    @Test
    void createIncome_addsToAccountBalance() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(accountRepository.findByIdAndUser(account.getId(), user)).thenReturn(Optional.of(account));
        when(movementRepository.save(any(Movement.class))).thenAnswer(inv -> inv.getArgument(0));

        CreateMovementRequest req = new CreateMovementRequest(
                MovementType.INCOME,
                new BigDecimal("5000.00"),
                "ARS",
                account.getId(),
                null,
                null,
                null,
                LocalDate.now(),
                "Cobro de trabajo",
                null,
                null,
                null,
                null,
                null
        );

        MovementDto result = movementService.create(req);

        assertThat(result).isNotNull();
        assertThat(account.getCurrentBalance()).isEqualByComparingTo("15000.00");
        verify(accountRepository).save(account);
    }

    @Test
    void createTransfer_deductsFromSourceAndAddsToDestination() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(accountRepository.findByIdAndUser(account.getId(), user)).thenReturn(Optional.of(account));
        when(accountRepository.findByIdAndUser(destAccount.getId(), user)).thenReturn(Optional.of(destAccount));
        when(movementRepository.save(any(Movement.class))).thenAnswer(inv -> inv.getArgument(0));

        CreateMovementRequest req = new CreateMovementRequest(
                MovementType.TRANSFER,
                new BigDecimal("3000.00"),
                "ARS",
                account.getId(),
                destAccount.getId(),
                null,
                null,
                LocalDate.now(),
                "Transferencia interna a MP",
                null,
                null,
                null,
                null,
                null
        );

        MovementDto result = movementService.create(req);

        assertThat(result).isNotNull();
        assertThat(account.getCurrentBalance()).isEqualByComparingTo("7000.00");
        assertThat(destAccount.getCurrentBalance()).isEqualByComparingTo("5000.00");
        verify(accountRepository).save(account);
        verify(accountRepository).save(destAccount);
    }

    @Test
    void delete_revertsBalanceImpact() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        Movement movement = Movement.builder()
                .id(UUID.randomUUID())
                .user(user)
                .type(MovementType.EXPENSE)
                .amount(new BigDecimal("1500.00"))
                .currency("ARS")
                .account(account)
                .date(LocalDate.now())
                .description("Cena")
                .deleted(false)
                .build();

        when(movementRepository.findByIdAndUser(movement.getId(), user)).thenReturn(Optional.of(movement));

        movementService.delete(movement.getId());

        assertThat(account.getCurrentBalance()).isEqualByComparingTo("11500.00");
        assertThat(movement.isDeleted()).isTrue();
        verify(accountRepository).save(account);
        verify(movementRepository).save(movement);
    }

    @Test
    void getStats_aggregatesCashflowAndCategories() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        LocalDate start = LocalDate.of(2026, 9, 1);
        LocalDate end = LocalDate.of(2026, 9, 30);

        Movement m1 = Movement.builder()
                .type(MovementType.INCOME)
                .amount(new BigDecimal("100000.00"))
                .currency("ARS")
                .category(null)
                .build();

        Movement m2 = Movement.builder()
                .type(MovementType.EXPENSE)
                .amount(new BigDecimal("40000.00"))
                .currency("ARS")
                .category(category)
                .build();

        when(movementRepository.findByUserAndDateBetween(user, start, end)).thenReturn(List.of(m1, m2));
        when(spendingService.between(user, start, end)).thenReturn(List.of(
                new SpendingService.Spent("Alimentación", "Banco Galicia", "ARS", new BigDecimal("40000.00"))));

        MovementStatsDto stats = movementService.getStats(start, end);

        assertThat(stats.totalIncomeByCurrency().get("ARS")).isEqualByComparingTo("100000.00");
        assertThat(stats.totalExpenseByCurrency().get("ARS")).isEqualByComparingTo("40000.00");
        assertThat(stats.netCashFlowByCurrency().get("ARS")).isEqualByComparingTo("60000.00");
        assertThat(stats.expensesByCategory().get("Alimentación")).isEqualByComparingTo("40000.00");
    }

    @Test
    void exportMovementsCsv_emptyList_returnsHeaderOnly() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(movementRepository.findFiltered(any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(new PageImpl<>(List.of()));

        byte[] csv = movementService.exportMovementsCsv(null, null, null, null, null);
        String content = new String(csv, StandardCharsets.UTF_8);

        assertThat(content).startsWith("\ufeff");
        assertThat(content).isEqualTo("\ufeffDate,Type,Description,Amount,Currency,Account,Category,Notes\n");
    }

    @Test
    void exportMovementsCsv_formatsRows() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        Movement m = Movement.builder()
                .type(MovementType.EXPENSE)
                .amount(new BigDecimal("1250.50"))
                .currency("ARS")
                .account(account)
                .category(category)
                .date(LocalDate.of(2026, 9, 15))
                .description("Supermercado")
                .notes("semanal")
                .build();
        when(movementRepository.findFiltered(any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(new PageImpl<>(List.of(m)));

        String content = new String(
                movementService.exportMovementsCsv(null, null, null, null, null),
                StandardCharsets.UTF_8);

        assertThat(content).contains("2026-09-15,EXPENSE,Supermercado,1250.50,ARS,Banco Galicia,Alimentación,semanal\n");
    }

    @Test
    void exportMovementsCsv_escapesCommasAndQuotes() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        Movement m = Movement.builder()
                .type(MovementType.EXPENSE)
                .amount(new BigDecimal("10.00"))
                .currency("ARS")
                .account(account)
                .date(LocalDate.of(2026, 9, 15))
                .description("Cena, con \"amigos\"")
                .notes(null)
                .build();
        when(movementRepository.findFiltered(any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(new PageImpl<>(List.of(m)));

        String content = new String(
                movementService.exportMovementsCsv(null, null, null, null, null),
                StandardCharsets.UTF_8);

        assertThat(content).contains("\"Cena, con \"\"amigos\"\"\"");
    }
}
