package com.saldo.investment.model;

import com.saldo.user.model.User;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(
    name = "investment_theses",
    indexes = {
        @Index(name = "idx_investment_theses_user_id", columnList = "user_id"),
        @Index(name = "idx_investment_theses_sector_id", columnList = "sector_id")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InvestmentThesis {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sector_id")
    private InvestmentSector sector;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(name = "asset_type", nullable = false, length = 50)
    private String assetType; // STOCK, BOND, CRYPTO, MONEY_MARKET, FIXED_TERM, REAL_ESTATE, OTHER

    @Column(nullable = false, length = 10)
    private String currency; // ARS, USD, USDT

    @Column(name = "expected_return_rate", precision = 10, scale = 4)
    private BigDecimal expectedReturnRate;

    @Column(name = "return_rate_type", length = 50)
    @Builder.Default
    private String returnRateType = "TNA"; // TNA, TEA, TIR_PROYECTADA, DIVIDEND_YIELD, HISTORICAL_CAGR

    @Column(name = "risk_level", nullable = false, length = 20)
    private String riskLevel; // LOW, MEDIUM, HIGH, VERY_HIGH

    @Column(name = "liquidity_horizon", nullable = false, length = 50)
    private String liquidityHorizon; // IMMEDIATE, T_PLUS_1, DAYS_30, MONTHS_6, YEAR_1_PLUS

    @Column(name = "currency_hedge", length = 50)
    private String currencyHedge; // NONE, USD_OFFICIAL, USD_CCL_MEP, CER_INFLATION, CRYPTO

    @Column(name = "thesis_summary", nullable = false, columnDefinition = "TEXT")
    private String thesisSummary;

    @Column(columnDefinition = "TEXT")
    private String pros;

    @Column(name = "risks_and_cons", columnDefinition = "TEXT")
    private String risksAndCons;

    @Column(nullable = false, length = 20)
    @Builder.Default
    private String status = "ACTIVE"; // ACTIVE, WATCHLIST, ARCHIVED

    @Column(name = "recommended_min_horizon_months")
    @Builder.Default
    private Integer recommendedMinHorizonMonths = 12;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;
}
