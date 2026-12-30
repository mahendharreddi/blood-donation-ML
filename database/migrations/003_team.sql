-- Concurrent sign-ins share one administrator per database.
CREATE UNIQUE INDEX IF NOT EXISTS pulse_one_admin ON accounts(role) WHERE role='admin';
