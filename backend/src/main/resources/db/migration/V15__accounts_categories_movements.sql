-- Migration V15: Accounts, Categories, and Movements

-- Expand cards table
ALTER TABLE cards ADD COLUMN IF NOT EXISTS last_four_digits VARCHAR(4);
ALTER TABLE cards ADD COLUMN IF NOT EXISTS limit_amount NUMERIC(18, 4);
ALTER TABLE cards ADD COLUMN IF NOT EXISTS currency VARCHAR(10) DEFAULT 'ARS';
ALTER TABLE cards ADD COLUMN IF NOT EXISTS closing_day INT;
ALTER TABLE cards ADD COLUMN IF NOT EXISTS due_day INT;
ALTER TABLE cards ADD COLUMN IF NOT EXISTS color VARCHAR(30);

-- Accounts table (cash, banks, wallets, crypto, etc.)
CREATE TABLE IF NOT EXISTS accounts (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id              UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name                 VARCHAR(100) NOT NULL,
    type                 VARCHAR(30) NOT NULL, -- CASH, BANK, DIGITAL_WALLET, BROKER, CRYPTO, OTHER
    currency             VARCHAR(10) NOT NULL DEFAULT 'ARS',
    initial_balance      NUMERIC(18, 4) NOT NULL DEFAULT 0,
    current_balance      NUMERIC(18, 4) NOT NULL DEFAULT 0,
    color                VARCHAR(30),
    icon                 VARCHAR(50),
    include_in_net_worth BOOLEAN NOT NULL DEFAULT TRUE,
    archived             BOOLEAN NOT NULL DEFAULT FALSE,
    deleted              BOOLEAN NOT NULL DEFAULT FALSE,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_accounts_user_id ON accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_accounts_user_type ON accounts(user_id, type);

-- Categories table
CREATE TABLE IF NOT EXISTS categories (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID REFERENCES users(id) ON DELETE CASCADE, -- NULL for system presets
    name        VARCHAR(100) NOT NULL,
    type        VARCHAR(20) NOT NULL, -- EXPENSE, INCOME
    icon        VARCHAR(50),
    color       VARCHAR(30),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_categories_user_id ON categories(user_id);
CREATE INDEX IF NOT EXISTS idx_categories_type ON categories(type);

-- Seed standard system categories (user_id IS NULL)
INSERT INTO categories (name, type, icon, color) VALUES
    ('Alimentación y Supermercado', 'EXPENSE', 'ShoppingCart', '#10B981'),
    ('Vivienda y Alquiler', 'EXPENSE', 'Home', '#3B82F6'),
    ('Servicios e Impuestos', 'EXPENSE', 'Receipt', '#F59E0B'),
    ('Transporte y Combustible', 'EXPENSE', 'Car', '#6366F1'),
    ('Ocio y Salidas', 'EXPENSE', 'Utensils', '#EC4899'),
    ('Salud y Farmacia', 'EXPENSE', 'HeartPulse', '#EF4444'),
    ('Educación y Cursos', 'EXPENSE', 'GraduationCap', '#8B5CF6'),
    ('Ropa y Cuidado Personal', 'EXPENSE', 'Shirt', '#14B8A6'),
    ('Suscripciones y Software', 'EXPENSE', 'Tv', '#06B6D4'),
    ('Otros Gastos', 'EXPENSE', 'HelpCircle', '#6B7280'),
    ('Sueldo y Honorarios', 'INCOME', 'Briefcase', '#10B981'),
    ('Rendimientos e Inversiones', 'INCOME', 'TrendingUp', '#3B82F6'),
    ('Ventas y Reintegros', 'INCOME', 'DollarSign', '#F59E0B'),
    ('Otros Ingresos', 'INCOME', 'PlusCircle', '#6B7280')
ON CONFLICT DO NOTHING;

-- Movements table (income, expenses, internal transfers)
CREATE TABLE IF NOT EXISTS movements (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                 UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type                    VARCHAR(20) NOT NULL, -- EXPENSE, INCOME, TRANSFER
    amount                  NUMERIC(18, 4) NOT NULL,
    currency                VARCHAR(10) NOT NULL,
    account_id              UUID REFERENCES accounts(id) ON DELETE RESTRICT,
    destination_account_id  UUID REFERENCES accounts(id) ON DELETE RESTRICT,
    category_id             UUID REFERENCES categories(id) ON DELETE SET NULL,
    card_id                 BIGINT REFERENCES cards(id) ON DELETE SET NULL,
    date                    DATE NOT NULL,
    description             VARCHAR(255) NOT NULL,
    notes                   TEXT,
    installment_count       INT,
    installment_number      INT,
    exchange_rate           NUMERIC(18, 8),
    debt_id                 UUID REFERENCES debts(id) ON DELETE SET NULL,
    deleted                 BOOLEAN NOT NULL DEFAULT FALSE,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_movements_user_id ON movements(user_id);
CREATE INDEX IF NOT EXISTS idx_movements_user_date ON movements(user_id, date);
CREATE INDEX IF NOT EXISTS idx_movements_account_id ON movements(account_id);
CREATE INDEX IF NOT EXISTS idx_movements_destination_account_id ON movements(destination_account_id);
CREATE INDEX IF NOT EXISTS idx_movements_category_id ON movements(category_id);
CREATE INDEX IF NOT EXISTS idx_movements_card_id ON movements(card_id);
