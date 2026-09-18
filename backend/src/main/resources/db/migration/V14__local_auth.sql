-- Migration V14: Add local password and allow null google_id for homelab local auth
ALTER TABLE users ADD COLUMN IF NOT EXISTS password VARCHAR(255);
ALTER TABLE users ALTER COLUMN google_id DROP NOT NULL;
