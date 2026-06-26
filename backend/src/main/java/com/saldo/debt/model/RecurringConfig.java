package com.saldo.debt.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import lombok.*;

import java.time.LocalDate;

@Embeddable
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RecurringConfig {

    @Column(name = "recurring_enabled")
    private Boolean recurringEnabled;

    @Enumerated(EnumType.STRING)
    @Column(name = "recurring_frequency", length = 20)
    private RecurringFrequency frequency;

    @Column(name = "recurring_interval")
    private Integer intervalValue;

    @Column(name = "recurring_start_date")
    private LocalDate startDate;

    @Column(name = "recurring_end_date")
    private LocalDate endDate;

    @Column(name = "recurring_total_installments")
    private Integer totalInstallments;
}
