"""
drift_01_diagnose.py  -  Phase 1 of the 2026 drift study: diagnose, no model changes.

Inputs : data/processed/holdout/holdout_predictions.csv (frozen model on 2026)
         data/processed/ets_district_daily.csv, data/raw/ridership/ets_2025/2026.parquet
Outputs: data/processed/drift/phase1_diagnosis.md
         data/processed/drift/phase1_district_bias.csv
         data/processed/drift/fig_phase1_bias.png
"""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from ets_drift import BASE, DATA, OUT, TARGET, load_holdout, score
from ets_rf import mae, mape, r2


def pct(a, b):
    return (a / b - 1) * 100


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    hp = load_holdout()
    ds = pd.read_csv(DATA, parse_dates=["date"])
    hp["month"] = hp["date"].dt.to_period("M")

    # ---- bias: network and per district, by month
    net_m = hp.groupby("month")[[TARGET, "frozen"]].sum()
    net_bias = pct(net_m["frozen"], net_m[TARGET])
    dm = hp.groupby(["district", "month"])[[TARGET, "frozen"]].sum()
    dist_bias = pct(dm["frozen"], dm[TARGET]).unstack().round(1)
    dist_tot = hp.groupby("district")[[TARGET, "frozen"]].sum()
    dist_bias["Jan-Oct"] = pct(dist_tot["frozen"], dist_tot[TARGET]).round(1)
    dist_bias["trips/day"] = (dist_tot[TARGET] / hp.groupby("district")["date"].nunique()).round(0)
    dist_bias = dist_bias.sort_values("Jan-Oct")
    dist_bias.columns = [str(c) for c in dist_bias.columns]
    dist_bias.to_csv(OUT / "phase1_district_bias.csv")

    # ---- oracle: one perfect level factor per district (and per district-month), NOT usable
    base = score(hp, "frozen")
    k_d = (dist_tot[TARGET] / dist_tot["frozen"]).rename("k")
    hp["oracle_d"] = hp["frozen"] * hp["district"].map(k_d)
    k_dm = (dm[TARGET] / dm["frozen"]).rename("k_dm")
    hp = hp.join(k_dm, on=["district", "month"])
    hp["oracle_dm"] = hp["frozen"] * hp["k_dm"]
    k_net = hp[TARGET].sum() / hp["frozen"].sum()
    hp["oracle_net"] = hp["frozen"] * k_net
    orc = {c: score(hp, c) for c in ["oracle_net", "oracle_d", "oracle_dm"]}

    # ---- Seremban
    s = ds[ds["district"] == "Seremban"].copy()
    s["month"] = s["date"].dt.to_period("M")
    s_m = s[s["date"] >= "2025-01-01"].groupby("month").agg(
        ridership=(TARGET, "mean"), n_destinations=("n_destinations", "mean"),
        days_since_service_start=("days_since_service_start", "mean")).round(1)
    raw = pd.concat([pd.read_parquet(BASE / "data" / "raw" / "ridership" / f"ets_{y}.parquet") for y in (2025, 2026)])
    raw["date"] = pd.to_datetime(raw["date"])
    sr = raw[(raw["origin"] == "Seremban") & (raw["date"] <= "2026-10-15")]
    days25 = sr.loc[sr["date"].dt.year == 2025, "date"].nunique()
    days26 = sr.loc[sr["date"].dt.year == 2026, "date"].nunique()
    dest = pd.DataFrame({
        "2025 trips/day": sr[sr["date"].dt.year == 2025].groupby("destination")[TARGET].sum() / days25,
        "2026 trips/day": sr[sr["date"].dt.year == 2026].groupby("destination")[TARGET].sum() / days26,
    }).fillna(0).round(1).sort_values("2026 trips/day", ascending=False).head(10)
    # bias without Seremban
    no_s = hp[hp["district"] != "Seremban"]
    bias_no_s = pct(no_s.groupby("month")["frozen"].sum(), no_s.groupby("month")[TARGET].sum())
    s_share_gap = ((hp.loc[hp["district"] == "Seremban", TARGET] - hp.loc[hp["district"] == "Seremban", "frozen"]).sum()
                   / (hp[TARGET] - hp["frozen"]).sum() * 100)
    # 2026 level vs best study year, network
    yr = ds.groupby(ds["date"].dt.year)[TARGET].sum() / ds.groupby(ds["date"].dt.year)["date"].nunique()

    # ---- chart
    fig, ax = plt.subplots(figsize=(8, 3.4), dpi=200)
    labels = [p.strftime("%b") for p in net_bias.index]
    x = np.arange(len(labels))
    ax.bar(x - 0.2, net_bias.values, width=0.4, color="#c8102e", label="All 21 districts")
    ax.bar(x + 0.2, bias_no_s.values, width=0.4, color="#0b2a5b", label="Without Seremban")
    for i, v in enumerate(net_bias.values):
        ax.text(i - 0.2, v - 0.4 if v < 0 else v + 0.3, f"{v:+.1f}", ha="center",
                va="top" if v < 0 else "bottom", fontsize=7)
    ax.axhline(0, color="black", lw=0.8)
    ax.set_xticks(x, labels)
    ax.set_ylabel("Network bias (%)\nnegative = under-prediction")
    ax.set_xlabel("Month of 2026 (frozen model, trained on 2023-2025)")
    ax.legend(frameon=False, fontsize=8, loc="lower left")
    ax.grid(axis="y", color="#e6e5e1"); ax.set_axisbelow(True)
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    fig.tight_layout(); fig.savefig(OUT / "fig_phase1_bias.png", facecolor="white"); plt.close(fig)

    # ---- report
    def fmt_row(name, m):
        return (f"| {name} | {m['network_mape']:.2f}% | {m['network_r2']:.2f} | {m['festive_network_mape']:.2f}% "
                f"| {m['row_mae']:.1f} | {m['median_district_mape']:.1f}% | {m['seremban_mape']:.1f}% |")

    L = ["# Phase 1: diagnosis of the 2026 under-prediction", "",
         "Frozen model (trained on 2023-2025) on the 2026 holdout, 1 Jan to 15 Oct 2026, 21 districts, "
         f"{len(hp):,} district-days. No model was changed.", "",
         "## 1. Level shift", "",
         "Average network ETS trips per day (target definition, established line only):", "",
         "| Year | Trips/day |", "|---|---|"] + [f"| {y} | {v:,.0f} |" for y, v in yr.items()] + [
         "", f"2026 is {pct(yr[2026], yr[[2023, 2024, 2025]].max()):+.1f}% above the best study year.", "",
         "## 2. Monthly bias (prediction / actual - 1)", "",
         "| Month | All districts | Without Seremban |", "|---|---|---|"] + [
         f"| {k.strftime('%b')} | {v:+.1f}% | {bias_no_s[k]:+.1f}% |" for k, v in net_bias.items()] + [
         "", "![Monthly bias](fig_phase1_bias.png)", "",
         f"Seremban alone accounts for {s_share_gap:.0f}% of the total 2026 shortfall in trips "
         "(sum of actual - predicted).", "",
         "### By district (Jan-Oct bias, %; full month-by-month table in `phase1_district_bias.csv`)", "",
         "| District | trips/day | Jan-Oct bias | May-Oct range |", "|---|---|---|---|"]
    may_oct = [c for c in dist_bias.columns if c[:7] in [f"2026-{m:02d}" for m in range(5, 11)]]
    for d, r in dist_bias.iterrows():
        L.append(f"| {d} | {r['trips/day']:,.0f} | {r['Jan-Oct']:+.1f}% | "
                 f"{r[may_oct].min():+.1f}% to {r[may_oct].max():+.1f}% |")
    n_under = int((dist_bias["Jan-Oct"] < 0).sum())
    L += ["", f"{n_under} of 21 districts are under-predicted over Jan-Oct.", "",
          "## 3. Error share removable by a level factor (ORACLE, NOT USABLE)", "",
          "Upper bound only: each factor is computed from the same 2026 actuals it is scored on, "
          "so it uses information no forecast could have. It shows how much of the error is level, "
          "not pattern.", "",
          "| Method | Network MAPE | Network R² | Festive MAPE | Row MAE | Median district MAPE | Seremban MAPE |",
          "|---|---|---|---|---|---|---|",
          fmt_row("Frozen model", base),
          fmt_row("Oracle: one network factor (oracle, not usable)", orc["oracle_net"]),
          fmt_row("Oracle: one factor per district (oracle, not usable)", orc["oracle_d"]),
          fmt_row("Oracle: one factor per district-month (oracle, not usable)", orc["oracle_dm"]),
          "",
          f"A perfect per-district level factor would remove "
          f"{(1 - orc['oracle_d']['row_mae'] / base['row_mae']) * 100:.0f}% of row MAE and "
          f"{(1 - orc['oracle_d']['network_mape'] / base['network_mape']) * 100:.0f}% of network MAPE; "
          f"a per-district-month factor {(1 - orc['oracle_dm']['row_mae'] / base['row_mae']) * 100:.0f}% "
          f"and {(1 - orc['oracle_dm']['network_mape'] / base['network_mape']) * 100:.0f}%. "
          "The rest is day-to-day pattern error that a level correction cannot fix.", "",
          "## 4. Seremban", "",
          "| Month | Trips/day | n_destinations | days_since_service_start |", "|---|---|---|---|"]
    L += [f"| {k} | {r['ridership']:.0f} | {r['n_destinations']:.1f} | {r['days_since_service_start']:.0f} |"
          for k, r in s_m.iterrows()]
    L += ["", "Top destinations of trips departing Seremban (all destinations, raw O-D data):", "",
          "| Destination | 2025 trips/day | 2026 trips/day |", "|---|---|---|"]
    L += [f"| {d} | {r['2025 trips/day']:.1f} | {r['2026 trips/day']:.1f} |" for d, r in dest.iterrows()]
    L += ["",
          "Reading: Seremban's counted trips (established line only) rose from about 100/day in 2025 to "
          "about 370-390/day from May 2026 (all destinations: about 110 -> 550/day). The counted growth is "
          "mostly Seremban -> KL Sentral, Kajang and Bandar "
          "Tasek Selatan, all on the established line, so it is counted in the target. Trips to the new "
          "southern stations (JB Sentral, Kempas Baru, Kulai, Kluang) also grew but are excluded by the "
          "target definition. This is consistent with the southern-extension through services (Gemas-JB, "
          "full opening 12 Dec 2025) stopping at Seremban and adding KL-bound capacity, which the raw data "
          "cannot prove by itself (it has no timetable).",
          "",
          "`n_destinations` barely moved (about 20 -> 22-23) because most new destinations were already "
          "served occasionally; `days_since_service_start` is capped at 365 for every kept district, so "
          "neither column carries the change (both are excluded from the model anyway, see `ets_features.py`)."]
    (OUT / "phase1_diagnosis.md").write_text("\n".join(L) + "\n", encoding="utf-8")
    print("\n".join(L))


if __name__ == "__main__":
    main()
