"""
drift_04_compare.py  -  Phase 4: score every method on the same days (1 Feb - 15 Oct 2026, every district-day).

Inputs : data/processed/drift/option_a_predictions.csv, option_a_m.json, wf_{orig,B}_l{30,45,60}.csv
Outputs: data/processed/drift/comparison.csv        every method and configuration, all measures
         data/processed/drift/comparison_table.md   the main table (best value per column in bold)
         data/processed/drift/fig_comparison_bias.png
The written findings go in comparison.md (table + text).
"""
import json

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from ets_drift import HORIZONS, LAGS, OUT, PUBLISH_LAG_DAYS, SCORE_END, SCORE_START, TARGET, score

MAIN_H = 30


def main():
    a = pd.read_csv(OUT / "option_a_predictions.csv", parse_dates=["date"])
    m_best = json.loads((OUT / "option_a_m.json").read_text())
    base = a[["date", "district", TARGET, "is_festive_period", "frozen", "naive"]].copy()
    methods = {"1. Frozen model": ("frozen", "frozen", "-", "-", "-"),
               "2. Naive same-weekday average": ("naive", "naive", "-", "-", "-")}
    df = base.copy()
    for tag, mtag, fam, mlabel in (("A", "mc", "3. Option A", f"m = {m_best['standard']:g} (2025)"),
                                   ("A", "m0", "3. Option A", "m = 0"),
                                   ("Af", "mc", "4. Option A festive-aware", f"m = {m_best['festive-aware']:g} (2025)"),
                                   ("Af", "m0", "4. Option A festive-aware", "m = 0")):
        for lag in LAGS:
            for h in HORIZONS:
                col = f"{tag}_{mtag}_h{h}_l{lag}"
                df[col] = a[col]
                methods[f"{fam}, {mlabel}, h = {h}, lag {lag}"] = (col, fam, h, lag, mlabel)
    for feats, fam in (("orig", "5. Walk-forward retrain, 13 features"), ("B", "6. Option B, walk-forward + demand_period")):
        for lag in LAGS:
            w = pd.read_csv(OUT / f"wf_{feats}_l{lag}.csv", parse_dates=["date"])
            assert w["date"].min() == SCORE_START and w["date"].max() == SCORE_END, (feats, lag)
            cols = {"pred": f"wf_{feats}_l{lag}"}
            if feats == "orig":
                cols.update({"pred_level": f"wf7_m0_l{lag}", "pred_level_mc": f"wf7_mc_l{lag}"})
            df = df.merge(w[["date", "district", *cols]].rename(columns=cols), on=["date", "district"], how="left")
            methods[f"{fam}, lag {lag}"] = (f"wf_{feats}_l{lag}", fam, "1-31", lag, "-")
            if feats == "orig":
                methods[f"7. Option A on 5, m = 0, lag {lag}"] = (f"wf7_m0_l{lag}", "7. Option A on 5", "1-31", lag, "m = 0")
                methods[f"7. Option A on 5, m = {m_best['standard']:g} (2025), lag {lag}"] = (
                    f"wf7_mc_l{lag}", "7. Option A on 5", "1-31", lag, f"m = {m_best['standard']:g} (2025)")
    assert df.drop(columns=["naive"]).notna().all().all(), "a method is missing rows"
    assert len(df) == len(base)

    rows = []
    for name, (col, fam, h, lag, mlabel) in methods.items():
        s = score(df, col)
        r = {"method": name, "family": fam, "horizon_days": h, "lag_days": lag, "shrinkage": mlabel,
             **{k: v for k, v in s.items() if k != "monthly_bias_pct"}}
        r.update({f"bias_{k}": v for k, v in s["monthly_bias_pct"].items()})
        rows.append(r)
    comp = pd.DataFrame(rows)
    comp.to_csv(OUT / "comparison.csv", index=False)
    print(f"Scored {len(methods)} configurations on {len(df):,} district-days, "
          f"{df['date'].nunique()} days, {int(comp['festive_days'].iloc[0])} festive days")

    # ---- main table: lag 45 for everything, all horizons for Option A, plus lag 30 / 60 at h = 30
    L45 = PUBLISH_LAG_DAYS
    keep = ["1. Frozen model", "2. Naive same-weekday average",
            f"3. Option A, m = {m_best['standard']:g} (2025), h = {MAIN_H}, lag {L45}"]
    keep += [f"3. Option A, m = 0, h = {h}, lag {L45}" for h in HORIZONS]
    keep += [f"3. Option A, m = 0, h = {MAIN_H}, lag {l}" for l in LAGS if l != L45]
    keep += [f"4. Option A festive-aware, m = {m_best['festive-aware']:g} (2025), h = {MAIN_H}, lag {L45}",
             f"4. Option A festive-aware, m = 0, h = {MAIN_H}, lag {L45}"]
    keep += [f"5. Walk-forward retrain, 13 features, lag {l}" for l in LAGS]
    keep += [f"6. Option B, walk-forward + demand_period, lag {l}" for l in LAGS]
    keep += [f"7. Option A on 5, m = 0, lag {l}" for l in LAGS]
    keep += [f"7. Option A on 5, m = {m_best['standard']:g} (2025), lag {L45}"]
    t = comp.set_index("method").loc[keep]
    bias_cols = [c for c in t.columns if c.startswith("bias_2026-")]
    t["may_oct_bias"] = t[[c for c in bias_cols if c[-2:] in ("05", "06", "07", "08", "09", "10")]].mean(axis=1)
    spec = [("network_mape", "Network MAPE", "min", "{:.2f}%"), ("network_r2", "Network R²", "max", "{:.2f}"),
            ("festive_network_mape", "Festive MAPE", "min", "{:.2f}%"), ("row_mae", "Row MAE", "min", "{:.1f}"),
            ("median_district_mape", "Median district MAPE", "min", "{:.1f}%"),
            ("seremban_mape", "Seremban MAPE", "min", "{:.1f}%"),
            ("network_bias_pct", "Bias Feb-Oct", "abs", "{:+.1f}%"), ("may_oct_bias", "Bias May-Oct", "abs", "{:+.1f}%")]
    hdr = "| Method | " + " | ".join(s[1] for s in spec) + " |"
    md = [hdr, "|" + "---|" * (len(spec) + 1)]
    best = {}
    for c, _, how, _ in spec:
        v = t[c]
        best[c] = v.min() if how == "min" else v.max() if how == "max" else v.abs().min()
    for name, r in t.iterrows():
        cells = []
        for c, _, how, fmt in spec:
            txt = fmt.format(r[c]).replace("-", "−") if "bias" in c else fmt.format(r[c])
            val = abs(r[c]) if how == "abs" else r[c]
            cells.append(f"**{txt}**" if np.isclose(val, best[c]) else txt)
        md.append(f"| {name} | " + " | ".join(cells) + " |")
    (OUT / "comparison_table.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print("\n".join(md))

    # monthly bias table for the four charted methods
    chart = {"1. Frozen model": "#c8102e",
             f"3. Option A, m = 0, h = {MAIN_H}, lag {L45}": "#eb6834",
             f"5. Walk-forward retrain, 13 features, lag {L45}": "#8a8984",
             f"6. Option B, walk-forward + demand_period, lag {L45}": "#0b2a5b"}
    labels = {"1. Frozen model": "1  Frozen model",
              f"3. Option A, m = 0, h = {MAIN_H}, lag {L45}": "3  Option A (h = 30, lag 45, m = 0)",
              f"5. Walk-forward retrain, 13 features, lag {L45}": "5  Walk-forward retrain, 13 features",
              f"6. Option B, walk-forward + demand_period, lag {L45}": "6  Option B, + demand_period"}
    fig, ax = plt.subplots(figsize=(9, 3.8), dpi=200)
    months = [c[5:] for c in bias_cols]
    x = np.arange(len(months))
    w = 0.2
    for i, (name, colr) in enumerate(chart.items()):
        ax.bar(x + (i - 1.5) * w, comp.set_index("method").loc[name, bias_cols].to_numpy(float), width=w,
               color=colr, label=labels[name])
    ax.axhline(0, color="black", lw=0.8)
    ax.set_xticks(x, [pd.Period(m, "M").strftime("%b") for m in months])
    ax.set_ylabel("Network bias (%)\nnegative = under-prediction")
    ax.set_xlabel("Month of 2026 (Oct = 1-15 Oct)")
    ax.legend(frameon=False, fontsize=7.5, ncol=2, loc="lower left", bbox_to_anchor=(0, 1.02))
    ax.grid(axis="y", color="#e6e5e1"); ax.set_axisbelow(True)
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    fig.tight_layout(); fig.savefig(OUT / "fig_comparison_bias.png", facecolor="white"); plt.close(fig)
    print("\nMonthly bias (%):")
    print(comp.set_index("method").loc[list(chart), bias_cols].round(1).to_string())


if __name__ == "__main__":
    main()
