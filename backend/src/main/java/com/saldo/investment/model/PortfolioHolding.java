package com.saldo.investment.model;

import com.saldo.account.model.Account;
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
    name = "portfolio_holdings",
    indexes = {
        @Index(name = "idx_portfolio_holdings_user_id", columnList = "user_id"),
        @Index(name = "idx_portfolio_holdings_sector_id", columnList = "sector_id")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PortfolioHolding {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sector_id")
    private InvestmentSector sector;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "thesis_id")
    private InvestmentThesis thesis;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id")
    private Account account;

    @Column(nullable = false, length = 50)
    private String ticker;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(name = "asset_type", nullable = false, length = 50)
    private String assetType; // STOCK, BOND, CRYPTO, MONEY_MARKET, FIXED_TERM, OTHER

    @Column(nullable = false, length = 10)
    private String currency; // ARS, USD, USDT

    @Column(precision = 18, scale = 8, nullable = false)
    private BigDecimal quantity;

    @Column(name = "average_buy_price", precision = 18, scale = 4, nullable = false)
    private BigDecimal averageBuyPrice;

    @Column(name = "current_price", precision = 18, scale = 4, nullable = false)
    private BigDecimal currentPrice;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "last_price_updated_at")
    private OffsetDateTime lastPriceUpdatedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;
}
