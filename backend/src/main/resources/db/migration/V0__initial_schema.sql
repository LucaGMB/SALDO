-- V0: Initial base schema for tables expected by early migrations (users, contacts, debts, payments, invitations, refresh_tokens, audit_logs, attachments)

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY,
    google_id VARCHAR(255) UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    display_name VARCHAR(255) NOT NULL,
    avatar_url VARCHAR(255),
    preferred_currency VARCHAR(3),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS contacts (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES users(id),
    linked_user_id UUID REFERENCES users(id),
    first_name VARCHAR(255) NOT NULL,
    last_name VARCHAR(255),
    nickname VARCHAR(255),
    email VARCHAR(255),
    phone VARCHAR(255),
    notes VARCHAR(2000),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS debts (
    id UUID PRIMARY KEY,
    creator_id UUID NOT NULL REFERENCES users(id),
    creditor_user_id UUID REFERENCES users(id),
    creditor_contact_id UUID REFERENCES contacts(id),
    debtor_user_id UUID REFERENCES users(id),
    debtor_contact_id UUID REFERENCES contacts(id),
    description VARCHAR(500),
    original_amount NUMERIC(18, 4) NOT NULL,
    original_currency VARCHAR(10) NOT NULL,
    settlement_currency VARCHAR(10),
    estimated_exchange_rate NUMERIC(18, 8),
    manual_exchange_rate NUMERIC(18, 8),
    due_date DATE,
    installment_number INTEGER,
    status VARCHAR(30) NOT NULL DEFAULT 'CREADA',
    interest_enabled BOOLEAN,
    interest_rate NUMERIC(8, 4),
    interest_type VARCHAR(20),
    interest_accrual_frequency VARCHAR(20),
    interest_start_date DATE,
    recurring_enabled BOOLEAN,
    recurring_frequency VARCHAR(20),
    recurring_interval INTEGER,
    recurring_start_date DATE,
    recurring_end_date DATE,
    recurring_total_installments INTEGER,
    parent_debt_id UUID REFERENCES debts(id),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY,
    debt_id UUID NOT NULL REFERENCES debts(id),
    amount NUMERIC(18, 4) NOT NULL,
    currency VARCHAR(10) NOT NULL,
    exchange_rate NUMERIC(18, 8),
    paid_at DATE NOT NULL,
    description VARCHAR(500),
    recorded_by UUID REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS invitations (
    id UUID PRIMARY KEY,
    debt_id UUID REFERENCES debts(id),
    contact_id UUID REFERENCES contacts(id),
    invited_by UUID NOT NULL REFERENCES users(id),
    invited_email VARCHAR(255),
    accepted_by UUID REFERENCES users(id),
    token VARCHAR(255) NOT NULL UNIQUE,
    status VARCHAR(20) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    responded_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    token_hash VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    revoked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY,
    actor_id UUID,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    field_name VARCHAR(100) NOT NULL,
    old_value VARCHAR(2000),
    new_value VARCHAR(2000),
    action VARCHAR(50) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS attachments (
    id UUID PRIMARY KEY,
    debt_id UUID REFERENCES debts(id),
    payment_id UUID REFERENCES payments(id),
    file_key VARCHAR(255) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    file_size_bytes BIGINT,
    uploaded_by UUID REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
