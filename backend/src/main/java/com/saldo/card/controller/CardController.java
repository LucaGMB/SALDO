package com.saldo.card.controller;

import com.saldo.card.dto.CardDto;
import com.saldo.card.dto.CreateCardRequest;
import com.saldo.card.dto.UpdateCardRequest;
import com.saldo.card.service.CardService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Cards", description = "Endpoints for managing credit cards")
@RestController
@RequestMapping("/api/v1/cards")
@RequiredArgsConstructor
public class CardController {

    private final CardService cardService;

    @GetMapping
    public ResponseEntity<List<CardDto>> list() {
        return ResponseEntity.ok(cardService.listForCurrentUser());
    }

    @PostMapping
    public ResponseEntity<CardDto> create(@Valid @RequestBody CreateCardRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(cardService.create(req));
    }

    @PatchMapping("/{id}")
    public ResponseEntity<CardDto> update(@PathVariable Long id, @Valid @RequestBody UpdateCardRequest req) {
        return ResponseEntity.ok(cardService.update(id, req));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        cardService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
