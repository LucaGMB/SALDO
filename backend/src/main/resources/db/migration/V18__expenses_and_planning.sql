-- An expense is the single record of a purchase. Movements (cash), debts (who owes whom)
-- and card installments (what is due) hang from it, so nothing is counted twice.
CREATE TABLE recurring_expenses (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    description VARCHAR(255) NOT NULL,
    amount      NUMERIC(18, 4) NOT NULL CHECK (amount > 0),
    day_of_month INT NOT NULL CHECK (day_of_month BETWEEN 1 AND 31),
    next_due    DATE NOT NULL,
    category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
    account_id  UUID REFERENCES accounts(id) ON DELETE RESTRICT,
    card_id     BIGINT REFERENCES cards(id) ON DELETE RESTRICT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK ((account_id IS NULL) <> (card_id IS NULL))
);
CREATE INDEX idx_recurring_expenses_user ON recurring_expenses(user_id);

CREATE TABLE expenses (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    description        VARCHAR(255) NOT NULL,
    total_amount       NUMERIC(18, 4) NOT NULL CHECK (total_amount > 0),
    my_share           NUMERIC(18, 4) NOT NULL CHECK (my_share >= 0 AND my_share <= total_amount),
    currency           VARCHAR(10) NOT NULL,
    date               DATE NOT NULL,
    category_id        UUID REFERENCES categories(id) ON DELETE SET NULL,
    account_id         UUID REFERENCES accounts(id) ON DELETE RESTRICT,
    card_id            BIGINT REFERENCES cards(id) ON DELETE RESTRICT,
    paid_by_contact_id UUID REFERENCES contacts(id) ON DELETE RESTRICT,
    installment_count  INT NOT NULL DEFAULT 1 CHECK (installment_count BETWEEN 1 AND 60),
    deleted            BOOLEAN NOT NULL DEFAULT FALSE,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (num_nonnulls(account_id, card_id, paid_by_contact_id) = 1)
);
CREATE INDEX idx_expenses_user_date ON expenses(user_id, date);

CREATE TABLE expense_participants (
    expense_id UUID NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
    contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE RESTRICT,
    amount     NUMERIC(18, 4) NOT NULL CHECK (amount >= 0),
    -- False only when someone else paid and this person settles directly with them.
    owes_me    BOOLEAN NOT NULL,
    PRIMARY KEY (expense_id, contact_id)
);

CREATE TABLE expense_installments (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    expense_id          UUID NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
    number              INT NOT NULL,
    amount              NUMERIC(18, 4) NOT NULL,
    due_date            DATE NOT NULL,
    paid                BOOLEAN NOT NULL DEFAULT FALSE,
    payment_movement_id UUID REFERENCES movements(id) ON DELETE SET NULL
);
CREATE INDEX idx_expense_installments_expense ON expense_installments(expense_id);
CREATE INDEX idx_expense_installments_due ON expense_installments(due_date) WHERE NOT paid;

ALTER TABLE debts ADD COLUMN expense_id UUID REFERENCES expenses(id) ON DELETE SET NULL;
CREATE INDEX idx_debts_expense_id ON debts(expense_id);

ALTER TABLE movements ADD COLUMN expense_id UUID REFERENCES expenses(id) ON DELETE SET NULL;
ALTER TABLE movements ADD COLUMN card_payment BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE movements ADD COLUMN salary BOOLEAN NOT NULL DEFAULT FALSE;
-- Percentage set aside when the income came in: changing the setting later must not rewrite past periods.
ALTER TABLE movements ADD COLUMN savings_percent NUMERIC(5, 2) NOT NULL DEFAULT 0;
CREATE INDEX idx_movements_expense_id ON movements(expense_id);

-- Lets a wrong payment be undone together with the cash movement it created.
ALTER TABLE payments ADD COLUMN movement_id UUID REFERENCES movements(id) ON DELETE SET NULL;

ALTER TABLE accounts ADD COLUMN savings BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE accounts ADD COLUMN version BIGINT NOT NULL DEFAULT 0;
UPDATE accounts SET savings = TRUE WHERE type IN ('BROKER', 'CRYPTO');

ALTER TABLE users ADD COLUMN payday_day INT NOT NULL DEFAULT 1 CHECK (payday_day BETWEEN 1 AND 31);
ALTER TABLE users ADD COLUMN next_payday DATE;
ALTER TABLE users ADD COLUMN savings_percent NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (savings_percent BETWEEN 0 AND 100);
ALTER TABLE users ADD COLUMN invest_percent NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (invest_percent BETWEEN 0 AND 100);

CREATE TABLE savings_entries (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount     NUMERIC(18, 4) NOT NULL,
    date       DATE NOT NULL,
    note       VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_savings_entries_user ON savings_entries(user_id);

CREATE TABLE savings_goals (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name          VARCHAR(100) NOT NULL,
    target_amount NUMERIC(18, 4) NOT NULL CHECK (target_amount > 0),
    priority      INT NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_savings_goals_user ON savings_goals(user_id);

-- V15 and V17 both seeded "Rendimientos e Inversiones": keep one.
WITH repeated AS (
    SELECT id, FIRST_VALUE(id) OVER (PARTITION BY name, type ORDER BY created_at, id) AS kept
    FROM categories WHERE user_id IS NULL
)
UPDATE movements m SET category_id = r.kept FROM repeated r WHERE m.category_id = r.id AND r.id <> r.kept;
DELETE FROM categories c USING categories k
WHERE c.user_id IS NULL AND k.user_id IS NULL AND c.name = k.name AND c.type = k.type
  AND (k.created_at, k.id) < (c.created_at, c.id);

-- Eight decimals lose cents when a big amount in pesos becomes dollars.
ALTER TABLE movements ALTER COLUMN exchange_rate TYPE NUMERIC(24, 14);
