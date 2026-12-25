package com.saldo.debt.model;

import com.saldo.account.model.Account;
import com.saldo.card.model.Card;
import com.saldo.contact.model.Contact;
import com.saldo.user.model.User;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.SQLRestriction;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(
    name = "debts",
    indexes = {
        @Index(name = "idx_debts_creator_id", columnList = "creator_id"),
        @Index(name = "idx_debts_creditor_user_id", columnList = "creditor_user_id"),
        @Index(name = "idx_debts_debtor_user_id", columnList = "debtor_user_id"),
        @Index(name = "idx_debts_creditor_contact_id", columnList = "creditor_contact_id"),
        @Index(name = "idx_debts_debtor_contact_id", columnList = "debtor_contact_id"),
        @Index(name = "idx_debts_status_deleted", columnList = "status, deleted"),
        @Index(name = "idx_debts_due_date", columnList = "due_date"),
        @Index(name = "idx_debts_parent_debt_id", columnList = "parent_debt_id")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@SQLRestriction("deleted = false")
public class Debt {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "creator_id", nullable = false)
    private User creator;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "creditor_user_id")
    private User creditorUser;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "creditor_contact_id")
    private Contact creditorContact;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "debtor_user_id")
    private User debtorUser;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "debtor_contact_id")
    private Contact debtorContact;

    @Column(length = 500)
    private String description;

    @Column(name = "original_amount", precision = 18, scale = 4, nullable = false)
    private BigDecimal originalAmount;

    @Column(name = "original_currency", length = 10, nullable = false)
    private String originalCurrency;

    @Column(name = "settlement_currency", length = 10)
    private String settlementCurrency;

    @Column(name = "estimated_exchange_rate", precision = 18, scale = 8)
    private BigDecimal estimatedExchangeRate;

    @Column(name = "manual_exchange_rate", precision = 18, scale = 8)
    private BigDecimal manualExchangeRate;

    @Column(name = "closing_date")
    private LocalDate closingDate;

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Column(name = "installment_count")
    private Integer installmentCount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private DebtStatus status;

    @Embedded
    private InterestConfig interestConfig;

    @Embedded
    private RecurringConfig recurringConfig;

    @Column(name = "installment_number")
    private Integer installmentNumber;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_debt_id")
    private Debt parentDebt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "card_id")
    private Card card;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id")
    private Account account;

    @Column(name = "expense_id")
    private UUID expenseId;

    @Column(nullable = false)
    private boolean archived;

    @Column(nullable = false)
    private boolean deleted;

    @Version
    @Column(name = "version")
    private Long version;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;
}
