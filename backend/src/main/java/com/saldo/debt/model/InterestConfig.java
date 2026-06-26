package com.saldo.debt.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Embeddable
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InterestConfig {

    @Column(name = "interest_enabled")
    private Boolean interestEnabled;

    @Column(name = "interest_rate", precision = 8, scale = 4)
    private BigDecimal rate;

    @Enumerated(EnumType.STRING)
    @Column(name = "interest_type", length = 20)
    private InterestType interestType;

    @Enumerated(EnumType.STRING)
    @Column(name = "interest_accrual_frequency", length = 20)
    private AccrualFrequency accrualFrequency;

    @Column(name = "interest_start_date")
    private LocalDate startDate;
}
