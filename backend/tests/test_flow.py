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
            m.migrate(c)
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


def test_donor_isolation(monkeypatch):
    schema="test_"+uuid.uuid4().hex
    with m.db() as c:
        c.execute("CREATE SCHEMA "+schema)
    try:
        monkeypatch.setenv("PGOPTIONS","-c search_path="+schema)
        client=TestClient(m.app)
        with m.db() as c:
            m.migrate(c)
            m.migrate(c)
            for i in range(3):
                c.execute("INSERT INTO accounts(email,password_hash,role) VALUES (%s,%s,%s)",
                          (f"user{i}@example.org",m.hasher.hash("test-password"),"admin" if i==0 else "organization"))
                if i:
                    c.execute("INSERT INTO organizations VALUES (%s,'Test','Hospital','Approved',1,now())",(i+1,))
        def login(i):
            token=client.post("/api/login",json={"email":f"user{i}@example.org","password":"test-password"}).json()["token"]
            return {"Authorization":"Bearer "+token}
        admin,a,b=map(login,range(3))
        url="/api/donors"
        assert client.get(url).status_code==401
        assert client.get(url,headers=admin).status_code==403
        for _ in range(2):
            assert client.post(url+"/demo",headers=a).status_code==200
        assert client.get(url,headers=a).json()["total"]==8
        assert client.get(url,headers=b).json()["rows"]==[]
        filters={"q":"mira","city":0,"group":0}
        row,=client.post(url+"/search",headers=a,json=filters).json()["rows"]
        assert client.post(url+"/search",headers=b,json=filters).json()["rows"]==[]
        from backend.donors import Profile
        profile={k:row[k] for k in Profile.model_fields}
        profile["name"]="New Demo"
        path=url+"/"+str(row["id"])
        history=path+"/history"
        entry={"donated_on":"2020-01-01","volume_cc":400}
        assert client.get(history,headers=b).status_code==404
        assert client.post(path+"/prediction",headers=b,json={"model":"TabNet"}).status_code==404
        assert client.post(history,headers=b,json=entry).status_code==404
        assert client.put(path,headers=b,json=profile).status_code==404
        assert client.post(url,headers=b,json={**profile,"organization_id":2}).status_code==422
        assert client.put(path,headers=a,json=profile).status_code==200
        assert client.post(history,headers=a,json=entry).status_code==201
        assert client.post(history,headers=a,json=entry).status_code==409
        assert len(client.get(history,headers=a).json())==2
        updated,=client.post(url+"/search",headers=a,json={"q":"New Demo"}).json()["rows"]
        assert updated["Total_Blood_Donated_cc"]==750
        features=(m.root/"models/lightgbm.txt").read_text().splitlines()[7].split("=")[1].split()
        assert len(features)==22 and all(updated[k] is not None for k in features)
        new=client.post(url,headers=b,json=profile).json()["id"]
        assert client.get(f"{url}/{new}/history",headers=a).status_code==404
        assert client.get(url,headers=b).json()["donations"]==0
        # A legacy manual Yes must not override either minimum.
        from psycopg.types.json import Jsonb
        profile.update(Weight_kg=40,Hemoglobin_gdl=10,Eligible_To_Donate=1)
        with m.db() as c:
            c.execute("UPDATE donors SET profile=%s WHERE id=%s",(Jsonb(profile),new))
        result=client.get(url,headers=b).json()
        assert result["eligible"]==0 and len(result["rows"][0]["reasons"])==2
        for weight,hb,expected in [(40,10,0),(44.9,13,0),(50,12.4,0),(45,12.5,1)]:
            profile.update(Weight_kg=weight,Hemoglobin_gdl=hb)
            assert client.put(f"{url}/{new}",headers=b,json=profile).status_code==200
            result=client.get(url,headers=b).json()
            assert result["eligible"]==result["rows"][0]["Eligible_To_Donate"]==expected
    finally:
        with m.db() as c:
            c.execute("DROP SCHEMA "+schema+" CASCADE")
