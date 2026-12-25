package com.saldo.dashboard;

import com.saldo.account.model.Account;
import com.saldo.account.model.AccountType;
import com.saldo.account.repository.AccountRepository;
import com.saldo.common.SecurityUtils;
import com.saldo.dashboard.dto.DashboardSummaryDto;
import com.saldo.dashboard.service.DashboardService;
import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.investment.model.PortfolioHolding;
import com.saldo.investment.repository.PortfolioHoldingRepository;
import com.saldo.invitation.model.InvitationStatus;
import com.saldo.invitation.repository.InvitationRepository;
import com.saldo.market.model.MarketQuote;
import com.saldo.market.repository.MarketQuoteRepository;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.payment.service.BalanceCalculator;
import com.saldo.user.model.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardServiceTest {

    @Mock private AccountRepository accountRepository;
    @Mock private PortfolioHoldingRepository portfolioHoldingRepository;
    @Mock private DebtRepository debtRepository;
    @Mock private InvitationRepository invitationRepository;
    @Mock private MarketQuoteRepository marketQuoteRepository;
    @Mock private PaymentRepository paymentRepository;
    @Spy private BalanceCalculator balanceCalculator;
    @Mock private SecurityUtils securityUtils;

    @InjectMocks
    private DashboardService dashboardService;

    private User currentUser;
    private User otherUser;

    @BeforeEach
    void setUp() {
        currentUser = User.builder()
                .id(UUID.randomUUID())
                .email("user@example.com")
                .displayName("Test User")
                .build();
        otherUser = User.builder()
                .id(UUID.randomUUID())
                .email("other@example.com")
                .displayName("Other User")
                .build();

        when(securityUtils.getCurrentUser()).thenReturn(currentUser);
        when(accountRepository.findByUserAndArchivedFalseOrderByCreatedAtAsc(currentUser)).thenReturn(List.of());
        when(portfolioHoldingRepository.findByUserOrderByCreatedAtDesc(currentUser)).thenReturn(List.of());
        when(debtRepository.findOutstanding(currentUser)).thenReturn(List.of());
        when(debtRepository.findAllForUserByStatus(currentUser, DebtStatus.VENCIDA)).thenReturn(List.of());
        when(invitationRepository.countByStatusAndInvitedEmailOrInvitedUser(
                InvitationStatus.PENDIENTE, currentUser.getEmail(), currentUser.getId())).thenReturn(0L);
    }

    @Test
    void getSummary_calculatesMultiCurrencyNetWorth() {
        when(marketQuoteRepository.findBySymbol("USD_MEP")).thenReturn(Optional.of(quote("1000")));

        Account usdAccount = account("USD", "100", true, false);
        Account arsAccount = account("ARS", "200000", true, false);
        Account usdtAccount = account("USDT", "50", true, false);
        Account excludedAccount = account("USD", "999", false, false);
        Account archivedAccount = account("USD", "999", true, true);
        when(accountRepository.findByUserAndArchivedFalseOrderByCreatedAtAsc(currentUser))
                .thenReturn(List.of(usdAccount, arsAccount, usdtAccount, excludedAccount, archivedAccount));

        PortfolioHolding usdHolding = holding("USD", "2", "300");
        PortfolioHolding arsHolding = holding("ARS", "2", "50000");
        PortfolioHolding usdtHolding = holding("USDT", "3", "10");
        when(portfolioHoldingRepository.findByUserOrderByCreatedAtDesc(currentUser))
                .thenReturn(List.of(usdHolding, arsHolding, usdtHolding));

        Debt owedUsd = debt(currentUser, otherUser, "500", "USD", DebtStatus.ACTIVA);
        Debt owedArs = debt(currentUser, otherUser, "100000", "ARS", DebtStatus.VENCIDA);
        Debt iOweUsd = debt(otherUser, currentUser, "200", "USD", DebtStatus.ACTIVA);
        when(debtRepository.findOutstanding(currentUser))
                .thenReturn(List.of(owedUsd, owedArs, iOweUsd));
        when(debtRepository.findAllForUserByStatus(currentUser, DebtStatus.VENCIDA)).thenReturn(List.of(owedArs));
        when(invitationRepository.countByStatusAndInvitedEmailOrInvitedUser(
                InvitationStatus.PENDIENTE, currentUser.getEmail(), currentUser.getId())).thenReturn(2L);

        DashboardSummaryDto result = dashboardService.getSummary();

        assertThat(result).isEqualTo(new DashboardSummaryDto(
                new BigDecimal("1480.00"),
                new BigDecimal("1480000.00"),
                new BigDecimal("350.00"),
                new BigDecimal("730.00"),
                new BigDecimal("600.00"),
                new BigDecimal("200.00"),
                new BigDecimal("1000"),
                2L,
                1L
        ));
    }

    @Test
    void getSummary_usesDefaultRateWhenQuoteIsMissing() {
        when(marketQuoteRepository.findBySymbol("USD_MEP")).thenReturn(Optional.empty());
        when(accountRepository.findByUserAndArchivedFalseOrderByCreatedAtAsc(currentUser))
                .thenReturn(List.of(account("ARS", "1390", true, false)));

        DashboardSummaryDto result = dashboardService.getSummary();

        assertThat(result.accountsTotalUsd()).isEqualByComparingTo("1.00");
        assertThat(result.totalNetWorthUsd()).isEqualByComparingTo("1.00");
        assertThat(result.totalNetWorthArs()).isEqualByComparingTo("1390.00");
        assertThat(result.mepRate()).isEqualByComparingTo("1390");
    }

    @Test
    void getSummary_usesDefaultRateWhenQuoteIsZero() {
        when(marketQuoteRepository.findBySymbol("USD_MEP")).thenReturn(Optional.of(quote("0")));
        when(accountRepository.findByUserAndArchivedFalseOrderByCreatedAtAsc(currentUser))
                .thenReturn(List.of(account("ARS", "2780", true, false)));

        DashboardSummaryDto result = dashboardService.getSummary();

        assertThat(result.accountsTotalUsd()).isEqualByComparingTo("2.00");
        assertThat(result.mepRate()).isEqualByComparingTo("1390");
    }

    private Account account(String currency, String balance, boolean includeInNetWorth, boolean archived) {
        return Account.builder()
                .user(currentUser)
                .name(currency + " account")
                .type(AccountType.BANK)
                .currency(currency)
                .currentBalance(new BigDecimal(balance))
                .includeInNetWorth(includeInNetWorth)
                .archived(archived)
                .build();
    }

    private PortfolioHolding holding(String currency, String quantity, String currentPrice) {
        return PortfolioHolding.builder()
                .user(currentUser)
                .ticker("TEST")
                .name("Test holding")
                .assetType("STOCK")
                .currency(currency)
                .quantity(new BigDecimal(quantity))
                .averageBuyPrice(BigDecimal.ONE)
                .currentPrice(new BigDecimal(currentPrice))
                .build();
    }

    private Debt debt(User creditor, User debtor, String amount, String currency, DebtStatus status) {
        return Debt.builder()
                .creator(currentUser)
                .creditorUser(creditor)
                .debtorUser(debtor)
                .originalAmount(new BigDecimal(amount))
                .originalCurrency(currency)
                .status(status)
                .archived(false)
                .deleted(false)
                .build();
    }

    private MarketQuote quote(String price) {
        return MarketQuote.builder()
                .symbol("USD_MEP")
                .price(new BigDecimal(price))
                .build();
    }
}
