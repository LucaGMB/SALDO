package com.saldo.investment.controller;

import com.saldo.investment.dto.CreateInvestmentSectorRequest;
import com.saldo.investment.dto.InvestmentSectorDto;
import com.saldo.investment.dto.UpdateInvestmentSectorRequest;
import com.saldo.investment.service.InvestmentSectorService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/investments/sectors")
@RequiredArgsConstructor
@Tag(name = "Investment Sectors", description = "Asset allocation sectors and targets")
public class InvestmentSectorController {

    private final InvestmentSectorService sectorService;

    @GetMapping
    @Operation(summary = "List all investment sectors for user with actual vs target allocation")
    public ResponseEntity<List<InvestmentSectorDto>> getSectors() {
        return ResponseEntity.ok(sectorService.getSectors());
    }

    @PostMapping
    @Operation(summary = "Create a new investment sector")
    public ResponseEntity<InvestmentSectorDto> createSector(
            @Valid @RequestBody CreateInvestmentSectorRequest req
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(sectorService.createSector(req));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update an investment sector")
    public ResponseEntity<InvestmentSectorDto> updateSector(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateInvestmentSectorRequest req
    ) {
        return ResponseEntity.ok(sectorService.updateSector(id, req));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete an investment sector")
    public ResponseEntity<Void> deleteSector(@PathVariable UUID id) {
        sectorService.deleteSector(id);
        return ResponseEntity.noContent().build();
    }
}
