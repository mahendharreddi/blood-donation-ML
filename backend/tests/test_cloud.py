from uuid import uuid4
from backend.cloud import initialize
from backend.main import db, hasher


def test_cloud_bootstrap(monkeypatch):
    schema = "test_" + uuid4().hex
    with db() as c:
        c.execute("CREATE SCHEMA " + schema)
    try:
        monkeypatch.setenv("PGOPTIONS", "-c search_path=" + schema)
        password = uuid4().hex
        monkeypatch.setenv("ADMIN_EMAIL", "team@example.org")
        monkeypatch.setenv("ADMIN_PASSWORD", password)
        initialize()
        initialize()
        with db() as c:
            rows = c.execute("SELECT email,password_hash FROM accounts WHERE role='admin'").fetchall()
            assert len(rows)==1 and rows[0]["email"]=="team@example.org"
            assert hasher.verify(rows[0]["password_hash"], password)
    finally:
        with db() as c:
            c.execute("DROP SCHEMA " + schema + " CASCADE")
