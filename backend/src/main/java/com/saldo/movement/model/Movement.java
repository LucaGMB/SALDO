package com.saldo.movement.model;

import com.saldo.account.model.Account;
import com.saldo.card.model.Card;
import com.saldo.category.model.Category;
import com.saldo.debt.model.Debt;
import com.saldo.user.model.User;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.SQLRestriction;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(
    name = "movements",
    indexes = {
        @Index(name = "idx_movements_user_id", columnList = "user_id"),
        @Index(name = "idx_movements_user_date", columnList = "user_id, date"),
        @Index(name = "idx_movements_account_id", columnList = "account_id"),
        @Index(name = "idx_movements_destination_account_id", columnList = "destination_account_id"),
        @Index(name = "idx_movements_category_id", columnList = "category_id"),
        @Index(name = "idx_movements_card_id", columnList = "card_id")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@SQLRestriction("deleted = false")
public class Movement {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private MovementType type;

    @Column(precision = 18, scale = 4, nullable = false)
    private BigDecimal amount;

    @Column(nullable = false, length = 10)
    private String currency;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id")
    private Account account;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "destination_account_id")
    private Account destinationAccount;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private Category category;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "card_id")
    private Card card;

    @Column(nullable = false)
    private LocalDate date;

    @Column(nullable = false)
    private String description;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "installment_count")
    private Integer installmentCount;

    @Column(name = "installment_number")
    private Integer installmentNumber;

    @Column(name = "exchange_rate", precision = 24, scale = 14)
    private BigDecimal exchangeRate;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "debt_id")
    private Debt debt;

    @Column(name = "expense_id")
    private UUID expenseId;

    /** Pays a card statement: the spending was already recorded by each purchase. */
    @Column(name = "card_payment", nullable = false)
    @Builder.Default
    private boolean cardPayment = false;

    /** The income that opens a new period. */
    @Column(nullable = false)
    @Builder.Default
    private boolean salary = false;

    @Column(name = "savings_percent", precision = 5, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal savingsPercent = BigDecimal.ZERO;

    @Column(nullable = false)
    @Builder.Default
    private boolean deleted = false;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;
}
