package com.saldo.investment.controller;

import com.saldo.investment.dto.CreateInvestmentThesisRequest;
import com.saldo.investment.dto.InvestmentThesisDto;
import com.saldo.investment.dto.UpdateInvestmentThesisRequest;
import com.saldo.investment.service.InvestmentThesisService;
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
@RequestMapping("/api/v1/investments/theses")
@RequiredArgsConstructor
@Tag(name = "Investment Theses", description = "Investment opportunities, research, pros/cons, and expected returns")
public class InvestmentThesisController {

    private final InvestmentThesisService thesisService;

    @GetMapping
    @Operation(summary = "List all investment theses for user, optionally filtered by sector")
    public ResponseEntity<List<InvestmentThesisDto>> getTheses(@RequestParam(required = false) UUID sectorId) {
        return ResponseEntity.ok(thesisService.getTheses(sectorId));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get an investment thesis by ID")
    public ResponseEntity<InvestmentThesisDto> getThesis(@PathVariable UUID id) {
        return ResponseEntity.ok(thesisService.getThesisById(id));
    }

    @PostMapping
    @Operation(summary = "Create an investment thesis")
    public ResponseEntity<InvestmentThesisDto> createThesis(@Valid @RequestBody CreateInvestmentThesisRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(thesisService.createThesis(req));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update an investment thesis")
    public ResponseEntity<InvestmentThesisDto> updateThesis(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateInvestmentThesisRequest req
    ) {
        return ResponseEntity.ok(thesisService.updateThesis(id, req));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete an investment thesis")
    public ResponseEntity<Void> deleteThesis(@PathVariable UUID id) {
        thesisService.deleteThesis(id);
        return ResponseEntity.noContent().build();
    }
}
