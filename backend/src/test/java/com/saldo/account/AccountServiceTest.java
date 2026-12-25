package com.saldo.account;

import com.saldo.account.dto.AccountDto;
import com.saldo.account.dto.AccountReconciliationDto;
import com.saldo.account.dto.CreateAccountRequest;
import com.saldo.account.dto.UpdateAccountRequest;
import com.saldo.account.model.Account;
import com.saldo.account.model.AccountType;
import com.saldo.account.repository.AccountRepository;
import com.saldo.account.service.AccountService;
import com.saldo.common.SecurityUtils;
import com.saldo.movement.model.Movement;
import com.saldo.movement.model.MovementType;
import com.saldo.movement.repository.MovementRepository;
import com.saldo.user.model.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AccountServiceTest {

    @Mock private AccountRepository accountRepository;
    @Mock private MovementRepository movementRepository;
    @Mock private SecurityUtils securityUtils;

    @InjectMocks
    private AccountService accountService;

    private User user;
    private Account account;

    @BeforeEach
    void setUp() {
        user = User.builder().id(UUID.randomUUID()).email("user@test.local").displayName("Test User").build();
        account = Account.builder()
                .id(UUID.randomUUID())
                .user(user)
                .name("Banco Galicia")
                .type(AccountType.BANK)
                .currency("ARS")
                .initialBalance(new BigDecimal("10000.00"))
                .currentBalance(new BigDecimal("10000.00"))
                .includeInNetWorth(true)
                .archived(false)
                .deleted(false)
                .build();
    }

    @Test
    void listForCurrentUser_returnsActiveAccounts() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(accountRepository.findByUserAndArchivedFalseOrderByCreatedAtAsc(user)).thenReturn(List.of(account));

        List<AccountDto> result = accountService.listForCurrentUser(false);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).name()).isEqualTo("Banco Galicia");
    }

    @Test
    void create_setsBalancesAndUser() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(accountRepository.save(any(Account.class))).thenAnswer(inv -> inv.getArgument(0));

        CreateAccountRequest req = new CreateAccountRequest(
                "Efectivo Billetera", AccountType.CASH, "ARS", new BigDecimal("5000"), "#10B981", "Wallet", true, null
        );

        AccountDto result = accountService.create(req);

        assertThat(result.name()).isEqualTo("Efectivo Billetera");
        assertThat(result.initialBalance()).isEqualByComparingTo("5000");
        assertThat(result.currentBalance()).isEqualByComparingTo("5000");
        verify(accountRepository).save(any(Account.class));
    }

    @Test
    void update_updatesFieldsAndRecalculatesBalanceDelta() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(accountRepository.findByIdAndUser(account.getId(), user)).thenReturn(Optional.of(account));
        when(accountRepository.save(any(Account.class))).thenAnswer(inv -> inv.getArgument(0));

        UpdateAccountRequest req = new UpdateAccountRequest(
                "Galicia CA", AccountType.BANK, "ARS", new BigDecimal("12000.00"), null, null, null, null, null
        );

        AccountDto result = accountService.update(account.getId(), req);

        assertThat(result.name()).isEqualTo("Galicia CA");
        assertThat(result.initialBalance()).isEqualByComparingTo("12000.00");
        assertThat(result.currentBalance()).isEqualByComparingTo("12000.00");
    }

    @Test
    void delete_marksAsDeleted() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(accountRepository.findByIdAndUser(account.getId(), user)).thenReturn(Optional.of(account));

        accountService.delete(account.getId());

        assertThat(account.isDeleted()).isTrue();
        verify(accountRepository).save(account);
    }

    private Movement movement(MovementType type, String amount, BigDecimal exchangeRate) {
        return Movement.builder()
                .user(user)
                .type(type)
                .amount(new BigDecimal(amount))
                .currency("ARS")
                .account(account)
                .exchangeRate(exchangeRate)
                .date(LocalDate.now())
                .description("test")
                .deleted(false)
                .build();
    }

    @Test
    void reconcile_inSync_reportsNoDifference() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(accountRepository.findByIdAndUser(account.getId(), user)).thenReturn(Optional.of(account));
        when(movementRepository.findAllActiveByAccount(user, account.getId()))
                .thenReturn(List.of(movement(MovementType.INCOME, "500.00", null)));
        account.setCurrentBalance(new BigDecimal("10500.00"));

        AccountReconciliationDto result = accountService.reconcile(account.getId(), false);

        assertThat(result.computedBalance()).isEqualByComparingTo("10500.00");
        assertThat(result.storedBalance()).isEqualByComparingTo("10500.00");
        assertThat(result.difference()).isEqualByComparingTo("0");
        assertThat(result.inSync()).isTrue();
        verify(accountRepository, never()).save(any(Account.class));
    }

    @Test
    void reconcile_drift_reportsDifferenceWithoutSaving() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(accountRepository.findByIdAndUser(account.getId(), user)).thenReturn(Optional.of(account));
        when(movementRepository.findAllActiveByAccount(user, account.getId()))
                .thenReturn(List.of(movement(MovementType.INCOME, "500.00", null)));

        AccountReconciliationDto result = accountService.reconcile(account.getId(), false);

        assertThat(result.computedBalance()).isEqualByComparingTo("10500.00");
        assertThat(result.difference()).isEqualByComparingTo("-500.00");
        assertThat(result.inSync()).isFalse();
        verify(accountRepository, never()).save(any(Account.class));
    }

    @Test
    void reconcile_autoFix_updatesStoredBalance() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(accountRepository.findByIdAndUser(account.getId(), user)).thenReturn(Optional.of(account));
        when(movementRepository.findAllActiveByAccount(user, account.getId()))
                .thenReturn(List.of(movement(MovementType.INCOME, "500.00", null)));
        when(accountRepository.save(any(Account.class))).thenAnswer(inv -> inv.getArgument(0));

        AccountReconciliationDto result = accountService.reconcile(account.getId(), true);

        assertThat(result.storedBalance()).isEqualByComparingTo("10000.00");
        assertThat(result.computedBalance()).isEqualByComparingTo("10500.00");
        assertThat(result.inSync()).isFalse();
        assertThat(account.getCurrentBalance()).isEqualByComparingTo("10500.00");
        verify(accountRepository).save(account);
    }
}
