ALTER TABLE invitations
    ALTER COLUMN debt_id DROP NOT NULL;

ALTER TABLE invitations
    ADD COLUMN IF NOT EXISTS contact_id UUID REFERENCES contacts(id);

CREATE INDEX IF NOT EXISTS idx_invitations_contact_id ON invitations(contact_id);
