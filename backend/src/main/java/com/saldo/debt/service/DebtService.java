package com.saldo.debt.service;

import com.saldo.audit.service.AuditService;
import com.saldo.common.SecurityUtils;
import com.saldo.common.dto.PageResponse;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.contact.model.Contact;
import com.saldo.contact.repository.ContactRepository;
import com.saldo.currency.Currency;
import com.saldo.debt.dto.*;
import com.saldo.debt.model.*;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.payment.model.Payment;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.payment.service.BalanceCalculator;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class DebtService {

    private final DebtRepository debtRepository;
    private final PaymentRepository paymentRepository;
    private final UserRepository userRepository;
    private final ContactRepository contactRepository;
    private final AuditService auditService;
    private final InterestCalculator interestCalculator;
    private final BalanceCalculator balanceCalculator;
    private final SecurityUtils securityUtils;

    @Transactional(readOnly = true)
    public PageResponse<DebtSummaryDto> listForCurrentUser(DebtStatus status, boolean showArchived, Pageable pageable) {
        User user = securityUtils.getCurrentUser();
        boolean effectiveShowArchived = showArchived || (status == DebtStatus.ARCHIVADA);
        return PageResponse.from(
                debtRepository.findPageForUserFiltered(user, status, effectiveShowArchived, pageable)
                              .map(this::toSummaryDto)
        );
    }

    @Transactional(readOnly = true)
    public DebtDto getForCurrentUser(UUID id) {
        User user = securityUtils.getCurrentUser();
        Debt debt = debtRepository.findByIdForUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Deuda no encontrada"));
        return toDto(debt);
    }

    @Transactional
    public DebtDto create(CreateDebtRequest req) {
        User creator = securityUtils.getCurrentUser();

        validateCurrency(req.originalCurrency());
        if (req.settlementCurrency() != null) validateCurrency(req.settlementCurrency());
        validateParticipants(req.creditorUserId(), req.creditorContactId(),
                req.debtorUserId(), req.debtorContactId());

        Debt.DebtBuilder builder = Debt.builder()
                .creator(creator)
                .description(req.description())
                .originalAmount(req.originalAmount())
                .originalCurrency(req.originalCurrency().toUpperCase())
                .settlementCurrency(req.settlementCurrency() != null ? req.settlementCurrency().toUpperCase() : null)
                .estimatedExchangeRate(req.estimatedExchangeRate())
                .manualExchangeRate(req.manualExchangeRate())
                .dueDate(req.dueDate())
                .status(DebtStatus.CREADA)

...

        auditService.log(creator.getId(), "DEBT", saved.getId(), "status", null, DebtStatus.CREADA.name(), "CREATE");

...

                    .status(DebtStatus.CREADA)
                    .interestConfig(parent.getInterestConfig())
                    .parentDebt(parent)
                    .installmentNumber(num)
                    .archived(false)
                    .deleted(false)
                    .build();
            installments.add(installment);
            cursor = dueDate;
            num++;
        }

        debtRepository.saveAll(installments);
    }

    private LocalDate advance(LocalDate date, RecurringFrequency frequency, int interval) {
        return switch (frequency) {
            case WEEKLY -> date.plusWeeks(interval);
            case MONTHLY -> date.plusMonths(interval);
            case YEARLY -> date.plusYears(interval);
        };
    }

    private void validateCurrency(String code) {
        if (!Currency.isValid(code)) {
            throw new BadRequestException("Moneda inválida: " + code);
        }
    }

    private void validateParticipants(UUID creditorUserId, UUID creditorContactId,
                                      UUID debtorUserId, UUID debtorContactId) {
        if (creditorUserId == null && creditorContactId == null) {
            throw new BadRequestException("Se requiere un acreedor");
        }
        if (debtorUserId == null && debtorContactId == null) {
            throw new BadRequestException("Se requiere un deudor");
        }
        if (creditorUserId != null && creditorContactId != null) {
            throw new BadRequestException("El acreedor no puede ser usuario y contacto al mismo tiempo");
        }
        if (debtorUserId != null && debtorContactId != null) {
            throw new BadRequestException("El deudor no puede ser usuario y contacto al mismo tiempo");
        }
        if (creditorUserId != null && creditorUserId.equals(debtorUserId)) {
            throw new BadRequestException("El acreedor y el deudor no pueden ser el mismo usuario");
        }
    }

    private void resolveCreditor(Debt.DebtBuilder builder, UUID userId, UUID contactId) {
        if (userId != null) {
            User u = userRepository.findById(userId)
                    .orElseThrow(() -> new ResourceNotFoundException("Usuario acreedor no encontrado"));
            builder.creditorUser(u);
        } else {
            Contact c = contactRepository.findById(contactId)
                    .orElseThrow(() -> new ResourceNotFoundException("Contacto acreedor no encontrado"));
            builder.creditorContact(c);
        }
    }

    private void resolveDebtor(Debt.DebtBuilder builder, UUID userId, UUID contactId) {
        if (userId != null) {
            User u = userRepository.findById(userId)
                    .orElseThrow(() -> new ResourceNotFoundException("Usuario deudor no encontrado"));
            builder.debtorUser(u);
        } else {
            Contact c = contactRepository.findById(contactId)
                    .orElseThrow(() -> new ResourceNotFoundException("Contacto deudor no encontrado"));
            builder.debtorContact(c);
        }
    }

    private InterestConfig toInterestConfig(InterestConfigDto dto) {
        return InterestConfig.builder()
                .interestEnabled(dto.interestEnabled())
                .rate(dto.rate())
                .interestType(dto.interestType())
                .accrualFrequency(dto.accrualFrequency())
                .startDate(dto.startDate())
                .build();
    }

    private RecurringConfig toRecurringConfig(RecurringConfigDto dto) {
        return RecurringConfig.builder()
                .recurringEnabled(dto.recurringEnabled())
                .frequency(dto.frequency())
                .intervalValue(dto.intervalValue())
                .startDate(dto.startDate())
                .endDate(dto.endDate())
                .build();
    }

    public DebtSummaryDto toSummaryDto(Debt debt) {
        return new DebtSummaryDto(
                debt.getId(),
                debt.getCreator().getId(),
                debt.getCreditorUser() != null ? debt.getCreditorUser().getId() : null,
                debt.getCreditorContact() != null ? debt.getCreditorContact().getId() : null,
                debt.getDebtorUser() != null ? debt.getDebtorUser().getId() : null,
                debt.getDebtorContact() != null ? debt.getDebtorContact().getId() : null,
                debt.getDescription(),
                debt.getOriginalAmount(),
                debt.getOriginalCurrency(),
                debt.getSettlementCurrency(),
                debt.getDueDate(),
                debt.getStatus(),
                debt.getInstallmentNumber(),
                debt.getParentDebt() != null ? debt.getParentDebt().getId() : null,
                debt.isArchived(),
                debt.getCreatedAt(),
                debt.getUpdatedAt()
        );
    }

    public DebtDto toDto(Debt debt) {
        List<Payment> payments = paymentRepository.findByDebtOrderByPaidAtAsc(debt);
        var balance = balanceCalculator.calculate(debt, payments);
        var accrued = interestCalculator.calculate(debt.getInterestConfig(), balance, LocalDate.now());

        return new DebtDto(
                debt.getId(),
                debt.getCreator().getId(),
                debt.getCreditorUser() != null ? debt.getCreditorUser().getId() : null,
                debt.getCreditorContact() != null ? debt.getCreditorContact().getId() : null,
                debt.getDebtorUser() != null ? debt.getDebtorUser().getId() : null,
                debt.getDebtorContact() != null ? debt.getDebtorContact().getId() : null,
                debt.getDescription(),
                debt.getOriginalAmount(),
                debt.getOriginalCurrency(),
                debt.getSettlementCurrency(),
                debt.getEstimatedExchangeRate(),
                debt.getManualExchangeRate(),
                debt.getDueDate(),
                debt.getStatus(),
                debt.getInterestConfig() != null ? toInterestConfigDto(debt.getInterestConfig()) : null,
                debt.getRecurringConfig() != null ? toRecurringConfigDto(debt.getRecurringConfig()) : null,
                debt.getInstallmentNumber(),
                debt.getParentDebt() != null ? debt.getParentDebt().getId() : null,
                debt.isArchived(),
                balance,
                accrued,
                debt.getCreatedAt(),
                debt.getUpdatedAt()
        );
    }

    private InterestConfigDto toInterestConfigDto(InterestConfig c) {
        return new InterestConfigDto(c.getInterestEnabled(), c.getRate(), c.getInterestType(), c.getAccrualFrequency(), c.getStartDate());
    }

    private RecurringConfigDto toRecurringConfigDto(RecurringConfig c) {
        return new RecurringConfigDto(c.getRecurringEnabled(), c.getFrequency(), c.getIntervalValue(), c.getStartDate(), c.getEndDate());
    }

    private String str(Object obj) {
        return obj != null ? obj.toString() : null;
    }
}
