from pathlib import Path
from getpass import getpass
import psycopg
from argon2 import PasswordHasher

def reset(conn, prompt=getpass):
    rows = conn.execute("SELECT id,email FROM accounts WHERE role='admin'").fetchall()
    if len(rows)!=1:
        raise SystemExit("Expected exactly one administrator. No change made.")
    uid,email=rows[0]
    print("Pulse admin email:",email)
    password=prompt("New Pulse password (12–128 characters): ")
    if not 12<=len(password)<=128 or password!=prompt("Repeat new password: "):
        raise SystemExit("Invalid length or passwords did not match. Run again.")
    if conn.execute("UPDATE accounts SET password_hash=%s WHERE id=%s AND role='admin'",
                    (PasswordHasher().hash(password),uid)).rowcount!=1:
        raise SystemExit("Admin unavailable.")

if __name__=="__main__":
    database=Path(__file__).resolve().parent/'.local/db'
    pid=database/'postmaster.pid'
    if not pid.exists():
        import os
        if not (database/'PG_VERSION').exists():
            raise SystemExit("Database missing. Run bash local.sh first.")
        os.chdir(database.parents[1])
        os.execl("/bin/bash","bash","local.sh","reset-admin")
    lines=pid.read_text().splitlines()
    with psycopg.connect(host=lines[4],port=int(lines[3]),dbname='postgres',user='postgres') as conn:
        if Path(conn.execute("SHOW data_directory").fetchone()[0]).resolve()!=database.resolve():
            raise SystemExit("Unexpected database.")
        reset(conn)
    print("Password updated. Log in to Pulse with the email above.")
