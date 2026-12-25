package com.saldo.planning.service;

import com.saldo.account.model.Account;
import com.saldo.account.repository.AccountRepository;
import com.saldo.account.service.AccountService;
import com.saldo.common.Money;
import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.movement.model.Movement;
import com.saldo.movement.model.MovementType;
import com.saldo.movement.repository.MovementRepository;
import com.saldo.planning.dto.SavingsDto;
import com.saldo.planning.dto.SavingsEntryRequest;
import com.saldo.planning.dto.SavingsGoalRequest;
import com.saldo.planning.dto.SummaryDto;
import com.saldo.planning.model.SavingsEntry;
import com.saldo.planning.model.SavingsGoal;
import com.saldo.planning.repository.SavingsEntryRepository;
import com.saldo.planning.repository.SavingsGoalRepository;
import com.saldo.user.model.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

/**
 * Savings live in two places: accounts marked as savings, and money still in everyday accounts but already set aside.
 * This service knows how much is in the second one.
 */
@Service
@RequiredArgsConstructor
public class SavingsService {

    private final MovementRepository movementRepository;
    private final SavingsEntryRepository entryRepository;
    private final SavingsGoalRepository goalRepository;
    private final AccountRepository accountRepository;
    private final AccountService accountService;
    private final SecurityUtils securityUtils;

    private enum Source { INCOME, ADJUSTMENT, MOVED }

    private record Event(LocalDate date, Source source, BigDecimal delta) {}

    /** Replays the history up to {@code until}: moving or using more than what was set aside leaves zero, not a debt. */
    SummaryDto.Savings compute(User user, LocalDate periodStart, LocalDate until) {
        List<Movement> history = movementRepository.findSavingsHistory(user, user.mainCurrency());
        List<Event> events = new ArrayList<>();
        List<SummaryDto.Income> incomes = new ArrayList<>();
        for (Movement m : history) {
            if (m.getType() == MovementType.INCOME) {
                BigDecimal saved = Money.percent(m.getAmount(), m.getSavingsPercent());
                events.add(new Event(m.getDate(), Source.INCOME, saved));
                if (!m.getDate().isBefore(periodStart) && !m.getDate().isAfter(until)) {
                    incomes.add(new SummaryDto.Income(m.getId(), m.getDescription(), m.getDate(), m.getAmount(), saved));
                }
            } else if (m.getAccount() == null || !m.getAccount().isSavings()) {
                events.add(new Event(m.getDate(), Source.MOVED, m.getAmount().negate()));
            }
        }
        for (SavingsEntry e : entryRepository.findByUserOrderByDate(user)) {
            events.add(new Event(e.getDate(), Source.ADJUSTMENT, e.getAmount()));
        }
        // Same day: what comes in goes first, so setting aside and moving it on payday adds up.
        events.sort(Comparator.comparing(Event::date).thenComparing(Event::delta, Comparator.reverseOrder()));

        BigDecimal total = BigDecimal.ZERO;
        BigDecimal before = BigDecimal.ZERO;
        Map<Source, BigDecimal> inPeriod = new EnumMap<>(Source.class);
        for (Event e : events) {
            if (e.date().isAfter(until)) break;
            BigDecimal next = total.add(e.delta()).max(BigDecimal.ZERO);
            BigDecimal applied = next.subtract(total);
            total = next;
            if (e.date().isBefore(periodStart)) before = total;
            else inPeriod.merge(e.source(), applied, BigDecimal::add);
        }
        return new SummaryDto.Savings(user.getSavingsPercent(), incomes,
                inPeriod.getOrDefault(Source.INCOME, BigDecimal.ZERO), before,
                inPeriod.getOrDefault(Source.ADJUSTMENT, BigDecimal.ZERO),
                inPeriod.getOrDefault(Source.MOVED, BigDecimal.ZERO).negate(), total);
    }

    @Transactional(readOnly = true)
    public SavingsDto get() {
        User user = securityUtils.getCurrentUser();
        BigDecimal setAside = compute(user, LocalDate.now(), LocalDate.now()).total();
        List<Account> accounts = accountRepository.findByUserAndArchivedFalseOrderByCreatedAtAsc(user).stream()
                .filter(Account::isSavings).toList();
        BigDecimal total = accounts.stream().filter(a -> a.getCurrency().equals(user.mainCurrency()))
                .map(Account::getCurrentBalance).reduce(setAside, BigDecimal::add);
        BigDecimal forInvesting = Money.percent(total, user.getInvestPercent());

        BigDecimal left = total.subtract(forInvesting).max(BigDecimal.ZERO);
        List<SavingsDto.Goal> goals = new ArrayList<>();
        for (SavingsGoal g : goalRepository.findByUserOrderByPriority(user)) {
            BigDecimal saved = left.min(g.getTargetAmount());
            left = left.subtract(saved);
            goals.add(new SavingsDto.Goal(g.getId(), g.getName(), g.getTargetAmount(), saved));
        }
        List<SavingsDto.Entry> entries = entryRepository.findByUserOrderByDate(user).stream()
                .sorted(Comparator.comparing(SavingsEntry::getDate).reversed())
                .map(e -> new SavingsDto.Entry(e.getId(), e.getDate(), e.getAmount(), e.getNote())).toList();
        return new SavingsDto(user.mainCurrency(), user.getSavingsPercent(), setAside,
                accounts.stream().map(accountService::toDto).toList(), total, user.getInvestPercent(), forInvesting, goals, entries);
    }

    @Transactional
    public void addEntry(SavingsEntryRequest req) {
        if (req.amount().signum() == 0) throw new BadRequestException("Escribí cuánto");
        User user = securityUtils.getCurrentUser();
        if (req.amount().signum() < 0) {
            BigDecimal setAside = compute(user, req.date(), req.date()).total();
            if (req.amount().negate().compareTo(setAside) > 0) {
                throw new BadRequestException("Para esa fecha tenías apartado $" + setAside.setScale(2).toPlainString());
            }
        }
        entryRepository.save(SavingsEntry.builder().user(user).amount(req.amount()).date(req.date()).note(req.note()).build());
    }

    @Transactional
    public void deleteEntry(UUID id) {
        entryRepository.delete(entryRepository.findByIdAndUser(id, securityUtils.getCurrentUser())
                .orElseThrow(() -> new ResourceNotFoundException("Ajuste no encontrado")));
    }

    @Transactional
    public void addGoal(SavingsGoalRequest req) {
        User user = securityUtils.getCurrentUser();
        int last = goalRepository.findByUserOrderByPriority(user).stream().mapToInt(SavingsGoal::getPriority).max().orElse(0);
        goalRepository.save(SavingsGoal.builder().user(user).name(req.name().trim()).targetAmount(req.target()).priority(last + 1).build());
    }

    @Transactional
    public void updateGoal(UUID id, SavingsGoalRequest req) {
        SavingsGoal goal = findGoal(id);
        goal.setName(req.name().trim());
        goal.setTargetAmount(req.target());
        goalRepository.save(goal);
    }

    @Transactional
    public void deleteGoal(UUID id) {
        goalRepository.delete(findGoal(id));
    }

    /** The first one fills first. */
    @Transactional
    public void orderGoals(List<UUID> ids) {
        List<SavingsGoal> goals = goalRepository.findByUserOrderByPriority(securityUtils.getCurrentUser());
        if (ids.size() != goals.size() || !new HashSet<>(ids).equals(new HashSet<>(goals.stream().map(SavingsGoal::getId).toList()))) {
            throw new BadRequestException("La lista de objetivos cambió. Recargá la página");
        }
        goals.forEach(g -> g.setPriority(ids.indexOf(g.getId()) + 1));
        goalRepository.saveAll(goals);
    }

    private SavingsGoal findGoal(UUID id) {
        return goalRepository.findByIdAndUser(id, securityUtils.getCurrentUser())
                .orElseThrow(() -> new ResourceNotFoundException("Objetivo no encontrado"));
    }
}
