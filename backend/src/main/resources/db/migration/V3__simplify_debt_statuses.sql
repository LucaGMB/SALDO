UPDATE debts SET status = 'ACTIVA' WHERE status = 'CREADA';

DO $$
DECLARE
    constraint_name TEXT;
BEGIN
    SELECT conname INTO constraint_name
    FROM pg_constraint
    WHERE conrelid = 'debts'::regclass
      AND contype = 'c'
      AND conname LIKE '%status%';

    IF constraint_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE debts DROP CONSTRAINT %I', constraint_name);
    END IF;
END $$;

ALTER TABLE debts ADD CONSTRAINT debts_status_check
    CHECK (status IN ('BORRADOR', 'ACTIVA', 'PARCIALMENTE_PAGADA', 'PAGADA', 'VENCIDA', 'ARCHIVADA'));
