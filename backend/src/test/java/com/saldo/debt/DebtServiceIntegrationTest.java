package com.saldo.debt;

import com.saldo.card.model.Card;
import com.saldo.card.repository.CardRepository;
import com.saldo.common.SecurityUtils;
import com.saldo.debt.dto.CreateDebtRequest;
import com.saldo.debt.dto.InstallmentConfigRequest;
import com.saldo.debt.dto.UpdateDebtRequest;
import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.debt.service.DebtService;
import com.saldo.payment.dto.CreatePaymentRequest;
import com.saldo.payment.service.PaymentService;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@SpringBootTest
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:testint;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
        // application.yml pins PostgreSQLDialect; override it so Hibernate emits H2-compatible SQL.
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.security.oauth2.client.registration.google.client-id=test",
        "spring.security.oauth2.client.registration.google.client-secret=test",
        "app.jwt.secret=dGVzdC1zZWNyZXQtdGhhdC1pcy1sb25nLWVub3VnaC1mb3ItdGVzdGluZy1wdXJwb3Nlcw==",
        "app.jwt.expiration-ms=900000",
        "app.refresh-token.expiration-days=30",
        "app.frontend-url=http://localhost:5173",
        "app.cors.allowed-origins=http://localhost:5173",
        "app.minio.enabled=false",
        "spring.flyway.enabled=false"
})
@Transactional
class DebtServiceIntegrationTest {

    @Autowired
    private DebtService debtService;

    @Autowired
    private DebtRepository debtRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CardRepository cardRepository;

    @Autowired
    private PaymentService paymentService;

    @MockBean
    private SecurityUtils securityUtils;

    private User user;

    private User newDebtor(String tag) {
        return userRepository.save(User.builder()
                .googleId("google-" + tag + "-" + UUID.randomUUID())
                .email(tag + "-" + UUID.randomUUID() + "@example.com")
                .displayName("Debtor " + tag)
                .build());
    }

    @BeforeEach
    void setUp() {
        user = userRepository.save(User.builder()
                .googleId("google-int-" + UUID.randomUUID())
                .email("inttest@example.com")
                .displayName("Integration Test User")
                .build());
        when(securityUtils.getCurrentUser()).thenReturn(user);
    }

    @Test
    void createAndRetrieveDebt() {
        User debtor = userRepository.save(User.builder()
                .googleId("google-debtor-" + UUID.randomUUID())
                .email("debtor@example.com")
                .displayName("Debtor")
                .build());

        var req = new com.saldo.debt.dto.CreateDebtRequest(
                "Integration test debt", new BigDecimal("250.00"), "USD", null,
                null, null, LocalDate.now().plusDays(30),
                user.getId(), null, debtor.getId(), null,
                null, null, null
        );

        var created = debtService.create(req);

        assertThat(created.id()).isNotNull();
        assertThat(created.description()).isEqualTo("Integration test debt");
        assertThat(created.originalAmount()).isEqualByComparingTo(new BigDecimal("250.00"));

        var found = debtService.getForCurrentUser(created.id());
        assertThat(found.description()).isEqualTo("Integration test debt");
    }

    @Test
    void createAndListDebts() {
        User debtor = userRepository.save(User.builder()
                .googleId("google-debtor2-" + UUID.randomUUID())
                .email("debtor2@example.com")
                .displayName("Debtor 2")
                .build());

        var req = new com.saldo.debt.dto.CreateDebtRequest(
                "List test", new BigDecimal("100.00"), "EUR", null,
                null, null, LocalDate.now().plusDays(15),
                user.getId(), null, debtor.getId(), null,
                null, null, null
        );

        debtService.create(req);

        var pageable = PageRequest.of(0, 10);
        var result = debtService.listForCurrentUser(null, false, false, pageable);

        assertThat(result.content()).isNotEmpty();
        assertThat(result.content().get(0).description()).isEqualTo("List test");
    }

    @Test
    void createAndArchiveDebt() {
        User debtor = userRepository.save(User.builder()
                .googleId("google-debtor3-" + UUID.randomUUID())
                .email("debtor3@example.com")
                .displayName("Debtor 3")
                .build());

        var req = new com.saldo.debt.dto.CreateDebtRequest(
                "Archive test", new BigDecimal("50.00"), "USD", null,
                null, null, LocalDate.now(),
                user.getId(), null, debtor.getId(), null,
                null, null, null
        );

        var created = debtService.create(req);

        debtService.archive(created.id());

        var archived = debtService.getForCurrentUser(created.id());
        assertThat(archived.archived()).isTrue();
        assertThat(archived.status()).isEqualTo(DebtStatus.ARCHIVADA);
    }

    @Test
    void getStats_returnsZeroForNewUser() {
        var stats = debtService.getStats();

        assertThat(stats.activeCount()).isZero();
        assertThat(stats.overdueCount()).isZero();
        assertThat(stats.futureCount()).isZero();
    }

    @Test
    void create_filtersByDeleted() {
        User debtor = userRepository.save(User.builder()
                .googleId("google-deleted-" + UUID.randomUUID())
                .email("deleted@example.com")
                .displayName("Deleted Test")
                .build());

        var req = new com.saldo.debt.dto.CreateDebtRequest(
                "Will be deleted", new BigDecimal("75.00"), "USD", null,
                null, null, LocalDate.now().plusDays(10),
                user.getId(), null, debtor.getId(), null,
                null, null, null
        );

        var created = debtService.create(req);

        Debt debt = debtRepository.findById(created.id()).orElseThrow();
        debt.setDeleted(true);
        debtRepository.save(debt);

        var pageable = PageRequest.of(0, 10);
        var result = debtService.listForCurrentUser(null, false, false, pageable);

        assertThat(result.content()).noneMatch(d -> d.id().equals(created.id()));
    }

    // ---------------------------------------------------------------------
    // Card system: a card debt behaves as a SINGLE independent debt
    // ---------------------------------------------------------------------

    @Test
    void cardDebt_isSingleDebt_noChildren_andPayableDirectly() {
        User debtor = newDebtor("card");
        Card card = cardRepository.save(Card.builder().user(user).name("Visa").build());

        var instCfg = new InstallmentConfigRequest(
                true, "AUTO", 3, LocalDate.now(), LocalDate.now().plusDays(20), null, card.getId());
        var req = new CreateDebtRequest(
                "Card purchase", new BigDecimal("1000.00"), "USD", null,
                null, null, null,
                user.getId(), null, debtor.getId(), null,
                null, null, instCfg
        );

        var created = debtService.create(req);

        // Informational installment count is kept, but NO child installments are generated.
        assertThat(created.installmentCount()).isEqualTo(3);
        assertThat(created.cardId()).isEqualTo(card.getId());
        assertThat(created.cardName()).isEqualTo("Visa");

        Debt parent = debtRepository.findById(created.id()).orElseThrow();
        assertThat(debtRepository.findByParentDebtAndDeletedFalseOrderByInstallmentNumberAsc(parent)).isEmpty();

        // The card debt is directly payable via bulkPay (not skipped as an installment parent).
        debtService.bulkPay(java.util.List.of(created.id()));

        var afterPay = debtService.getForCurrentUser(created.id());
        assertThat(afterPay.status()).isEqualTo(DebtStatus.PAGADA);
        assertThat(afterPay.balance()).isEqualByComparingTo(BigDecimal.ZERO);
    }

    @Test
    void regularInstallmentDebt_stillGeneratesChildrenAndParentIsNotPaidByBulkPay() {
        User debtor = newDebtor("inst");
        // No cardId -> classic installment parent whose children are the payable debts.
        var instCfg = new InstallmentConfigRequest(
                true, "AUTO", 2, LocalDate.now(), LocalDate.now().plusDays(20), null, null);
        var req = new CreateDebtRequest(
                "Installments", new BigDecimal("1000.00"), "USD", null,
                null, null, null,
                user.getId(), null, debtor.getId(), null,
                null, null, instCfg
        );

        var created = debtService.create(req);
        Debt parent = debtRepository.findById(created.id()).orElseThrow();
        assertThat(debtRepository.findByParentDebtAndDeletedFalseOrderByInstallmentNumberAsc(parent)).hasSize(2);

        // bulkPay must skip the real installment parent.
        debtService.bulkPay(java.util.List.of(created.id()));
        assertThat(debtService.getForCurrentUser(created.id()).status()).isNotEqualTo(DebtStatus.PAGADA);
    }

    // ---------------------------------------------------------------------
    // Settlement currency / exchange rate editing after creation
    // ---------------------------------------------------------------------

    @Test
    void update_editsSettlementCurrencyAndExchangeRate() {
        User debtor = newDebtor("settle");
        var req = new CreateDebtRequest(
                "USD debt", new BigDecimal("1000.00"), "USD", null,
                null, null, LocalDate.now().plusDays(30),
                user.getId(), null, debtor.getId(), null,
                null, null, null
        );
        var created = debtService.create(req);

        var update = new UpdateDebtRequest(
                null, "ars", null, new BigDecimal("1450.5"),
                null, null, null, null, null, null, null
        );
        var updated = debtService.update(created.id(), update);

        assertThat(updated.settlementCurrency()).isEqualTo("ARS"); // normalized to upper-case
        assertThat(updated.manualExchangeRate()).isEqualByComparingTo(new BigDecimal("1450.5"));
    }

    @Test
    void update_rejectsInvalidSettlementCurrency() {
        User debtor = newDebtor("badcur");
        var req = new CreateDebtRequest(
                "USD debt", new BigDecimal("100.00"), "USD", null,
                null, null, LocalDate.now().plusDays(30),
                user.getId(), null, debtor.getId(), null,
                null, null, null
        );
        var created = debtService.create(req);

        var update = new UpdateDebtRequest(
                null, "NOTACUR", null, null, null, null, null, null, null, null, null);

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> debtService.update(created.id(), update))
                .isInstanceOf(com.saldo.common.exception.BadRequestException.class);
    }

    // ---------------------------------------------------------------------
    // Multi-currency payments reduce the balance using the payment rate
    // ---------------------------------------------------------------------

    @Test
    void payment_inDifferentCurrency_reducesBalanceUsingExchangeRate() {
        User debtor = newDebtor("multi");
        var req = new CreateDebtRequest(
                "USD debt", new BigDecimal("1000.00"), "USD", null,
                null, null, LocalDate.now().plusDays(30),
                user.getId(), null, debtor.getId(), null,
                null, null, null
        );
        var created = debtService.create(req);

        // Partial payment of 400 USD -> balance 600, PARCIALMENTE_PAGADA.
        paymentService.record(created.id(), new CreatePaymentRequest(
                new BigDecimal("400.00"), "USD", null, LocalDate.now(), null));
        var afterPartial = debtService.getForCurrentUser(created.id());
        assertThat(afterPartial.balance()).isEqualByComparingTo(new BigDecimal("600.00"));
        assertThat(afterPartial.status()).isEqualTo(DebtStatus.PARCIALMENTE_PAGADA);

        // Pay the remaining 600 USD as 600000 ARS at rate 0.001 (USD per ARS) -> 600 USD.
        paymentService.record(created.id(), new CreatePaymentRequest(
                new BigDecimal("600000.00"), "ARS", new BigDecimal("0.001"), LocalDate.now(), null));
        var afterFull = debtService.getForCurrentUser(created.id());
        assertThat(afterFull.balance()).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(afterFull.status()).isEqualTo(DebtStatus.PAGADA);
    }
}
