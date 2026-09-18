package com.saldo.investment;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.saldo.market.dto.MarketQuoteDto;
import com.saldo.market.model.MarketQuote;
import com.saldo.market.repository.MarketQuoteRepository;
import com.saldo.market.service.MarketQuoteService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MarketQuoteServiceTest {

    @Mock
    private MarketQuoteRepository marketQuoteRepository;

    @Mock
    private ObjectMapper objectMapper;

    @InjectMocks
    private MarketQuoteService marketQuoteService;

    @Test
    void getRateOrDefault_returnsCachedQuote() {
        MarketQuote quote = MarketQuote.builder()
                .id(UUID.randomUUID())
                .symbol("USD_MEP")
                .name("Dólar MEP")
                .price(new BigDecimal("1395.50"))
                .currency("ARS")
                .updatedAt(OffsetDateTime.now())
                .build();

        when(marketQuoteRepository.findBySymbol("USD_MEP")).thenReturn(Optional.of(quote));

        BigDecimal rate = marketQuoteService.getRateOrDefault("USD_MEP", new BigDecimal("1000.00"));
        assertThat(rate).isEqualByComparingTo("1395.50");
    }

    @Test
    void getAllQuotes_whenEmpty_seedsDefaults() {
        when(marketQuoteRepository.findAll())
                .thenReturn(Collections.emptyList())
                .thenReturn(List.of(MarketQuote.builder()
                        .symbol("USD_BLUE")
                        .name("Dólar Blue")
                        .price(new BigDecimal("1420.00"))
                        .currency("ARS")
                        .updatedAt(OffsetDateTime.now())
                        .build()));

        List<MarketQuoteDto> quotes = marketQuoteService.getAllQuotes();
        assertThat(quotes).isNotEmpty();
        verify(marketQuoteRepository, atLeastOnce()).save(any(MarketQuote.class));
    }
}
