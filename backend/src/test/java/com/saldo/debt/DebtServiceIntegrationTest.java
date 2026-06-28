package com.saldo.debt;

import com.saldo.common.SecurityUtils;
import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.debt.service.DebtService;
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

    @MockBean
    private SecurityUtils securityUtils;

    private User user;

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
}
