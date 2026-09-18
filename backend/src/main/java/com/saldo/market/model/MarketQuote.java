package com.saldo.market.model;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "market_quotes_cache")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MarketQuote {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 50)
    private String source;

    @Column(nullable = false, unique = true, length = 50)
    private String symbol;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(precision = 18, scale = 4, nullable = false)
    private BigDecimal price;

    @Column(name = "bid_price", precision = 18, scale = 4)
    private BigDecimal bidPrice;

    @Column(name = "ask_price", precision = 18, scale = 4)
    private BigDecimal askPrice;

    @Column(nullable = false, length = 10)
    private String currency;

    @Column(name = "variation_24h", precision = 8, scale = 4)
    private BigDecimal variation24h;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;
}
