"""
ets_drift.py  -  shared helpers for the 2026 concept-drift study (branch drift-fix-2026)
FYP: An Explainable Prediction Model Using Random Forest for KTMB ETS Ridership Surges

Nothing here changes the frozen 2023-2025 evaluation (04_train_model.py, data/processed/model/).
Used by drift_01_diagnose.py ... drift_04_compare.py.

Look-ahead rule: KTMB publishes ridership about PUBLISH_LAG_DAYS days late. A forecast issued on
day f may only use actual ridership up to f - PUBLISH_LAG_DAYS.
"""
from pathlib import Path

import numpy as np
import pandas as pd

from ets_rf import mae, mape, r2

PUBLISH_LAG_DAYS = 45          # main setting; results are also reported for 30 and 60
LAGS = [30, 45, 60]
HORIZONS = [1, 14, 30, 60]     # days between forecast issue date and the forecast day
WINDOW_DAYS = 28               # length of the latest published window used for the level factor
K_CLIP = (0.7, 1.5)
TARGET = "ridership"

BASE = Path(__file__).resolve().parent
DATA = BASE / "data" / "processed" / "ets_district_daily.csv"
HOLD = BASE / "data" / "processed" / "holdout"
MODEL_OUT = BASE / "data" / "processed" / "model"
OUT = BASE / "data" / "processed" / "drift"
MODELS = BASE / "models" / "drift"          # git-ignored (*.npz)

FROZEN_PARAMS = dict(n_trees=100, max_depth=20, min_samples_leaf=1, max_features=0.5, random_state=42)

SCORE_START, SCORE_END = pd.Timestamp("2026-02-01"), pd.Timestamp("2026-10-15")


# --------------------------------------------------------------------------- level factor
def level_factor(hist, days, lag, horizon, m, festive_aware=False, window=WINDOW_DAYS):
    """Recent-level factor for every (district, forecast day) in `days`.

    hist : DataFrame [date, district, actual, ref_pred, is_festive_period] holding, for every
           district-day that could fall in a window, the actual ridership and the reference model's
           prediction for that day (out-of-sample or out-of-bag, never an in-sample fit).
    days : DataFrame [date, district] of forecast days.
    For forecast day d: issue date f = d - horizon; the latest published day is f - lag;
    window = the `window` days ending there.
        k        = sum(actual) / sum(pred) over the window, clipped to K_CLIP
        k_shrunk = 1 + (k - 1) * n / (n + m),   n = actual trips in the window
    Returns a float array aligned with `days` (1.0 where the window is empty)."""
    h = hist.copy()
    if festive_aware:
        h = h[h["is_festive_period"] == 0]
    piv_a = h.pivot_table(index="date", columns="district", values="actual", aggfunc="sum")
    piv_p = h.pivot_table(index="date", columns="district", values="ref_pred", aggfunc="sum")
    full = pd.date_range(min(piv_a.index.min(), days["date"].min() - pd.Timedelta(days=lag + horizon + window)),
                         days["date"].max(), freq="D")
    piv_a = piv_a.reindex(full).fillna(0.0)
    piv_p = piv_p.reindex(full).fillna(0.0)
    # rolling sums over `window` days ending on each date (missing days count as 0 for both)
    ra = piv_a.rolling(window, min_periods=1).sum()
    rp = piv_p.rolling(window, min_periods=1).sum()
    end = days["date"] - pd.Timedelta(days=horizon + lag)      # last published day for this forecast
    key = pd.MultiIndex.from_arrays([end.to_numpy(), days["district"].to_numpy()])
    n = ra.stack().reindex(key).fillna(0.0).to_numpy()
    p = rp.stack().reindex(key).fillna(0.0).to_numpy()
    k = np.where(p > 0, n / np.where(p > 0, p, 1.0), 1.0)
    k = np.clip(k, *K_CLIP)
    return 1.0 + (k - 1.0) * n / (n + m) if m > 0 else k


# --------------------------------------------------------------------------- scoring
def score(df, col, actual=TARGET):
    """Same measures as the frozen evaluation, plus the district-level ones used in the drift study."""
    y, p = df[actual], df[col]
    net = df.groupby("date")[[actual, col]].sum()
    fest = df[df["is_festive_period"] == 1].groupby("date")[[actual, col]].sum()
    dist = df.groupby("district").apply(lambda g: mape(g[actual], g[col]), include_groups=False)
    month = net.groupby(net.index.to_period("M")).sum()
    bias = ((month[col] / month[actual] - 1) * 100)
    return {
        "network_mape": mape(net[actual], net[col]), "network_r2": r2(net[actual], net[col]),
        "festive_network_mape": mape(fest[actual], fest[col]) if len(fest) else np.nan,
        "festive_days": int(len(fest)),
        "row_mae": mae(y, p), "median_district_mape": float(dist.median()),
        "seremban_mape": float(dist.get("Seremban", np.nan)),
        "network_bias_pct": float((net[col].sum() / net[actual].sum() - 1) * 100),
        "monthly_bias_pct": {str(k): round(float(v), 2) for k, v in bias.items()},
    }


def load_holdout():
    """Frozen-model 2026 predictions with the calendar columns needed for scoring."""
    hp = pd.read_csv(HOLD / "holdout_predictions.csv", parse_dates=["date"])
    return hp.rename(columns={"pred": "frozen"})
