"""Inference on the frozen classroom dataset. Never import training scripts."""
import os
os.environ["OMP_NUM_THREADS"] = "1"
import json
from pathlib import Path
from threading import Lock
import lightgbm as lgb
import numpy as np
import pandas as pd
import torch
from pytorch_tabnet.tab_model import TabNetClassifier

folder = Path(__file__).resolve().parents[1] / "models"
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

if len(features) != 22 or set(features) != set(scaler["categories"] + scaler["numeric"]):
    raise RuntimeError("Inconsistent model input columns")


def predict(profile, model):
    frame = pd.DataFrame([{key: profile[key] for key in features}], columns=features)
    with lock:
        if model == "LightGBM":
            probability = tree.predict(frame, num_threads=1)[0]
        elif model == "TabNet":
            probability = tab.predict_proba(prepare(frame))[0, 1]
        else:
            raise ValueError("Unknown model")
    if not 0 <= probability <= 1:
        raise ValueError("Invalid model output")
    return float(probability)
