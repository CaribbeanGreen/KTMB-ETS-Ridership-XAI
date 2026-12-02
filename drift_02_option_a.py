"""
drift_02_option_a.py  -  Phase 2, Option A: recent-level adjustment of the frozen model (no retraining).

For district i and forecast day d, issued on f = d - h:
    window   = the WINDOW_DAYS days ending f - lag   (latest published ridership)
    k        = sum(actual) / sum(pred) over the window, clipped to [0.7, 1.5]
    k_shrunk = 1 + (k - 1) * n / (n + m),  n = actual trips in the window
    adjusted = pred * k_shrunk ;  extra waterfall bar "Recent demand level" = pred * (k_shrunk - 1)
Window predictions are the exact frozen out-of-sample predictions
(only days after the model's training data; see drift_00_reference.py).

m is chosen on 2025 ONLY: the same procedure on the 2025 test period (26 May - 31 Dec 2025) with the
04_train_model.py model (trained to 25 May 2025), main setting h = 30, lag = 45, lowest row MAE.
The festive-aware variant (window uses non-festive days only) gets its own m, chosen the same way.

Outputs: data/processed/drift/option_a_calibration_2025.csv
         data/processed/drift/option_a_predictions.csv   (2026, every config, plus k for the main one)
         data/processed/drift/option_a_checks.md         (m choice + additivity check)
"""
import json

import numpy as np
import pandas as pd

from ets_drift import (HOLD, HORIZONS, LAGS, MODELS, OUT, PUBLISH_LAG_DAYS, SCORE_START, TARGET,
                       level_factor, load_holdout, score)
from ets_features import FEATURES, load_dataset
from ets_drift import DATA
from ets_rf import RandomForest, mae

M_GRID = [0, 250, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 128000]
MAIN_H = 30


def calibrate(ref):
    hist = ref[ref["model"] == "rf_model"].copy()        # 2025 test period, out-of-sample only
    days = hist.reset_index(drop=True)
    rows = []
    for fest in (False, True):
        for m in M_GRID:
            k = level_factor(hist, days, PUBLISH_LAG_DAYS, MAIN_H, m, festive_aware=fest)
            d = days.assign(adj=days["ref_pred"] * k)
            s = score(d.rename(columns={"actual": TARGET}), "adj")
            rows.append({"variant": "festive-aware" if fest else "standard", "m": m,
                         "row_mae": s["row_mae"], "network_mape": s["network_mape"],
                         "median_district_mape": s["median_district_mape"], "mean_k": float(np.mean(k))})
        s0 = score(days.rename(columns={"actual": TARGET}), "ref_pred")
        rows.append({"variant": "festive-aware" if fest else "standard", "m": np.inf,
                     "row_mae": s0["row_mae"], "network_mape": s0["network_mape"],
                     "median_district_mape": s0["median_district_mape"], "mean_k": 1.0})
    cal = pd.DataFrame(rows)
    cal.to_csv(OUT / "option_a_calibration_2025.csv", index=False)
    best = {v: float(g.loc[g["row_mae"].idxmin(), "m"]) for v, g in cal.groupby("variant")}
    return cal, best


def main():
    ref = pd.read_csv(OUT / "ref_predictions.csv", parse_dates=["date"])
    cal, best = calibrate(ref)
    print("m chosen on 2025 (h=30, lag=45, lowest row MAE):", best)
    print(cal.round(2).to_string(index=False))

    hist = ref[ref["model"] == "rf_final"].copy()
    hp = load_holdout()
    days = hp[hp["date"] >= SCORE_START].reset_index(drop=True)
    cols = {}
    # two shrinkage settings per variant: m chosen on 2025 ("mc") and no shrinkage, m = 0 ("m0",
    # the plain formula, not tuned on anything). Neither is chosen on 2026.
    for fest, tag in ((False, "A"), (True, "Af")):
        for mtag, m in (("mc", best["festive-aware" if fest else "standard"]), ("m0", 0.0)):
            for lag in LAGS:
                for h in HORIZONS:
                    k = level_factor(hist, days, lag, h, m, festive_aware=fest)
                    cols[f"{tag}_{mtag}_h{h}_l{lag}"] = days["frozen"].to_numpy() * k
                    if lag == PUBLISH_LAG_DAYS and h == MAIN_H:
                        cols[f"k_{tag}_{mtag}_h{h}_l{lag}"] = k
    out = pd.concat([days, pd.DataFrame(cols)], axis=1)
    out.to_csv(OUT / "option_a_predictions.csv", index=False)

    # ---- additivity: base + TreeSHAP contributions + "Recent demand level" = adjusted prediction
    # exact frozen model (drift_00_reference.py) and its cached TreeSHAP values, matched by feature vector
    rf = RandomForest.load(MODELS / "rf_final_frozen.npz")
    z = np.load(HOLD / "shap_holdout.npz", allow_pickle=False)
    cache = {x.tobytes(): p for x, p in zip(z["X"], z["phi"])}
    df = load_dataset(DATA)
    X = days[["date", "district"]].merge(df, on=["date", "district"], how="left")[FEATURES].to_numpy(float)
    found = np.array([x.tobytes() in cache for x in X])
    phi = np.stack([cache[x.tobytes()] for x in X[found]])
    base = float(np.mean([t.value[0] for t in rf.trees]))
    pred = days["frozen"].to_numpy()[found]
    k = out[f"k_A_m0_h{MAIN_H}_l{PUBLISH_LAG_DAYS}"].to_numpy()[found]
    level_bar = pred * (k - 1)
    total = base + phi.sum(axis=1) + level_bar
    gap_model = np.abs(rf.predict(X) - days["frozen"].to_numpy()).max()
    gap_shap = np.abs(base + phi.sum(axis=1) - pred).max()
    gap_adj = np.abs(total - out[f"A_m0_h{MAIN_H}_l{PUBLISH_LAG_DAYS}"].to_numpy()[found]).max()
    same_x = f"{found.sum():,} of {len(found):,} scored rows found in the cache"

    L = ["# Option A checks", "",
         "## m chosen on the 2025 test period only (h = 30, lag = 45)", "",
         "| Variant | m | Row MAE 2025 | Network MAPE 2025 | Median district MAPE 2025 | mean k |",
         "|---|---|---|---|---|---|"]
    for _, r in cal.iterrows():
        mark = " **(chosen)**" if r["m"] == best[r["variant"]] else ""
        m_txt = "no adjustment" if np.isinf(r["m"]) else f"{r['m']:,.0f}"
        L.append(f"| {r['variant']} | {m_txt}{mark} | {r['row_mae']:.2f} | {r['network_mape']:.2f}% | "
                 f"{r['median_district_mape']:.1f}% | {r['mean_k']:.3f} |")
    L += ["", "## Additivity (2026, h = 30, lag = 45, m = 0 so the extra bar is not zero)", "",
          f"- frozen model file reproduces holdout_predictions.csv: max error {gap_model:.1e} trips",
          f"- cached TreeSHAP values: {same_x}",
          f"- base + TreeSHAP = frozen prediction, max error: {gap_shap:.1e} trips",
          f"- base + TreeSHAP + 'Recent demand level' = adjusted prediction, max error: {gap_adj:.1e} trips "
          f"({found.sum():,} rows, m = 0)",
          f"- 'Recent demand level' bar: median {np.median(level_bar):+.1f}, "
          f"range {level_bar.min():+.1f} to {level_bar.max():+.1f} trips",
          f"- k_shrunk: median {np.median(k):.3f}, range {k.min():.3f} to {k.max():.3f}"]
    (OUT / "option_a_checks.md").write_text("\n".join(L) + "\n", encoding="utf-8")
    (OUT / "option_a_m.json").write_text(json.dumps(best, indent=2))
    print("\n".join(L))


if __name__ == "__main__":
    main()
