package com.saldo.card;

import com.saldo.card.dto.CardDto;
import com.saldo.card.dto.CreateCardRequest;
import com.saldo.card.dto.UpdateCardRequest;
import com.saldo.card.model.Card;
import com.saldo.card.repository.CardRepository;
import com.saldo.card.service.CardService;
import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.user.model.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CardServiceTest {

    @Mock private CardRepository cardRepository;
    @Mock private SecurityUtils securityUtils;

    @InjectMocks
    private CardService cardService;

    private User user;

    @BeforeEach
    void setUp() {
        user = User.builder().id(UUID.randomUUID()).email("user@test.local").displayName("Test User").build();
    }

    private Card card(Long id, String name) {
        return Card.builder()
                .id(id)
                .user(user)
                .name(name)
                .currency("ARS")
                .build();
    }

    @Test
    void listForCurrentUser_returnsCardsOrderedByName() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(cardRepository.findByUserOrderByNameAsc(user))
                .thenReturn(List.of(card(1L, "Amex"), card(2L, "Visa")));

        List<CardDto> result = cardService.listForCurrentUser();

        assertThat(result).extracting(CardDto::name).containsExactly("Amex", "Visa");
        verify(cardRepository).findByUserOrderByNameAsc(user);
    }

    @Test
    void create_defaultsCurrencyToArsWhenNull() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(cardRepository.save(any(Card.class))).thenAnswer(inv -> inv.getArgument(0));

        CreateCardRequest req = new CreateCardRequest(
                "Visa", "1234", new BigDecimal("100000"), null, 25, 5, "#FF0000", null, null);

        CardDto result = cardService.create(req);

        ArgumentCaptor<Card> captor = ArgumentCaptor.forClass(Card.class);
        verify(cardRepository).save(captor.capture());
        assertThat(captor.getValue().getCurrency()).isEqualTo("ARS");
        assertThat(captor.getValue().getUser()).isEqualTo(user);
        assertThat(result.currency()).isEqualTo("ARS");
    }

    @Test
    void create_uppercasesCustomCurrency() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(cardRepository.save(any(Card.class))).thenAnswer(inv -> inv.getArgument(0));

        CreateCardRequest req = new CreateCardRequest(
                "Internacional", "4321", new BigDecimal("500"), "usd", null, null, null, null, null);

        CardDto result = cardService.create(req);

        assertThat(result.currency()).isEqualTo("USD");
        verify(cardRepository).save(any(Card.class));
    }

    @Test
    void update_updatesFieldsAndSaves() {
        Card existing = card(10L, "Visa");
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(cardRepository.findByIdAndUser(10L, user)).thenReturn(Optional.of(existing));
        when(cardRepository.save(any(Card.class))).thenAnswer(inv -> inv.getArgument(0));

        LocalDate closing = LocalDate.of(2026, 9, 25);
        LocalDate due = LocalDate.of(2026, 10, 5);
        UpdateCardRequest req = new UpdateCardRequest(
                "Visa Platinum", "9999", new BigDecimal("250000"), "usd", 20, 10, "#0000FF", closing, due);

        CardDto result = cardService.update(10L, req);

        assertThat(existing.getName()).isEqualTo("Visa Platinum");
        assertThat(existing.getLastFourDigits()).isEqualTo("9999");
        assertThat(existing.getLimitAmount()).isEqualByComparingTo("250000");
        assertThat(existing.getCurrency()).isEqualTo("USD");
        assertThat(existing.getClosingDay()).isEqualTo(20);
        assertThat(existing.getDueDay()).isEqualTo(10);
        assertThat(existing.getColor()).isEqualTo("#0000FF");
        assertThat(existing.getCurrentClosingDate()).isEqualTo(closing);
        assertThat(existing.getCurrentDueDate()).isEqualTo(due);
        assertThat(result.name()).isEqualTo("Visa Platinum");
        verify(cardRepository).save(existing);
    }

    @Test
    void update_notFound_throwsResourceNotFound() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(cardRepository.findByIdAndUser(99L, user)).thenReturn(Optional.empty());

        UpdateCardRequest req = new UpdateCardRequest(
                "X", null, null, null, null, null, null, null, null);

        assertThatThrownBy(() -> cardService.update(99L, req))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(cardRepository, never()).save(any());
    }

    @Test
    void delete_success() {
        Card existing = card(10L, "Visa");
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(cardRepository.findByIdAndUser(10L, user)).thenReturn(Optional.of(existing));

        cardService.delete(10L);

        verify(cardRepository).delete(existing);
    }

    @Test
    void delete_notFound_throwsResourceNotFound() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(cardRepository.findByIdAndUser(99L, user)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> cardService.delete(99L))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(cardRepository, never()).delete(any());
    }
}
