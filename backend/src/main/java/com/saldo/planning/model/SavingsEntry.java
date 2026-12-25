package com.saldo.planning.model;

import com.saldo.user.model.User;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/** Manual correction of the savings set aside: positive adds, negative uses them. */
@Entity
@Table(name = "savings_entries")
@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SavingsEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(precision = 18, scale = 4, nullable = false)
    private BigDecimal amount;

    @Column(nullable = false)
    private LocalDate date;

    private String note;
}
