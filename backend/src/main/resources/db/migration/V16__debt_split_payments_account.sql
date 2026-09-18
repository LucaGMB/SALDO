-- Migration V16: Debt and Payment Account Integration, Split Expenses, and Categories

-- Link payments to accounts
ALTER TABLE payments ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES accounts(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_payments_account_id ON payments(account_id);

-- Link debts to accounts (for direct loans originating from/to an account)
ALTER TABLE debts ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES accounts(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_debts_account_id ON debts(account_id);

-- Seed specific categories for debt loans and settlements
INSERT INTO categories (name, type, icon, color) VALUES
    ('Préstamos y Deudas', 'EXPENSE', 'HandCoins', '#EF4444'),
    ('Cobro de Deudas', 'INCOME', 'HandCoins', '#10B981')
ON CONFLICT DO NOTHING;
