CREATE TABLE cards (
    id          BIGSERIAL PRIMARY KEY,
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name        VARCHAR(100) NOT NULL,
    current_closing_date DATE,
    current_due_date     DATE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_cards_user_id ON cards(user_id);

ALTER TABLE debts ADD COLUMN card_id BIGINT REFERENCES cards(id) ON DELETE SET NULL;
