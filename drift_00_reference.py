"""
drift_00_reference.py  -  reference predictions for Option A (exact frozen model only).

The level factor compares actual ridership with the FROZEN model's prediction over a recent window.
Only exact frozen, out-of-sample predictions are used, read from the saved files:

  2025 (to choose m): data/processed/model/test_predictions.csv     model trained to 25 May 2025
  2026 (scored)     : data/processed/holdout/holdout_predictions.csv model trained on 2023-2025

Why not refit and use out-of-bag predictions for earlier windows: the saved rf_final.npz was trained
on an earlier build of the dataset (update_log.txt: 02_build_dataset.py rebuilt the data, then
06_prepare_dashboard.py --reuse reused the old model). A refit on today's data differs from the frozen
model on every row (mean 8 trips, max 195), so it is not the frozen model. Days inside a model's own
training period are therefore simply not used in any window (they contribute 0 to both sums).

This script also copies the exact frozen model (found in FYP_Data/models/rf_final.npz, checked to
reproduce holdout_predictions.csv to < 1e-9 trips) to models/drift/rf_final_frozen.npz for the
additivity check.

Output: data/processed/drift/ref_predictions.csv
        columns: date, district, actual, is_festive_period, model (rf_model|rf_final), ref_pred
"""
import shutil
import sys
from pathlib import Path

import numpy as np
import pandas as pd

from ets_drift import DATA, HOLD, MODEL_OUT, MODELS, OUT, TARGET
from ets_features import FEATURES, load_dataset
from ets_rf import RandomForest

FROZEN_SRC = Path.home() / "Desktop" / "FYP SOURCES" / "FYP_Data" / "models" / "rf_final.npz"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    MODELS.mkdir(parents=True, exist_ok=True)
    tp = pd.read_csv(MODEL_OUT / "test_predictions.csv", parse_dates=["date"])
    hp = pd.read_csv(HOLD / "holdout_predictions.csv", parse_dates=["date"])
    cols = ["date", "district", TARGET, "is_festive_period", "pred"]
    ref = pd.concat([tp[cols].assign(model="rf_model"), hp[cols].assign(model="rf_final")])
    ref = ref.rename(columns={TARGET: "actual", "pred": "ref_pred"})
    ref.to_csv(OUT / "ref_predictions.csv", index=False)
    print(f"Saved {OUT / 'ref_predictions.csv'}: {len(tp):,} rows 2025 test + {len(hp):,} rows 2026")

    dst = MODELS / "rf_final_frozen.npz"
    src = FROZEN_SRC if FROZEN_SRC.exists() else dst
    if not src.exists():
        sys.exit("Frozen rf_final.npz not found; the additivity check needs it.")
    rf = RandomForest.load(src)
    df = load_dataset(DATA)
    x = hp[["date", "district"]].merge(df, on=["date", "district"], how="left")
    gap = np.abs(rf.predict(x[FEATURES].to_numpy(float)) - hp["pred"].to_numpy()).max()
    print(f"{src} reproduces holdout_predictions.csv: max |diff| = {gap:.1e} trips")
    if gap > 1e-6:
        sys.exit("Not the frozen model - stopping.")
    if src != dst:
        shutil.copy2(src, dst)
        print(f"Copied to {dst}")


if __name__ == "__main__":
    main()
