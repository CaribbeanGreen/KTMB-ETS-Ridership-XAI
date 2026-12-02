"""
drift_03_walkforward.py  -  Phase 3: walk-forward retraining through 2026.

For each month M from Feb to Oct 2026 (issue date = first day of M):
    train : every row (2023 onward) whose date <= first day of M - lag   (published by then)
    model : NumPy Random Forest, frozen settings (100 trees, depth 20, leaf 1, max_features 0.5, seed 42)
    test  : every district-day of month M (to 15 Oct 2026)

  --features orig : the 13 frozen features (method 5, "just retrain monthly")
  --features B    : FEATURES_B = 13 features + demand_period (0 up to 31 Dec 2025, 1 from 1 Jan 2026)
                    (method 6, Option B)

Method 7 (Option A on top of method 5) is computed here too: issue date f = first day of M, so the
level window is the 28 days ending f - lag, i.e. the last 28 days of that month's training data,
compared with the model's out-of-bag predictions. Saved with m = 0 (pred_level) and with the
2025-chosen m from Option A (pred_level_mc).

  --shap-month 2026-06 : also run TreeSHAP for that month (additivity + demand_period contribution)

Output: data/processed/drift/wf_{features}_l{lag}.csv  and  wf_{features}_l{lag}.json (cutoffs, fit times)
"""
import argparse
import json
import time

import numpy as np
import pandas as pd

from ets_drift import DATA, FROZEN_PARAMS, MODELS, OUT, PUBLISH_LAG_DAYS, TARGET, level_factor
from ets_features import FEATURES, FEATURES_B, LABELS, add_demand_period, load_dataset
from ets_rf import RandomForest
from ets_treeshap import forest_shap

MONTHS = pd.period_range("2026-02", "2026-10", freq="M")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--features", choices=["orig", "B"], default="orig")
    ap.add_argument("--lag", type=int, default=PUBLISH_LAG_DAYS)
    ap.add_argument("--months", nargs="*", help="subset, e.g. 2026-02 (default Feb-Oct)")
    ap.add_argument("--shap-month", default=None)
    args = ap.parse_args()
    feats = FEATURES if args.features == "orig" else FEATURES_B
    m_shrink = json.loads((OUT / "option_a_m.json").read_text())["standard"]

    df = load_dataset(DATA)
    df = add_demand_period(df)
    last = df["date"].max()
    months = [pd.Period(m, "M") for m in args.months] if args.months else list(MONTHS)
    preds, info = [], []
    for M in months:
        first = M.start_time.normalize()
        cutoff = first - pd.Timedelta(days=args.lag)
        tr = df[df["date"] <= cutoff]
        te = df[(df["date"] >= first) & (df["date"] <= min(M.end_time.normalize(), last))].copy()
        t0 = time.time()
        rf = RandomForest(**FROZEN_PARAMS).fit(tr[feats].to_numpy(float), tr[TARGET].to_numpy(float), feats)
        secs = time.time() - t0
        te["pred"] = rf.predict(te[feats].to_numpy(float))
        # method 7: level factor from the last 28 training days (OOB) as published at issue date
        hist = tr[["date", "district", TARGET, "is_festive_period"]].rename(columns={TARGET: "actual"})
        hist = hist.assign(ref_pred=rf.oob_prediction_)
        hist = hist[hist["ref_pred"].notna()]
        # every day of M is forecast on the issue date `first`, so the window ends at first - lag
        # (= the training cutoff): pass the issue date as the day with horizon 0
        issue = pd.DataFrame({"date": first, "district": te["district"].to_numpy()})
        kc = level_factor(hist, issue, args.lag, 0, m_shrink)      # m chosen on 2025
        k = level_factor(hist, issue, args.lag, 0, 0.0)            # m = 0, no shrinkage
        te["k_level"] = k
        te["pred_level"] = te["pred"] * k
        te["pred_level_mc"] = te["pred"] * kc
        te["month_trained"] = str(M)
        preds.append(te[["date", "district", TARGET, "is_festive_period", "pred", "k_level", "pred_level",
                         "pred_level_mc", "month_trained"]])
        n26 = int((tr["date"] >= "2026-01-01").sum())
        info.append({"month": str(M), "train_cutoff": str(cutoff.date()), "train_rows": len(tr),
                     "train_rows_2026": n26, "test_rows": len(te), "fit_seconds": round(secs, 1),
                     "oob_r2": rf.oob_r2_})
        print(f"{args.features} lag {args.lag} {M}: cutoff {cutoff.date()}, {len(tr):,} rows "
              f"({n26:,} from 2026), fit {secs:.0f}s, mean k {np.mean(k):.3f}", flush=True)

        if args.shap_month == str(M):
            t1 = time.time()
            Xs = te[feats].to_numpy(float)
            phi, base = forest_shap(rf, Xs)
            gap = np.abs(base + phi.sum(axis=1) - te["pred"].to_numpy()).max()
            gap7 = np.abs(base + phi.sum(axis=1) + te["pred"].to_numpy() * (k - 1) - te["pred_level"].to_numpy()).max()
            mean_abs = pd.Series(np.abs(phi).mean(axis=0), index=feats).sort_values(ascending=False)
            shap_info = {"month": str(M), "rows": len(te), "seconds": round(time.time() - t1, 1),
                         "base_value": base, "additivity_max_error": float(gap),
                         "additivity_with_level_bar_max_error": float(gap7),
                         "mean_abs_shap": {f: float(v) for f, v in mean_abs.items()}}
            if "demand_period" in feats:
                j = feats.index("demand_period")
                shap_info["demand_period_mean"] = float(phi[:, j].mean())
                shap_info["demand_period_by_district"] = {
                    d: float(v) for d, v in pd.Series(phi[:, j]).groupby(te["district"].to_numpy()).mean().items()}
                shap_info["demand_period_share_of_pred"] = float(phi[:, j].sum() / te["pred"].sum())
            (OUT / f"wf_{args.features}_l{args.lag}_shap_{M}.json").write_text(json.dumps(shap_info, indent=2))
            print(f"  TreeSHAP {len(te)} rows in {shap_info['seconds']:.0f}s, additivity max error {gap:.1e}; "
                  + ", ".join(f"{LABELS.get(f, f)} {v:.1f}" for f, v in mean_abs.head(6).items()), flush=True)
        if M == months[-1]:
            rf.save(MODELS / f"wf_{args.features}_l{args.lag}_{M}.npz")

    tag = f"wf_{args.features}_l{args.lag}"
    pd.concat(preds).to_csv(OUT / f"{tag}.csv", index=False)
    (OUT / f"{tag}.json").write_text(json.dumps({"features": feats, "lag": args.lag, "m_shrink": m_shrink,
                                                 "months": info}, indent=2))
    print(f"Saved {OUT / (tag + '.csv')}; total fit time {sum(i['fit_seconds'] for i in info) / 60:.1f} min")


if __name__ == "__main__":
    main()
