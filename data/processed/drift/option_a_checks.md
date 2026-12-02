# Option A checks

## m chosen on the 2025 test period only (h = 30, lag = 45)

| Variant | m | Row MAE 2025 | Network MAPE 2025 | Median district MAPE 2025 | mean k |
|---|---|---|---|---|---|
| standard | 0 | 56.77 | 4.82% | 20.2% | 0.972 |
| standard | 250 | 56.56 | 4.80% | 20.0% | 0.976 |
| standard | 500 | 56.43 | 4.78% | 19.9% | 0.979 |
| standard | 1,000 | 56.27 | 4.76% | 19.7% | 0.982 |
| standard | 2,000 | 56.09 | 4.73% | 19.6% | 0.987 |
| standard | 4,000 | 55.95 | 4.67% | 19.6% | 0.991 |
| standard | 8,000 | 55.82 | 4.60% | 19.6% | 0.995 |
| standard | 16,000 | 55.69 | 4.52% | 19.7% | 0.998 |
| standard | 32,000 | 55.57 | 4.43% | 19.8% | 0.999 |
| standard | 64,000 | 55.49 | 4.34% | 19.9% | 1.000 |
| standard | 128,000 | 55.42 | 4.27% | 19.9% | 1.000 |
| standard | no adjustment **(chosen)** | 55.18 | 4.14% | 20.0% | 1.000 |
| festive-aware | 0 | 57.12 | 4.88% | 21.7% | 0.987 |
| festive-aware | 250 | 56.67 | 4.82% | 21.2% | 0.989 |
| festive-aware | 500 | 56.39 | 4.79% | 20.8% | 0.990 |
| festive-aware | 1,000 | 56.04 | 4.73% | 20.4% | 0.992 |
| festive-aware | 2,000 | 55.65 | 4.67% | 20.0% | 0.995 |
| festive-aware | 4,000 | 55.30 | 4.59% | 19.8% | 0.997 |
| festive-aware | 8,000 | 55.06 | 4.51% | 19.8% | 0.999 |
| festive-aware | 16,000 **(chosen)** | 54.96 | 4.44% | 19.8% | 1.000 |
| festive-aware | 32,000 | 54.98 | 4.36% | 19.9% | 1.000 |
| festive-aware | 64,000 | 55.05 | 4.29% | 19.9% | 1.001 |
| festive-aware | 128,000 | 55.13 | 4.23% | 19.9% | 1.000 |
| festive-aware | no adjustment | 55.18 | 4.14% | 20.0% | 1.000 |

## Additivity (2026, h = 30, lag = 45, m = 0 so the extra bar is not zero)

- frozen model file reproduces holdout_predictions.csv: max error 9.1e-13 trips
- cached TreeSHAP values: 5,397 of 5,397 scored rows found in the cache
- base + TreeSHAP = frozen prediction, max error: 5.5e-12 trips
- base + TreeSHAP + 'Recent demand level' = adjusted prediction, max error: 5.5e-12 trips (5,397 rows, m = 0)
- 'Recent demand level' bar: median +9.8, range -302.0 to +797.1 trips
- k_shrunk: median 1.069, range 0.700 to 1.500
