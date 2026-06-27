ALTER TABLE contacts
    ADD COLUMN auto_accept_debts BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE invitations
    ADD COLUMN invited_user_id UUID REFERENCES users(id);

CREATE INDEX idx_invitations_invited_user_id ON invitations(invited_user_id);
