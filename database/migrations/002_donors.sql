CREATE TABLE IF NOT EXISTS donors (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organization_id bigint NOT NULL REFERENCES organizations(id),
    profile jsonb NOT NULL,
    demo_key integer,
    UNIQUE (organization_id,id),
    UNIQUE (organization_id,demo_key)
);
CREATE TABLE IF NOT EXISTS donations (
    organization_id bigint NOT NULL,
    donor_id bigint NOT NULL,
    donated_on date NOT NULL,
    volume_cc integer NOT NULL CHECK (volume_cc > 0),
    PRIMARY KEY (organization_id,donor_id,donated_on),
    FOREIGN KEY (organization_id,donor_id) REFERENCES donors(organization_id,id)
);
