package com.saldo.expense;

import com.saldo.account.dto.CreateAccountRequest;
import com.saldo.account.model.AccountType;
import com.saldo.account.service.AccountService;
import com.saldo.card.model.Card;
import com.saldo.card.repository.CardRepository;
import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.ApiException;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.contact.model.Contact;
import com.saldo.contact.repository.ContactRepository;
import com.saldo.contact.service.ContactService;
import com.saldo.debt.dto.CreateDebtRequest;
import com.saldo.debt.dto.InstallmentConfigRequest;
import com.saldo.debt.service.DebtService;
import com.saldo.expense.dto.*;
import com.saldo.expense.dto.ExpenseRequest.Participant;
import com.saldo.expense.service.ExpenseService;
import com.saldo.expense.service.RecurringExpenseService;
import com.saldo.market.service.MarketQuoteService;
import com.saldo.movement.dto.CreateMovementRequest;
import com.saldo.movement.model.MovementType;
import com.saldo.movement.service.MovementService;
import com.saldo.payment.dto.CreatePaymentRequest;
import com.saldo.payment.service.PaymentService;
import com.saldo.planning.dto.*;
import com.saldo.planning.service.ActivityService;
import com.saldo.planning.service.PlanningService;
import com.saldo.planning.service.SavingsService;
import com.saldo.split.dto.DebtCompensationRequest;
import com.saldo.split.service.DebtCompensationService;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

/** The agreed rules, run through the real services with made-up people and amounts. */
@SpringBootTest
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:finance;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "app.jwt.secret=dGVzdC1zZWNyZXQtdGhhdC1pcy1sb25nLWVub3VnaC1mb3ItdGVzdGluZy1wdXJwb3Nlcw==",
        "app.minio.enabled=false",
        "spring.flyway.enabled=false"
})
@Transactional
class PersonalFinanceIntegrationTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 5, 18);
    private static final LocalDate SALARY_DAY = LocalDate.of(2026, 5, 5);

    @Autowired AccountService accounts;
    @Autowired MovementService movements;
    @Autowired ExpenseService expenses;
    @Autowired RecurringExpenseService recurring;
    @Autowired PaymentService payments;
    @Autowired DebtService debts;
    @Autowired ContactService contactService;
    @Autowired DebtCompensationService compensation;
    @Autowired PlanningService planning;
    @Autowired SavingsService savings;
    @Autowired ActivityService activity;
    @Autowired UserRepository users;
    @Autowired ContactRepository contacts;
    @Autowired CardRepository cards;
    @Autowired EntityManager em;
    @MockBean SecurityUtils security;
    @MockBean MarketQuoteService quotes;

    User me;
    Contact ana, beto;
    UUID bank;
    Card card;

    @BeforeEach
    void setUp() {
        me = users.save(User.builder().email(UUID.randomUUID() + "@example.com").displayName("Yo").preferredCurrency("ARS").paydayDay(5).build());
        when(security.getCurrentUser()).thenReturn(me);
        ana = contacts.save(Contact.builder().owner(me).firstName("Ana").build());
        beto = contacts.save(Contact.builder().owner(me).firstName("Beto").build());
        card = cards.save(Card.builder().user(me).name("Visa").currency("ARS").closingDay(28).dueDay(10).build());
        bank = account("Banco", 100_000, false);
    }

    // --- shared expenses

    @Test
    void iPayForThree_onlyMyShareIsSpent_andPartialRepaymentIsNotIncome() {
        settings(30);
        ExpenseDto dinner = expenses.create(dinner(bank, null, with(ana), with(beto)));

        assertThat(dinner.myShare()).isEqualByComparingTo("10000");
        assertThat(balance(bank)).isEqualByComparingTo("70000");
        SummaryDto s = summary();
        assertThat(s.spentThisMonth()).isEqualByComparingTo("10000");
        assertThat(s.owedToMeTotal()).isEqualByComparingTo("20000");
        assertThat(s.free()).as("what they owe me is not mine to spend yet").isEqualByComparingTo("70000");

        pay(debtWith("Ana", s.owedToMe()), 4_000, bank);

        s = summary();
        assertThat(balance(bank)).isEqualByComparingTo("74000");
        assertThat(s.owedToMeTotal()).isEqualByComparingTo("16000");
        assertThat(s.spentThisMonth()).isEqualByComparingTo("10000");
        assertThat(s.savings().total()).as("a repayment sets nothing aside").isEqualByComparingTo("0");
        assertThat(movements.getStats(SALARY_DAY, TODAY).totalIncomeByCurrency()).isEmpty();
        assertThat(debts.getStats().activeOwedToMe().get("ARS")).isEqualByComparingTo("16000");
        assertThat(contactService.getContactBalances()).filteredOn(b -> b.contactName().equals("Ana"))
                .singleElement().satisfies(b -> assertThat(b.activeOwedToMe()).isEqualByComparingTo("6000"));
    }

    @Test
    void someoneElsePays_myShareIsSpentAndOwed_andPayingItBackIsNotSpentAgain() {
        expenses.create(dinner(null, ana.getId(), new Participant(ana.getId(), null, false), new Participant(beto.getId(), null, false)));

        SummaryDto s = summary();
        assertThat(balance(bank)).isEqualByComparingTo("100000");
        assertThat(s.spentThisMonth()).isEqualByComparingTo("10000");
        assertThat(s.owedToMe()).isEmpty();
        assertThat(s.iOweTotal()).isEqualByComparingTo("10000");
        assertThat(s.free()).as("a debt without date is subtracted from today").isEqualByComparingTo("90000");

        pay(debtWith("Ana", s.iOwe()), 10_000, bank);

        s = summary();
        assertThat(balance(bank)).isEqualByComparingTo("90000");
        assertThat(s.free()).isEqualByComparingTo("90000");
        assertThat(s.spentThisMonth()).isEqualByComparingTo("10000");
    }

    @Test
    void someoneElsePays_andAnotherPersonSettlesThroughMe() {
        expenses.create(dinner(null, ana.getId(), new Participant(ana.getId(), null, false), new Participant(beto.getId(), null, true)));

        SummaryDto s = summary();
        assertThat(s.iOweTotal()).isEqualByComparingTo("20000");
        assertThat(s.owedToMeTotal()).isEqualByComparingTo("10000");
        assertThat(s.spentThisMonth()).isEqualByComparingTo("10000");
    }

    @Test
    void sharesAlwaysAddUpToTheTotal() {
        ExpenseDto equal = expenses.create(request("Taxi", "100", TODAY, bank, null, null, null, null, with(ana), with(beto)));
        assertThat(equal.myShare()).isEqualByComparingTo("33.34");

        ExpenseDto custom = expenses.create(request("Regalo", "9000", TODAY, bank, null, null, null, null,
                new Participant(ana.getId(), n(5_000), true), new Participant(beto.getId(), n(4_000), true)));
        assertThat(custom.myShare()).isEqualByComparingTo("0");

        assertThatThrownBy(() -> expenses.create(request("Mal", "9000", TODAY, bank, null, null, null, null,
                new Participant(ana.getId(), n(9_001), true)))).isInstanceOf(BadRequestException.class);
    }

    @Test
    void debtsInOppositeDirectionsCanBeSettledAgainstEachOther() {
        expenses.create(dinner(bank, null, with(ana)));
        expenses.create(request("Asado", "8000", TODAY, null, null, ana.getId(), null, null, new Participant(ana.getId(), null, false)));
        SummaryDto s = summary();

        compensation.compensateDebts(new DebtCompensationRequest(debtWith("Ana", s.owedToMe()), debtWith("Ana", s.iOwe()), n(4_000)));

        s = summary();
        assertThat(s.owedToMeTotal()).isEqualByComparingTo("11000");
        assertThat(s.iOwe()).isEmpty();
    }

    // --- installments and cards

    @Test
    void purchaseInTwelve_countsOneInstallmentAMonth_andShowsTheWholePurchase() {
        ExpenseDto tv = expenses.create(request("Televisor", "120000", TODAY, null, card.getId(), null, 12, 2));

        assertThat(balance(bank)).isEqualByComparingTo("100000");
        assertThat(tv.totalAmount()).isEqualByComparingTo("120000");
        assertThat(tv.paidInstallments()).isEqualTo(2);
        assertThat(tv.remainingAmount()).isEqualByComparingTo("100000");
        assertThat(tv.installments()).hasSize(12);
        assertThat(tv.installments().get(0).dueDate()).isEqualTo("2026-06-10");
        assertThat(planning.summary(LocalDate.of(2026, 6, 1)).spentThisMonth()).isEqualByComparingTo("10000");
        assertThat(planning.summary(LocalDate.of(2027, 5, 1)).spentThisMonth()).isEqualByComparingTo("10000");
        assertThat(planning.summary(LocalDate.of(2027, 6, 1)).spentThisMonth()).isEqualByComparingTo("0");
    }

    @Test
    void roundingGoesToTheLastInstallment() {
        ExpenseDto e = expenses.create(request("Heladera", "100000", TODAY, null, card.getId(), null, 12, null));

        assertThat(e.installments().get(0).amount()).isEqualByComparingTo("8333.33");
        assertThat(e.installments().get(11).amount()).isEqualByComparingTo("8333.37");
        assertThat(e.installments().stream().map(ExpenseDto.Installment::amount).reduce(BigDecimal.ZERO, BigDecimal::add)).isEqualByComparingTo("100000");

        // Same rule for debts in installments between people.
        UUID debt = debts.create(new CreateDebtRequest("Préstamo", n(100_000), "ARS", null, null, null, null, null, ana.getId(), me.getId(), null,
                null, null, new InstallmentConfigRequest(true, "AUTO", 12, TODAY, TODAY.plusMonths(1), null, null))).id();
        em.flush();
        em.clear();
        assertThat(summary().iOwe().stream().filter(b -> !b.debtId().equals(debt)).map(SummaryDto.Balance::pending).reduce(BigDecimal.ZERO, BigDecimal::add))
                .isEqualByComparingTo("100000");
    }

    @Test
    void sharedPurchaseInInstallments_splitsMyShareToo() {
        expenses.create(request("Vuelo", "120000", TODAY, null, card.getId(), null, 6, null, with(ana)));

        SummaryDto june = planning.summary(LocalDate.of(2026, 6, 1));
        assertThat(june.spentThisMonth()).isEqualByComparingTo("10000");
        assertThat(june.owedToMeTotal()).isEqualByComparingTo("60000");
    }

    @Test
    void statementAfterPayday_isShownApart_andPayingItIsNotSpendingAgain() {
        expenses.create(request("Zapatillas", "30000", TODAY, null, card.getId(), null, null, null));

        SummaryDto s = summary();
        assertThat(s.free()).isEqualByComparingTo("100000");
        assertThat(s.nextDueTotal()).isEqualByComparingTo("30000");

        LocalDate due = LocalDate.of(2026, 6, 10);
        expenses.payStatement(card.getId(), new PayStatementRequest(bank, due, due));
        em.flush();
        SummaryDto june = planning.summary(due);
        assertThat(balance(bank)).isEqualByComparingTo("70000");
        assertThat(june.dueTotal()).isEqualByComparingTo("0");
        assertThat(june.spentThisMonth()).isEqualByComparingTo("30000");

        // A paid statement freezes the purchase until the payment is undone.
        UUID expense = activity.list(TODAY, TODAY).get(0).id();
        assertThatThrownBy(() -> expenses.delete(expense)).isInstanceOf(BadRequestException.class);
        UUID payment = activity.list(due, due).get(0).id();
        movements.delete(payment);
        assertThat(balance(bank)).isEqualByComparingTo("100000");
        expenses.delete(expense);
        assertThat(expenses.listStatements()).isEmpty();
    }

    @Test
    void purchasesAfterTheClosingDayGoToTheFollowingStatement() {
        assertThat(expenses.create(request("Antes", "100", LocalDate.of(2026, 5, 28), null, card.getId(), null, null, null)).installments().get(0).dueDate())
                .isEqualTo("2026-06-10");
        assertThat(expenses.create(request("Después", "100", LocalDate.of(2026, 5, 29), null, card.getId(), null, null, null)).installments().get(0).dueDate())
                .isEqualTo("2026-07-10");
    }

    // --- free until payday

    @Test
    void freeUntilPayday_matchesTheApprovedExample() {
        settings(30);
        UUID all = account("Todo", 0, false);
        income(all, 900_000, SALARY_DAY, true);
        income(all, 50_000, LocalDate.of(2026, 5, 15), false);
        // 615.000 at hand in total.
        accounts.update(bank, new com.saldo.account.dto.UpdateAccountRequest(null, null, null, n(-335_000), null, null, null, null, null));
        expenses.create(request("Asado", "24000", TODAY, null, null, ana.getId(), null, null, new Participant(ana.getId(), null, false)));
        fixed("Internet", 28_000, LocalDate.of(2026, 5, 20));
        fixed("Gimnasio", 22_000, LocalDate.of(2026, 6, 1));
        expenses.create(new ExpenseRequest("Compras de abril", n(94_000), LocalDate.of(2026, 4, 20), null, null, card.getId(), null, 1, null,
                LocalDate.of(2026, 5, 22), null, false));

        SummaryDto s = summary();
        assertThat(s.payday()).isEqualTo("2026-06-05");
        assertThat(s.available()).isEqualByComparingTo("615000");
        assertThat(s.savings().total()).isEqualByComparingTo("285000");
        assertThat(s.dueTotal()).isEqualByComparingTo("156000");
        assertThat(s.free()).isEqualByComparingTo("174000");
    }

    @Test
    void theNewPercentageAppliesToThisPeriodOnly() {
        settings(10);
        LocalDate now = LocalDate.now();
        income(bank, 100_000, now.minusMonths(2), true);
        income(bank, 100_000, now.minusDays(3), true);
        income(bank, 50_000, now, false);

        planning.updateSettings(new PlanningSettingsDto(5, null, n(30), n(0)));

        SummaryDto s = planning.summary();
        assertThat(s.savings().before()).isEqualByComparingTo("10000");
        assertThat(s.savings().fromIncome()).isEqualByComparingTo("45000");
    }

    /** Not transactional: the preview has to roll back its own transaction. */
    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void previewTellsTheEffectWithoutSavingAnything() {
        me = users.save(User.builder().email(UUID.randomUUID() + "@example.com").displayName("Yo").preferredCurrency("ARS").build());
        when(security.getCurrentUser()).thenReturn(me);
        ana = contacts.save(Contact.builder().owner(me).firstName("Ana").build());
        UUID wallet = account("Billetera", 100_000, false);

        ExpensePreviewDto preview = planning.preview(null, dinner(wallet, null, with(ana)));

        assertThat(preview.freeBefore()).isEqualByComparingTo("100000");
        assertThat(preview.freeAfter()).isEqualByComparingTo("70000");
        assertThat(preview.expense().myShare()).isEqualByComparingTo("15000");
        assertThat(balance(wallet)).isEqualByComparingTo("100000");
        assertThat(planning.summary().owedToMe()).isEmpty();
        assertThat(activity.list(TODAY, TODAY)).isEmpty();
    }

    @Test
    void savingsCarryOver_andMovingThemToASavingsAccountDoesNotSubtractThemTwice() {
        settings(30);
        income(bank, 100_000, SALARY_DAY, true);
        assertThat(summary().free()).isEqualByComparingTo("170000");

        UUID saved = account("Ahorros", 0, true);
        transfer(bank, saved, 20_000, TODAY);
        SummaryDto s = summary();
        assertThat(s.available()).isEqualByComparingTo("180000");
        assertThat(s.savings().total()).isEqualByComparingTo("10000");
        assertThat(s.free()).isEqualByComparingTo("170000");

        LocalDate june = LocalDate.of(2026, 6, 5);
        income(bank, 100_000, june, true);
        s = planning.summary(june);
        assertThat(s.savings().before()).isEqualByComparingTo("10000");
        assertThat(s.savings().total()).isEqualByComparingTo("40000");
        assertThat(s.free()).isEqualByComparingTo("240000");

        savings.addEntry(new SavingsEntryRequest(n(-15_000), june, "Arreglo de la bici"));
        assertThat(planning.summary(june).savings().total()).isEqualByComparingTo("25000");
        assertThatThrownBy(() -> savings.addEntry(new SavingsEntryRequest(n(-25_001), june, null))).isInstanceOf(BadRequestException.class);
    }

    @Test
    void savingMoreThanSetAside_doesNotReduceTheNextPeriod() {
        settings(10);
        income(bank, 100_000, SALARY_DAY, true);
        transfer(bank, account("Ahorros", 0, true), 50_000, TODAY);
        LocalDate june = LocalDate.of(2026, 6, 5);
        income(bank, 100_000, june, true);

        assertThat(planning.summary(june).savings().total()).isEqualByComparingTo("10000");
    }

    @Test
    void paydayMovesWithTheSalary_andOtherIncomeDoesNotMoveIt() {
        assertThat(summary().payday()).isEqualTo("2026-06-05");
        income(bank, 1_000, LocalDate.of(2026, 5, 3), true); // came early: it is May's
        income(bank, 1_000, LocalDate.of(2026, 5, 17), false);

        SummaryDto s = summary();
        assertThat(s.periodStart()).isEqualTo("2026-05-03");
        assertThat(s.payday()).isEqualTo("2026-06-05");
        assertThat(planning.summary(LocalDate.of(2026, 6, 7)).salaryLate()).isTrue();
        assertThat(planning.summary(LocalDate.of(2026, 6, 20)).payday()).as("a forgotten salary does not freeze it").isEqualTo("2026-07-05");
    }

    @Test
    void goalsFillInOrder() {
        settings(50);
        income(bank, 100_000, LocalDate.now(), true);
        savings.addGoal(new SavingsGoalRequest("Viaje", n(80_000)));
        savings.addGoal(new SavingsGoalRequest("Emergencias", n(30_000)));
        assertThat(savings.get().goals()).extracting(g -> g.saved().intValue()).containsExactly(50_000, 0);

        List<UUID> ids = savings.get().goals().stream().map(SavingsDto.Goal::id).toList();
        savings.orderGoals(List.of(ids.get(1), ids.get(0)));
        assertThat(savings.get().goals()).extracting(g -> g.name() + g.saved().intValue()).containsExactly("Emergencias30000", "Viaje20000");
    }

    // --- fixed expenses

    @Test
    void payingAFixedExpenseSpendsItAndMovesItToNextMonth() {
        UUID gym = fixed("Gimnasio", 22_000, LocalDate.of(2026, 5, 31));
        assertThat(summary().dueTotal()).isEqualByComparingTo("22000");

        recurring.pay(gym, new PayRecurringRequest(n(23_000), TODAY));

        SummaryDto s = summary();
        assertThat(balance(bank)).isEqualByComparingTo("77000");
        assertThat(s.dueTotal()).isEqualByComparingTo("0");
        assertThat(s.spentThisMonth()).isEqualByComparingTo("23000");
        assertThat(recurring.list().get(0).nextDue()).isEqualTo("2026-06-30");
        recurring.skip(gym);
        assertThat(recurring.list().get(0).nextDue()).as("goes back to the 31st").isEqualTo("2026-07-31");
    }

    // --- corrections

    @Test
    void correctingAnExpenseCorrectsEverythingThatHangsFromIt() {
        ExpenseDto dinner = expenses.create(dinner(bank, null, with(ana), with(beto)));
        pay(debtWith("Ana", summary().owedToMe()), 4_000, bank);

        expenses.update(dinner.id(), request("Cena", "36000", TODAY, bank, null, null, null, null, with(ana), with(beto)));
        SummaryDto s = summary();
        assertThat(balance(bank)).isEqualByComparingTo("68000");
        assertThat(s.spentThisMonth()).isEqualByComparingTo("12000");
        assertThat(s.owedToMeTotal()).isEqualByComparingTo("20000");

        assertThatThrownBy(() -> expenses.update(dinner.id(), request("Cena", "36000", TODAY, bank, null, null, null, null, with(beto))))
                .hasMessageContaining("Ana");
        assertThatThrownBy(() -> expenses.delete(dinner.id())).hasMessageContaining("Ana");
    }

    @Test
    void undoingARepaymentAndDeletingTheExpenseLeavesNoTrace() {
        ExpenseDto dinner = expenses.create(dinner(bank, null, with(ana)));
        UUID debt = debtWith("Ana", summary().owedToMe());
        UUID payment = pay(debt, 15_000, bank);
        assertThat(summary().owedToMe()).isEmpty();
        assertThatThrownBy(() -> pay(debt, 1, bank)).isInstanceOf(BadRequestException.class);

        UUID repayment = activity.list(TODAY, TODAY).stream().filter(a -> payment.equals(a.paymentId())).findFirst().orElseThrow().id();
        assertThatThrownBy(() -> movements.delete(repayment)).isInstanceOf(BadRequestException.class);
        payments.undo(payment);
        assertThat(summary().owedToMeTotal()).isEqualByComparingTo("15000");

        expenses.delete(dinner.id());
        em.flush();
        SummaryDto s = summary();
        assertThat(balance(bank)).isEqualByComparingTo("100000");
        assertThat(s.owedToMe()).isEmpty();
        assertThat(s.spentThisMonth()).isEqualByComparingTo("0");
        assertThat(activity.list(TODAY, TODAY)).isEmpty();
    }

    @Test
    void changingHowItWasPaidMovesTheMoney() {
        ExpenseDto e = expenses.create(request("Libro", "5000", TODAY, bank, null, null, null, null));
        expenses.update(e.id(), request("Libro", "5000", TODAY, null, card.getId(), null, 2, null));

        assertThat(balance(bank)).isEqualByComparingTo("100000");
        assertThat(summary().nextDueTotal()).isEqualByComparingTo("2500");
    }

    @Test
    void warnsBeforeLoadingTheSameExpenseTwice() {
        ExpenseRequest coffee = request("Café", "3000", TODAY, bank, null, null, null, null);
        expenses.create(coffee);
        assertThatThrownBy(() -> expenses.create(coffee)).isInstanceOf(ApiException.class).hasMessageContaining("Café");
        assertThat(balance(bank)).isEqualByComparingTo("97000");

        expenses.create(new ExpenseRequest("Café", n(3_000), TODAY, null, bank, null, null, null, null, null, null, true));
        assertThat(balance(bank)).isEqualByComparingTo("94000");
    }

    @Test
    void nobodyReachesSomeoneElsesData() {
        ExpenseDto mine = expenses.create(dinner(bank, null, with(ana)));
        User other = users.save(User.builder().email(UUID.randomUUID() + "@example.com").displayName("Otra").preferredCurrency("ARS").build());
        when(security.getCurrentUser()).thenReturn(other);

        assertThatThrownBy(() -> expenses.get(mine.id())).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> expenses.delete(mine.id())).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> expenses.create(dinner(bank, null))).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> debts.create(new CreateDebtRequest("x", n(1), "ARS", null, null, null, null, other.getId(), null, null, ana.getId(),
                null, null, null))).isInstanceOf(ResourceNotFoundException.class);
        assertThat(summary().accounts()).isEmpty();
    }

    // --- helpers

    private SummaryDto summary() {
        em.flush();
        return planning.summary(TODAY);
    }

    private void settings(int savingsPercent) {
        me.setSavingsPercent(n(savingsPercent));
        me = users.save(me);
    }

    private UUID account(String name, long balance, boolean isSavings) {
        return accounts.create(new CreateAccountRequest(name, AccountType.BANK, "ARS", n(balance), null, null, true, isSavings)).id();
    }

    private void income(UUID account, long amount, LocalDate date, boolean salary) {
        movements.create(new CreateMovementRequest(MovementType.INCOME, n(amount), "ARS", account, null, null, null, date, "Ingreso", null, null, null, null, null, salary));
    }

    private void transfer(UUID from, UUID to, long amount, LocalDate date) {
        movements.create(new CreateMovementRequest(MovementType.TRANSFER, n(amount), "ARS", from, to, null, null, date, "Pase", null, null, null, null, null));
    }

    private UUID fixed(String name, long amount, LocalDate due) {
        return recurring.create(new RecurringExpenseRequest(name, n(amount), due, null, bank, null)).id();
    }

    private UUID pay(UUID debt, long amount, UUID account) {
        return payments.record(debt, new CreatePaymentRequest(n(amount), "ARS", null, TODAY, null, account)).id();
    }

    private BigDecimal balance(UUID account) {
        return accounts.getById(account).currentBalance();
    }

    private static UUID debtWith(String name, List<SummaryDto.Balance> balances) {
        return balances.stream().filter(b -> b.name().equals(name)).findFirst().orElseThrow().debtId();
    }

    private ExpenseRequest dinner(UUID account, UUID payer, Participant... people) {
        return request("Cena", "30000", TODAY, account, null, payer, null, null, people);
    }

    private static ExpenseRequest request(String what, String total, LocalDate date, UUID account, Long cardId, UUID payer, Integer installments,
                                          Integer paid, Participant... people) {
        return new ExpenseRequest(what, new BigDecimal(total), date, null, account, cardId, payer, installments, paid, null, List.of(people), false);
    }

    private static Participant with(Contact c) {
        return new Participant(c.getId(), null, true);
    }

    private static BigDecimal n(long v) {
        return BigDecimal.valueOf(v);
    }
}
