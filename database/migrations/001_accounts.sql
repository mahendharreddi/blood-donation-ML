CREATE TABLE IF NOT EXISTS accounts (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 email text UNIQUE NOT NULL CHECK(email=lower(email)),
 password_hash text NOT NULL,
 role text NOT NULL CHECK(role IN ('admin','organization')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS organizations (
 id bigint PRIMARY KEY REFERENCES accounts(id),
 name text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('Hospital','Blood Bank')),
 status text NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending','Approved','Rejected')),
 reviewed_by bigint REFERENCES accounts(id),
 reviewed_at timestamptz,
 CHECK ((status='Pending' AND reviewed_by IS NULL AND reviewed_at IS NULL)
 OR (status<>'Pending' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL))
);
