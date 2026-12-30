"""Inference on the frozen classroom dataset. Never import training scripts."""
import json
from pathlib import Path
from threading import Lock
import lightgbm as lgb
import numpy as np
import pandas as pd
import torch
from pytorch_tabnet.tab_model import TabNetClassifier

folder = Path(__file__).resolve().parents[1] / "models"
groups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
tree = lgb.Booster(model_file=str(folder / "lightgbm.txt"))
features = tree.feature_name()
scaler = json.loads((folder / "scaler.json").read_text())
torch.set_num_threads(1)
tab = TabNetClassifier(device_name="cpu", verbose=0)
tab.load_model(str(folder / "TabNet_Model.zip"))
lock = Lock()

def prepare(frame):
    # Preserve five category IDs and standardize only the remaining columns.
    numeric = (frame[scaler["numeric"]].to_numpy() - scaler["mean"]) / scaler["scale"]
    return np.column_stack((frame[scaler["categories"]], numeric)).astype("float32")

def scores(frame):
    with lock:
        return (tree.predict(frame[features], num_threads=2),
                tab.predict_proba(prepare(frame))[:, 1])

donors = pd.read_csv(folder / "Synthetic_Donors.csv").drop(columns="Will_Donate_Again")
donors["group"] = donors.Blood_Group.map(dict(enumerate(groups)))
donors["light"], donors["tab"] = scores(donors)
donors = donors.sort_values("light", ascending=False)

def search(q, group, eligible, page):
    mask = donors.Full_Name.str.contains(q, case=False, regex=False) | donors.Donor_ID.str.contains(q, case=False, regex=False)
    if group:
        mask &= donors.group == group
    if eligible:
        mask &= donors.Eligible_To_Donate == 1
    matches = donors[mask]
    rows = matches.iloc[(page-1)*10:page*10]
    result = []
    if len(rows):
        with lock:
            values = tree.predict(rows[features], pred_contrib=True, num_threads=1)
        for (_, row), effects in zip(rows.iterrows(), values):
            item = row[["Full_Name","Donor_ID","group","Contact_Number","Email","Eligible_To_Donate","light","tab"]].to_dict()
            item["baseline"] = float(effects[-1])
            item["effects"] = sorted(zip(features, effects[:-1].tolist()), key=lambda x: -abs(x[1]))
            result.append(item)
    return {"total":len(matches),"rows":result}
