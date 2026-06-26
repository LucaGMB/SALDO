package com.saldo.currency;

import java.util.Arrays;
import java.util.Optional;

public enum Currency {
    ARS("Peso Argentino", "$"),
    USD("Dólar Estadounidense", "US$"),
    EUR("Euro", "€"),
    BRL("Real Brasileño", "R$"),
    UYU("Peso Uruguayo", "$U"),
    USDT("Tether USD", "₮");

    private final String displayName;
    private final String symbol;

    Currency(String displayName, String symbol) {
        this.displayName = displayName;
        this.symbol = symbol;
    }

    public String getDisplayName() {
        return displayName;
    }

    public String getSymbol() {
        return symbol;
    }

    public static boolean isValid(String code) {
        if (code == null) return false;
        return Arrays.stream(values()).anyMatch(c -> c.name().equalsIgnoreCase(code));
    }

    public static Optional<Currency> fromCode(String code) {
        if (code == null) return Optional.empty();
        return Arrays.stream(values())
                .filter(c -> c.name().equalsIgnoreCase(code))
                .findFirst();
    }
}
