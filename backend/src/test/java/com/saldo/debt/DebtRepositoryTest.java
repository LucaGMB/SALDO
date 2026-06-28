package com.saldo.debt;

import com.saldo.contact.model.Contact;
import com.saldo.contact.repository.ContactRepository;
import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.TestPropertySource;

import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest(properties = {
        "spring.flyway.enabled=false",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:testdb;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver"
})
class DebtRepositoryTest {

    @Autowired
    private DebtRepository debtRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ContactRepository contactRepository;

    private User user1;
    private User user2;
    private Contact contact;

    @BeforeEach
    void setUp() {
        user1 = userRepository.save(User.builder()
                .googleId("google-1")
                .email("user1@example.com")
                .displayName("User One")
                .build());

        user2 = userRepository.save(User.builder()
                .googleId("google-2")
                .email("user2@example.com")
                .displayName("User Two")
                .build());

        contact = contactRepository.save(Contact.builder()
                .owner(user1)
                .firstName("Contact")
                .lastName("One")
                .build());
    }

    @Test
    void findByIdForUser_findsDebtByCreator() {
        Debt debt = debtRepository.save(createDebt(user1, user1, null, DebtStatus.ACTIVA));

        Optional<Debt> found = debtRepository.findByIdForUser(debt.getId(), user1);

        assertThat(found).isPresent();
        assertThat(found.get().getId()).isEqualTo(debt.getId());
    }

    @Test
    void findByIdForUser_findsDebtByCreditor() {
        Debt debt = debtRepository.save(createDebt(user1, user2, null, DebtStatus.ACTIVA));

        Optional<Debt> found = debtRepository.findByIdForUser(debt.getId(), user2);

        assertThat(found).isPresent();
    }

    @Test
    void findByIdForUser_returnsEmptyWhenNotParticipant() {
        User user3 = userRepository.save(User.builder()
                .googleId("google-3")
                .email("user3@example.com")
                .displayName("User Three")
                .build());
        Debt debt = debtRepository.save(createDebt(user1, user1, null, DebtStatus.ACTIVA));

        Optional<Debt> found = debtRepository.findByIdForUser(debt.getId(), user3);

        assertThat(found).isEmpty();
    }

    @Test
    void findByIdForUser_returnsEmptyWhenDeleted() {
        Debt debt = createDebt(user1, user1, null, DebtStatus.ACTIVA);
        debt.setDeleted(true);
        debt = debtRepository.save(debt);

        Optional<Debt> found = debtRepository.findByIdForUser(debt.getId(), user1);

        assertThat(found).isEmpty();
    }

    @Test
    void findPageForUserFiltered_filtersByStatus() {
        debtRepository.save(createDebt(user1, user1, null, DebtStatus.ACTIVA));
        debtRepository.save(createDebt(user1, user1, null, DebtStatus.FUTURA));

        Page<Debt> active = debtRepository.findPageForUserFiltered(user1, DebtStatus.ACTIVA, false, PageRequest.of(0, 10));

        assertThat(active.getContent()).hasSize(1);
        assertThat(active.getContent().get(0).getStatus()).isEqualTo(DebtStatus.ACTIVA);
    }

    @Test
    void findPageForUserFiltered_filtersByArchived() {
        Debt active = debtRepository.save(createDebt(user1, user1, null, DebtStatus.ACTIVA));
        Debt archived = debtRepository.save(createDebt(user1, user1, null, DebtStatus.ARCHIVADA));
        archived.setArchived(true);
        debtRepository.save(archived);

        Page<Debt> nonArchived = debtRepository.findPageForUserFiltered(user1, null, false, PageRequest.of(0, 10));

        assertThat(nonArchived.getContent()).hasSize(1);
    }

    @Test
    void findPageForUserFiltered_showsArchivedWhenFlagTrue() {
        Debt active = debtRepository.save(createDebt(user1, user1, null, DebtStatus.ACTIVA));
        Debt archived = debtRepository.save(createDebt(user1, user1, null, DebtStatus.ARCHIVADA));
        archived.setArchived(true);
        debtRepository.save(archived);

        Page<Debt> all = debtRepository.findPageForUserFiltered(user1, null, true, PageRequest.of(0, 10));

        assertThat(all.getContent()).hasSize(2);
    }

    @Test
    void findActiveAndFutureForUser_excludesPaidAndArchived() {
        debtRepository.save(createDebt(user1, user1, null, DebtStatus.ACTIVA));
        Debt paid = debtRepository.save(createDebt(user1, user1, null, DebtStatus.PAGADA));
        Debt archived = debtRepository.save(createDebt(user1, user1, null, DebtStatus.ARCHIVADA));
        archived.setArchived(true);
        debtRepository.save(archived);

        List<Debt> active = debtRepository.findActiveAndFutureForUser(user1);

        assertThat(active).hasSize(1);
    }

    @Test
    void findByParentDebtAndDeletedFalseOrderByInstallmentNumberAsc_returnsChildren() {
        Debt parent = debtRepository.save(createDebt(user1, user1, null, DebtStatus.ACTIVA));

        Debt child1 = Debt.builder()
                .creator(user1).creditorUser(user1)
                .description("Child 1")
                .originalAmount(new BigDecimal("50.00")).originalCurrency("USD")
                .status(DebtStatus.ACTIVA).parentDebt(parent).installmentNumber(1)
                .archived(false).deleted(false)
                .build();

        Debt child2 = Debt.builder()
                .creator(user1).creditorUser(user1)
                .description("Child 2")
                .originalAmount(new BigDecimal("50.00")).originalCurrency("USD")
                .status(DebtStatus.ACTIVA).parentDebt(parent).installmentNumber(2)
                .archived(false).deleted(false)
                .build();

        debtRepository.save(child1);
        debtRepository.save(child2);

        List<Debt> children = debtRepository.findByParentDebtAndDeletedFalseOrderByInstallmentNumberAsc(parent);

        assertThat(children).hasSize(2);
        assertThat(children.get(0).getInstallmentNumber()).isEqualTo(1);
        assertThat(children.get(1).getInstallmentNumber()).isEqualTo(2);
    }

    @Test
    void findOverdueByStatus_returnsOverdueDebts() {
        Debt overdue = createDebt(user1, user1, LocalDate.now().minusDays(5), DebtStatus.ACTIVA);
        debtRepository.save(overdue);

        List<Debt> result = debtRepository.findOverdueByStatus(DebtStatus.ACTIVA, LocalDate.now());

        assertThat(result).isNotEmpty();
    }

    @Test
    void softDelete_excludesDeletedDebts() {
        Debt debt = createDebt(user1, user1, null, DebtStatus.ACTIVA);
        debt.setDeleted(true);
        debtRepository.save(debt);

        Page<Debt> result = debtRepository.findPageForUserFiltered(user1, null, false, PageRequest.of(0, 10));

        assertThat(result.getContent()).isEmpty();
    }

    @Test
    void findActiveDebtsForContact_returnsOnlyActive() {
        Debt active = debtRepository.save(createDebtWithContact(user1, contact, DebtStatus.ACTIVA));
        debtRepository.save(createDebtWithContact(user1, contact, DebtStatus.PAGADA));

        List<Debt> result = debtRepository.findActiveDebtsForContact(contact);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).getStatus()).isEqualTo(DebtStatus.ACTIVA);
    }

    private Debt createDebt(User creator, User creditor, LocalDate dueDate, DebtStatus status) {
        return Debt.builder()
                .creator(creator)
                .creditorUser(creditor)
                .debtorUser(user2)
                .description("Test debt")
                .originalAmount(new BigDecimal("100.00"))
                .originalCurrency("USD")
                .dueDate(dueDate)
                .status(status)
                .archived(false)
                .deleted(false)
                .build();
    }

    private Debt createDebtWithContact(User creator, Contact creditorContact, DebtStatus status) {
        return Debt.builder()
                .creator(creator)
                .creditorContact(creditorContact)
                .debtorUser(user2)
                .description("Contact debt")
                .originalAmount(new BigDecimal("200.00"))
                .originalCurrency("USD")
                .status(status)
                .archived(false)
                .deleted(false)
                .build();
    }
}
