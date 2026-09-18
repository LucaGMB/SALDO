package com.saldo.migration;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.saldo.account.model.Account;
import com.saldo.account.model.AccountType;
import com.saldo.account.repository.AccountRepository;
import com.saldo.audit.service.AuditService;
import com.saldo.card.model.Card;
import com.saldo.card.repository.CardRepository;
import com.saldo.common.SecurityUtils;
import com.saldo.contact.model.Contact;
import com.saldo.contact.repository.ContactRepository;
import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.migration.dto.MigrationExportDto;
import com.saldo.migration.dto.MigrationSummaryDto;
import com.saldo.migration.service.MigrationService;
import com.saldo.payment.model.Payment;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.payment.service.BalanceCalculator;
import com.saldo.user.model.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MigrationServiceTest {

    @Mock private ContactRepository contactRepository;
    @Mock private CardRepository cardRepository;
    @Mock private AccountRepository accountRepository;
    @Mock private DebtRepository debtRepository;
    @Mock private PaymentRepository paymentRepository;
    @Mock private BalanceCalculator balanceCalculator;
    @Mock private AuditService auditService;
    @Mock private SecurityUtils securityUtils;
    @Mock private ObjectMapper objectMapper;

    @InjectMocks
    private MigrationService migrationService;

    private User currentUser;

    @BeforeEach
    void setUp() {
        currentUser = User.builder()
                .id(UUID.randomUUID())
                .email("test@example.com")
                .displayName("Test User")
                .build();
    }

    @Test
    void exportData_returnsFullStructure() {
        when(securityUtils.getCurrentUser()).thenReturn(currentUser);

        Contact contact = Contact.builder()
                .id(UUID.randomUUID())
                .firstName("Friend")
                .lastName("One")
                .email("friend@example.com")
                .build();
        when(contactRepository.findByOwnerOrderByFirstNameAsc(currentUser)).thenReturn(List.of(contact));

        Card card = Card.builder()
                .id(10L)
                .name("Visa Santander")
                .currency("ARS")
                .build();
        when(cardRepository.findByUserOrderByNameAsc(currentUser)).thenReturn(List.of(card));

        Account account = Account.builder()
                .id(UUID.randomUUID())
                .name("Efectivo")
                .type(AccountType.CASH)
                .currency("ARS")
                .initialBalance(BigDecimal.ZERO)
                .currentBalance(BigDecimal.TEN)
                .build();
        when(accountRepository.findByUserOrderByCreatedAtAsc(currentUser)).thenReturn(List.of(account));

        Debt debt = Debt.builder()
                .id(UUID.randomUUID())
                .description("Almuerzo")
                .originalAmount(new BigDecimal("5000.00"))
                .originalCurrency("ARS")
                .status(DebtStatus.ACTIVA)
                .creditorUser(currentUser)
                .debtorContact(contact)
                .build();
        when(debtRepository.findAllForUser(currentUser)).thenReturn(List.of(debt));

        Payment payment = Payment.builder()
                .id(UUID.randomUUID())
                .debt(debt)
                .amount(new BigDecimal("2000.00"))
                .currency("ARS")
                .paidAt(LocalDate.now())
                .build();
        when(paymentRepository.findByDebtIn(List.of(debt))).thenReturn(List.of(payment));

        MigrationExportDto export = migrationService.exportData();

        assertThat(export).isNotNull();
        assertThat(export.contacts()).hasSize(1);
        assertThat(export.cards()).hasSize(1);
        assertThat(export.accounts()).hasSize(1);
        assertThat(export.debts()).hasSize(1);
        assertThat(export.payments()).hasSize(1);
        assertThat(export.userEmail()).isEqualTo("test@example.com");
    }

    @Test
    void importData_reconcilesContactsCardsDebtsAndPayments() {
        when(securityUtils.getCurrentUser()).thenReturn(currentUser);
        when(contactRepository.findByOwnerOrderByFirstNameAsc(currentUser)).thenReturn(new ArrayList<>());
        when(cardRepository.findByUserOrderByNameAsc(currentUser)).thenReturn(new ArrayList<>());

        when(contactRepository.save(any())).thenAnswer(inv -> {
            Contact c = inv.getArgument(0);
            c.setId(UUID.randomUUID());
            return c;
        });

        when(cardRepository.save(any())).thenAnswer(inv -> {
            Card c = inv.getArgument(0);
            c.setId(100L);
            return c;
        });

        when(debtRepository.save(any())).thenAnswer(inv -> {
            Debt d = inv.getArgument(0);
            d.setId(UUID.randomUUID());
            return d;
        });

        UUID oldContactId = UUID.randomUUID();
        UUID oldDebtId = UUID.randomUUID();
        UUID oldPaymentId = UUID.randomUUID();

        MigrationExportDto importPayload = new MigrationExportDto(
                "2.0",
                null,
                "remote@example.com",
                List.of(new MigrationExportDto.ExportContactDto(oldContactId, "Carlos", "Perez", "Carlitos", "carlos@example.com", null, null)),
                List.of(new MigrationExportDto.ExportCardDto(1L, "Visa Galicia", "1234", new BigDecimal("500000.00"), "ARS", 20, 5, "#333")),
                List.of(),
                List.of(new MigrationExportDto.ExportDebtDto(oldDebtId, "Préstamo", new BigDecimal("10000.00"), "ARS", null, null, null, null, null, "ACTIVA", null, null, null, 1L, null, oldContactId, true, false)),
                List.of(new MigrationExportDto.ExportPaymentDto(oldPaymentId, oldDebtId, new BigDecimal("10000.00"), "ARS", null, LocalDate.now(), "Pago total", null))
        );

        when(paymentRepository.findByDebtOrderByPaidAtAsc(any())).thenReturn(List.of(
                Payment.builder().amount(new BigDecimal("10000.00")).currency("ARS").build()
        ));
        when(balanceCalculator.calculate(any(), any())).thenReturn(BigDecimal.ZERO);

        MigrationSummaryDto summary = migrationService.importData(importPayload);

        assertThat(summary).isNotNull();
        assertThat(summary.contactsImported()).isEqualTo(1);
        assertThat(summary.cardsImported()).isEqualTo(1);
        assertThat(summary.debtsImported()).isEqualTo(1);
        assertThat(summary.paymentsImported()).isEqualTo(1);

        verify(contactRepository).save(any());
        verify(cardRepository).save(any());
        verify(debtRepository, atLeastOnce()).save(any());
        verify(paymentRepository).save(any());
    }
}
