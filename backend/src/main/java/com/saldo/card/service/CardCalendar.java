package com.saldo.card.service;

import com.saldo.card.model.Card;

import java.time.LocalDate;
import java.time.YearMonth;

/** Tells in which statement a card purchase lands. */
public final class CardCalendar {

    private CardCalendar() {}

    public static LocalDate firstDue(Card card, LocalDate purchase) {
        LocalDate closing = card.getCurrentClosingDate();
        LocalDate due = card.getCurrentDueDate();
        // Exact dates of the current statement win over the usual days of the month.
        if (closing != null && due != null && !purchase.isAfter(closing) && purchase.isAfter(closing.minusMonths(1))) {
            return due;
        }
        if (card.getClosingDay() != null && card.getDueDay() != null) {
            return nextDay(nextDay(purchase, card.getClosingDay()).plusDays(1), card.getDueDay());
        }
        if (due != null) {
            while (!due.isAfter(purchase)) due = due.plusMonths(1);
            return due;
        }
        return purchase.plusMonths(1);
    }

    /** First date from {@code from} on that falls on that day, or on the last one of a shorter month. */
    public static LocalDate nextDay(LocalDate from, int day) {
        LocalDate candidate = atDay(YearMonth.from(from), day);
        return candidate.isBefore(from) ? atDay(YearMonth.from(from).plusMonths(1), day) : candidate;
    }

    public static LocalDate atDay(YearMonth month, int day) {
        return month.atDay(Math.min(day, month.lengthOfMonth()));
    }
}
