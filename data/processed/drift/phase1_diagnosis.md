# Phase 1: diagnosis of the 2026 under-prediction

Frozen model (trained on 2023-2025) on the 2026 holdout, 1 Jan to 15 Oct 2026, 21 districts, 6,048 district-days. No model was changed.

## 1. Level shift

Average network ETS trips per day (target definition, established line only):

| Year | Trips/day |
|---|---|
| 2023 | 11,267 |
| 2024 | 11,319 |
| 2025 | 10,978 |
| 2026 | 12,231 |

2026 is +8.1% above the best study year.

## 2. Monthly bias (prediction / actual - 1)

| Month | All districts | Without Seremban |
|---|---|---|
| Jan | +1.8% | +2.1% |
| Feb | -7.1% | -6.6% |
| Mar | -8.5% | -7.9% |
| Apr | -6.3% | -4.9% |
| May | -12.9% | -11.0% |
| Jun | -12.8% | -11.2% |
| Jul | -12.4% | -10.3% |
| Aug | -13.6% | -11.7% |
| Sep | -11.7% | -9.8% |
| Oct | -11.1% | -9.0% |

![Monthly bias](fig_phase1_bias.png)

Seremban alone accounts for 17% of the total 2026 shortfall in trips (sum of actual - predicted).

### By district (Jan-Oct bias, %; full month-by-month table in `phase1_district_bias.csv`)

| District | trips/day | Jan-Oct bias | May-Oct range |
|---|---|---|---|
| Seremban | 303 | -66.6% | -75.6% to -71.2% |
| Ulu Langat | 126 | -41.5% | -57.4% to -50.2% |
| Alor Gajah | 163 | -35.3% | -49.2% to -41.5% |
| Seberang Perai Selatan | 36 | -19.0% | -23.1% to -14.9% |
| Jasin | 54 | -14.9% | -25.9% to -11.7% |
| Kota Setar | 364 | -14.1% | -19.6% to -9.2% |
| Muallim | 245 | -13.3% | -30.1% to -15.1% |
| Kuala Muda | 379 | -12.3% | -18.0% to -6.3% |
| Seberang Perai Utara | 979 | -11.0% | -14.4% to -7.3% |
| Gombak | 58 | -10.1% | -19.6% to +5.6% |
| Petaling | 541 | -9.5% | -14.3% to -11.7% |
| Kerian | 221 | -9.4% | -15.5% to -5.6% |
| W.P. Kuala Lumpur | 4,415 | -9.3% | -13.6% to -10.3% |
| Larut dan Matang | 453 | -8.8% | -11.4% to +2.9% |
| Kuala Kangsar | 189 | -7.5% | -14.0% to -2.5% |
| Kinta | 1,952 | -7.3% | -10.1% to -3.3% |
| Kampar | 311 | -7.0% | -14.1% to -5.7% |
| Batang Padang | 160 | -5.7% | -27.5% to -2.2% |
| Seberang Perai Tengah | 487 | -1.2% | -3.4% to +5.5% |
| Perlis | 692 | +9.6% | -5.3% to +15.6% |
| Tampin | 104 | +46.3% | +10.5% to +54.7% |

19 of 21 districts are under-predicted over Jan-Oct.

## 3. Error share removable by a level factor (ORACLE, NOT USABLE)

Upper bound only: each factor is computed from the same 2026 actuals it is scored on, so it uses information no forecast could have. It shows how much of the error is level, not pattern.

| Method | Network MAPE | Network R² | Festive MAPE | Row MAE | Median district MAPE | Seremban MAPE |
|---|---|---|---|---|---|---|
| Frozen model | 11.32% | 0.32 | 15.32% | 98.2 | 18.0% | 58.2% |
| Oracle: one network factor (oracle, not usable) | 9.99% | 0.60 | 12.75% | 92.4 | 20.0% | 54.2% |
| Oracle: one factor per district (oracle, not usable) | 10.02% | 0.60 | 12.73% | 81.7 | 18.9% | 51.6% |
| Oracle: one factor per district-month (oracle, not usable) | 9.21% | 0.66 | 12.30% | 73.8 | 18.4% | 22.4% |

A perfect per-district level factor would remove 17% of row MAE and 11% of network MAPE; a per-district-month factor 25% and 19%. The rest is day-to-day pattern error that a level correction cannot fix.

## 4. Seremban

| Month | Trips/day | n_destinations | days_since_service_start |
|---|---|---|---|
| 2025-01 | 109 | 20.4 | 365 |
| 2025-02 | 115 | 21.5 | 365 |
| 2025-03 | 94 | 20.2 | 365 |
| 2025-04 | 101 | 20.4 | 365 |
| 2025-05 | 98 | 19.6 | 365 |
| 2025-06 | 95 | 19.5 | 365 |
| 2025-07 | 88 | 20.2 | 365 |
| 2025-08 | 93 | 19.5 | 365 |
| 2025-09 | 101 | 18.9 | 365 |
| 2025-10 | 111 | 20.3 | 365 |
| 2025-11 | 104 | 20.2 | 365 |
| 2025-12 | 115 | 19.3 | 365 |
| 2026-01 | 137 | 20.1 | 365 |
| 2026-02 | 182 | 20.1 | 365 |
| 2026-03 | 200 | 22.1 | 365 |
| 2026-04 | 281 | 22.4 | 365 |
| 2026-05 | 394 | 22.9 | 365 |
| 2026-06 | 341 | 22.2 | 365 |
| 2026-07 | 389 | 22.9 | 365 |
| 2026-08 | 385 | 21.8 | 365 |
| 2026-09 | 363 | 22.6 | 365 |
| 2026-10 | 390 | 22.9 | 365 |

Top destinations of trips departing Seremban (all destinations, raw O-D data):

| Destination | 2025 trips/day | 2026 trips/day |
|---|---|---|
| KL Sentral | 15.0 | 119.4 |
| JB Sentral | 1.0 | 90.2 |
| Kajang | 2.0 | 46.5 |
| Bandar Tasek Selatan | 2.2 | 32.3 |
| Segamat | 14.3 | 19.9 |
| Kempas Baru | 0.2 | 18.5 |
| Kluang | 3.6 | 16.0 |
| Gemas | 17.4 | 14.5 |
| Ipoh | 10.2 | 13.4 |
| Kulai | 0.1 | 10.2 |

Reading: Seremban's counted trips (established line only) rose from about 100/day in 2025 to about 370-390/day from May 2026 (all destinations: about 110 -> 550/day). The counted growth is mostly Seremban -> KL Sentral, Kajang and Bandar Tasek Selatan, all on the established line, so it is counted in the target. Trips to the new southern stations (JB Sentral, Kempas Baru, Kulai, Kluang) also grew but are excluded by the target definition. This is consistent with the southern-extension through services (Gemas-JB, full opening 12 Dec 2025) stopping at Seremban and adding KL-bound capacity, which the raw data cannot prove by itself (it has no timetable).

`n_destinations` barely moved (about 20 -> 22-23) because most new destinations were already served occasionally; `days_since_service_start` is capped at 365 for every kept district, so neither column carries the change (both are excluded from the model anyway, see `ets_features.py`).
