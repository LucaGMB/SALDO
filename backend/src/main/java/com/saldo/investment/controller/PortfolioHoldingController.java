package com.saldo.investment.controller;

import com.saldo.investment.dto.*;
import com.saldo.investment.service.PortfolioHoldingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/investments")
@RequiredArgsConstructor
@Tag(name = "Portfolio Holdings", description = "User investment holdings and overall summary")
public class PortfolioHoldingController {

    private final PortfolioHoldingService holdingService;

    @GetMapping("/summary")
    @Operation(summary = "Get overall investment portfolio summary with P&L and asset allocation")
    public ResponseEntity<PortfolioSummaryDto> getSummary() {
        return ResponseEntity.ok(holdingService.getPortfolioSummary());
    }

    @GetMapping("/holdings")
    @Operation(summary = "List portfolio holdings, optionally filtered by sector")
    public ResponseEntity<List<PortfolioHoldingDto>> getHoldings(@RequestParam(required = false) UUID sectorId) {
        return ResponseEntity.ok(holdingService.getHoldings(sectorId));
    }

    @GetMapping("/holdings/{id}")
    @Operation(summary = "Get holding by ID")
    public ResponseEntity<PortfolioHoldingDto> getHolding(@PathVariable UUID id) {
        return ResponseEntity.ok(holdingService.getHoldingById(id));
    }

    @PostMapping("/holdings")
    @Operation(summary = "Add a new portfolio holding")
    public ResponseEntity<PortfolioHoldingDto> createHolding(@Valid @RequestBody CreatePortfolioHoldingRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(holdingService.createHolding(req));
    }

    @PutMapping("/holdings/{id}")
    @Operation(summary = "Update a portfolio holding")
    public ResponseEntity<PortfolioHoldingDto> updateHolding(
            @PathVariable UUID id,
            @Valid @RequestBody UpdatePortfolioHoldingRequest req
    ) {
        return ResponseEntity.ok(holdingService.updateHolding(id, req));
    }

    @PatchMapping("/holdings/{id}/price")
    @Operation(summary = "Update current price of a holding")
    public ResponseEntity<PortfolioHoldingDto> updatePrice(
            @PathVariable UUID id,
            @RequestBody Map<String, BigDecimal> body
    ) {
        BigDecimal newPrice = body.get("price");
        if (newPrice == null) {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.ok(holdingService.updatePrice(id, newPrice));
    }

    @DeleteMapping("/holdings/{id}")
    @Operation(summary = "Delete a portfolio holding")
    public ResponseEntity<Void> deleteHolding(@PathVariable UUID id) {
        holdingService.deleteHolding(id);
        return ResponseEntity.noContent().build();
    }
}
