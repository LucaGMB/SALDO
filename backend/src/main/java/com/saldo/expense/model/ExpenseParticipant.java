package com.saldo.expense.model;

import com.saldo.contact.model.Contact;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Embeddable
@Getter
@NoArgsConstructor
@AllArgsConstructor
public class ExpenseParticipant {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "contact_id", nullable = false)
    private Contact contact;

    @Column(precision = 18, scale = 4, nullable = false)
    private BigDecimal amount;

    /** False only when someone else paid and this person settles directly with them. */
    @Column(name = "owes_me", nullable = false)
    private boolean owesMe;
}
