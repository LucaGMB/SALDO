package com.saldo.investment.service;

import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.investment.dto.CreateInvestmentThesisRequest;
import com.saldo.investment.dto.InvestmentThesisDto;
import com.saldo.investment.dto.UpdateInvestmentThesisRequest;
import com.saldo.investment.model.InvestmentSector;
import com.saldo.investment.model.InvestmentThesis;
import com.saldo.investment.repository.InvestmentSectorRepository;
import com.saldo.investment.repository.InvestmentThesisRepository;
import com.saldo.user.model.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class InvestmentThesisService {

    private final InvestmentThesisRepository thesisRepository;
    private final InvestmentSectorRepository sectorRepository;
    private final SecurityUtils securityUtils;
    private final InvestmentSectorService sectorService;

    @Transactional
    public List<InvestmentThesisDto> getTheses(UUID sectorId) {
        return getTheses(securityUtils.getCurrentUser(), sectorId);
    }

    @Transactional
    public List<InvestmentThesisDto> getTheses(User user, UUID sectorId) {
        sectorService.getSectors(user);

        List<InvestmentThesis> theses = (sectorId != null)
                ? thesisRepository.findByUserAndSector_IdOrderByCreatedAtDesc(user, sectorId)
                : thesisRepository.findByUserOrderByCreatedAtDesc(user);

        return theses.stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public InvestmentThesisDto getThesisById(UUID id) {
        return getThesisById(securityUtils.getCurrentUser(), id);
    }

    @Transactional(readOnly = true)
    public InvestmentThesisDto getThesisById(User user, UUID id) {
        return thesisRepository.findByIdAndUser(id, user)
                .map(this::toDto)
                .orElseThrow(() -> new ResourceNotFoundException("Tesis de inversión no encontrada"));
    }

    @Transactional
    public InvestmentThesisDto createThesis(CreateInvestmentThesisRequest req) {
        return createThesis(securityUtils.getCurrentUser(), req);
    }

    @Transactional
    public InvestmentThesisDto createThesis(User user, CreateInvestmentThesisRequest req) {
        InvestmentSector sector = null;
        if (req.sectorId() != null) {
            sector = sectorRepository.findByIdAndUser(req.sectorId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Sector de inversión no encontrado"));
        }

        InvestmentThesis thesis = InvestmentThesis.builder()
                .user(user)
                .sector(sector)
                .title(req.title())
                .assetType(req.assetType())
                .currency(req.currency())
                .expectedReturnRate(req.expectedReturnRate())
                .returnRateType(req.returnRateType() != null ? req.returnRateType() : "TNA")
                .riskLevel(req.riskLevel())
                .liquidityHorizon(req.liquidityHorizon())
                .currencyHedge(req.currencyHedge())
                .thesisSummary(req.thesisSummary())
                .pros(req.pros())
                .risksAndCons(req.risksAndCons())
                .status(req.status() != null ? req.status() : "ACTIVE")
                .recommendedMinHorizonMonths(req.recommendedMinHorizonMonths() != null ? req.recommendedMinHorizonMonths() : 12)
                .build();

        return toDto(thesisRepository.save(thesis));
    }

    @Transactional
    public InvestmentThesisDto updateThesis(UUID id, UpdateInvestmentThesisRequest req) {
        return updateThesis(securityUtils.getCurrentUser(), id, req);
    }

    @Transactional
    public InvestmentThesisDto updateThesis(User user, UUID id, UpdateInvestmentThesisRequest req) {
        InvestmentThesis thesis = thesisRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Tesis de inversión no encontrada"));

        if (req.sectorId() != null) {
            InvestmentSector sector = sectorRepository.findByIdAndUser(req.sectorId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Sector de inversión no encontrado"));
            thesis.setSector(sector);
        } else {
            thesis.setSector(null);
        }

        thesis.setTitle(req.title());
        thesis.setAssetType(req.assetType());
        thesis.setCurrency(req.currency());
        thesis.setExpectedReturnRate(req.expectedReturnRate());
        thesis.setReturnRateType(req.returnRateType() != null ? req.returnRateType() : "TNA");
        thesis.setRiskLevel(req.riskLevel());
        thesis.setLiquidityHorizon(req.liquidityHorizon());
        thesis.setCurrencyHedge(req.currencyHedge());
        thesis.setThesisSummary(req.thesisSummary());
        thesis.setPros(req.pros());
        thesis.setRisksAndCons(req.risksAndCons());
        if (req.status() != null) {
            thesis.setStatus(req.status());
        }
        if (req.recommendedMinHorizonMonths() != null) {
            thesis.setRecommendedMinHorizonMonths(req.recommendedMinHorizonMonths());
        }

        return toDto(thesisRepository.save(thesis));
    }

    @Transactional
    public void deleteThesis(UUID id) {
        deleteThesis(securityUtils.getCurrentUser(), id);
    }

    @Transactional
    public void deleteThesis(User user, UUID id) {
        InvestmentThesis thesis = thesisRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Tesis no encontrada"));
        thesisRepository.delete(thesis);
    }

    private InvestmentThesisDto toDto(InvestmentThesis t) {
        return new InvestmentThesisDto(
                t.getId(),
                t.getSector() != null ? t.getSector().getId() : null,
                t.getSector() != null ? t.getSector().getName() : null,
                t.getTitle(),
                t.getAssetType(),
                t.getCurrency(),
                t.getExpectedReturnRate(),
                t.getReturnRateType(),
                t.getRiskLevel(),
                t.getLiquidityHorizon(),
                t.getCurrencyHedge(),
                t.getThesisSummary(),
                t.getPros(),
                t.getRisksAndCons(),
                t.getStatus(),
                t.getRecommendedMinHorizonMonths(),
                t.getCreatedAt(),
                t.getUpdatedAt()
        );
    }
}
