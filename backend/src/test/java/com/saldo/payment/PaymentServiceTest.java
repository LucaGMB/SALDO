package com.saldo.payment;

import com.saldo.attachment.repository.AttachmentRepository;
import com.saldo.audit.service.AuditService;
import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.payment.dto.CreatePaymentRequest;
import com.saldo.payment.dto.PaymentDto;
import com.saldo.payment.model.Payment;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.payment.service.BalanceCalculator;
import com.saldo.payment.service.PaymentService;
import com.saldo.user.model.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class PaymentServiceTest {

    @Mock private PaymentRepository paymentRepository;
    @Mock private DebtRepository debtRepository;
    @Mock private AttachmentRepository attachmentRepository;
    @Mock private BalanceCalculator balanceCalculator;
    @Mock private AuditService auditService;
    @Mock private SecurityUtils securityUtils;

    @InjectMocks
    private PaymentService paymentService;

    private User currentUser;
    private Debt debt;
    private Payment payment;
    private UUID paymentId;

    @BeforeEach
    void setUp() {
        paymentId = UUID.randomUUID();
        currentUser = User.builder()
                .id(UUID.randomUUID())
                .email("me@example.com")
                .displayName("Current User")
                .googleId("google-current")
                .build();

        debt = Debt.builder()
                .id(UUID.randomUUID())
                .creator(currentUser)
                .creditorUser(currentUser)
                .description("Test debt")
                .originalAmount(new BigDecimal("1000.00"))
                .originalCurrency("USD")
                .dueDate(LocalDate.now().plusDays(30))
                .status(DebtStatus.ACTIVA)
                .build();

        payment = Payment.builder()
                .id(paymentId)
                .debt(debt)
                .amount(new BigDecimal("200.00"))
                .currency("USD")
                .paidAt(LocalDate.now())
                .recordedBy(currentUser)
                .build();

        when(securityUtils.getCurrentUser()).thenReturn(currentUser);
    }

    @Test
    void listForDebt_returnsPayments() {
        when(debtRepository.findByIdForUser(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));
        when(paymentRepository.findByDebtOrderByPaidAtAsc(debt))
                .thenReturn(List.of(payment));
        when(attachmentRepository.existsByPaymentId(paymentId)).thenReturn(false);

        var result = paymentService.listForDebt(debt.getId());

        assertThat(result).hasSize(1);
        assertThat(result.get(0).amount()).isEqualByComparingTo(new BigDecimal("200.00"));
    }

    @Test
    void listForDebt_throwsWhenDebtNotFound() {
        when(debtRepository.findByIdForUser(debt.getId(), currentUser))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> paymentService.listForDebt(debt.getId()))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void listForDebtPaged_returnsPage() {
        var pageable = PageRequest.of(0, 10);
        var page = new PageImpl<>(List.of(payment), pageable, 1);

        when(debtRepository.findByIdForUser(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));
        when(paymentRepository.findByDebt(debt, pageable)).thenReturn(page);
        when(attachmentRepository.existsByPaymentId(paymentId)).thenReturn(false);

        var result = paymentService.listForDebtPaged(debt.getId(), pageable);

        assertThat(result.content()).hasSize(1);
    }

    @Test
    void record_savesPaymentForValidDebt() {
        var req = new CreatePaymentRequest(
                new BigDecimal("300.00"), "USD", null, LocalDate.now(), "Test payment"
        );

        when(debtRepository.findByIdForUserWithLock(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));
        when(paymentRepository.save(any(Payment.class))).thenAnswer(inv -> inv.getArgument(0));
        when(paymentRepository.findByDebtOrderByPaidAtAsc(debt)).thenReturn(List.of());
        when(balanceCalculator.calculate(eq(debt), any())).thenReturn(new BigDecimal("700.00"));
        doNothing().when(auditService).log(any(), any(), any(), any(), any(), any(), any());
        when(attachmentRepository.existsByPaymentId(any())).thenReturn(false);

        var result = paymentService.record(debt.getId(), req);

        assertThat(result.amount()).isEqualByComparingTo(new BigDecimal("300.00"));
        assertThat(result.currency()).isEqualTo("USD");
        verify(paymentRepository).save(any(Payment.class));
    }

    @Test
    void record_throwsForInstallmentParent() {
        debt.setInstallmentCount(3);
        var req = new CreatePaymentRequest(
                new BigDecimal("100.00"), "USD", null, LocalDate.now(), null
        );

        when(debtRepository.findByIdForUserWithLock(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));

        assertThatThrownBy(() -> paymentService.record(debt.getId(), req))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void record_throwsForInvalidCurrency() {
        var req = new CreatePaymentRequest(
                new BigDecimal("100.00"), "INVALID", null, LocalDate.now(), null
        );

        when(debtRepository.findByIdForUserWithLock(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));

        assertThatThrownBy(() -> paymentService.record(debt.getId(), req))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void get_returnsPayment() {
        when(paymentRepository.findById(paymentId)).thenReturn(Optional.of(payment));
        when(debtRepository.findByIdForUser(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));
        when(attachmentRepository.existsByPaymentId(paymentId)).thenReturn(false);

        var result = paymentService.get(paymentId);

        assertThat(result.amount()).isEqualByComparingTo(new BigDecimal("200.00"));
    }

    @Test
    void get_throwsWhenPaymentNotFound() {
        when(paymentRepository.findById(paymentId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> paymentService.get(paymentId))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void get_throwsWhenDebtNotAccessible() {
        when(paymentRepository.findById(paymentId)).thenReturn(Optional.of(payment));
        when(debtRepository.findByIdForUser(debt.getId(), currentUser))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> paymentService.get(paymentId))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void record_updatesDebtStatusToPagada() {
        var req = new CreatePaymentRequest(
                new BigDecimal("1000.00"), "USD", null, LocalDate.now(), "Full payment"
        );

        when(debtRepository.findByIdForUserWithLock(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));
        when(paymentRepository.save(any(Payment.class))).thenAnswer(inv -> inv.getArgument(0));
        when(paymentRepository.findByDebtOrderByPaidAtAsc(debt)).thenReturn(List.of());
        when(balanceCalculator.calculate(eq(debt), any())).thenReturn(new BigDecimal("1000.00"), BigDecimal.ZERO);
        doNothing().when(auditService).log(any(), any(), any(), any(), any(), any(), any());
        when(attachmentRepository.existsByPaymentId(any())).thenReturn(false);

        paymentService.record(debt.getId(), req);

        assertThat(debt.getStatus()).isEqualTo(DebtStatus.PAGADA);
        verify(debtRepository).save(debt);
    }

    @Test
    void record_updatesDebtStatusToParcialmentePagada() {
        var req = new CreatePaymentRequest(
                new BigDecimal("300.00"), "USD", null, LocalDate.now(), "Partial payment"
        );

        when(debtRepository.findByIdForUserWithLock(debt.getId(), currentUser))
                .thenReturn(Optional.of(debt));
        when(paymentRepository.save(any(Payment.class))).thenAnswer(inv -> inv.getArgument(0));
        when(paymentRepository.findByDebtOrderByPaidAtAsc(debt)).thenReturn(List.of());
        when(balanceCalculator.calculate(eq(debt), any())).thenReturn(new BigDecimal("700.00"));
        doNothing().when(auditService).log(any(), any(), any(), any(), any(), any(), any());
        when(attachmentRepository.existsByPaymentId(any())).thenReturn(false);

        paymentService.record(debt.getId(), req);

        assertThat(debt.getStatus()).isEqualTo(DebtStatus.PARCIALMENTE_PAGADA);
        verify(debtRepository).save(debt);
    }

    @Test
    void toDto_includesAttachmentFlag() {
        when(attachmentRepository.existsByPaymentId(paymentId)).thenReturn(true);
        when(securityUtils.getCurrentUser()).thenReturn(currentUser);

        PaymentDto dto = paymentService.toDto(payment);

        assertThat(dto.hasAttachment()).isTrue();
    }
}
