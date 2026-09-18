package com.saldo.market.repository;

import com.saldo.market.model.MarketQuote;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface MarketQuoteRepository extends JpaRepository<MarketQuote, UUID> {
    Optional<MarketQuote> findBySymbol(String symbol);
}
