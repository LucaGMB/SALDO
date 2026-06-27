-- Drop the old check constraint if it exists (constraint name may vary)
DO $$
BEGIN
    -- Drop constraint by name if it exists
    IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'debts_status_check'
        AND conrelid = 'debts'::regclass
    ) THEN
        ALTER TABLE debts DROP CONSTRAINT debts_status_check;
    END IF;

    -- Also try common alternative constraint names Hibernate might use
    IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'debts'::regclass
        AND contype = 'c'
        AND pg_get_constraintdef(oid) LIKE '%status%'
        AND conname != 'debts_status_check'
    ) THEN
        -- Drop any status-related check constraint
        EXECUTE (
            SELECT 'ALTER TABLE debts DROP CONSTRAINT ' || conname
            FROM pg_constraint
            WHERE conrelid = 'debts'::regclass
            AND contype = 'c'
            AND pg_get_constraintdef(oid) LIKE '%status%'
            LIMIT 1
        );
    END IF;
END $$;

-- Migrate old BORRADOR records to CREADA
UPDATE debts SET status = 'CREADA' WHERE status = 'BORRADOR';

-- Add new constraint including CREADA and BORRADOR (for safety)
ALTER TABLE debts ADD CONSTRAINT debts_status_check
    CHECK (status IN (
        'CREADA',
        'BORRADOR',
        'PENDIENTE',
        'PENDIENTE_CONFIRMACION',
        'ACTIVA',
        'PARCIALMENTE_PAGADA',
        'PAGADA',
        'VENCIDA',
        'ARCHIVADA'
    ));
