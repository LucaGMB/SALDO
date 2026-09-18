package com.saldo.investment.service;

import com.saldo.account.model.Account;
import com.saldo.account.repository.AccountRepository;
import com.saldo.category.model.Category;
import com.saldo.category.model.CategoryType;
import com.saldo.category.repository.CategoryRepository;
import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.investment.dto.*;
import com.saldo.investment.model.InvestmentSector;
import com.saldo.investment.model.InvestmentThesis;
import com.saldo.investment.model.PortfolioHolding;
import com.saldo.investment.repository.InvestmentSectorRepository;
import com.saldo.investment.repository.InvestmentThesisRepository;
import com.saldo.investment.repository.PortfolioHoldingRepository;
import com.saldo.market.service.MarketQuoteService;
import com.saldo.movement.model.Movement;
import com.saldo.movement.model.MovementType;
import com.saldo.movement.repository.MovementRepository;
import com.saldo.user.model.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class PortfolioHoldingService {

    private final PortfolioHoldingRepository holdingRepository;
    private final InvestmentSectorRepository sectorRepository;
    private final InvestmentThesisRepository thesisRepository;
    private final AccountRepository accountRepository;
    private final MovementRepository movementRepository;
    private final CategoryRepository categoryRepository;
    private final SecurityUtils securityUtils;
    private final MarketQuoteService marketQuoteService;
    private final InvestmentSectorService sectorService;

    @Transactional(readOnly = true)
    public List<PortfolioHoldingDto> getHoldings(UUID sectorId) {
        return getHoldings(securityUtils.getCurrentUser(), sectorId);
    }

    @Transactional(readOnly = true)
    public List<PortfolioHoldingDto> getHoldings(User user, UUID sectorId) {
        List<PortfolioHolding> holdings = (sectorId != null)
                ? holdingRepository.findByUserAndSector_IdOrderByCreatedAtDesc(user, sectorId)
                : holdingRepository.findByUserOrderByCreatedAtDesc(user);

        return holdings.stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public PortfolioHoldingDto getHoldingById(UUID id) {
        return getHoldingById(securityUtils.getCurrentUser(), id);
    }

    @Transactional(readOnly = true)
    public PortfolioHoldingDto getHoldingById(User user, UUID id) {
        return holdingRepository.findByIdAndUser(id, user)
                .map(this::toDto)
                .orElseThrow(() -> new ResourceNotFoundException("Posición no encontrada"));
    }

    @Transactional
    public PortfolioHoldingDto createHolding(CreatePortfolioHoldingRequest req) {
        return createHolding(securityUtils.getCurrentUser(), req);
    }

    @Transactional
    public PortfolioHoldingDto createHolding(User user, CreatePortfolioHoldingRequest req) {
        InvestmentSector sector = null;
        if (req.sectorId() != null) {
            sector = sectorRepository.findByIdAndUser(req.sectorId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Sector de inversión no encontrado"));
        }

        InvestmentThesis thesis = null;
        if (req.thesisId() != null) {
            thesis = thesisRepository.findByIdAndUser(req.thesisId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Tesis de inversión no encontrada"));
        }

        Account account = null;
        if (req.accountId() != null) {
            account = accountRepository.findByIdAndUser(req.accountId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Cuenta no encontrada"));
        }

        PortfolioHolding holding = PortfolioHolding.builder()
                .user(user)
                .sector(sector)
                .thesis(thesis)
                .account(account)
                .ticker(req.ticker().toUpperCase().trim())
                .name(req.name().trim())
                .assetType(req.assetType())
                .currency(req.currency().toUpperCase().trim())
                .quantity(req.quantity())
                .averageBuyPrice(req.averageBuyPrice())
                .currentPrice(req.currentPrice())
                .notes(req.notes())
                .lastPriceUpdatedAt(OffsetDateTime.now())
                .build();

        PortfolioHolding saved = holdingRepository.save(holding);

        if (Boolean.TRUE.equals(req.deductFromAccountBalance()) && account != null) {
            BigDecimal totalSpent = req.quantity().multiply(req.averageBuyPrice());
            account.setCurrentBalance(account.getCurrentBalance().subtract(totalSpent));
            accountRepository.save(account);

            Category category = categoryRepository.findSystemCategoryByName("Inversiones")
                    .orElseGet(() -> categoryRepository.save(Category.builder()
                            .name("Inversiones")
                            .type(CategoryType.EXPENSE)
                            .icon("TrendingUp")
                            .color("#3B82F6")
                            .build()));

            Movement movement = Movement.builder()
                    .user(user)
                    .account(account)
                    .category(category)
                    .type(MovementType.EXPENSE)
                    .amount(totalSpent)
                    .currency(account.getCurrency())
                    .date(LocalDate.now())
                    .notes("Compra de " + req.quantity() + " " + req.ticker())
                    .build();
            movementRepository.save(movement);
        }

        return toDto(saved);
    }

    @Transactional
    public PortfolioHoldingDto updateHolding(UUID id, UpdatePortfolioHoldingRequest req) {
        return updateHolding(securityUtils.getCurrentUser(), id, req);
    }

    @Transactional
    public PortfolioHoldingDto updateHolding(User user, UUID id, UpdatePortfolioHoldingRequest req) {
        PortfolioHolding holding = holdingRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Posición no encontrada"));

        if (req.sectorId() != null) {
            InvestmentSector sector = sectorRepository.findByIdAndUser(req.sectorId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Sector de inversión no encontrado"));
            holding.setSector(sector);
        } else {
            holding.setSector(null);
        }

        if (req.thesisId() != null) {
            InvestmentThesis thesis = thesisRepository.findByIdAndUser(req.thesisId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Tesis de inversión no encontrada"));
            holding.setThesis(thesis);
        } else {
            holding.setThesis(null);
        }

        if (req.accountId() != null) {
            Account account = accountRepository.findByIdAndUser(req.accountId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Cuenta no encontrada"));
            holding.setAccount(account);
        } else {
            holding.setAccount(null);
        }

        holding.setTicker(req.ticker().toUpperCase().trim());
        holding.setName(req.name().trim());
        holding.setAssetType(req.assetType());
        holding.setCurrency(req.currency().toUpperCase().trim());
        holding.setQuantity(req.quantity());
        holding.setAverageBuyPrice(req.averageBuyPrice());
        holding.setCurrentPrice(req.currentPrice());
        holding.setNotes(req.notes());
        holding.setLastPriceUpdatedAt(OffsetDateTime.now());

        return toDto(holdingRepository.save(holding));
    }

    @Transactional
    public PortfolioHoldingDto updatePrice(UUID id, BigDecimal newPrice) {
        return updatePrice(securityUtils.getCurrentUser(), id, newPrice);
    }

    @Transactional
    public PortfolioHoldingDto updatePrice(User user, UUID id, BigDecimal newPrice) {
        PortfolioHolding holding = holdingRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Posición no encontrada"));

        holding.setCurrentPrice(newPrice);
        holding.setLastPriceUpdatedAt(OffsetDateTime.now());
        return toDto(holdingRepository.save(holding));
    }

    @Transactional
    public void deleteHolding(UUID id) {
        deleteHolding(securityUtils.getCurrentUser(), id);
    }

    @Transactional
    public void deleteHolding(User user, UUID id) {
        PortfolioHolding holding = holdingRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Posición no encontrada"));
        holdingRepository.delete(holding);
    }

    @Transactional
    public PortfolioSummaryDto getPortfolioSummary() {
        return getPortfolioSummary(securityUtils.getCurrentUser());
    }

    @Transactional
    public PortfolioSummaryDto getPortfolioSummary(User user) {
        List<InvestmentSectorDto> sectors = sectorService.getSectors(user);
        List<PortfolioHolding> holdings = holdingRepository.findByUserOrderByCreatedAtDesc(user);

        BigDecimal usdRate = marketQuoteService.getRateOrDefault("USD_MEP", new BigDecimal("1390.00"));

        BigDecimal totalValUsd = BigDecimal.ZERO;
        BigDecimal totalCostUsd = BigDecimal.ZERO;

        for (PortfolioHolding h : holdings) {
            BigDecimal cost = h.getQuantity().multiply(h.getAverageBuyPrice());
            BigDecimal val = h.getQuantity().multiply(h.getCurrentPrice());

            if ("USD".equalsIgnoreCase(h.getCurrency()) || "USDT".equalsIgnoreCase(h.getCurrency())) {
                totalCostUsd = totalCostUsd.add(cost);
                totalValUsd = totalValUsd.add(val);
            } else {
                if (usdRate.compareTo(BigDecimal.ZERO) > 0) {
                    totalCostUsd = totalCostUsd.add(cost.divide(usdRate, 4, RoundingMode.HALF_UP));
                    totalValUsd = totalValUsd.add(val.divide(usdRate, 4, RoundingMode.HALF_UP));
                }
            }
        }

        BigDecimal totalValArs = totalValUsd.multiply(usdRate);
        BigDecimal totalCostArs = totalCostUsd.multiply(usdRate);
        BigDecimal unrealizedPnlUsd = totalValUsd.subtract(totalCostUsd);
        BigDecimal unrealizedPnlArs = totalValArs.subtract(totalCostArs);

        BigDecimal unrealizedPnlPct = (totalCostUsd.compareTo(BigDecimal.ZERO) > 0)
                ? unrealizedPnlUsd.multiply(new BigDecimal("100")).divide(totalCostUsd, 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        List<PortfolioHoldingDto> holdingDtos = holdings.stream().map(this::toDto).toList();

        return new PortfolioSummaryDto(
                totalValUsd.setScale(2, RoundingMode.HALF_UP),
                totalValArs.setScale(2, RoundingMode.HALF_UP),
                totalCostUsd.setScale(2, RoundingMode.HALF_UP),
                totalCostArs.setScale(2, RoundingMode.HALF_UP),
                unrealizedPnlUsd.setScale(2, RoundingMode.HALF_UP),
                unrealizedPnlArs.setScale(2, RoundingMode.HALF_UP),
                unrealizedPnlPct,
                sectors,
                holdingDtos
        );
    }

    private PortfolioHoldingDto toDto(PortfolioHolding h) {
        BigDecimal cost = h.getQuantity().multiply(h.getAverageBuyPrice());
        BigDecimal val = h.getQuantity().multiply(h.getCurrentPrice());
        BigDecimal pnl = val.subtract(cost);
        BigDecimal pnlPct = (cost.compareTo(BigDecimal.ZERO) > 0)
                ? pnl.multiply(new BigDecimal("100")).divide(cost, 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        return new PortfolioHoldingDto(
                h.getId(),
                h.getSector() != null ? h.getSector().getId() : null,
                h.getSector() != null ? h.getSector().getName() : null,
                h.getThesis() != null ? h.getThesis().getId() : null,
                h.getThesis() != null ? h.getThesis().getTitle() : null,
                h.getAccount() != null ? h.getAccount().getId() : null,
                h.getAccount() != null ? h.getAccount().getName() : null,
                h.getTicker(),
                h.getName(),
                h.getAssetType(),
                h.getCurrency(),
                h.getQuantity(),
                h.getAverageBuyPrice(),
                h.getCurrentPrice(),
                cost.setScale(2, RoundingMode.HALF_UP),
                val.setScale(2, RoundingMode.HALF_UP),
                pnl.setScale(2, RoundingMode.HALF_UP),
                pnlPct,
                h.getNotes(),
                h.getLastPriceUpdatedAt(),
                h.getCreatedAt(),
                h.getUpdatedAt()
        );
    }
}
