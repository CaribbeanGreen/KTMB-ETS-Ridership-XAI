# Report text for the 2026 level correction (Option B, demand-period input)

Drafted 2 Dec 2026 for FYP_Chapters_1-3_Final_v8, Chapter_4_Results_and_Findings_v9 and
Chapter_5_Conclusion_and_Recommendations_v6 (checked: v8/v9 differ from v7/v8 only in the dashboard-design
text of 3.5.6 and 4.7, so section numbers, table numbers and the reference list below are unchanged). All numbers come from `comparison.csv` (1 Feb to 15 Oct 2026,
5,397 district-days, publication lag 45 days). Existing references only, except where marked
**[NEW REFERENCE NEEDED]**.

---

## 1. Chapter 3: method paragraph

**Where:** Section 3.6 (Phase 4: Model Evaluation), as a new paragraph directly after the paragraph that ends
with the month-by-month bias check on the 2026 validation data.

> **Correcting the demand level on 2026 data.** Because a Random Forest predicts by averaging the training
> examples that reach each leaf (Breiman, 2001), it cannot forecast a demand level higher than any it has seen,
> so a lasting rise in demand after the training period appears as a steady under-prediction (concept drift)
> **[NEW REFERENCE NEEDED: a definition of concept drift]**. A correction was therefore tested on the 2026 data
> as an addition to, not a replacement for, the frozen evaluation. One extra input, *demand period*, was added
> to the 13 features: it is 0 for dates up to 31 December 2025 and 1 from 1 January 2026, the first month after
> the Gemas to Johor Bahru extension opened fully on 12 December 2025 **[NEW REFERENCE NEEDED: source for the
> opening date]**. The boundary is set from the service calendar, not from the ridership data. The model was then
> retrained once a month in a walk-forward design, the same rolling-origin principle used for tuning (Bergmeir &
> Benítez, 2012): for each month from February to October 2026, a Random Forest with the selected settings (100
> trees, maximum depth 20, minimum leaf size 1, half of the features tried at each split) was trained on every
> district-day published by the first day of that month and used to predict the whole month. Because KTMB
> publishes ridership about 45 days late, only days at least 45 days before the first of the month were used for
> training; lags of 30 and 60 days were tested as a sensitivity check. The same walk-forward was run with the
> original 13 features, so that the effect of retraining alone could be separated from the effect of the new
> input. The demand-period input is explained by TreeSHAP like any other feature, so its contribution appears in
> trips in every explanation and the contributions still add up to the prediction (Lundberg et al., 2020). All
> methods were compared with the same metrics as the main evaluation, including network MAPE (Hyndman &
> Koehler, 2006), on the same days, 1 February to 15 October 2026.

**Note for you (not report text):** if you prefer, the same paragraph can go at the end of 3.5.4 instead. In either
place, the frozen train/test split and tuning in 3.5.4 stay as they are.

---

## 2. Chapter 4: new table and text

**Where:** a new subsection **4.5.4 Level correction on 2026 data**, after 4.5.3 (two-week forward test). The new
table becomes **Table 4.9**, so the current Tables 4.9 to 4.14 move up by one (4.10 to 4.15). If you'd rather not
renumber, call it Table 4.8a.

> **4.5.4 Level correction on 2026 data**
>
> Section 4.5.2 showed that the frozen model ranks 2026 days well but under-predicts their level. Table 4.9 shows
> the effect of the demand-period input described in Section 3.6, with the model retrained each month on data
> published 45 days before the month began. All rows are scored on the same 5,397 district-days, 1 February to
> 15 October 2026; January is left out because no 2026 data had been published before February.

**Table 4.9 2026 Accuracy with the Level Correction (1 February to 15 October 2026)**

| Level | Metric | Frozen model | Monthly retraining, 13 features | Monthly retraining + demand period | Naive baseline |
|---|---|---|---|---|---|
| District-day | R² | 0.959 | 0.960 | **0.972** | 0.944 |
| District-day | MAE (trips) | 101.2 | 99.1 | **81.7** | 112.1 |
| District-day | RMSE (trips) | 201.0 | 197.8 | **167.4** | 234.0 |
| Network daily | R² | 0.270 | 0.315 | **0.558** | 0.090 |
| Network daily | MAPE (%) | 11.63 | 11.30 | **8.36** | 12.58 |
| Festive days (45 days) | MAPE (%) | 15.56 | 15.33 | **14.23** | 21.98 |
| Network | Mean bias (%) | −10.8 | −10.4 | −6.6 | −9.9 |

> Over the same period the frozen model has a network MAPE of 11.63%, slightly higher than the 11.32% in
> Table 4.7 because January, its most accurate month, is excluded. Retraining every month with the original 13
> features barely changes this (11.30%), because nothing in those features distinguishes a 2026 day from a 2025
> day with the same calendar and weather. With the demand-period input the network MAPE falls to 8.36%, network
> R² rises from 0.27 to 0.56 and the district-day MAE falls from 101.2 to 81.7 trips. The largest gain is in
> Seremban, where the error falls from 62.7% to 32.8%. The improvement grows as 2026 data accumulates: from
> February to April the monthly network MAPE changes by less than half a point, while in July to October it
> falls from between 10.3% and 12.6% to between 2.2% and 6.1%. TreeSHAP still adds up exactly (largest difference 2.7 × 10⁻¹² trips), and for June 2026
> the demand period adds 17.8 trips per district-day on average (3.2% of the prediction), most for Kuala Lumpur
> (+82) and Seremban (+37), and is negative only for Perlis (−27), the one district the frozen model
> over-predicted. Table 4.7 remains the main result, because it is the only evaluation in which the model never
> saw any 2026 data; Table 4.9 shows how far monthly retraining with a demand-period input can reduce the drift.

### Alternative: method inside Chapter 4 (Chapter 3 unchanged)

Use this **instead of** Section 1 above. Replace the first paragraph of 4.5.4 ("Section 4.5.2 showed ... before
February.") with the two paragraphs below; the table and the paragraph after it stay as they are.

> **4.5.4 Level correction on 2026 data**
>
> Section 4.5.2 showed that the frozen model ranks 2026 days well but under-predicts their level. Because a Random
> Forest predicts by averaging the training examples that reach each leaf (Breiman, 2001), it cannot forecast a
> level higher than any it has seen. As an additional experiment, separate from the frozen evaluation in Sections
> 4.5.1 and 4.5.2, one input was added to the 13 features: *demand period*, 0 for dates up to 31 December 2025 and
> 1 from 1 January 2026, the first month after the Gemas to Johor Bahru extension opened fully on 12 December 2025
> **[NEW REFERENCE NEEDED: source for the opening date]**. The boundary was set from the service calendar, not
> from the ridership data.
>
> The model was retrained once a month in a walk-forward design, the same rolling-origin principle used for tuning
> (Bergmeir & Benítez, 2012). For each month from February to October 2026, a Random Forest with the selected
> settings was trained on every district-day published by the first day of that month and predicted the whole
> month. Because KTMB publishes ridership about 45 days late, only days at least 45 days before the first of the
> month were used for training. The same walk-forward was also run with the original 13 features, to separate the
> effect of retraining alone from the effect of the new input. Table 4.9 compares both with the frozen model and
> the naive baseline on the same 5,397 district-days, 1 February to 15 October 2026; January is left out because
> no 2026 data had been published before February.

With this version, "Section 3.6" in the Section 5.2 rewrite needs no change (it already points to Section 4.5.4).

**Optional sentence on the lag sensitivity** (end of the paragraph above, or a footnote):

> With a publication delay of 30 or 60 days instead of 45, the network MAPE is 7.99% and 8.45%, so the result
> does not depend on the exact delay.

---

## 3. Chapter 5: Section 5.2 rewrite (concept-drift paragraph)

**Replaces** the current "Concept drift." paragraph in 5.2:

> **Concept drift, partly addressed by a demand-period input with monthly retraining.** ETS demand in 2026 rose
> about 12% above 2025, and the frozen model, which has no input describing the period it is predicting,
> under-predicted by about 11% to 14% every month from May to mid-October 2026. Adding a demand-period input and
> retraining every month on the data published so far reduced the network error over 1 February to 15 October
> 2026 from 11.63% to 8.36% and the mean under-prediction from 10.8% to 6.6% (Section 4.5.4). The gap is not
> closed. The correction only helps once several weeks of new-period data have been published, so February to
> April 2026 were not improved; the remaining under-prediction was still 5.9% on average from May to October;
> and Seremban, where ridership rose from 99 trips on 15 January to 513 on 1 November 2026, still had an error of
> 32.8%. The boundary of each demand period must also be set by hand when the network changes, such as the ETS
> route restructuring announced in November 2026 (Gimino, 2026), and the two-week forward test in Section 4.5.3
> used the forecast model without the new input, where it ran 7.5% below actual demand.

**Check before using:** the Gimino (2026) clause relies only on that article's title ("KTMB restructures ETS
routes to boost frequency, seat capacity"). Drop the clause if the article doesn't describe a service change
that could shift demand.

**Suggested matching edit in Table 5.1** (optional): change the first concept-drift recommendation to *"Set the
demand period automatically, for example when the monthly bias on newly published data exceeds 5%, and add an
input that describes recent demand, such as the district's average ridership over the previous four weeks"*. The
existing "retrain automatically when the monthly bias exceeds 5%" row can stay.

---

## New references needed (not in the current list)

1. **Concept drift definition.** A standard choice is Gama, J., Žliobaitė, I., Bifet, A., Pechenizkiy, M., &
   Bouchachia, A. (2014). A survey on concept drift adaptation. *ACM Computing Surveys, 46*(4), Article 44.
   https://doi.org/10.1145/2523813. Please check it against the original before adding it.
2. **Opening of the Gemas to Johor Bahru extension (12 December 2025).** Any KTMB announcement or news report of
   the full opening; the date here comes from the project README, not from a cited source.
