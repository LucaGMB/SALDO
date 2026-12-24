package com.saldo.user.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(
    name = "users",
    indexes = {
        @Index(name = "idx_users_google_id", columnList = "google_id"),
        @Index(name = "idx_users_email", columnList = "email")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "google_id", unique = true)
    private String googleId;

    @Column(name = "password")
    private String password;

    @Column(unique = true, nullable = false)
    private String email;

    @Column(name = "display_name", nullable = false)
    private String displayName;

    @Column(name = "avatar_url")
    private String avatarUrl;

    @Column(name = "preferred_currency", length = 3)
    private String preferredCurrency;

    @Column(name = "number_format", length = 20)
    private String numberFormat;

    @Column(name = "installments_expanded_default", nullable = false)
    @Builder.Default
    private boolean installmentsExpandedDefault = false;

    @Column(name = "payday_day", nullable = false)
    @Builder.Default
    private int paydayDay = 1;

    /** Overrides the computed date when a salary comes early or late. */
    @Column(name = "next_payday")
    private LocalDate nextPayday;

    @Column(name = "savings_percent", precision = 5, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal savingsPercent = BigDecimal.ZERO;

    /** Part of the savings meant for investing. */
    @Column(name = "invest_percent", precision = 5, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal investPercent = BigDecimal.ZERO;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    /** Totals are kept in one currency: amounts in others are shown apart, never converted and added. */
    public String mainCurrency() {
        return preferredCurrency != null && !preferredCurrency.isBlank() ? preferredCurrency : "ARS";
    }
}
