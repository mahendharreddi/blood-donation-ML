import os
os.environ["OMP_NUM_THREADS"] = "1"
"""Exercise the real authenticated route with ten independently scored test donors."""
from datetime import date
from pathlib import Path
import uuid
import numpy as np
import pandas as pd
import lightgbm as lgb
from pytorch_tabnet.tab_model import TabNetClassifier
from fastapi.testclient import TestClient
from backend import main as m
from backend.donors import Profile

here = Path(__file__).parent


def month_start(offset):
    today = date.today()
    year, month = divmod(today.year * 12 + today.month - 1 - offset, 12)
    return date(year, month + 1, 1).isoformat()


def test_api_probabilities(monkeypatch):
    x = pd.read_csv(here / "prediction_rows.csv")
    assert len(x) == 10
    tree = lgb.Booster(model_file=str(m.root/"models/lightgbm.txt"))
    assert tree.feature_name() == list(x.columns)
    tab = TabNetClassifier(device_name="cpu")
    tab.load_model(str(m.root/"models/TabNet_Model.zip"))
    # Independent input matrix exported using the supplied fitted sklearn scaler.
    matrix = np.loadtxt(here/"tabnet_inputs.csv", delimiter=",", dtype=np.float32)
    expected = {"LightGBM": tree.predict(x, num_threads=1),
                "TabNet": tab.predict_proba(matrix)[:, 1]}
    schema = "test_" + uuid.uuid4().hex
    with m.db() as c:
        c.execute("CREATE SCHEMA " + schema)
    try:
        monkeypatch.setenv("PGOPTIONS", "-c search_path=" + schema)
        with m.db() as c:
            m.migrate(c)
            c.execute("INSERT INTO accounts(email,password_hash,role) VALUES ('test@example.org',%s,'organization')",
                      (m.hasher.hash("testing-demo-123"),))
            c.execute("INSERT INTO organizations VALUES (1,'Test','Hospital','Approved',1,now())")
        with TestClient(m.app) as client:
            token = client.post("/api/login", json={"email":"test@example.org","password":"testing-demo-123"}).json()["token"]
            client.headers.update({"Authorization":"Bearer "+token})
            overall = client.get("/api/donors/analytics/importance").json()
            assert overall["sample_size"] == 5000
            assert sorted(f["feature"] for f in overall["features"]) == sorted(x.columns)
            shap = tree.predict(x, pred_contrib=True, num_threads=1)
            actual = {name: [] for name in expected}
            for r in x.to_dict("records"):
                profile = {k:v for k,v in r.items() if k in Profile.model_fields}
                profile.update(name="Synthetic sample", phone="000000", birth_date=month_start(12*r["Age"]))
                uid = client.post("/api/donors",json=profile).json()["id"]
                path = f"/api/donors/{uid}"
                assert client.post(path+"/prediction",json={"model":"LightGBM"}).status_code == 422
                offsets = np.linspace(r["Months_Since_Last_Donation"],r["Months_Since_First_Donation"],
                                      r["Total_Past_Donations"],dtype=int)
                for offset in offsets:
                    entry = {"volume_cc":350, "donated_on":month_start(int(offset))}
                    assert client.post(path+"/history",json=entry).status_code == 201
                saved = client.get("/api/donors").json()["rows"][0]
                assert all(saved[k] == v for k,v in r.items())
                for model in expected:
                    response = client.post(path+"/prediction",json={"model":model})
                    assert response.status_code == 200 and response.json()["model"] == model
                    actual[model].append(response.json()["return_probability"])
                simple = client.post(path+"/prediction", json={}).json()
                assert "model" not in simple
                if r["Eligible_To_Donate"]:
                    assert simple["return_probability"] == actual["LightGBM"][-1]
                    exp = simple["explanation"]
                    by_key = {item["feature"]:item["effect"] for item in exp["contributions"]}
                    np.testing.assert_allclose([by_key[k] for k in x.columns]+[exp["baseline"]],
                                               shap[len(actual["LightGBM"])-1],atol=1e-10)
                    assert bool(simple["factors"]) == (simple["return_probability"] < .5)
                    assert all(f["effect"] < 0 for f in simple["factors"])
                else:
                    assert simple["status"] == "review" and "return_probability" not in simple
            for name, values in expected.items():
                print(name, "max absolute error", np.max(abs(values-actual[name])))
                np.testing.assert_allclose(actual[name],values,atol=1e-6,rtol=0)
    finally:
        with m.db() as c:
            c.execute("DROP SCHEMA "+schema+" CASCADE")
