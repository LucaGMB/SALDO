package com.saldo.common;

import org.hibernate.dialect.H2Dialect;

public class FixedH2Dialect extends H2Dialect {

    static {
        System.out.println("FIXED: Loading FixedH2Dialect");
    }

    @Override
    public String getWriteLockString(int timeout) {
        return " for update";
    }

    @Override
    public String getForUpdateString() {
        return " for update";
    }
}
