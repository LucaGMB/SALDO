package com.saldo.debt.model;

public enum DebtStatus {
    CREADA,
    BORRADOR,    // mantenido para datos existentes en DB
    PENDIENTE,
    PENDIENTE_CONFIRMACION,
    ACTIVA,
    PARCIALMENTE_PAGADA,
    PAGADA,
    VENCIDA,
    ARCHIVADA
}
