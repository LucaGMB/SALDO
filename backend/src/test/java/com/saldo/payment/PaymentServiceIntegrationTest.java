package com.saldo.payment;

import com.saldo.common.SecurityUtils;
import com.saldo.debt.dto.CreateDebtRequest;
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
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@SpringBootTest(properties = {"spring.jpa.properties.hibernate.dialect=com.saldo.common.FixedH2Dialect"})
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:testpayint;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.database-platform=com.saldo.common.FixedH2Dialect",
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
class PaymentServiceIntegrationTest {

    @Autowired
    private PaymentService paymentService;

    @Autowired
    private DebtService debtService;

    @Autowired
    private DebtRepository debtRepository;

    @Autowired
    private UserRepository userRepository;

    @MockBean
    private SecurityUtils securityUtils;

    private User user;
    private User debtor;
    private UUID debtId;

    @BeforeEach
    void setUp() {
        user = userRepository.save(User.builder()
                .googleId("google-pay-int-" + UUID.randomUUID())
                .email("payint@example.com")
                .displayName("Payment Integration User")
                .build());

        debtor = userRepository.save(User.builder()
                .googleId("google-pay-debtor-" + UUID.randomUUID())
                .email("paydebtor@example.com")
                .displayName("Payment Debtor")
                .build());

        when(securityUtils.getCurrentUser()).thenReturn(user);

        var req = new CreateDebtRequest(
                "Integration payment debt", new BigDecimal("500.00"), "USD", null,
                null, null, LocalDate.now().plusDays(30),
                user.getId(), null, debtor.getId(), null,
                null, null, null
        );

        debtId = debtService.create(req).id();
    }

    @Test
    void recordAndListPayments() {
        var req = new CreatePaymentRequest(
                new BigDecimal("200.00"), "USD", null, LocalDate.now(), "First payment"
        );

        var payment = paymentService.record(debtId, req);

        assertThat(payment.amount()).isEqualByComparingTo(new BigDecimal("200.00"));

        var payments = paymentService.listForDebt(debtId);
        assertThat(payments).hasSize(1);
        assertThat(payments.get(0).description()).isEqualTo("First payment");
    }

    @Test
    void recordPayment_updatesDebtStatusToPagada() {
        var req = new CreatePaymentRequest(
                new BigDecimal("500.00"), "USD", null, LocalDate.now(), "Full payment"
        );

        paymentService.record(debtId, req);

        var debt = debtService.getForCurrentUser(debtId);
        assertThat(debt.status()).isEqualTo(DebtStatus.PAGADA);
    }

    @Test
    void recordMultiplePayments_updatesBalance() {
        paymentService.record(debtId, new CreatePaymentRequest(
                new BigDecimal("100.00"), "USD", null, LocalDate.now(), "Partial"
        ));

        paymentService.record(debtId, new CreatePaymentRequest(
                new BigDecimal("150.00"), "USD", null, LocalDate.now(), "More"
        ));

        var debt = debtService.getForCurrentUser(debtId);
        assertThat(debt.balance()).isEqualByComparingTo(new BigDecimal("250.00"));
    }

    @Test
    void recordPaymentWithDifferentCurrency() {
        var req = new CreatePaymentRequest(
                new BigDecimal("200.00"), "EUR",
                new BigDecimal("1.10"), LocalDate.now(), "EUR payment"
        );

        var payment = paymentService.record(debtId, req);

        assertThat(payment.currency()).isEqualTo("EUR");
        assertThat(payment.exchangeRate()).isEqualByComparingTo(new BigDecimal("1.10"));
    }

    @Test
    void listForDebtPaged_returnsPagedResults() {
        paymentService.record(debtId, new CreatePaymentRequest(
                new BigDecimal("100.00"), "USD", null, LocalDate.now(), "First"
        ));

        paymentService.record(debtId, new CreatePaymentRequest(
                new BigDecimal("200.00"), "USD", null, LocalDate.now(), "Second"
        ));

        var pageable = org.springframework.data.domain.PageRequest.of(0, 1);
        var result = paymentService.listForDebtPaged(debtId, pageable);

        assertThat(result.content()).hasSize(1);
        assertThat(result.totalElements()).isEqualTo(2);
    }
}
