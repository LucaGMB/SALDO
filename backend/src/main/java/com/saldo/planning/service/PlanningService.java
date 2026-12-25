package com.saldo.planning.service;

import com.saldo.account.model.Account;
import com.saldo.account.repository.AccountRepository;
import com.saldo.account.service.AccountService;
import com.saldo.card.service.CardCalendar;
import com.saldo.common.DebtUtils;
import com.saldo.common.SecurityUtils;
import com.saldo.contact.model.Contact;
import com.saldo.debt.model.Debt;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.expense.dto.ExpenseDto;
import com.saldo.expense.dto.ExpenseRequest;
import com.saldo.expense.dto.StatementDto;
import com.saldo.expense.model.RecurringExpense;
import com.saldo.expense.repository.RecurringExpenseRepository;
import com.saldo.expense.service.ExpenseService;
import com.saldo.expense.service.RecurringExpenseService;
import com.saldo.expense.service.SpendingService;
import com.saldo.movement.model.Movement;
import com.saldo.movement.model.MovementType;
import com.saldo.movement.repository.MovementRepository;
import com.saldo.movement.service.MovementService;
import com.saldo.payment.model.Payment;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.payment.service.BalanceCalculator;
import com.saldo.planning.dto.ExpensePreviewDto;
import com.saldo.planning.dto.PlanningSettingsDto;
import com.saldo.planning.dto.SummaryDto;
import com.saldo.planning.dto.SummaryDto.*;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.interceptor.TransactionAspectSupport;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Free until payday = money in everyday accounts - what is due before payday - what was set aside to save.
 * What others owe me never counts until it comes in; what is due from payday on is shown apart.
 */
@Service
@RequiredArgsConstructor
public class PlanningService {

    /** After this many days without recording the salary, it stops being "about to arrive". */
    private static final int LATE_SALARY_DAYS = 7;
    /** A salary recorded this close to the usual day is that month's one, paid early. */
    private static final int EARLY_SALARY_DAYS = 15;
    private static final int RECENT_DAYS = 60;
    private static final int RECENT_ITEMS = 5;

    private final AccountRepository accountRepository;
    private final AccountService accountService;
    private final MovementRepository movementRepository;
    private final RecurringExpenseRepository recurringRepository;
    private final DebtRepository debtRepository;
    private final PaymentRepository paymentRepository;
    private final BalanceCalculator balanceCalculator;
    private final ExpenseService expenseService;
    private final SpendingService spendingService;
    private final SavingsService savingsService;
    private final ActivityService activityService;
    private final UserRepository userRepository;
    private final EntityManager entityManager;
    private final SecurityUtils securityUtils;

    record Period(LocalDate start, LocalDate payday, boolean salaryLate) {}

    @Transactional(readOnly = true)
    public SummaryDto summary() {
        return summary(LocalDate.now());
    }

    @Transactional(readOnly = true)
    public SummaryDto summary(LocalDate today) {
        User user = securityUtils.getCurrentUser();
        String currency = user.mainCurrency();
        Period period = period(user, today);

        List<Account> accounts = accountRepository.findByUserAndArchivedFalseOrderByCreatedAtAsc(user);
        BigDecimal available = accounts.stream().filter(a -> !a.isSavings() && a.getCurrency().equals(currency))
                .map(Account::getCurrentBalance).reduce(BigDecimal.ZERO, BigDecimal::add);

        List<Balance> owedToMe = new ArrayList<>();
        List<Balance> iOwe = new ArrayList<>();
        collectBalances(user, owedToMe, iOwe);

        // Until the salary comes in, only what is due today has to be covered by the money at hand.
        LocalDate limit = period.salaryLate() ? today.plusDays(1) : period.payday();
        LocalDate nextLimit = period.payday().plusMonths(1);
        List<Due> upcoming = upcoming(user, iOwe, nextLimit);
        List<Due> due = upcoming.stream().filter(d -> d.date() == null || d.date().isBefore(limit)).toList();
        List<Due> nextDue = upcoming.stream().filter(d -> !due.contains(d)).toList();
        BigDecimal dueTotal = total(due, currency, Due::currency, Due::amount);

        Savings savings = savingsService.compute(user, period.start(), today);

        List<SpendingService.Spent> spent = spendingService.between(user, today.withDayOfMonth(1), YearMonth.from(today).atEndOfMonth());
        List<SpendingService.Spent> spentMain = spent.stream().filter(s -> s.currency().equals(currency)).toList();

        return new SummaryDto(currency, today, period.start(), period.payday(), period.salaryLate(),
                accounts.stream().map(accountService::toDto).toList(), available,
                due, dueTotal, savings, available.subtract(dueTotal).subtract(savings.total()),
                nextDue, total(nextDue, currency, Due::currency, Due::amount),
                total(spentMain, currency, SpendingService.Spent::currency, SpendingService.Spent::amount),
                slices(spentMain, SpendingService.Spent::category),
                slices(spentMain, SpendingService.Spent::method),
                slices(spent.stream().filter(s -> !s.currency().equals(currency)).toList(), SpendingService.Spent::currency),
                owedToMe, total(owedToMe, currency, Balance::currency, Balance::pending),
                iOwe, total(iOwe, currency, Balance::currency, Balance::pending),
                activityService.between(user, today.minusDays(RECENT_DAYS), today).stream().limit(RECENT_ITEMS).toList());
    }

    /** Runs the real save and rolls it back, so the preview can never disagree with what saving does. */
    @Transactional
    public ExpensePreviewDto preview(UUID expenseId, ExpenseRequest req) {
        BigDecimal before = summary().free();
        ExpenseDto expense = expenseId != null ? expenseService.update(expenseId, req) : expenseService.create(req);
        entityManager.flush();
        SummaryDto after = summary();
        TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
        return new ExpensePreviewDto(expense, before, after.free(), after.nextDueTotal());
    }

    @Transactional(readOnly = true)
    public PlanningSettingsDto getSettings() {
        User user = securityUtils.getCurrentUser();
        return new PlanningSettingsDto(user.getPaydayDay(), user.getNextPayday(), user.getSavingsPercent(), user.getInvestPercent());
    }

    @Transactional
    public PlanningSettingsDto updateSettings(PlanningSettingsDto req) {
        User user = userRepository.findById(securityUtils.getCurrentUser().getId()).orElseThrow();
        boolean percentChanged = user.getSavingsPercent().compareTo(req.savingsPercent()) != 0;
        user.setPaydayDay(req.paydayDay());
        user.setNextPayday(req.nextPayday());
        user.setSavingsPercent(req.savingsPercent());
        user.setInvestPercent(req.investPercent());
        userRepository.save(user);
        if (percentChanged) {
            // The new percentage applies to this whole period; past ones keep what they were set aside with.
            LocalDate start = period(user, LocalDate.now()).start();
            for (Movement m : movementRepository.findSavingsHistory(user, user.mainCurrency())) {
                if (m.getType() == MovementType.INCOME && !m.getDate().isBefore(start)) {
                    m.setSavingsPercent(MovementService.savingsPercentFor(m, user));
                }
            }
        }
        return req;
    }

    Period period(User user, LocalDate today) {
        int day = user.getPaydayDay();
        LocalDate last = movementRepository.findFirstByUserAndSalaryTrueOrderByDateDesc(user).map(Movement::getDate).orElse(null);
        LocalDate expected;
        if (user.getNextPayday() != null && (last == null || user.getNextPayday().isAfter(last))
                && !user.getNextPayday().isBefore(today.minusDays(LATE_SALARY_DAYS))) {
            expected = user.getNextPayday();
        } else if (last == null) {
            expected = CardCalendar.nextDay(today.plusDays(1), day);
        } else {
            expected = CardCalendar.nextDay(last.plusDays(1), day);
            if (expected.isBefore(last.plusDays(EARLY_SALARY_DAYS))) expected = nextMonth(expected, day);
            while (expected.isBefore(today.minusDays(LATE_SALARY_DAYS))) expected = nextMonth(expected, day);
        }
        LocalDate start = last != null ? last : CardCalendar.atDay(YearMonth.from(CardCalendar.nextDay(today.plusDays(1), day)).minusMonths(1), day);
        return new Period(start, expected, !expected.isAfter(today));
    }

    private static LocalDate nextMonth(LocalDate date, int day) {
        return CardCalendar.atDay(YearMonth.from(date).plusMonths(1), day);
    }

    private void collectBalances(User user, List<Balance> owedToMe, List<Balance> iOwe) {
        List<Debt> debts = debtRepository.findOutstanding(user);
        Map<UUID, List<Payment>> payments = paymentRepository.findByDebtIn(debts).stream()
                .collect(Collectors.groupingBy(p -> p.getDebt().getId()));
        for (Debt d : debts) {
            BigDecimal pending = balanceCalculator.calculate(d, payments.getOrDefault(d.getId(), List.of()));
            if (pending.signum() <= 0) continue;
            boolean mine = d.getCreditorUser() != null && d.getCreditorUser().getId().equals(user.getId());
            User otherUser = mine ? d.getDebtorUser() : d.getCreditorUser();
            Contact other = mine ? d.getDebtorContact() : d.getCreditorContact();
            (mine ? owedToMe : iOwe).add(new Balance(d.getId(), d.getExpenseId(), other != null ? other.getId() : null,
                    DebtUtils.resolveParticipantName(otherUser, other), d.getDescription(), d.getDueDate(),
                    d.getOriginalAmount(), pending, d.getOriginalCurrency()));
        }
    }

    private List<Due> upcoming(User user, List<Balance> iOwe, LocalDate before) {
        List<Due> result = new ArrayList<>();
        for (Balance b : iOwe) {
            if (b.dueDate() == null || b.dueDate().isBefore(before)) {
                String what = b.description() != null && !b.description().isBlank() ? b.description() + ", a " + b.name() : "A " + b.name();
                result.add(new Due(DueKind.DEBT, b.debtId().toString(), what, b.dueDate(), b.pending(), b.currency()));
            }
        }
        for (StatementDto s : expenseService.statements(user)) {
            if (s.dueDate().isBefore(before)) {
                result.add(new Due(DueKind.CARD, s.cardId().toString(), "Resumen de " + s.cardName(), s.dueDate(), s.total(), s.currency()));
            }
        }
        for (RecurringExpense r : recurringRepository.findByUserOrderByNextDue(user)) {
            LocalDate occurrence = r.getNextDue();
            LocalDate paidOn;
            // One paid by card reaches the pocket when its statement is due.
            while ((paidOn = r.getCard() != null ? CardCalendar.firstDue(r.getCard(), occurrence) : occurrence).isBefore(before)) {
                result.add(new Due(DueKind.RECURRING, r.getId().toString(), r.getDescription(), paidOn, r.getAmount(), r.currency()));
                occurrence = RecurringExpenseService.following(r, occurrence);
            }
        }
        result.sort(Comparator.comparing(Due::date, Comparator.nullsFirst(Comparator.naturalOrder())));
        return result;
    }

    private static <T> BigDecimal total(List<T> items, String currency, Function<T, String> currencyOf, Function<T, BigDecimal> amountOf) {
        return items.stream().filter(i -> currencyOf.apply(i).equals(currency)).map(amountOf).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static List<Slice> slices(List<SpendingService.Spent> spent, Function<SpendingService.Spent, String> by) {
        return spent.stream().collect(Collectors.groupingBy(by, Collectors.reducing(BigDecimal.ZERO, SpendingService.Spent::amount, BigDecimal::add)))
                .entrySet().stream().filter(e -> e.getValue().signum() != 0)
                .sorted(Map.Entry.<String, BigDecimal>comparingByValue().reversed())
                .map(e -> new Slice(e.getKey(), e.getValue())).toList();
    }
}
