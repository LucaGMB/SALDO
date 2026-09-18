package com.saldo.market.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.saldo.market.dto.MarketQuoteDto;
import com.saldo.market.model.MarketQuote;
import com.saldo.market.repository.MarketQuoteRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class MarketQuoteService {

    private final MarketQuoteRepository marketQuoteRepository;
    private final ObjectMapper objectMapper;

    private static final String DOLAR_API_URL = "https://dolarapi.com/v1/dolares";
    private static final String CRIPTO_YA_BTC = "https://criptoya.com/api/binance/btc/usd";

    // Fallbacks if external APIs are unreachable (offline / test mode)
    private static final Map<String, BigDecimal> DEFAULT_RATES = Map.of(
            "USD_OFICIAL", new BigDecimal("1320.00"),
            "USD_BLUE", new BigDecimal("1420.00"),
            "USD_MEP", new BigDecimal("1390.00"),
            "USD_CCL", new BigDecimal("1415.00"),
            "USD_CRIPTO", new BigDecimal("1400.00"),
            "USD_TARJETA", new BigDecimal("1750.00"),
            "BTC", new BigDecimal("65000.00"),
            "USDT", new BigDecimal("1400.00")
    );

    @Transactional(readOnly = true)
    public List<MarketQuoteDto> getAllQuotes() {
        List<MarketQuote> quotes = marketQuoteRepository.findAll();
        if (quotes.isEmpty()) {
            // Seed initial defaults if DB is empty
            seedDefaultQuotes();
            quotes = marketQuoteRepository.findAll();
        }
        return quotes.stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public Optional<MarketQuoteDto> getQuote(String symbol) {
        return marketQuoteRepository.findBySymbol(symbol).map(this::toDto);
    }

    @Transactional(readOnly = true)
    public BigDecimal getRateOrDefault(String symbol, BigDecimal fallback) {
        return marketQuoteRepository.findBySymbol(symbol)
                .map(MarketQuote::getPrice)
                .orElse(fallback);
    }

    @Transactional
    public void seedDefaultQuotes() {
        DEFAULT_RATES.forEach((symbol, price) -> {
            if (marketQuoteRepository.findBySymbol(symbol).isEmpty()) {
                MarketQuote q = MarketQuote.builder()
                        .source("DEFAULT")
                        .symbol(symbol)
                        .name(formatQuoteName(symbol))
                        .price(price)
                        .bidPrice(price.multiply(new BigDecimal("0.99")))
                        .askPrice(price.multiply(new BigDecimal("1.01")))
                        .currency(symbol.equals("BTC") ? "USD" : "ARS")
                        .variation24h(BigDecimal.ZERO)
                        .updatedAt(OffsetDateTime.now())
                        .build();
                marketQuoteRepository.save(q);
            }
        });
    }

    /**
     * Periodically refresh market quotes every 10 minutes or on startup
     */
    @Scheduled(fixedRate = 600000, initialDelay = 5000)
    @Transactional
    public void refreshMarketQuotes() {
        log.debug("Refreshing market quotes from external APIs...");
        try {
            fetchDolarApi();
        } catch (Exception e) {
            log.warn("Failed to fetch DolarApi quotes (using cached/fallback): {}", e.getMessage());
        }

        try {
            fetchCriptoQuotes();
        } catch (Exception e) {
            log.warn("Failed to fetch Crypto quotes (using cached/fallback): {}", e.getMessage());
        }
    }

    private void fetchDolarApi() throws Exception {
        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(4))
                .build();

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(DOLAR_API_URL))
                .timeout(Duration.ofSeconds(4))
                .header("Accept", "application/json")
                .GET()
                .build();

        HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() == 200) {
            JsonNode array = objectMapper.readTree(response.body());
            if (array.isArray()) {
                for (JsonNode item : array) {
                    String casa = item.path("casa").asText("").toLowerCase();
                    String symbol = mapCasaToSymbol(casa);
                    if (symbol != null) {
                        String name = item.path("nombre").asText(symbol);
                        BigDecimal venta = item.path("venta").decimalValue();
                        BigDecimal compra = item.path("compra").decimalValue();

                        saveOrUpdateQuote("DOLAR_API", symbol, "Dólar " + name, venta, compra, venta, "ARS", BigDecimal.ZERO);
                    }
                }
            }
        }
    }

    private void fetchCriptoQuotes() {
        try {
            HttpClient client = HttpClient.newBuilder()
                    .connectTimeout(Duration.ofSeconds(4))
                    .build();

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(CRIPTO_YA_BTC))
                    .timeout(Duration.ofSeconds(4))
                    .header("Accept", "application/json")
                    .GET()
                    .build();

            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 200) {
                JsonNode root = objectMapper.readTree(response.body());
                if (root.has("ask")) {
                    BigDecimal price = root.path("ask").decimalValue();
                    saveOrUpdateQuote("CRIPTO_YA", "BTC", "Bitcoin (USD)", price, root.path("bid").decimalValue(), price, "USD", BigDecimal.ZERO);
                }
            }
        } catch (Exception e) {
            // Silently ignore crypto quote failures if offline
        }
    }

    private String mapCasaToSymbol(String casa) {
        return switch (casa) {
            case "oficial" -> "USD_OFICIAL";
            case "blue" -> "USD_BLUE";
            case "bolsa" -> "USD_MEP";
            case "contadoconliqui" -> "USD_CCL";
            case "cripto" -> "USD_CRIPTO";
            case "tarjeta" -> "USD_TARJETA";
            default -> null;
        };
    }

    private String formatQuoteName(String symbol) {
        return switch (symbol) {
            case "USD_OFICIAL" -> "Dólar Oficial";
            case "USD_BLUE" -> "Dólar Blue";
            case "USD_MEP" -> "Dólar MEP";
            case "USD_CCL" -> "Dólar CCL";
            case "USD_CRIPTO" -> "Dólar Cripto";
            case "USD_TARJETA" -> "Dólar Tarjeta";
            case "BTC" -> "Bitcoin (USD)";
            case "USDT" -> "Tether USD";
            default -> symbol;
        };
    }

    private void saveOrUpdateQuote(String source, String symbol, String name, BigDecimal price, BigDecimal bid, BigDecimal ask, String currency, BigDecimal var24h) {
        MarketQuote quote = marketQuoteRepository.findBySymbol(symbol).orElseGet(() ->
                MarketQuote.builder().symbol(symbol).build()
        );
        quote.setSource(source);
        quote.setName(name);
        quote.setPrice(price);
        quote.setBidPrice(bid != null ? bid : price);
        quote.setAskPrice(ask != null ? ask : price);
        quote.setCurrency(currency);
        quote.setVariation24h(var24h != null ? var24h : BigDecimal.ZERO);
        quote.setUpdatedAt(OffsetDateTime.now());
        marketQuoteRepository.save(quote);
    }

    private MarketQuoteDto toDto(MarketQuote q) {
        return new MarketQuoteDto(
                q.getSymbol(),
                q.getName(),
                q.getSource(),
                q.getPrice(),
                q.getBidPrice(),
                q.getAskPrice(),
                q.getCurrency(),
                q.getVariation24h(),
                q.getUpdatedAt()
        );
    }
}
