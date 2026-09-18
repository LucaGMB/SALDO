package com.saldo.investment;

import com.saldo.account.model.Account;
import com.saldo.account.model.AccountType;
import com.saldo.account.repository.AccountRepository;
import com.saldo.category.model.Category;
import com.saldo.category.model.CategoryType;
import com.saldo.category.repository.CategoryRepository;
import com.saldo.investment.dto.CreatePortfolioHoldingRequest;
import com.saldo.investment.dto.PortfolioHoldingDto;
import com.saldo.investment.dto.PortfolioSummaryDto;
import com.saldo.investment.model.InvestmentSector;
import com.saldo.investment.model.PortfolioHolding;
import com.saldo.investment.repository.InvestmentSectorRepository;
import com.saldo.investment.repository.InvestmentThesisRepository;
import com.saldo.investment.repository.PortfolioHoldingRepository;
import com.saldo.investment.service.InvestmentSectorService;
import com.saldo.investment.service.PortfolioHoldingService;
import com.saldo.market.service.MarketQuoteService;
import com.saldo.movement.model.Movement;
import com.saldo.movement.repository.MovementRepository;
import com.saldo.user.model.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PortfolioHoldingServiceTest {

    @Mock
    private PortfolioHoldingRepository holdingRepository;

    @Mock
    private InvestmentSectorRepository sectorRepository;

    @Mock
    private InvestmentThesisRepository thesisRepository;

    @Mock
    private AccountRepository accountRepository;

    @Mock
    private MovementRepository movementRepository;

    @Mock
    private CategoryRepository categoryRepository;

    @Mock
    private MarketQuoteService marketQuoteService;

    @Mock
    private InvestmentSectorService sectorService;

    @InjectMocks
    private PortfolioHoldingService holdingService;

    private User testUser;
    private UUID userId;
    private Account testAccount;
    private InvestmentSector testSector;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        testUser = User.builder()
                .id(userId)
                .email("user@example.com")
                .displayName("Test User")
                .build();

        testAccount = Account.builder()
                .id(UUID.randomUUID())
                .user(testUser)
                .name("Balanz")
                .type(AccountType.BROKER)
                .currency("USD")
                .currentBalance(new BigDecimal("1000.00"))
                .build();

        testSector = InvestmentSector.builder()
                .id(UUID.randomUUID())
                .user(testUser)
                .name("Renta Variable")
                .build();
    }

    @Test
    void createHolding_withAccountDeduction_updatesBalanceAndRegistersMovement() {
        when(sectorRepository.findByIdAndUser(testSector.getId(), testUser)).thenReturn(Optional.of(testSector));
        when(accountRepository.findByIdAndUser(testAccount.getId(), testUser)).thenReturn(Optional.of(testAccount));
        when(categoryRepository.findSystemCategoryByName("Inversiones")).thenReturn(Optional.of(
                Category.builder().name("Inversiones").type(CategoryType.EXPENSE).build()
        ));
        when(holdingRepository.save(any(PortfolioHolding.class))).thenAnswer(inv -> {
            PortfolioHolding h = inv.getArgument(0);
            h.setId(UUID.randomUUID());
            return h;
        });

        CreatePortfolioHoldingRequest req = new CreatePortfolioHoldingRequest(
                testSector.getId(),
                null,
                testAccount.getId(),
                "SPY",
                "CEDEAR SPDR S&P 500",
                "STOCK",
                "USD",
                new BigDecimal("2"),
                new BigDecimal("250.00"), // total cost 500.00
                new BigDecimal("260.00"),
                "Long term holding",
                true // deduct from account
        );

        PortfolioHoldingDto dto = holdingService.createHolding(testUser, req);

        assertThat(dto).isNotNull();
        assertThat(dto.ticker()).isEqualTo("SPY");
        assertThat(dto.quantity()).isEqualByComparingTo("2");
        assertThat(dto.totalCost()).isEqualByComparingTo("500.00");
        assertThat(dto.currentValue()).isEqualByComparingTo("520.00");
        assertThat(dto.unrealizedPnlAmount()).isEqualByComparingTo("20.00");

        // Account current balance should have been debited from 1000 to 500
        assertThat(testAccount.getCurrentBalance()).isEqualByComparingTo("500.00");
        verify(accountRepository).save(testAccount);
        verify(movementRepository).save(any(Movement.class));
    }

    @Test
    void getPortfolioSummary_calculatesCorrectPnl() {
        when(sectorService.getSectors(testUser)).thenReturn(Collections.emptyList());
        when(marketQuoteService.getRateOrDefault("USD_MEP", new BigDecimal("1390.00")))
                .thenReturn(new BigDecimal("1000.00")); // convenient conversion rate

        PortfolioHolding h1 = PortfolioHolding.builder()
                .id(UUID.randomUUID())
                .user(testUser)
                .ticker("BTC")
                .name("Bitcoin")
                .assetType("CRYPTO")
                .currency("USD")
                .quantity(new BigDecimal("1"))
                .averageBuyPrice(new BigDecimal("50000.00"))
                .currentPrice(new BigDecimal("60000.00")) // PnL +10,000 USD
                .build();

        when(holdingRepository.findByUserOrderByCreatedAtDesc(testUser)).thenReturn(List.of(h1));

        PortfolioSummaryDto summary = holdingService.getPortfolioSummary(testUser);

        assertThat(summary.totalCostUsd()).isEqualByComparingTo("50000.00");
        assertThat(summary.totalValueUsd()).isEqualByComparingTo("60000.00");
        assertThat(summary.unrealizedPnlUsd()).isEqualByComparingTo("10000.00");
        assertThat(summary.unrealizedPnlPct()).isEqualByComparingTo("20.00"); // 10k / 50k = 20%
        assertThat(summary.totalValueArs()).isEqualByComparingTo("60000000.00"); // 60k * 1000
    }
}
