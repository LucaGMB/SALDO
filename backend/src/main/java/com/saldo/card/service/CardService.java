package com.saldo.card.service;

import com.saldo.card.dto.CardDto;
import com.saldo.card.dto.CreateCardRequest;
import com.saldo.card.dto.UpdateCardRequest;
import com.saldo.card.model.Card;
import com.saldo.card.repository.CardRepository;
import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.user.model.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CardService {

    private final CardRepository cardRepository;
    private final SecurityUtils securityUtils;

    @Transactional(readOnly = true)
    public List<CardDto> listForCurrentUser() {
        User user = securityUtils.getCurrentUser();
        return cardRepository.findByUserOrderByNameAsc(user)
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public CardDto create(CreateCardRequest req) {
        User user = securityUtils.getCurrentUser();
        Card card = Card.builder()
                .user(user)
                .name(req.name())
                .lastFourDigits(req.lastFourDigits())
                .limitAmount(req.limitAmount())
                .currency(req.currency() != null ? req.currency().toUpperCase() : "ARS")
                .closingDay(req.closingDay())
                .dueDay(req.dueDay())
                .color(req.color())
                .currentClosingDate(req.currentClosingDate())
                .currentDueDate(req.currentDueDate())
                .build();
        return toDto(cardRepository.save(card));
    }

    @Transactional
    public CardDto update(Long id, UpdateCardRequest req) {
        User user = securityUtils.getCurrentUser();
        Card card = cardRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Tarjeta no encontrada"));

        if (req.name() != null && !req.name().isBlank()) card.setName(req.name());
        if (req.lastFourDigits() != null) card.setLastFourDigits(req.lastFourDigits());
        if (req.limitAmount() != null) card.setLimitAmount(req.limitAmount());
        if (req.currency() != null) card.setCurrency(req.currency().toUpperCase());
        if (req.closingDay() != null) card.setClosingDay(req.closingDay());
        if (req.dueDay() != null) card.setDueDay(req.dueDay());
        if (req.color() != null) card.setColor(req.color());
        card.setCurrentClosingDate(req.currentClosingDate());
        card.setCurrentDueDate(req.currentDueDate());

        return toDto(cardRepository.save(card));
    }

    @Transactional
    public void delete(Long id) {
        User user = securityUtils.getCurrentUser();
        Card card = cardRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Tarjeta no encontrada"));
        cardRepository.delete(card);
    }

    public CardDto toDto(Card card) {
        return new CardDto(
                card.getId(),
                card.getName(),
                card.getLastFourDigits(),
                card.getLimitAmount(),
                card.getCurrency(),
                card.getClosingDay(),
                card.getDueDay(),
                card.getColor(),
                card.getCurrentClosingDate(),
                card.getCurrentDueDate(),
                card.getCreatedAt(),
                card.getUpdatedAt()
        );
    }
}
