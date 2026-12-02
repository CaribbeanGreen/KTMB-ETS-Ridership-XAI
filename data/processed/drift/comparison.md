# Phase 4: comparison of drift fixes on 2026

All methods are scored on the same 5,397 district-days: 1 Feb to 15 Oct 2026, 21 districts (257 days, 45 festive days).
Main setting: publication lag 45 days. Full results for every horizon, lag and shrinkage in `comparison.csv`.
Best value per column in bold (bias: closest to 0).

| Method | Network MAPE | Network R² | Festive MAPE | Row MAE | Median district MAPE | Seremban MAPE | Bias Feb-Oct | Bias May-Oct |
|---|---|---|---|---|---|---|---|---|
| 1. Frozen model | 11.63% | 0.27 | 15.56% | 101.2 | 18.1% | 62.7% | −10.8% | −12.4% |
| 2. Naive same-weekday average | 12.58% | 0.09 | 21.98% | 112.1 | 20.3% | 58.8% | −9.9% | −10.6% |
| 3. Option A, m = inf (2025), h = 30, lag 45 | 11.63% | 0.27 | 15.56% | 101.2 | 18.1% | 62.7% | −10.8% | −12.4% |
| 3. Option A, m = 0, h = 1, lag 45 | 8.69% | 0.55 | **13.23%** | 87.0 | 19.2% | 49.5% | **−4.1%** | **−3.4%** |
| 3. Option A, m = 0, h = 14, lag 45 | 9.30% | 0.50 | 14.66% | 89.8 | 20.0% | 50.5% | −4.7% | −3.6% |
| 3. Option A, m = 0, h = 30, lag 45 | 9.01% | 0.53 | 13.86% | 88.4 | 18.7% | 51.9% | −5.3% | −4.2% |
| 3. Option A, m = 0, h = 60, lag 45 | 9.46% | 0.45 | 15.65% | 95.2 | 20.2% | 54.1% | −6.3% | −5.4% |
| 3. Option A, m = 0, h = 30, lag 30 | 9.36% | 0.50 | 14.80% | 90.0 | 20.1% | 50.6% | −4.7% | −3.7% |
| 3. Option A, m = 0, h = 30, lag 60 | 9.34% | 0.49 | 14.25% | 91.6 | 19.7% | 53.0% | −5.8% | −5.1% |
| 4. Option A festive-aware, m = 16000 (2025), h = 30, lag 45 | 10.05% | 0.39 | 15.63% | 92.7 | 17.6% | 60.1% | −8.8% | −9.1% |
| 4. Option A festive-aware, m = 0, h = 30, lag 45 | 9.60% | 0.43 | 15.72% | 90.3 | 18.5% | 52.0% | −7.4% | −7.0% |
| 5. Walk-forward retrain, 13 features, lag 30 | 11.15% | 0.33 | 15.15% | 98.0 | 17.4% | 61.0% | −10.2% | −11.4% |
| 5. Walk-forward retrain, 13 features, lag 45 | 11.30% | 0.31 | 15.33% | 99.1 | 17.4% | 61.4% | −10.4% | −11.7% |
| 5. Walk-forward retrain, 13 features, lag 60 | 11.37% | 0.30 | 15.33% | 99.3 | 17.6% | 62.0% | −10.5% | −11.9% |
| 6. Option B, walk-forward + demand_period, lag 30 | **7.99%** | **0.59** | 13.89% | **79.1** | **16.3%** | **28.7%** | −5.6% | −4.4% |
| 6. Option B, walk-forward + demand_period, lag 45 | 8.36% | 0.56 | 14.23% | 81.7 | 16.3% | 32.8% | −6.6% | −5.9% |
| 6. Option B, walk-forward + demand_period, lag 60 | 8.45% | 0.55 | 13.77% | 82.4 | 16.4% | 33.9% | −6.9% | −6.1% |
| 7. Option A on 5, m = 0, lag 30 | 8.89% | 0.52 | 14.21% | 84.8 | 17.3% | 50.2% | −6.2% | −5.9% |
| 7. Option A on 5, m = 0, lag 45 | 8.96% | 0.51 | 14.59% | 86.1 | 17.4% | 52.0% | −6.5% | −6.2% |
| 7. Option A on 5, m = 0, lag 60 | 9.30% | 0.47 | 14.66% | 87.9 | 17.6% | 53.9% | −7.6% | −7.1% |
| 7. Option A on 5, m = inf (2025), lag 45 | 11.30% | 0.31 | 15.33% | 99.1 | 17.4% | 61.4% | −10.4% | −11.7% |

![Monthly bias of methods 1, 3, 5 and 6](fig_comparison_bias.png)

Settings and conventions
- Option A uses only the frozen model's exact saved predictions (`holdout_predictions.csv`, `test_predictions.csv`); window days inside a model's own training period are not used. With lag 45, Option A cannot correct anything before mid-February 2026.
- Shrinkage m was chosen on the 2025 test period only (h = 30, lag 45, lowest row MAE). 2025 chose **m = ∞, i.e. no adjustment**, for the standard variant (row MAE 55.2 with no adjustment vs 56.8 at m = 0) and m = 16,000 for the festive-aware variant. "m = 0" rows are the plain formula with no shrinkage: not tuned on 2026, but also not supported by 2025.
- Methods 5-7 are issued on the first day of each month (horizon 1-31 days). Each month's model is trained on all rows dated at least `lag` days before that day. Training cutoffs at lag 45: 18 Dec 2025 (Feb), 15 Jan, 15 Feb, 17 Mar, 17 Apr, 17 May, 17 Jun, 18 Jul, 17 Aug (Oct).
- Fit time with the frozen settings: 170-290 s per month with six runs in parallel (about 160 s on its own), so 25-35 min per walk-forward. Option A needs no retraining (seconds).
- Option B explanations (June 2026 model, 630 rows): base + TreeSHAP = prediction to 2.7e-12 trips. `demand_period` adds +17.8 trips per row on average (+3.2% of the prediction). That is +82 for Kuala Lumpur, +55 for Kinta and +37 for Seremban, and −27 for Perlis, the one district over-predicted in 2026. It ranks 4th of 14 features by mean |SHAP|.
- Option A additivity: base + TreeSHAP + "Recent demand level" = adjusted prediction to 5.5e-12 trips (5,397 rows).

## What worked and why

1. Retraining every month on its own (method 5) barely helps: network MAPE 11.63% → 11.30% and the May-Oct bias stays at −12%. A forest averages examples across 2023-2026, and nothing in the 13 inputs tells it that a 2026 day differs from a 2025 day with the same calendar and weather.
2. Giving it that signal (Option B, `demand_period`) is the best single method at every lag. At lag 45 network MAPE falls 11.63% → 8.36%, R² rises 0.27 → 0.56, row MAE falls 101.2 → 81.7 and Seremban MAPE falls 62.7% → 32.8%. Its bias shrinks month by month (−10.6% in May to −1.3% in Oct) as more 2026 rows enter training.
3. Option A as specified, with m chosen on 2025, changes nothing. 2025 had no level shift, so on 2025 the correction only added noise and the rule switched it off. That is the honest outcome of the rule.
4. Without shrinkage (m = 0), Option A cuts network MAPE to 9.01% and festive MAPE to 13.86% (h = 30, lag 45) without retraining. It is the best method on festive days, but it is worse than Option B on row MAE (88.4) and on Seremban (51.9%), and median district MAPE gets slightly worse (18.1% → 18.7%).
5. Shorter horizons help Option A (h = 1: 8.69%; h = 60: 9.46%) because the window is more recent. Lag 30 vs 60 changes MAPE by about 0.3-0.5 points for every method, so the 45-day publication delay is not the main limit.
6. The festive-aware variant is worse than the standard one (9.60% vs 9.01% at m = 0) and does not improve festive days (15.72% vs 13.86%), so excluding festive days from the window does not pay off.
7. No method removes the bias: the best ones are still −4% to −7% over Feb-Oct (the festive-aware variant −7% to −9%). Option A's level factor is always 45+ days old, and Option B needs 2026 rows to learn from.
