"""
08_archive_score.py - keep every issued forecast and score it once the real ridership is published.

Why: 07_forecast.py overwrites forecast.csv every day, so an old forecast can no longer be checked
against what actually happened. This script keeps a dated copy of each forecast and, whenever new
ridership has been published, scores the forecast days that used the Open-Meteo weather FORECAST
(the genuine "made in advance" days) against the actual ridership.

  1. ARCHIVE  data/processed/forecast/forecast.csv
              -> data/processed/forecast/archive/forecast_<issued>.csv   (never overwritten)
  2. SCORE    every archived forecast against data/processed/ets_district_daily.csv
              -> data/processed/forecast/forecast_scores.csv             (one row per issued forecast)
  3. OPTIONAL push the archive and the scores to a data-only git branch, when ETS_ARCHIVE_GIT_DIR
              points to a checkout of that branch (see README). Any git failure is logged, never fatal.

Compared on the same days:
  forecast  the archived forecast
  naive     the naive baseline of the report: each district's average ridership for that weekday
            over the study period (2023 to 2025), all days included

Run:  python 08_archive_score.py      (serve.py runs it after every forecast)
"""
import json
import os
import shutil
import subprocess
from datetime import datetime
from pathlib import Path

import numpy as np
import pandas as pd

BASE = Path(__file__).resolve().parent
PROC = BASE / "data" / "processed"
FC_DIR = PROC / "forecast"
ARCHIVE = FC_DIR / "archive"
SCORES = FC_DIR / "forecast_scores.csv"
FC_JS = BASE / "dashboard" / "forecast.js"
DATASET = PROC / "ets_district_daily.csv"
TARGET = "ridership"
AHEAD = "Open-Meteo weather forecast"          # weather_source of the days forecast in advance
GIT_DIR = os.environ.get("ETS_ARCHIVE_GIT_DIR", "").strip()


def issued_date():
    """The issue date written by 07_forecast.py into dashboard/forecast.js."""
    text = FC_JS.read_text(encoding="utf-8")
    payload = json.loads(text[text.index("{"): text.rindex("}") + 1])
    return payload["issued"]


def archive_today():
    src = FC_DIR / "forecast.csv"
    if not src.exists():
        print("1) No forecast.csv yet; nothing to archive.")
        return None
    issued = issued_date()
    ARCHIVE.mkdir(parents=True, exist_ok=True)
    dst = ARCHIVE / f"forecast_{issued}.csv"
    if dst.exists():
        print(f"1) Forecast issued {issued} is already archived.")
    else:
        shutil.copy2(src, dst)
        print(f"1) Archived the forecast issued {issued} -> {dst.relative_to(BASE)}")
    return issued


def score_one(fc, actual, naive):
    """Metrics for the days of one forecast that were made with forecast weather and now have actuals."""
    df = fc[fc["weather_source"] == AHEAD].merge(actual, on=["date", "district"], how="inner")
    if df.empty:
        return None
    df["dow"] = pd.to_datetime(df["date"]).dt.dayofweek
    df = df.merge(naive, on=["district", "dow"], how="left")
    out = {"first_day": df["date"].min(), "last_day": df["date"].max(),
           "days": df["date"].nunique(), "district_days": len(df)}
    net = df.groupby("date")[[TARGET, "pred", "naive"]].sum()
    for name in ("pred", "naive"):
        e = df[name] - df[TARGET]
        ne = net[name] - net[TARGET]
        tag = "forecast" if name == "pred" else "naive"
        out[f"{tag}_district_mae"] = round(float(e.abs().mean()), 1)
        out[f"{tag}_district_rmse"] = round(float(np.sqrt((e ** 2).mean())), 1)
        out[f"{tag}_network_mape_pct"] = round(float((ne.abs() / net[TARGET]).mean() * 100), 2)
        out[f"{tag}_network_bias_pct"] = round(float((ne / net[TARGET]).mean() * 100), 1)
    return out


def score_all():
    files = sorted(ARCHIVE.glob("forecast_*.csv"))
    if not files or not DATASET.exists():
        print("2) Nothing to score yet.")
        return
    data = pd.read_csv(DATASET, usecols=["date", "district", "split", TARGET, "day_of_week"])
    actual = data[["date", "district", TARGET]]
    study = data[data["split"] != "holdout"]                      # 2023 to 2025, as in the report
    naive = study.groupby(["district", "day_of_week"])[TARGET].mean().rename("naive").reset_index()
    naive = naive.rename(columns={"day_of_week": "dow"})
    last_actual = data["date"].max()

    rows = []
    for f in files:
        issued = f.stem.replace("forecast_", "")
        fc = pd.read_csv(f)
        s = score_one(fc, actual, naive)
        ahead_days = fc.loc[fc["weather_source"] == AHEAD, "date"].nunique()
        if s is None:
            print(f"   {issued}: no published ridership yet for its {ahead_days} forecast-weather days")
            continue
        s = {"issued": issued, "ahead_days_in_forecast": ahead_days,
             "complete": s["days"] == ahead_days, **s}
        rows.append(s)
        print(f"   {issued}: {s['days']}/{ahead_days} days scored; network MAPE "
              f"{s['forecast_network_mape_pct']}% (naive {s['naive_network_mape_pct']}%), "
              f"district MAE {s['forecast_district_mae']} (naive {s['naive_district_mae']})")
    if rows:
        pd.DataFrame(rows).to_csv(SCORES, index=False)
        print(f"2) Scored {len(rows)} forecast(s) against ridership to {last_actual} -> {SCORES.relative_to(BASE)}")


def push_to_git(issued):
    """Copy the archive and the scores into a checkout of the data-only branch, then commit and push."""
    if not GIT_DIR:
        print("3) ETS_ARCHIVE_GIT_DIR not set; skipping the git push.")
        return
    repo = Path(GIT_DIR)
    try:
        (repo / "archive").mkdir(parents=True, exist_ok=True)
        for f in ARCHIVE.glob("forecast_*.csv"):
            if not (repo / "archive" / f.name).exists():
                shutil.copy2(f, repo / "archive" / f.name)
        if SCORES.exists():
            shutil.copy2(SCORES, repo / SCORES.name)
        git = lambda *a: subprocess.run(["git", "-C", str(repo), *a], capture_output=True, text=True, timeout=120)
        git("add", "-A")
        if git("diff", "--cached", "--quiet").returncode == 0:
            print("3) Archive branch already up to date.")
            return
        msg = f"Forecast issued {issued}; scores updated {datetime.now():%Y-%m-%d %H:%M}"
        c = git("commit", "-m", msg)
        p = git("push")
        print("3) Pushed to the archive branch." if p.returncode == 0
              else f"3) Committed but push failed: {(p.stderr or c.stderr).strip()[:300]}")
    except Exception as e:                                        # never stop the forecast job over git
        print(f"3) Git step skipped: {e}")


def main():
    issued = archive_today()
    score_all()
    if issued:
        push_to_git(issued)


if __name__ == "__main__":
    try:
        main()
    except Exception as e:      # the forecast is already written; a scoring problem must not fail the job
        print(f"Archive/score step skipped: {e}")
