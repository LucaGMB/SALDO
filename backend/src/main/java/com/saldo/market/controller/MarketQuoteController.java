package com.saldo.market.controller;

import com.saldo.market.dto.MarketQuoteDto;
import com.saldo.market.service.MarketQuoteService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/market")
@RequiredArgsConstructor
@Tag(name = "Market Quotes", description = "Live exchange rates and financial quotes (Dólar Oficial, Blue, MEP, CCL, Cripto)")
public class MarketQuoteController {

    private final MarketQuoteService marketQuoteService;

    @GetMapping("/quotes")
    @Operation(summary = "Get all latest market quotes")
    public ResponseEntity<List<MarketQuoteDto>> getQuotes() {
        return ResponseEntity.ok(marketQuoteService.getAllQuotes());
    }

    @PostMapping("/quotes/refresh")
    @Operation(summary = "Trigger a refresh of market quotes from external APIs")
    public ResponseEntity<List<MarketQuoteDto>> refreshQuotes() {
        marketQuoteService.refreshMarketQuotes();
        return ResponseEntity.ok(marketQuoteService.getAllQuotes());
    }
}
