package com.saldo.common;

import com.saldo.contact.model.Contact;
import com.saldo.debt.model.Debt;
import com.saldo.user.model.User;

public final class DebtUtils {

    private DebtUtils() {}

    public static String resolveParticipantName(User user, Contact contact) {
        if (user != null) return user.getDisplayName();
        if (contact != null) return contact.getFirstName() + (contact.getLastName() != null ? " " + contact.getLastName() : "");
        return null;
    }

    public static void linkAcceptorToDebt(Debt debt, User acceptor) {
        if (debt.getDebtorUser() == null && debt.getDebtorContact() != null) {
            debt.setDebtorUser(acceptor);
            debt.setDebtorContact(null);
        } else if (debt.getCreditorUser() == null && debt.getCreditorContact() != null) {
            debt.setCreditorUser(acceptor);
            debt.setCreditorContact(null);
        }
    }

    /** "Ana te devolvió: Cena", or "Le devolviste a Ana: Cena". */
    public static String describeRepayment(boolean toMe, String name, String debt) {
        String who = name != null && !name.isBlank() ? name : null;
        String what = debt != null && !debt.isBlank() ? ": " + debt : "";
        if (toMe) return (who != null ? who + " te devolvió" : "Te devolvieron") + what;
        return (who != null ? "Le devolviste a " + who : "Devolviste") + what;
    }
}
