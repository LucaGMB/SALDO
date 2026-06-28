-- ==========================================================
-- V9: FK CASCADE/SET NULL, CHECK constraints, indexes, defaults
-- ==========================================================

-- ==========================================================
-- #105: Default boolean values
-- ==========================================================
ALTER TABLE debts ALTER COLUMN archived SET DEFAULT FALSE;
ALTER TABLE debts ALTER COLUMN deleted SET DEFAULT FALSE;
ALTER TABLE refresh_tokens ALTER COLUMN revoked SET DEFAULT FALSE;

-- ==========================================================
-- #76: CHECK constraints (idempotent via DO $$ IF NOT EXISTS)
-- ==========================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'invitations_status_check'
        AND conrelid = 'invitations'::regclass
    ) THEN
        ALTER TABLE invitations ADD CONSTRAINT invitations_status_check
            CHECK (status IN ('PENDIENTE', 'ACEPTADA', 'RECHAZADA', 'EXPIRADA', 'CANCELADA'));
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'payments_amount_check'
        AND conrelid = 'payments'::regclass
    ) THEN
        ALTER TABLE payments ADD CONSTRAINT payments_amount_check CHECK (amount > 0);
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'debts_original_amount_check'
        AND conrelid = 'debts'::regclass
    ) THEN
        ALTER TABLE debts ADD CONSTRAINT debts_original_amount_check CHECK (original_amount > 0);
    END IF;
END $$;

-- ==========================================================
-- #89: Missing indexes
-- ==========================================================
CREATE INDEX IF NOT EXISTS idx_debts_archived ON debts(archived);
CREATE INDEX IF NOT EXISTS idx_debts_deleted_partial ON debts(deleted) WHERE deleted = false;
CREATE INDEX IF NOT EXISTS idx_debts_installment_number ON debts(installment_number);
CREATE INDEX IF NOT EXISTS idx_invitations_contact_status ON invitations(contact_id, status);
CREATE INDEX IF NOT EXISTS idx_invitations_contact_invited_user_status ON invitations(contact_id, invited_user_id, status);
CREATE INDEX IF NOT EXISTS idx_contacts_owner_linked_user ON contacts(owner_id, linked_user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_revoked ON refresh_tokens(user_id, revoked);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires_revoked ON refresh_tokens(expires_at, revoked);

-- ==========================================================
-- #75: FK ON DELETE CASCADE / SET NULL
-- Drop all existing FKs then recreate with correct ON DELETE
-- ==========================================================
DO $$
DECLARE
    v_fk TEXT;
BEGIN
    -- payments.debt_id -> debts(id) => CASCADE
    SELECT conname INTO v_fk FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'payments'::regclass AND c.confrelid = 'debts'::regclass
          AND c.contype = 'f' AND a.attname = 'debt_id' LIMIT 1;
    IF v_fk IS NOT NULL THEN EXECUTE 'ALTER TABLE payments DROP CONSTRAINT ' || quote_ident(v_fk); END IF;

    -- payments.recorded_by -> users(id) => SET NULL
    SELECT conname INTO v_fk FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'payments'::regclass AND c.confrelid = 'users'::regclass
          AND c.contype = 'f' AND a.attname = 'recorded_by' LIMIT 1;
    IF v_fk IS NOT NULL THEN EXECUTE 'ALTER TABLE payments DROP CONSTRAINT ' || quote_ident(v_fk); END IF;

    -- refresh_tokens.user_id -> users(id) => CASCADE
    SELECT conname INTO v_fk FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'refresh_tokens'::regclass AND c.confrelid = 'users'::regclass
          AND c.contype = 'f' AND a.attname = 'user_id' LIMIT 1;
    IF v_fk IS NOT NULL THEN EXECUTE 'ALTER TABLE refresh_tokens DROP CONSTRAINT ' || quote_ident(v_fk); END IF;

    -- invitations.debt_id -> debts(id) => SET NULL
    SELECT conname INTO v_fk FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'invitations'::regclass AND c.confrelid = 'debts'::regclass
          AND c.contype = 'f' AND a.attname = 'debt_id' LIMIT 1;
    IF v_fk IS NOT NULL THEN EXECUTE 'ALTER TABLE invitations DROP CONSTRAINT ' || quote_ident(v_fk); END IF;

    -- invitations.contact_id -> contacts(id) => SET NULL
    SELECT conname INTO v_fk FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'invitations'::regclass AND c.confrelid = 'contacts'::regclass
          AND c.contype = 'f' AND a.attname = 'contact_id' LIMIT 1;
    IF v_fk IS NOT NULL THEN EXECUTE 'ALTER TABLE invitations DROP CONSTRAINT ' || quote_ident(v_fk); END IF;

    -- invitations.invited_user_id -> users(id) => SET NULL
    SELECT conname INTO v_fk FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'invitations'::regclass AND c.confrelid = 'users'::regclass
          AND c.contype = 'f' AND a.attname = 'invited_user_id' LIMIT 1;
    IF v_fk IS NOT NULL THEN EXECUTE 'ALTER TABLE invitations DROP CONSTRAINT ' || quote_ident(v_fk); END IF;

    -- invitations.accepted_by -> users(id) => SET NULL
    SELECT conname INTO v_fk FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'invitations'::regclass AND c.confrelid = 'users'::regclass
          AND c.contype = 'f' AND a.attname = 'accepted_by' LIMIT 1;
    IF v_fk IS NOT NULL THEN EXECUTE 'ALTER TABLE invitations DROP CONSTRAINT ' || quote_ident(v_fk); END IF;

    -- invitations.invited_by -> users(id) => CASCADE
    SELECT conname INTO v_fk FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'invitations'::regclass AND c.confrelid = 'users'::regclass
          AND c.contype = 'f' AND a.attname = 'invited_by' LIMIT 1;
    IF v_fk IS NOT NULL THEN EXECUTE 'ALTER TABLE invitations DROP CONSTRAINT ' || quote_ident(v_fk); END IF;

    -- debts.creditor_user_id -> users(id) => SET NULL
    SELECT conname INTO v_fk FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'debts'::regclass AND c.confrelid = 'users'::regclass
          AND c.contype = 'f' AND a.attname = 'creditor_user_id' LIMIT 1;
    IF v_fk IS NOT NULL THEN EXECUTE 'ALTER TABLE debts DROP CONSTRAINT ' || quote_ident(v_fk); END IF;

    -- debts.debtor_user_id -> users(id) => SET NULL
    SELECT conname INTO v_fk FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'debts'::regclass AND c.confrelid = 'users'::regclass
          AND c.contype = 'f' AND a.attname = 'debtor_user_id' LIMIT 1;
    IF v_fk IS NOT NULL THEN EXECUTE 'ALTER TABLE debts DROP CONSTRAINT ' || quote_ident(v_fk); END IF;

    -- debts.creditor_contact_id -> contacts(id) => SET NULL
    SELECT conname INTO v_fk FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'debts'::regclass AND c.confrelid = 'contacts'::regclass
          AND c.contype = 'f' AND a.attname = 'creditor_contact_id' LIMIT 1;
    IF v_fk IS NOT NULL THEN EXECUTE 'ALTER TABLE debts DROP CONSTRAINT ' || quote_ident(v_fk); END IF;

    -- debts.debtor_contact_id -> contacts(id) => SET NULL
    SELECT conname INTO v_fk FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'debts'::regclass AND c.confrelid = 'contacts'::regclass
          AND c.contype = 'f' AND a.attname = 'debtor_contact_id' LIMIT 1;
    IF v_fk IS NOT NULL THEN EXECUTE 'ALTER TABLE debts DROP CONSTRAINT ' || quote_ident(v_fk); END IF;

    -- debts.parent_debt_id -> debts(id) => CASCADE
    SELECT conname INTO v_fk FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'debts'::regclass AND c.confrelid = 'debts'::regclass
          AND c.contype = 'f' AND a.attname = 'parent_debt_id' LIMIT 1;
    IF v_fk IS NOT NULL THEN EXECUTE 'ALTER TABLE debts DROP CONSTRAINT ' || quote_ident(v_fk); END IF;

    -- contacts.owner_id -> users(id) => CASCADE
    SELECT conname INTO v_fk FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'contacts'::regclass AND c.confrelid = 'users'::regclass
          AND c.contype = 'f' AND a.attname = 'owner_id' LIMIT 1;
    IF v_fk IS NOT NULL THEN EXECUTE 'ALTER TABLE contacts DROP CONSTRAINT ' || quote_ident(v_fk); END IF;

    -- contacts.linked_user_id -> users(id) => SET NULL
    SELECT conname INTO v_fk FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'contacts'::regclass AND c.confrelid = 'users'::regclass
          AND c.contype = 'f' AND a.attname = 'linked_user_id' LIMIT 1;
    IF v_fk IS NOT NULL THEN EXECUTE 'ALTER TABLE contacts DROP CONSTRAINT ' || quote_ident(v_fk); END IF;

    -- attachments.debt_id -> debts(id) => CASCADE
    SELECT conname INTO v_fk FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'attachments'::regclass AND c.confrelid = 'debts'::regclass
          AND c.contype = 'f' AND a.attname = 'debt_id' LIMIT 1;
    IF v_fk IS NOT NULL THEN EXECUTE 'ALTER TABLE attachments DROP CONSTRAINT ' || quote_ident(v_fk); END IF;

    -- attachments.payment_id -> payments(id) => SET NULL
    SELECT conname INTO v_fk FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'attachments'::regclass AND c.confrelid = 'payments'::regclass
          AND c.contype = 'f' AND a.attname = 'payment_id' LIMIT 1;
    IF v_fk IS NOT NULL THEN EXECUTE 'ALTER TABLE attachments DROP CONSTRAINT ' || quote_ident(v_fk); END IF;

    -- attachments.uploaded_by -> users(id) => SET NULL
    SELECT conname INTO v_fk FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conrelid = 'attachments'::regclass AND c.confrelid = 'users'::regclass
          AND c.contype = 'f' AND a.attname = 'uploaded_by' LIMIT 1;
    IF v_fk IS NOT NULL THEN EXECUTE 'ALTER TABLE attachments DROP CONSTRAINT ' || quote_ident(v_fk); END IF;
END $$;

-- Re-add all FK constraints with correct ON DELETE behavior
ALTER TABLE payments ADD CONSTRAINT fk_payments_debt FOREIGN KEY (debt_id) REFERENCES debts(id) ON DELETE CASCADE;
ALTER TABLE payments ADD CONSTRAINT fk_payments_recorded_by FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE refresh_tokens ADD CONSTRAINT fk_refresh_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE invitations ADD CONSTRAINT fk_invitations_debt FOREIGN KEY (debt_id) REFERENCES debts(id) ON DELETE SET NULL;
ALTER TABLE invitations ADD CONSTRAINT fk_invitations_contact FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE SET NULL;
ALTER TABLE invitations ADD CONSTRAINT fk_invitations_invited_by FOREIGN KEY (invited_by) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE invitations ADD CONSTRAINT fk_invitations_invited_user FOREIGN KEY (invited_user_id) REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE invitations ADD CONSTRAINT fk_invitations_accepted_by FOREIGN KEY (accepted_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE debts ADD CONSTRAINT fk_debts_creditor_user FOREIGN KEY (creditor_user_id) REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE debts ADD CONSTRAINT fk_debts_debtor_user FOREIGN KEY (debtor_user_id) REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE debts ADD CONSTRAINT fk_debts_creditor_contact FOREIGN KEY (creditor_contact_id) REFERENCES contacts(id) ON DELETE SET NULL;
ALTER TABLE debts ADD CONSTRAINT fk_debts_debtor_contact FOREIGN KEY (debtor_contact_id) REFERENCES contacts(id) ON DELETE SET NULL;
ALTER TABLE debts ADD CONSTRAINT fk_debts_parent_debt FOREIGN KEY (parent_debt_id) REFERENCES debts(id) ON DELETE CASCADE;

ALTER TABLE contacts ADD CONSTRAINT fk_contacts_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE contacts ADD CONSTRAINT fk_contacts_linked_user FOREIGN KEY (linked_user_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE attachments ADD CONSTRAINT fk_attachments_debt FOREIGN KEY (debt_id) REFERENCES debts(id) ON DELETE CASCADE;
ALTER TABLE attachments ADD CONSTRAINT fk_attachments_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE SET NULL;
ALTER TABLE attachments ADD CONSTRAINT fk_attachments_uploaded_by FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL;
