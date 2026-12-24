package com.saldo.common;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

public final class Money {

    private Money() {}

    public static BigDecimal round(BigDecimal amount) {
        return amount.setScale(2, RoundingMode.HALF_UP);
    }

    public static BigDecimal percent(BigDecimal amount, BigDecimal percent) {
        return round(amount.multiply(percent).movePointLeft(2));
    }

    /** Splits into equal parts that add up exactly: the last one absorbs the rounding difference. */
    public static List<BigDecimal> split(BigDecimal amount, int parts) {
        // Cents, unless the amount itself is finer than that (crypto).
        int scale = amount.stripTrailingZeros().scale() > 2 ? 4 : 2;
        BigDecimal part = amount.divide(BigDecimal.valueOf(parts), scale, RoundingMode.DOWN);
        List<BigDecimal> result = new ArrayList<>();
        for (int i = 1; i < parts; i++) result.add(part);
        result.add(amount.subtract(part.multiply(BigDecimal.valueOf(parts - 1L))).setScale(scale, RoundingMode.HALF_UP));
        return result;
    }
}
