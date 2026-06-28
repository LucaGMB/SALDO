package com.saldo.common;

public final class FormatUtils {

    private FormatUtils() {}

    public static String str(Object obj) {
        return obj != null ? obj.toString() : null;
    }
}
