package com.saldo.payment;

import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.payment.model.Payment;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.TestPropertySource;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest(properties = {
        "spring.flyway.enabled=false",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:testdb;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver"
})
class PaymentRepositoryTest {

    @Autowired
    private PaymentRepository paymentRepository;

    @Autowired
    private DebtRepository debtRepository;

    @Autowired
    private UserRepository userRepository;

    private User user;
    private Debt debt;

    @BeforeEach
    void setUp() {
        user = userRepository.save(User.builder()
                .googleId("google-test")
                .email("test@example.com")
                .displayName("Test User")
                .build());

        debt = debtRepository.save(Debt.builder()
                .creator(user)
                .creditorUser(user)
                .description("Test debt")
                .originalAmount(new BigDecimal("500.00"))
                .originalCurrency("USD")
                .status(DebtStatus.ACTIVA)
                .archived(false)
                .deleted(false)
                .build());
    }

    @Test
    void findByDebtOrderByPaidAtAsc_returnsPaymentsOrdered() {
        paymentRepository.save(Payment.builder()
                .debt(debt).amount(new BigDecimal("100.00")).currency("USD")
                .paidAt(LocalDate.now().minusDays(5)).recordedBy(user).build());

        paymentRepository.save(Payment.builder()
                .debt(debt).amount(new BigDecimal("200.00")).currency("USD")
                .paidAt(LocalDate.now().minusDays(2)).recordedBy(user).build());

        List<Payment> payments = paymentRepository.findByDebtOrderByPaidAtAsc(debt);

        assertThat(payments).hasSize(2);
        assertThat(payments.get(0).getPaidAt()).isBefore(payments.get(1).getPaidAt());
    }

    @Test
    void findByDebt_returnsPagedResults() {
        paymentRepository.save(Payment.builder()
                .debt(debt).amount(new BigDecimal("100.00")).currency("USD")
                .paidAt(LocalDate.now()).recordedBy(user).build());

        paymentRepository.save(Payment.builder()
                .debt(debt).amount(new BigDecimal("200.00")).currency("USD")
                .paidAt(LocalDate.now()).recordedBy(user).build());

        Page<Payment> page = paymentRepository.findByDebt(debt, PageRequest.of(0, 1));

        assertThat(page.getContent()).hasSize(1);
        assertThat(page.getTotalElements()).isEqualTo(2);
    }

    @Test
    void findByDebtIdOrderByPaidAtAsc_worksWithDebtId() {
        paymentRepository.save(Payment.builder()
                .debt(debt).amount(new BigDecimal("50.00")).currency("USD")
                .paidAt(LocalDate.now()).recordedBy(user).build());

        List<Payment> payments = paymentRepository.findByDebtIdOrderByPaidAtAsc(debt.getId());

        assertThat(payments).hasSize(1);
    }

    @Test
    void payment_withExchangeRate() {
        Payment payment = paymentRepository.save(Payment.builder()
                .debt(debt).amount(new BigDecimal("100.00")).currency("EUR")
                .exchangeRate(new BigDecimal("1.10"))
                .paidAt(LocalDate.now()).recordedBy(user).build());

        Payment found = paymentRepository.findById(payment.getId()).orElseThrow();

        assertThat(found.getExchangeRate()).isEqualByComparingTo(new BigDecimal("1.10"));
    }
}
