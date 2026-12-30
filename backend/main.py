import os, time, getpass
from pathlib import Path
from typing import Literal
import jwt, psycopg
from psycopg.rows import dict_row
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import FastAPI, Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, EmailStr, Field, StringConstraints, ConfigDict
from typing import Annotated

root = Path(__file__).resolve().parents[1]
app = FastAPI()
key = os.environ["JWT_SECRET"]
if len(key) < 32:
    raise RuntimeError("Use a random JWT secret of at least 32 characters")
hasher = PasswordHasher()
dummy = hasher.hash(os.urandom(32))

def db():
    return psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row)

class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailStr
    password: str = Field(min_length=12, max_length=128)

class Registration(Credentials):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=150)]
    kind: Literal["Hospital", "Blood Bank"]

@app.post("/api/register", status_code=201)
def register(data: Registration):
    hashed = hasher.hash(data.password)
    with db() as c:
        row = c.execute("""INSERT INTO accounts(email,password_hash,role)
            VALUES (%s,%s,'organization') ON CONFLICT DO NOTHING RETURNING id""",
            (data.email.lower(), hashed)).fetchone()
        if not row:
            raise HTTPException(409, "Email already registered.")
        return c.execute("INSERT INTO organizations(id,name,kind) VALUES (%s,%s,%s) RETURNING status",
                         (row["id"],data.name,data.kind)).fetchone()

profile = """SELECT a.id,email,role,name,kind,status FROM accounts a
             LEFT JOIN organizations o ON a.id=o.id """

@app.post("/api/login")
def login(data: Credentials):
    with db() as c:
        row = c.execute("""SELECT a.id,role,password_hash,status FROM accounts a
            LEFT JOIN organizations o ON a.id=o.id WHERE email=%s""",(data.email.lower(),)).fetchone()
    try:
        hasher.verify(row["password_hash"] if row else dummy, data.password)
    except VerifyMismatchError:
        raise HTTPException(401,"Invalid email or password.")
    if not row:
        raise HTTPException(401,"Invalid email or password.")
    if row["role"] != "admin" and row["status"] != "Approved":
        raise HTTPException(403,row["status"] or "Access denied")
    return {"token":jwt.encode({"sub":str(row["id"]), "role":row["role"],
                                "exp":int(time.time())+1800},key,algorithm="HS256")}

@app.get("/api/me")
def current(auth: HTTPAuthorizationCredentials=Depends(HTTPBearer())):
    try:
        claims = jwt.decode(auth.credentials,key,algorithms=["HS256"],options={"require":["exp","sub","role"]})
        uid = int(claims["sub"])
    except (jwt.InvalidTokenError,ValueError):
        raise HTTPException(401,"Session invalid or expired.")
    with db() as c:
        row = c.execute(profile+"WHERE a.id=%s",(uid,)).fetchone()
    if not row or row["role"] != claims["role"] or (row["role"]!="admin" and row["status"]!="Approved"):
        raise HTTPException(403,"Access denied.")
    return row

def admin(user=Depends(current)):
    if user["role"]!="admin":
        raise HTTPException(403,"Administrator required.")
    return user

@app.get("/api/organizations")
def organizations(user=Depends(admin)):
    with db() as c:
        return c.execute(profile+"WHERE role='organization' ORDER BY (status='Pending') DESC,a.id DESC").fetchall()

@app.post("/api/organizations/{uid}/{decision}")
def review(uid:int,decision:Literal["Approved","Rejected"],user=Depends(admin)):
    with db() as c:
        row = c.execute("""UPDATE organizations SET status=%s, reviewed_by=%s, reviewed_at=now()
            WHERE id=%s AND status='Pending' RETURNING status""",(decision,user["id"],uid)).fetchone()
        if not row:
            raise HTTPException(409,"Application unavailable or already reviewed.")
        return row

@app.get("/api/donors")
def donor_search(q: str = "", group: str = "", eligible: bool = True,
                 page: int = 1, user=Depends(current)):
    if user["role"] != "organization":
        raise HTTPException(403, "Approved organization required.")
    if not 1 <= page <= 2500 or len(q)>150:
        raise HTTPException(422, "Invalid search.")
    from backend.predictions import search
    return search(q.strip(), group, eligible, page)

app.mount("/",StaticFiles(directory=root/"frontend/dist",html=True,check_dir=False))
if __name__=="__main__":
    with db() as c:
        c.execute((root/"database/migrations/001_accounts.sql").read_text())
        if not c.execute("SELECT id FROM accounts WHERE role='admin'").fetchone():
            data=Credentials(email=input("Admin email: "),password=getpass.getpass("Admin password (12–128 characters): "))
            c.execute("INSERT INTO accounts(email,password_hash,role) VALUES (%s,%s,'admin')",
                      (data.email.lower(),hasher.hash(data.password)))
