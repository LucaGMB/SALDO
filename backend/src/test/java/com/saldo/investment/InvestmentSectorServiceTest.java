package com.saldo.investment;

import com.saldo.investment.dto.CreateInvestmentSectorRequest;
import com.saldo.investment.dto.InvestmentSectorDto;
import com.saldo.investment.model.InvestmentSector;
import com.saldo.investment.repository.InvestmentSectorRepository;
import com.saldo.investment.repository.InvestmentThesisRepository;
import com.saldo.investment.repository.PortfolioHoldingRepository;
import com.saldo.investment.service.InvestmentSectorService;
import com.saldo.market.service.MarketQuoteService;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class InvestmentSectorServiceTest {

    @Mock
    private InvestmentSectorRepository sectorRepository;

    @Mock
    private InvestmentThesisRepository thesisRepository;

    @Mock
    private PortfolioHoldingRepository holdingRepository;

    @Mock
    private MarketQuoteService marketQuoteService;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private InvestmentSectorService sectorService;

    private User testUser;
    private UUID userId;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        testUser = User.builder()
                .id(userId)
                .email("user@example.com")
                .displayName("Test User")
                .build();
    }

    @Test
    void getSectors_whenEmpty_seedsDefaults() {
        when(sectorRepository.findByUserOrderByCreatedAtAsc(testUser))
                .thenReturn(Collections.emptyList())
                .thenReturn(List.of(InvestmentSector.builder()
                        .id(UUID.randomUUID())
                        .user(testUser)
                        .name("Renta Variable Internacional")
                        .targetAllocationPct(new BigDecimal("30.00"))
                        .color("#3B82F6")
                        .build()));

        when(holdingRepository.findByUserOrderByCreatedAtDesc(testUser)).thenReturn(Collections.emptyList());
        when(marketQuoteService.getRateOrDefault("USD_MEP", new BigDecimal("1390.00"))).thenReturn(new BigDecimal("1390.00"));
        when(sectorRepository.save(any(InvestmentSector.class))).thenAnswer(inv -> inv.getArgument(0));

        List<InvestmentSectorDto> sectors = sectorService.getSectors(testUser);

        assertThat(sectors).isNotEmpty();
        assertThat(sectors.get(0).name()).isEqualTo("Renta Variable Internacional");
        verify(sectorRepository, atLeastOnce()).save(any(InvestmentSector.class));
    }

    @Test
    void createSector_success() {
        when(sectorRepository.save(any(InvestmentSector.class))).thenAnswer(inv -> {
            InvestmentSector s = inv.getArgument(0);
            s.setId(UUID.randomUUID());
            return s;
        });

        CreateInvestmentSectorRequest req = new CreateInvestmentSectorRequest(
                "Bienes Raíces",
                "Inversiones inmobiliarias",
                new BigDecimal("15.00"),
                "#10B981"
        );

        InvestmentSectorDto dto = sectorService.createSector(testUser, req);

        assertThat(dto).isNotNull();
        assertThat(dto.name()).isEqualTo("Bienes Raíces");
        assertThat(dto.targetAllocationPct()).isEqualByComparingTo("15.00");
    }
}
