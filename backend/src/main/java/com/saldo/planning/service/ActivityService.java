package com.saldo.planning.service;

import com.saldo.common.DebtUtils;
import com.saldo.common.SecurityUtils;
import com.saldo.expense.model.Expense;
import com.saldo.expense.repository.ExpenseRepository;
import com.saldo.movement.model.Movement;
import com.saldo.movement.model.MovementType;
import com.saldo.movement.repository.MovementRepository;
import com.saldo.payment.model.Payment;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.planning.dto.ActivityDto;
import com.saldo.planning.dto.ActivityDto.Kind;
import com.saldo.user.model.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
public class ActivityService {

    private final ExpenseRepository expenseRepository;
    private final MovementRepository movementRepository;
    private final PaymentRepository paymentRepository;
    private final SecurityUtils securityUtils;

    @Transactional(readOnly = true)
    public List<ActivityDto> list(LocalDate start, LocalDate end) {
        return between(securityUtils.getCurrentUser(), start, end);
    }

    List<ActivityDto> between(User user, LocalDate start, LocalDate end) {
        List<Movement> movements = movementRepository.findByUserAndDateBetween(user, start, end).stream()
                .filter(m -> m.getExpenseId() == null).toList();
        Map<UUID, UUID> paymentByMovement = paymentRepository.findByMovementIdIn(movements.stream()
                        .filter(m -> m.getDebt() != null).map(Movement::getId).toList()).stream()
                .collect(Collectors.toMap(Payment::getMovementId, Payment::getId));
        return Stream.concat(
                        expenseRepository.findByUserAndDateBetween(user, start, end).stream().map(ActivityService::of),
                        movements.stream().map(m -> of(m, paymentByMovement.get(m.getId()))))
                .sorted(Comparator.comparing(ActivityDto::date).thenComparing(ActivityDto::createdAt).reversed())
                .toList();
    }

    private static ActivityDto of(Expense e) {
        return new ActivityDto(Kind.EXPENSE, e.getId(), e.getDate(), e.getDescription(), e.getTotalAmount(), e.getCurrency(), false,
                e.getMyShare(), e.methodName(), e.getAccount() != null ? e.getAccount().getId() : null, null, null,
                e.getCategory() != null ? e.getCategory().getId() : null, e.getCategory() != null ? e.getCategory().getName() : null,
                e.getInstallmentCount(), DebtUtils.resolveParticipantName(null, e.getPaidBy()), false, null, null, null, null, e.getCreatedAt());
    }

    private static ActivityDto of(Movement m, UUID paymentId) {
        Kind kind = m.getType() == MovementType.TRANSFER ? Kind.TRANSFER
                : m.isCardPayment() ? Kind.CARD_PAYMENT
                : m.getDebt() != null ? Kind.DEBT
                : m.getType() == MovementType.INCOME ? Kind.INCOME : Kind.OLD_EXPENSE;
        String method = m.getAccount() != null ? m.getAccount().getName() : m.getCard() != null ? m.getCard().getName() : null;
        return new ActivityDto(kind, m.getId(), m.getDate(), m.getDescription(), m.getAmount(), m.getCurrency(),
                m.getType() == MovementType.INCOME, m.getAmount(), method,
                m.getAccount() != null ? m.getAccount().getId() : null,
                m.getDestinationAccount() != null ? m.getDestinationAccount().getId() : null,
                m.getDestinationAccount() != null ? m.getDestinationAccount().getName() : null,
                m.getCategory() != null ? m.getCategory().getId() : null, m.getCategory() != null ? m.getCategory().getName() : null,
                1, null, m.isSalary(), m.getDebt() != null ? m.getDebt().getId() : null, paymentId, m.getNotes(), m.getExchangeRate(), m.getCreatedAt());
    }
}
