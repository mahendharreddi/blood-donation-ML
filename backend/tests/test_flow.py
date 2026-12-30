from backend import main as m
from fastapi.testclient import TestClient
import os, uuid

def test_flow(monkeypatch):
    schema="test_"+uuid.uuid4().hex
    with m.db() as c:
        c.execute("CREATE SCHEMA "+schema)
    try:
        monkeypatch.setenv("PGOPTIONS","-c search_path="+schema)
        with m.db() as c:
            c.execute((m.root/"database/migrations/001_accounts.sql").read_text())
            c.execute("INSERT INTO accounts(email,password_hash,role) VALUES ('root@example.org',%s,'admin')",(m.hasher.hash("example-password"),))
        client=TestClient(m.app)
        def login(email,password="example-password"):
            return client.post("/api/login",json=dict(email=email,password=password))
        def auth(email):
            return {"Authorization":"Bearer "+login(email).json()["token"]}
        url="/api/organizations"
        assert client.get(url).status_code==401
        admin=auth("root@example.org")
        for kind,status in [("Hospital","Approved"),("Blood Bank","Rejected")]:
            email=status.lower()+"@example.org"
            form=dict(email=email,password="example-password",name="Test Org",kind=kind)
            assert client.post("/api/register",json={**form,"role":"admin"}).status_code==422
            assert client.post("/api/register",json=form).json()=={"status":"Pending"}
            assert client.post("/api/register",json=form).status_code==409
            assert login(email,"incorrect-password").status_code==401
            assert login(email).json()=={"detail":"Pending"}
            row=client.get(url,headers=admin).json()[0]
            assert "password_hash" not in row
            path=f"{url}/{row['id']}/{status}"
            assert client.post(path,headers=admin).status_code==200
            assert client.post(path,headers=admin).status_code==409
            if status=="Approved":
                org=auth(email)
                assert client.get("/api/me",headers=org).json()["status"]=="Approved"
                assert client.get(url,headers=org).status_code==403
                assert client.post(path,headers=org).status_code==403
            else:
                assert login(email).json()=={"detail":"Rejected"}
    finally:
        with m.db() as c:
            c.execute("DROP SCHEMA "+schema+" CASCADE")
