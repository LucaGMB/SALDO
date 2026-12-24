package com.saldo.investment.service;

import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.investment.dto.CreateInvestmentSectorRequest;
import com.saldo.investment.dto.InvestmentSectorDto;
import com.saldo.investment.dto.UpdateInvestmentSectorRequest;
import com.saldo.investment.model.InvestmentSector;
import com.saldo.investment.model.InvestmentThesis;
import com.saldo.investment.model.PortfolioHolding;
import com.saldo.investment.repository.InvestmentSectorRepository;
import com.saldo.investment.repository.InvestmentThesisRepository;
import com.saldo.investment.repository.PortfolioHoldingRepository;
import com.saldo.market.service.MarketQuoteService;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

@Service
@RequiredArgsConstructor
public class InvestmentSectorService {

    private final InvestmentSectorRepository sectorRepository;
    private final InvestmentThesisRepository thesisRepository;
    private final PortfolioHoldingRepository holdingRepository;
    private final SecurityUtils securityUtils;
    private final UserRepository userRepository;
    private final MarketQuoteService marketQuoteService;

    @Transactional
    public List<InvestmentSectorDto> getSectors() {
        return getSectors(securityUtils.getCurrentUser());
    }

    @Transactional
    public List<InvestmentSectorDto> getSectors(User user) {
        List<InvestmentSector> sectors = sectorRepository.findByUserOrderByCreatedAtAsc(user);
        if (sectors.isEmpty()) {
            // The screen asks for this twice at once.
            userRepository.lockById(user.getId());
            if (!sectorRepository.existsByUser(user)) seedDefaultSectorsAndTheses(user);
            sectors = sectorRepository.findByUserOrderByCreatedAtAsc(user);
        }

        List<PortfolioHolding> allHoldings = holdingRepository.findByUserOrderByCreatedAtDesc(user);
        BigDecimal usdRate = marketQuoteService.getRateOrDefault("USD_MEP", new BigDecimal("1390.00"));

        BigDecimal totalPortfolioUsd = BigDecimal.ZERO;
        Map<UUID, BigDecimal> sectorValueUsdMap = new HashMap<>();
        Map<UUID, Integer> sectorHoldingsCountMap = new HashMap<>();

        for (PortfolioHolding h : allHoldings) {
            BigDecimal holdingValue = h.getQuantity().multiply(h.getCurrentPrice());
            BigDecimal valUsd;
            if ("USD".equalsIgnoreCase(h.getCurrency()) || "USDT".equalsIgnoreCase(h.getCurrency())) {
                valUsd = holdingValue;
            } else {
                valUsd = usdRate.compareTo(BigDecimal.ZERO) > 0
                        ? holdingValue.divide(usdRate, 4, RoundingMode.HALF_UP)
                        : BigDecimal.ZERO;
            }
            totalPortfolioUsd = totalPortfolioUsd.add(valUsd);

            if (h.getSector() != null) {
                UUID sId = h.getSector().getId();
                sectorValueUsdMap.put(sId, sectorValueUsdMap.getOrDefault(sId, BigDecimal.ZERO).add(valUsd));
                sectorHoldingsCountMap.put(sId, sectorHoldingsCountMap.getOrDefault(sId, 0) + 1);
            }
        }

        final BigDecimal finalTotalUsd = totalPortfolioUsd;

        return sectors.stream().map(sector -> {
            BigDecimal secUsd = sectorValueUsdMap.getOrDefault(sector.getId(), BigDecimal.ZERO);
            BigDecimal secArs = secUsd.multiply(usdRate);
            BigDecimal actualPct = (finalTotalUsd.compareTo(BigDecimal.ZERO) > 0)
                    ? secUsd.multiply(new BigDecimal("100")).divide(finalTotalUsd, 2, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO;
            int count = sectorHoldingsCountMap.getOrDefault(sector.getId(), 0);

            return new InvestmentSectorDto(
                    sector.getId(),
                    sector.getName(),
                    sector.getDescription(),
                    sector.getTargetAllocationPct(),
                    actualPct,
                    secUsd.setScale(2, RoundingMode.HALF_UP),
                    secArs.setScale(2, RoundingMode.HALF_UP),
                    sector.getColor(),
                    count
            );
        }).toList();
    }

    @Transactional
    public InvestmentSectorDto createSector(CreateInvestmentSectorRequest req) {
        return createSector(securityUtils.getCurrentUser(), req);
    }

    @Transactional
    public InvestmentSectorDto createSector(User user, CreateInvestmentSectorRequest req) {
        InvestmentSector sector = InvestmentSector.builder()
                .user(user)
                .name(req.name())
                .description(req.description())
                .targetAllocationPct(req.targetAllocationPct())
                .color(req.color() != null ? req.color() : "#3B82F6")
                .build();

        InvestmentSector saved = sectorRepository.save(sector);
        return new InvestmentSectorDto(
                saved.getId(),
                saved.getName(),
                saved.getDescription(),
                saved.getTargetAllocationPct(),
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                saved.getColor(),
                0
        );
    }

    @Transactional
    public InvestmentSectorDto updateSector(UUID id, UpdateInvestmentSectorRequest req) {
        return updateSector(securityUtils.getCurrentUser(), id, req);
    }

    @Transactional
    public InvestmentSectorDto updateSector(User user, UUID id, UpdateInvestmentSectorRequest req) {
        InvestmentSector sector = sectorRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Sector no encontrado"));

        sector.setName(req.name());
        sector.setDescription(req.description());
        sector.setTargetAllocationPct(req.targetAllocationPct());
        if (req.color() != null) {
            sector.setColor(req.color());
        }

        InvestmentSector updated = sectorRepository.save(sector);
        return new InvestmentSectorDto(
                updated.getId(),
                updated.getName(),
                updated.getDescription(),
                updated.getTargetAllocationPct(),
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                updated.getColor(),
                0
        );
    }

    @Transactional
    public void deleteSector(UUID id) {
        deleteSector(securityUtils.getCurrentUser(), id);
    }

    @Transactional
    public void deleteSector(User user, UUID id) {
        InvestmentSector sector = sectorRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Sector no encontrado"));
        sectorRepository.delete(sector);
    }

    @Transactional
    public void seedDefaultSectorsAndTheses(User user) {
        InvestmentSector s1 = sectorRepository.save(InvestmentSector.builder()
                .user(user)
                .name("Renta Variable Internacional (CEDEARs & ETFs)")
                .description("Acciones de empresas líderes globales y ETFs de índices (S&P 500, Nasdaq) mediante CEDEARs en pesos o dólares.")
                .targetAllocationPct(new BigDecimal("30.00"))
                .color("#3B82F6")
                .build());

        InvestmentSector s2 = sectorRepository.save(InvestmentSector.builder()
                .user(user)
                .name("Renta Fija Dólar (Obligaciones Negociables)")
                .description("Bonos corporativos de empresas argentinas de primera línea (YPF, Pampa, Telecom) con pago de cupones semestrales en dólares billete.")
                .targetAllocationPct(new BigDecimal("25.00"))
                .color("#10B981")
                .build());

        InvestmentSector s3 = sectorRepository.save(InvestmentSector.builder()
                .user(user)
                .name("Renta Fija Pesos (LECAPs & Cobertura CER)")
                .description("Instrumentos en moneda local con tasa fija (LECAPs/Boncaps) o ajuste por inflación (Bonos CER).")
                .targetAllocationPct(new BigDecimal("20.00"))
                .color("#F59E0B")
                .build());

        InvestmentSector s4 = sectorRepository.save(InvestmentSector.builder()
                .user(user)
                .name("Criptoactivos & Stablecoins")
                .description("Bitcoin como reserva de valor y stablecoins (USDT/USDC) con rendimiento dolarizado en DeFi o exchange.")
                .targetAllocationPct(new BigDecimal("15.00"))
                .color("#8B5CF6")
                .build());

        InvestmentSector s5 = sectorRepository.save(InvestmentSector.builder()
                .user(user)
                .name("Liquidez Inmediata / Money Market")
                .description("Fondos comunes de inversión Money Market y cuentas remuneradas con disponibilidad rescate 24/7.")
                .targetAllocationPct(new BigDecimal("10.00"))
                .color("#06B6D4")
                .build());

        thesisRepository.save(InvestmentThesis.builder()
                .user(user)
                .sector(s1)
                .title("CEDEAR SPDR S&P 500 (SPY)")
                .assetType("STOCK")
                .currency("USD")
                .expectedReturnRate(new BigDecimal("10.50"))
                .returnRateType("HISTORICAL_CAGR")
                .riskLevel("MEDIUM")
                .liquidityHorizon("YEAR_1_PLUS")
                .currencyHedge("USD_CCL_MEP")
                .thesisSummary("Inversión indexada al índice de las 500 empresas más grandes y rentables de EEUU. Brinda cobertura total frente a devaluaciones del peso al cotizar en relación al dólar CCL.")
                .pros("• Máxima diversificación automática.\n• Cobertura cambiaria automática contra el dólar CCL.\n• Excelente liquidez en el mercado local argentino (BYMA).")
                .risksAndCons("• Volatilidad propia del mercado accionario estadounidense.\n• No recomendable para necesidades de dinero menores a 12 meses.")
                .recommendedMinHorizonMonths(24)
                .status("ACTIVE")
                .build());

        thesisRepository.save(InvestmentThesis.builder()
                .user(user)
                .sector(s2)
                .title("Obligaciones Negociables Hard Dollar (YPF / Pampa)")
                .assetType("BOND")
                .currency("USD")
                .expectedReturnRate(new BigDecimal("7.50"))
                .returnRateType("TIR_PROYECTADA")
                .riskLevel("LOW")
                .liquidityHorizon("MONTHS_6")
                .currencyHedge("USD_OFFICIAL")
                .thesisSummary("Préstamos a corporaciones del sector energético y exportador argentino con balances sólidos y generación genuina de divisas. Pagan cupones de interés semestrales acreditados directamente en dólares.")
                .pros("• Renta predecible en dólares en cuenta bancaria.\n• Menor volatilidad que las acciones.\n• Excelente historial de cumplimiento de las empresas exportadoras líderes.")
                .risksAndCons("• Riesgo país argentino puede afectar las cotizaciones secundarias transitoriamente.\n• Inversión mínima inicial según lámina del bono.")
                .recommendedMinHorizonMonths(12)
                .status("ACTIVE")
                .build());

        thesisRepository.save(InvestmentThesis.builder()
                .user(user)
                .sector(s3)
                .title("LECAPs de Corto Plazo en Pesos")
                .assetType("BOND")
                .currency("ARS")
                .expectedReturnRate(new BigDecimal("42.00"))
                .returnRateType("TNA")
                .riskLevel("LOW")
                .liquidityHorizon("DAYS_30")
                .currencyHedge("NONE")
                .thesisSummary("Letras del Tesoro Nacional a tasa fija mensual. Ofrecen un rendimiento superior al plazo fijo tradicional con liquidez diaria en mercado secundario (T+0 o T+1).")
                .pros("• Tasa efectiva mensual superior a los plazos fijos bancarios.\n• Se pueden vender en el día si surge una emergencia.\n• No quedan inmovilizadas 30 días obligatorios.")
                .risksAndCons("• Exposición total a pesos (riesgo cambiario si hay salto brusco del dólar).\n• Sensibilidad a decisiones de política monetaria del BCRA.")
                .recommendedMinHorizonMonths(3)
                .status("ACTIVE")
                .build());

        thesisRepository.save(InvestmentThesis.builder()
                .user(user)
                .sector(s4)
                .title("Bitcoin (BTC) como Reserva de Valor")
                .assetType("CRYPTO")
                .currency("USD")
                .expectedReturnRate(new BigDecimal("25.00"))
                .returnRateType("HISTORICAL_CAGR")
                .riskLevel("HIGH")
                .liquidityHorizon("YEAR_1_PLUS")
                .currencyHedge("CRYPTO")
                .thesisSummary("Activo digital con emisión matemáticamente limitada a 21 millones de monedas. Actúa como oro digital ante la emisión monetaria global de los bancos centrales.")
                .pros("• Oferta rígida incorruptible.\n• Adopción institucional creciente mediante ETFs al contado.\n• Autocustodia posible sin intermediarios financieros.")
                .risksAndCons("• Alta volatilidad a corto plazo (posibles caídas de 20-30% en meses).\n• Requiere disciplina y no vender por pánico ante correcciones.")
                .recommendedMinHorizonMonths(36)
                .status("ACTIVE")
                .build());

        thesisRepository.save(InvestmentThesis.builder()
                .user(user)
                .sector(s5)
                .title("Fondo Común Money Market (Rescate Inmediato)")
                .assetType("MONEY_MARKET")
                .currency("ARS")
                .expectedReturnRate(new BigDecimal("35.00"))
                .returnRateType("TNA")
                .riskLevel("LOW")
                .liquidityHorizon("IMMEDIATE")
                .currencyHedge("NONE")
                .thesisSummary("Instrumento ideal para el capital destinado a pagar gastos del mes o emergencias. El dinero genera intereses todos los días (incluso feriados) y se puede retirar en el segundo exacto en que se necesite.")
                .pros("• Disponibilidad inmediata 24/7.\n• Devengamiento diario de intereses.\n• Cero riesgo de volatilidad negativa.")
                .risksAndCons("• Rendimiento inferior a la inflación o a bonos más largos.\n• No apto para ahorro de mediano o largo plazo.")
                .recommendedMinHorizonMonths(1)
                .status("ACTIVE")
                .build());
    }
}
