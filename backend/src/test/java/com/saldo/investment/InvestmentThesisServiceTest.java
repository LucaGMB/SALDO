package com.saldo.investment;

import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.investment.dto.CreateInvestmentThesisRequest;
import com.saldo.investment.dto.InvestmentThesisDto;
import com.saldo.investment.dto.UpdateInvestmentThesisRequest;
import com.saldo.investment.model.InvestmentSector;
import com.saldo.investment.model.InvestmentThesis;
import com.saldo.investment.repository.InvestmentSectorRepository;
import com.saldo.investment.repository.InvestmentThesisRepository;
import com.saldo.investment.service.InvestmentSectorService;
import com.saldo.investment.service.InvestmentThesisService;
import com.saldo.user.model.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class InvestmentThesisServiceTest {

    @Mock private InvestmentThesisRepository thesisRepository;
    @Mock private InvestmentSectorRepository sectorRepository;
    @Mock private SecurityUtils securityUtils;
    @Mock private InvestmentSectorService sectorService;

    @InjectMocks
    private InvestmentThesisService thesisService;

    private User user;
    private InvestmentSector sector;

    @BeforeEach
    void setUp() {
        user = User.builder().id(UUID.randomUUID()).email("user@test.local").displayName("Test User").build();
        sector = InvestmentSector.builder()
                .id(UUID.randomUUID())
                .user(user)
                .name("Renta Variable")
                .build();
    }

    private InvestmentThesis thesis() {
        return InvestmentThesis.builder()
                .id(UUID.randomUUID())
                .user(user)
                .sector(sector)
                .title("CEDEAR SPY")
                .assetType("STOCK")
                .currency("USD")
                .expectedReturnRate(new BigDecimal("10.50"))
                .returnRateType("TNA")
                .riskLevel("MEDIUM")
                .liquidityHorizon("YEAR_1_PLUS")
                .thesisSummary("Diversificación global")
                .status("ACTIVE")
                .recommendedMinHorizonMonths(12)
                .build();
    }

    @Test
    void getTheses_withoutSectorId_callsFindByUserOrderByCreatedAtDesc() {
        when(thesisRepository.findByUserOrderByCreatedAtDesc(user)).thenReturn(List.of(thesis()));

        List<InvestmentThesisDto> result = thesisService.getTheses(user, null);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).title()).isEqualTo("CEDEAR SPY");
        verify(thesisRepository).findByUserOrderByCreatedAtDesc(user);
        verify(thesisRepository, never()).findByUserAndSector_IdOrderByCreatedAtDesc(any(), any());
    }

    @Test
    void getTheses_withSectorId_callsFindByUserAndSectorId() {
        when(thesisRepository.findByUserAndSector_IdOrderByCreatedAtDesc(user, sector.getId()))
                .thenReturn(List.of(thesis()));

        List<InvestmentThesisDto> result = thesisService.getTheses(user, sector.getId());

        assertThat(result).hasSize(1);
        assertThat(result.get(0).sectorId()).isEqualTo(sector.getId());
        verify(thesisRepository).findByUserAndSector_IdOrderByCreatedAtDesc(user, sector.getId());
        verify(thesisRepository, never()).findByUserOrderByCreatedAtDesc(any());
    }

    @Test
    void getThesisById_success() {
        InvestmentThesis t = thesis();
        when(thesisRepository.findByIdAndUser(t.getId(), user)).thenReturn(Optional.of(t));

        InvestmentThesisDto dto = thesisService.getThesisById(user, t.getId());

        assertThat(dto.id()).isEqualTo(t.getId());
        assertThat(dto.sectorName()).isEqualTo("Renta Variable");
    }

    @Test
    void getThesisById_notFound_throwsResourceNotFound() {
        UUID id = UUID.randomUUID();
        when(thesisRepository.findByIdAndUser(id, user)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> thesisService.getThesisById(user, id))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void createThesis_withSectorId_usesSectorAndAppliesDefaults() {
        when(sectorRepository.findByIdAndUser(sector.getId(), user)).thenReturn(Optional.of(sector));
        when(thesisRepository.save(any(InvestmentThesis.class))).thenAnswer(inv -> inv.getArgument(0));

        CreateInvestmentThesisRequest req = new CreateInvestmentThesisRequest(
                sector.getId(), "CEDEAR SPY", "STOCK", "USD", new BigDecimal("10.50"),
                null, "MEDIUM", "YEAR_1_PLUS", "USD_CCL_MEP", "Diversificación global",
                null, null, null, null);

        InvestmentThesisDto dto = thesisService.createThesis(user, req);

        ArgumentCaptor<InvestmentThesis> captor = ArgumentCaptor.forClass(InvestmentThesis.class);
        verify(thesisRepository).save(captor.capture());
        InvestmentThesis saved = captor.getValue();

        assertThat(saved.getSector()).isEqualTo(sector);
        assertThat(saved.getReturnRateType()).isEqualTo("TNA");
        assertThat(saved.getStatus()).isEqualTo("ACTIVE");
        assertThat(saved.getRecommendedMinHorizonMonths()).isEqualTo(12);
        assertThat(dto.sectorId()).isEqualTo(sector.getId());
        assertThat(dto.sectorName()).isEqualTo("Renta Variable");
    }

    @Test
    void createThesis_withoutSectorId_leavesSectorNullAndAppliesDefaults() {
        when(thesisRepository.save(any(InvestmentThesis.class))).thenAnswer(inv -> inv.getArgument(0));

        CreateInvestmentThesisRequest req = new CreateInvestmentThesisRequest(
                null, "Bitcoin", "CRYPTO", "USD", new BigDecimal("25.00"),
                null, "HIGH", "YEAR_1_PLUS", null, "Reserva de valor",
                null, null, null, null);

        InvestmentThesisDto dto = thesisService.createThesis(user, req);

        ArgumentCaptor<InvestmentThesis> captor = ArgumentCaptor.forClass(InvestmentThesis.class);
        verify(thesisRepository).save(captor.capture());
        InvestmentThesis saved = captor.getValue();

        assertThat(saved.getSector()).isNull();
        assertThat(saved.getReturnRateType()).isEqualTo("TNA");
        assertThat(saved.getStatus()).isEqualTo("ACTIVE");
        assertThat(saved.getRecommendedMinHorizonMonths()).isEqualTo(12);
        assertThat(dto.sectorId()).isNull();
        assertThat(dto.sectorName()).isNull();
        verify(sectorRepository, never()).findByIdAndUser(any(), any());
    }

    @Test
    void updateThesis_success_updatesFields() {
        InvestmentThesis t = thesis();
        when(thesisRepository.findByIdAndUser(t.getId(), user)).thenReturn(Optional.of(t));
        when(sectorRepository.findByIdAndUser(sector.getId(), user)).thenReturn(Optional.of(sector));
        when(thesisRepository.save(any(InvestmentThesis.class))).thenAnswer(inv -> inv.getArgument(0));

        UpdateInvestmentThesisRequest req = new UpdateInvestmentThesisRequest(
                sector.getId(), "CEDEAR SPY Actualizado", "STOCK", "USD", new BigDecimal("12.00"),
                "TEA", "LOW", "MONTHS_6", "USD_CCL_MEP", "Nueva tesis",
                "pros", "cons", "WATCHLIST", 6);

        InvestmentThesisDto dto = thesisService.updateThesis(user, t.getId(), req);

        assertThat(t.getTitle()).isEqualTo("CEDEAR SPY Actualizado");
        assertThat(t.getReturnRateType()).isEqualTo("TEA");
        assertThat(t.getStatus()).isEqualTo("WATCHLIST");
        assertThat(t.getRecommendedMinHorizonMonths()).isEqualTo(6);
        assertThat(t.getSector()).isEqualTo(sector);
        assertThat(dto.title()).isEqualTo("CEDEAR SPY Actualizado");
        verify(thesisRepository).save(t);
    }

    @Test
    void updateThesis_notFound_throwsResourceNotFound() {
        UUID id = UUID.randomUUID();
        when(thesisRepository.findByIdAndUser(id, user)).thenReturn(Optional.empty());

        UpdateInvestmentThesisRequest req = new UpdateInvestmentThesisRequest(
                null, "x", "STOCK", "USD", null, null, "LOW", "MONTHS_6", null, "y",
                null, null, null, null);

        assertThatThrownBy(() -> thesisService.updateThesis(user, id, req))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(thesisRepository, never()).save(any());
    }

    @Test
    void deleteThesis_success() {
        InvestmentThesis t = thesis();
        when(thesisRepository.findByIdAndUser(t.getId(), user)).thenReturn(Optional.of(t));

        thesisService.deleteThesis(user, t.getId());

        verify(thesisRepository).delete(t);
    }

    @Test
    void deleteThesis_notFound_throwsResourceNotFound() {
        UUID id = UUID.randomUUID();
        when(thesisRepository.findByIdAndUser(id, user)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> thesisService.deleteThesis(user, id))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(thesisRepository, never()).delete(any());
    }
}
