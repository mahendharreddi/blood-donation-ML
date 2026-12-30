"""Single-host deployment. Local development continues to use local.sh."""
import os
import uvicorn
from pydantic import ValidationError
from backend.main import Credentials, app, db, hasher, migrate


def initialize():
    password = os.environ.pop("ADMIN_PASSWORD", "")
    with db() as c:
        # Serialize simultaneous deployments before migrations and initial setup.
        c.execute("SELECT pg_advisory_xact_lock(81863421)")
        migrate(c)
        if c.execute("SELECT 1 FROM accounts WHERE role='admin'").fetchone():
            return
        try:
            admin = Credentials(email=os.getenv("ADMIN_EMAIL", ""), password=password)
        except ValidationError:
            raise SystemExit("Set ADMIN_EMAIL and a 12–128 character ADMIN_PASSWORD for first deployment.") from None
        c.execute("INSERT INTO accounts(email,password_hash,role) VALUES (%s,%s,'admin')",
                  (admin.email.lower(), hasher.hash(admin.password)))


if __name__ == "__main__":
    initialize()
    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", "8000")))
