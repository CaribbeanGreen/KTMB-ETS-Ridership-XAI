// ETS ridership surge predictor - hand-written front end (no framework)
// Reads window.ETS_DATA (06_prepare_dashboard.py: 2026 holdout with actual figures) and, if present,
// window.ETS_FORECAST (07_forecast.py: future dates, no actual figures yet).
(function () {
  "use strict";
  const D = window.ETS_DATA;
  const FC = window.ETS_FORECAST || null;
  const $ = (id) => document.getElementById(id);
  if (!D) {
    document.querySelector("main").innerHTML =
      '<p>No data found. Run <strong>python 06_prepare_dashboard.py</strong> ' +
      "first; it creates dashboard/data.js next to this page.</p>";
    return;
  }

  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August",
    "September", "October", "November", "December"];
  const fmt = (n) => Math.round(n).toLocaleString("en-MY");
  const signed = (n) => (n >= 0 ? "+" : "−") + fmt(Math.abs(n));
  // level correction for the 2026 demand rise (absent when 06/07 ran with --frozen)
  const LC = D.levelCorrection || (FC && FC.levelCorrection) || null;
  const LEVEL_NAME = (LC && LC.label) || "Recent demand level";
  const LEVEL_START = (LC && LC.periodStart) || "2026-01-01";
  const monthName = (ym) => MONTHS[+ym.slice(5, 7) - 1] + " " + ym.slice(0, 4);

  // ---- index rows: key "district|date" -> row object
  const F = D.rowFields;
  const V = D.valueFields;
  const rows = D.rows.map((r) => {
    const o = {};
    F.forEach((k, i) => (o[k] = r[i]));
    o.v = {};
    V.forEach((k, i) => (o.v[k] = o.values[i]));
    if (typeof o.base !== "number") o.base = D.baseValue;   // level-corrected rows carry their month model's base
    o.forecast = false;
    return o;
  });
  // forecast rows: same layout, but no actual ridership and their own model baseline
  if (FC) {
    const idx = new Map(D.districts.map((d, i) => [d.name, i]));
    // a date with published ridership always shows the actual row, even while a newer forecast is being made
    const hasActual = new Set(rows.map((r) => r.district + "|" + r.date));
    FC.rows.forEach((r) => {
      const o = {};
      FC.rowFields.forEach((k, i) => (o[k] = r[i]));
      o.district = idx.get(o.districtName);
      if (o.district === undefined) return;
      if (hasActual.has(o.district + "|" + o.date)) return;
      o.actual = null;
      o.v = {};
      V.forEach((k, i) => (o.v[k] = o.values[i]));
      o.base = FC.baseValue;
      o.forecast = true;
      rows.push(o);
    });
  }
  const byKey = new Map(rows.map((r) => [r.district + "|" + r.date, r]));
  const dates = [...new Set(rows.map((r) => r.date))].sort();
  const minDate = dates[0];
  const maxDate = dates[dates.length - 1];
  const networkByDate = new Map();
  rows.forEach((r) => {
    const n = networkByDate.get(r.date) || { actual: 0, pred: 0 };
    n.actual = r.actual === null || n.actual === null ? null : n.actual + r.actual;
    n.pred += r.pred;
    networkByDate.set(r.date, n);
  });

  // ---- plain-language description of each calendar / weather condition
  function describe(feature, r) {
    const v = r.v;
    switch (feature) {
      case "day_of_week": return DAYS[v.day_of_week];
      case "is_weekend": return v.is_weekend ? "Weekend" : "Weekday";
      case "month": return MONTHS[v.month - 1];
      case "is_public_holiday": return v.is_public_holiday ? "Public holiday: " + r.holiday : "Not a public holiday";
      case "is_holiday_eve": return v.is_holiday_eve ? "Day before a public holiday" : "Not the day before a holiday";
      case "days_to_festival":
        if (v.days_to_festival === 0) return "First day of " + (r.festival || "a festival");
        if (v.days_to_festival >= 30) return "No festival in the next 30 days";
        return v.days_to_festival + (v.days_to_festival === 1 ? " day" : " days") + " before " + (r.festival || "a festival");
      case "days_since_festival":
        if (v.days_since_festival >= 30) return "No festival in the past 30 days";
        if (v.days_since_festival === 0) return "Festival day";
        return v.days_since_festival + (v.days_since_festival === 1 ? " day" : " days") + " after " + (r.festival || "a festival");
      case "is_festive_period": return v.is_festive_period ? "Festive travel period" + (r.festival ? " (" + r.festival + ")" : "") : "Outside festive travel periods";
      case "is_ramadan": return v.is_ramadan ? "Ramadan" : "Not Ramadan";
      case "temp_mean_c": return (r.wx === 2 ? "Typical " + MONTHS[v.month - 1] + " temperature " : "Average temperature ") +
        v.temp_mean_c.toFixed(1) + " °C";
      case "rain_mm":
        if (r.wx === 2) return "Typical " + MONTHS[v.month - 1] + " rainfall " + v.rain_mm.toFixed(1) + " mm";
        return v.rain_mm < 0.1 ? "Dry day" : "Rainfall " + v.rain_mm.toFixed(1) + " mm" + (r.wx === 1 ? " (forecast)" : "");
      default: return feature;
    }
  }

  function shortDate(iso) {
    const d = new Date(iso + "T00:00:00");
    return d.getDate() + " " + MONTHS[d.getMonth()].slice(0, 3) + " " + d.getFullYear();
  }
  function longDate(iso) {
    const d = new Date(iso + "T00:00:00");
    return DAYS[(d.getDay() + 6) % 7] + ", " + d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
  }
  function shiftDate(iso, days) {
    const d = new Date(iso + "T00:00:00");
    d.setDate(d.getDate() + days);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function changeStatus(pct) {
    if (pct >= 15) return ["Surge expected", "surge"];
    if (pct >= 5) return ["Busier than usual", "busy"];
    if (pct <= -5) return ["Quieter than usual", "quiet"];
    return ["Normal demand", ""];
  }

  // ---- controls
  const sel = $("district");
  const byState = {};
  D.districts.forEach((d, i) => (byState[d.state] = byState[d.state] || []).push([i, d.name]));
  Object.keys(byState).sort().forEach((state) => {
    const g = document.createElement("optgroup");
    g.label = state;
    byState[state].forEach(([i, name]) => {
      const o = document.createElement("option");
      o.value = i;
      o.textContent = name.replace("W.P. ", "");
      g.appendChild(o);
    });
    sel.appendChild(g);
  });
  const dateIn = $("date");
  dateIn.min = minDate;
  dateIn.max = maxDate;
  // ---- pipeline status (report Figure 3.5: input & processing layer)
  const DS = D.dataset || {};
  (DS.sources || ["KTMB ETS ridership", "Open-Meteo weather", "DOSM", "Public holidays"]).forEach((name) => {
    const li = document.createElement("li");
    li.textContent = name;
    $("sources").appendChild(li);
  });
  if (DS.tuned && DS.params) {
    $("pipe-status").textContent = "";
    $("pipe-model").textContent = "Cleaned & partitioned (80% train / 20% test). Tuned with " + DS.cvFolds +
      "-fold time-series cross-validation inside the 80% training part: " + DS.params.n_trees + " trees, max depth " +
      DS.params.max_depth + ", min samples per leaf " + DS.params.min_samples_leaf + ".";
  }
  if (DS.studyRows) {
    $("pipe-note").textContent = "Joined dataset: " + DS.studyRows.toLocaleString("en-MY") +
      " district-days from " + DS.districts + " districts, " + DS.features + " input features. Split by date: 80% train (" +
      DS.trainPeriod[0] + " to " + DS.trainPeriod[1] + "), 20% test (" + DS.testPeriod[0] + " to " + DS.testPeriod[1] +
      "). The " + DS.trees + "-tree final model was then retrained on all of 2023 to 2025." +
      (FC ? " Forecast model: same settings, retrained on " + FC.trainRows.toLocaleString("en-MY") + " district-days (" +
        FC.trainedOn[0] + " to " + FC.trainedOn[1] + "); weather from the Open-Meteo forecast for the next 16 days, monthly averages after that." : "");
  }

  const lastActual = rows.filter((r) => !r.forecast).reduce((m, r) => (r.date > m ? r.date : m), minDate);
  $("range-note").textContent = FC
    ? "Dates up to " + shortDate(lastActual) + " show the actual figures beside the prediction; later dates, to " +
      shortDate(maxDate) + ", are forecasts."
    : "Dates from " + shortDate(minDate) + " to " + shortDate(maxDate) + ", never used to train the model.";

  // ---- render
  function render() {
    const k = Number(sel.value);
    const date = dateIn.value;
    const r = byKey.get(k + "|" + date);
    const dist = D.districts[k];
    $("b-district").textContent = dist.name.replace("W.P. ", "");
    $("b-state").textContent = dist.state;
    $("b-date").textContent = date ? longDate(date) : "—";
    const board = $("board");
    if (!r) {
      board.classList.add("empty");
      ["b-pred", "b-actual", "b-change"].forEach((id) => ($(id).textContent = "—"));
      $("b-error").textContent = "";
      $("b-status").textContent = "No data for this day";
      $("b-status").className = "status";
      $("b-network").textContent = "Choose a date between " + longDate(minDate) + " and " + longDate(maxDate) + ".";
      $("why-lead").textContent = "";
      $("baseline").textContent = "";
      $("factors").innerHTML = "";
      $("factor-total").textContent = "";
      $("inputs").innerHTML = "";
      $("actions").innerHTML = "";
      drawTrend(k, date);
      return;
    }
    board.classList.remove("empty");
    $("b-pred").textContent = fmt(r.pred);
    if (r.forecast) {
      $("b-actual").textContent = "—";
      $("b-error").textContent = "not happened yet";
    } else {
      $("b-actual").textContent = fmt(r.actual);
      const err = r.pred - r.actual;
      $("b-error").textContent = (err >= 0 ? "over" : "under") + " by " + fmt(Math.abs(err)) +
        " (" + (r.actual ? Math.abs(err / r.actual * 100).toFixed(1) : "—") + "%)";
    }
    const pct = (r.pred / r.normalSameWeekday - 1) * 100;
    $("b-compare-label").textContent = "Compared with a normal " + DAYS[r.v.day_of_week];
    $("b-change").textContent = (pct >= 0 ? "+" : "−") + Math.abs(pct).toFixed(0) + "%";
    const [label, cls] = changeStatus(pct);
    $("b-status").textContent = label;
    $("b-status").className = "status " + cls;
    const n = networkByDate.get(date);
    $("b-network").textContent = "Whole ETS network that day: " + fmt(n.pred) + " trips predicted" +
      (n.actual === null ? "" : ", " + fmt(n.actual) + " actual") + ". Weather: " +
      (r.forecast ? FC.weatherLabels[r.wx] : "observed (Open-Meteo archive)") + ".";
    renderWhy(r, dist);
    renderActions(r, dist, pct);
    drawTrend(k, date);
  }

  function renderWhy(r, dist) {
    const items = D.temporal.map((f, i) => ({ f, value: r.shap[i] }))
      .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
    const top = items.slice(0, 6);
    // every number is rounded once, and "Other conditions" takes the rounding remainder, so the bars, the
    // total and the prediction always add up exactly (normal level + bars = predicted trips)
    const level = Math.round(r.districtLevel), predR = Math.round(r.pred);
    const list = top.map((it) => ({ name: describe(it.f, r), value: Math.round(it.value) }));
    // level correction (06/07 without --frozen): the demand-period contribution is always its own bar,
    // first after the normal level, and never folded into "Other conditions"
    if (typeof r.level === "number") list.unshift({ name: LEVEL_NAME, value: Math.round(r.level) });
    const shown = list.reduce((s, x) => s + x.value, 0);
    list.push({ name: "Other conditions (" + (items.length - 6) + ")", value: predR - level - shown });
    const up = top.filter((it) => it.value > 0).slice(0, 3).map((it) => describe(it.f, r));
    $("why-lead").textContent = up.length
      ? "Main reasons for extra trips: " + up.join("; ") + "."
      : "No condition on this day adds trips; the prediction sits at or below the district's normal level.";
    $("baseline").textContent = "Normal level for " + dist.name.replace("W.P. ", "") +
      " (set by its population and income): " + fmt(r.districtLevel) + " trips";
    $("factors").innerHTML = shapChart(list, level, predR, dist.name.replace("W.P. ", ""), widthOf($("factors"), 720));
    const NAMES = { day_of_week: "Day of week", is_weekend: "Weekend", month: "Month", is_public_holiday: "Public holiday",
      is_holiday_eve: "Holiday eve", days_to_festival: "Days to next festival", days_since_festival: "Days since last festival",
      is_festive_period: "Festive period", is_ramadan: "Ramadan", temp_mean_c: "Average temperature", rain_mm: "Rainfall" };
    const tb = $("inputs");
    tb.innerHTML = "";
    const addRow = (a, b, c) => {
      const tr = document.createElement("tr");
      [a, b, c].forEach((t) => { const td = document.createElement("td"); td.textContent = t; tr.appendChild(td); });
      tb.appendChild(tr);
    };
    if (typeof r.level === "number") {
      addRow(LEVEL_NAME, r.date >= LEVEL_START ? "Demand period from " + shortDate(LEVEL_START) : "Before " + shortDate(LEVEL_START),
        signed(r.level));
    }
    D.temporal.forEach((f, i) => addRow(NAMES[f] || f, describe(f, r), signed(r.shap[i])));
    if (dist.population_k !== undefined) {
      addRow("District population", fmt(dist.population_k * 1000), "");
      addRow("Median household income", "RM " + fmt(dist.income), signed(r.districtLevel - r.base) + " (both)");
    }
    $("factor-total").textContent = fmt(level) + " normal level " + signed(predR - level) +
      " from this day's conditions = " + fmt(predR) + " trips predicted";
  }

  // ---- TreeSHAP waterfall (DSC651 chart chooser: "changes to a total" -> waterfall chart).
  //      It starts at the district's normal level, each condition moves the running total up (navy) or down (grey),
  //      and it ends at the prediction (blue, the one accent colour; no red/green, so the reader judges good or bad). Bars float, so no axis is cut off: the length of
  //      each bar is exactly its number of trips.
  const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  // charts are drawn at the width they are shown at, so text stays at its real size on phones and desktops
  const widthOf = (el, max) => Math.max(300, Math.min(max, Math.floor((el && el.clientWidth) || max)));
  function shapChart(list, level, pred, place, width) {
    const W = width || 720, narrow = W < 520;                          // phones: the name sits above its bar
    const rowH = narrow ? 40 : 28, labelW = narrow ? 0 : 300, padR = narrow ? 56 : 78, top = 24, padL = narrow ? 6 : 0;
    const rows2 = [{ name: "Normal level for " + place, kind: "start" }]
      .concat(list.map((x) => ({ name: x.name, value: x.value, kind: "step" })))
      .concat([{ name: "Predicted trips", kind: "end" }]);
    const H = top + rows2.length * rowH + 6;
    let run = level, lo = level, hi = level;
    list.forEach((x) => { run += x.value; lo = Math.min(lo, run); hi = Math.max(hi, run); });
    lo = Math.min(lo, pred); hi = Math.max(hi, pred);
    const span = Math.max(hi - lo, 20);
    const x0 = labelW + 10 + padL, x1 = W - padR;
    const X = (v) => x0 + (v - (lo - span * 0.08)) / (span * 1.16) * (x1 - x0);
    let svg = '<svg class="chart wf" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Waterfall of TreeSHAP contributions in trips, from ' +
      fmt(level) + " to " + fmt(pred) + '" font-family="sans-serif" font-size="13">';
    // axis in trips along the top, so every bar can be read against a scale
    const raw = span * 1.16 / 4, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const tk = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= raw);
    for (let v = Math.ceil((lo - span * 0.08) / tk) * tk; v <= hi + span * 0.08; v += tk) {
      svg += '<line class="wf-grid" x1="' + X(v).toFixed(1) + '" x2="' + X(v).toFixed(1) + '" y1="' + (top - 4) + '" y2="' + (H - 4) + '"></line>';
      svg += '<text class="wf-tick" x="' + X(v).toFixed(1) + '" y="' + (top - 9) + '" text-anchor="middle">' + fmt(v) + "</text>";
    }
    run = level;
    rows2.forEach((row, i) => {
      const yTop = top + i * rowH, yMid = narrow ? yTop + 27 : yTop + rowH / 2;
      svg += '<text class="wf-name' + (row.kind === "step" ? "" : " wf-key") + '" x="0" y="' + (narrow ? yTop + 12 : yMid + 4) + '">' + esc(row.name) + "</text>";
      if (row.kind === "start" || row.kind === "end") {
        const v = row.kind === "start" ? level : pred;
        svg += '<line class="' + (row.kind === "end" ? "wf-end" : "wf-start") + '" x1="' + X(v).toFixed(1) + '" x2="' + X(v).toFixed(1) +
          '" y1="' + (narrow ? yTop + 18 : yTop + 3) + '" y2="' + (yTop + rowH - 3) + '"></line>';
        svg += '<text class="wf-val wf-key' + (row.kind === "end" ? " wf-endtxt" : "") + '" x="' + (X(v) + 8).toFixed(1) + '" y="' + (yMid + 4) + '">' + fmt(v) + "</text>";
        return;
      }
      const from = run, to = run + row.value; run = to;
      const a2 = X(Math.min(from, to)), w = Math.max(Math.abs(X(to) - X(from)), 1.5);
      const up = row.value >= 0;
      const bTop = narrow ? yTop + 19 : yTop + 5, bH = narrow ? 16 : rowH - 10;
      svg += '<rect class="' + (up ? "wf-up" : "wf-down") + '" x="' + a2.toFixed(1) + '" y="' + bTop + '" width="' + w.toFixed(1) + '" height="' + bH +
        '"><title>' + esc(row.name) + ": " + signed(row.value) + " trips</title></rect>";
      // thin connector to the next row: the running total carries on from where this bar ends
      svg += '<line class="wf-link" x1="' + X(to).toFixed(1) + '" x2="' + X(to).toFixed(1) + '" y1="' + (bTop + bH) + '" y2="' + (bTop + rowH) + '"></line>';
      const tx = up ? a2 + w + 6 : a2 - 6;
      svg += '<text class="wf-val" x="' + tx.toFixed(1) + '" y="' + (yMid + 4) + '" text-anchor="' + (up ? "start" : "end") + '">' + signed(row.value) + "</text>";
    });
    return svg + "</svg>";
  }

  // ---- recommended actions (report Algorithm 3.2, GENERATE_RECOMMENDATIONS):
  //      rules on the surge level plus the strongest TreeSHAP factors for that day
  const FESTIVE = ["days_to_festival", "days_since_festival", "is_festive_period", "is_holiday_eve", "is_public_holiday"];
  function recommend(r, dist, pct) {
    const place = dist.name.replace("W.P. ", "");
    const v = r.v;
    const out = [];
    if (pct >= 15) {
      out.push("Add coaches or extra ETS services on departures from " + place + ", and roster extra ticketing and platform staff.");
    } else if (pct >= 5) {
      out.push("Keep standby coaches ready and add counter staff for the peak departure hours at " + place + ".");
    } else if (pct <= -5) {
      out.push("Run the normal timetable; a suitable day for planned maintenance or staff leave at " + place + ".");
    } else {
      out.push("Run the normal timetable and staffing at " + place + ".");
    }
    const shap = {};
    D.temporal.forEach((f, i) => (shap[f] = r.shap[i]));
    const festivePush = FESTIVE.reduce((s, f) => s + Math.max(shap[f], 0), 0);
    const fest = r.festival || "the festival";
    if (festivePush >= 0.05 * r.pred && pct >= 5) {
      if (v.days_to_festival <= 7 && v.days_to_festival <= v.days_since_festival) {
        out.push("Outbound festive travel before " + fest + ": prioritise departures in the days before it and expect a return wave after it.");
      } else if (v.days_since_festival <= 7) {
        out.push("Return travel after " + fest + ": plan extra capacity on return journeys.");
      } else if (v.is_holiday_eve) {
        out.push("Eve of " + (r.holiday || "a public holiday") + ": expect the heaviest departures in the afternoon and evening.");
      } else if (v.is_public_holiday) {
        out.push("Public holiday (" + r.holiday + "): expect leisure trips spread through the day.");
      }
    }
    if (v.rain_mm >= 20) {
      out.push("Heavy rain expected (" + v.rain_mm.toFixed(0) + " mm): prepare for crowded sheltered platforms and possible delays; check flood alerts.");
    }
    if (v.is_ramadan && shap.is_ramadan < 0) {
      out.push("Ramadan lowers demand; expect it to build sharply in the final week before Hari Raya.");
    }
    if (r.forecast && r.wx === 2) {
      out.push(window.ETS_PUBLIC
        ? "This far ahead the weather is a monthly average; it switches to a real weather forecast automatically within 16 days of the date."
        : "This far ahead the weather is a monthly average; press Update forecast within 16 days of the date for a real weather forecast.");
    }
    return out;
  }
  function renderActions(r, dist, pct) {
    const ul = $("actions");
    ul.innerHTML = "";
    recommend(r, dist, pct).forEach((t) => {
      const li = document.createElement("li");
      li.textContent = t;
      ul.appendChild(li);
    });
  }

  // ---- trend chart: 21 days centred on the selected date (inline SVG)
  function drawTrend(k, date) {
    const box = $("trend");
    if (!date) { box.innerHTML = ""; return; }
    const pts = [];
    for (let i = -10; i <= 10; i++) {
      const d = shiftDate(date, i);
      const r = byKey.get(k + "|" + d);
      if (r) pts.push({ i, d, actual: r.actual, pred: r.pred, normal: r.normalSameWeekday, fest: r.v.is_festive_period ? (r.festival || "Festive") : "" });
    }
    if (!pts.length) { box.innerHTML = "<p>No data around this date.</p>"; return; }
    const W = widthOf(box, 1080), H = W < 520 ? 260 : 320, m = { l: W < 520 ? 46 : 60, r: W < 520 ? 80 : 96, t: 26, b: 30 };   // right margin holds the line names
    const vals = pts.flatMap((p) => (p.actual === null ? [p.pred, p.normal] : [p.actual, p.pred, p.normal]));
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const pad = Math.max((hi - lo) * 0.12, 5);
    lo = Math.max(0, lo - pad); hi = hi + pad;
    const rawStep = (hi - lo) / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const tick = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= rawStep);
    lo = Math.floor(lo / tick) * tick; hi = Math.ceil(hi / tick) * tick;
    const x = (i) => m.l + (i + 10) / 20 * (W - m.l - m.r);
    const y = (v) => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);
    const line = (key) => {
      let d = "", pen = false;
      pts.forEach((p) => {
        if (p[key] === null) { pen = false; return; }
        d += (pen ? "L" : "M") + x(p.i).toFixed(1) + "," + y(p[key]).toFixed(1);
        pen = true;
      });
      return d;
    };
    let svg = '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Actual and predicted trips for 21 days" ' +
      'font-family="sans-serif" font-size="12">';
    svg += '<g fill="#000000">';
    for (let v = lo; v <= hi + 1e-9; v += tick) {
      svg += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#000000" stroke-opacity="0.15"></line>';
      svg += '<text x="' + (m.l - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + fmt(v) + "</text>";
    }
    (W < 520 ? [-10, 0, 10] : [-10, -5, 0, 5, 10]).forEach((i) => {
      const d = new Date(shiftDate(date, i) + "T00:00:00");
      const anchor = i === -10 ? "start" : i === 10 ? "end" : "middle";
      svg += '<text x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="' + anchor + '">' + d.getDate() + " " +
        MONTHS[d.getMonth()].slice(0, 3) + "</text>";
    });
    svg += "</g>";
    // festive travel periods as shaded spans on the timeline (DSC651 Topic 3: timeline combined with a span chart)
    const stepW = (W - m.l - m.r) / 20;
    let runStart = null;
    pts.concat([{ i: 99, fest: "" }]).forEach((p, j, all) => {
      const prev = all[j - 1];
      if (p.fest && (!prev || prev.fest !== p.fest || p.i !== prev.i + 1)) runStart = p;
      if (runStart && (!p.fest || p.fest !== runStart.fest || (prev && p.i !== prev.i + 1)) && prev && prev.fest) {
        const xa = Math.max(m.l, x(runStart.i) - stepW / 2), xb = Math.min(W - m.r, x(prev.i) + stepW / 2);
        svg += '<rect class="fest" x="' + xa.toFixed(1) + '" y="' + m.t + '" width="' + (xb - xa).toFixed(1) + '" height="' + (H - m.t - m.b) + '"></rect>';
        svg += '<text class="fest-lbl" x="' + ((xa + xb) / 2).toFixed(1) + '" y="' + (m.t - 8) + '" text-anchor="middle">' + esc(runStart.fest) + " travel period</text>";
        runStart = p.fest ? p : null;
      }
    });
    // selected date: a thin solid rule (solid lines only, no dashes)
    svg += '<line class="seldate" x1="' + x(0) + '" x2="' + x(0) + '" y1="' + m.t + '" y2="' + (H - m.b) + '"></line>';
    // a normal day (same-weekday average of ordinary days): thin, light grey, solid - context, not the story
    svg += '<path class="normal" d="' + line("normal") + '" fill="none" stroke="#aab2bf" stroke-width="1.5"></path>';
    svg += '<path d="' + line("actual") + '" fill="none" stroke="#000000" stroke-width="2"></path>';
    svg += '<path class="pline" d="' + line("pred") + '" fill="none" stroke="#1e6fd9" stroke-width="2"></path>';
    // small dots on every predicted day: a second cue besides colour, so red and black stay apart for colour-blind users
    pts.forEach((p) => { svg += '<circle class="pdot" cx="' + x(p.i).toFixed(1) + '" cy="' + y(p.pred).toFixed(1) + '" r="2.6" fill="#1e6fd9"></circle>'; });
    // annotate the peak, the single most important point (DSC651 Topic 1: read peaks, lows and turning points)
    const peakKey = pts.some((p) => p.actual !== null) ? "actual" : "pred";
    const peak = pts.filter((p) => p[peakKey] !== null).reduce((a, p) => (p[peakKey] > a[peakKey] ? p : a));
    const pd = new Date(peak.d + "T00:00:00");
    const pTxt = (peakKey === "actual" ? "Peak " : "Forecast peak ") + fmt(peak[peakKey]) + ", " + DAYS[(pd.getDay() + 6) % 7].slice(0, 3) + " " + pd.getDate() + " " + MONTHS[pd.getMonth()].slice(0, 3);
    const px = Math.min(Math.max(x(peak.i), m.l + 70), W - m.r - 70);
    svg += '<text class="peak-lbl" x="' + px.toFixed(1) + '" y="' + (y(peak[peakKey]) - 10).toFixed(1) + '" text-anchor="middle">' + pTxt + "</text>";
    const sel0 = pts.find((p) => p.i === 0);
    if (sel0) svg += '<circle class="psel" cx="' + x(0) + '" cy="' + y(sel0.pred) + '" r="5" fill="#1e6fd9"></circle>';
    // name each line at its right end (direct labels instead of a legend), nudged apart so they never overlap
    const lastOf = (key) => { for (let j = pts.length - 1; j >= 0; j--) if (pts[j][key] !== null) return pts[j]; return null; };
    const tags = [["actual", "Actual", "lbl-act"], ["pred", "Predicted", "lbl-pred"], ["normal", "Normal day", "lbl-norm"]]
      .map(([key, name, cls]) => { const p = lastOf(key); return p && { name, cls, x: x(p.i) + 6, y: y(p[key]) + 4 }; })
      .filter(Boolean).sort((a, b) => a.y - b.y);
    for (let j = 1; j < tags.length; j++) tags[j].y = Math.max(tags[j].y, tags[j - 1].y + 17);
    const over = tags.length ? tags[tags.length - 1].y - (H - m.b) : 0;
    if (over > 0) tags.forEach((t) => (t.y -= over));
    tags.forEach((t) => { svg += '<text class="lbl ' + t.cls + '" x="' + t.x.toFixed(1) + '" y="' + t.y.toFixed(1) + '" font-weight="600">' + t.name + "</text>"; });
    const step = (W - m.l - m.r) / 20;
    pts.forEach((p) => {
      svg += '<rect class="hit" data-d="' + p.d + '" x="' + (x(p.i) - step / 2) + '" y="' + m.t + '" width="' + step +
        '" height="' + (H - m.t - m.b) + '" fill="transparent" cursor="pointer"><title>' + longDate(p.d) + ": " +
        (p.actual === null ? "forecast " + fmt(p.pred) : "actual " + fmt(p.actual) + ", predicted " + fmt(p.pred)) +
        ", normal day " + fmt(p.normal) + " trips (click to select)</title></rect>";
    });
    svg += "</svg>";
    const known = pts.filter((p) => p.actual !== null);
    let note;
    if (!known.length) {
      note = "Forecast only: these days have not happened yet, so there is no actual line to compare.";
    } else {
      const errAvg = known.reduce((a, p) => a + Math.abs(p.pred - p.actual), 0) / known.length;
      const actAvg = known.reduce((a, p) => a + p.actual, 0) / known.length;
      const normAvg = known.reduce((a, p) => a + Math.abs(p.normal - p.actual), 0) / known.length;
      note = "Over the " + known.length + " days with actual figures the prediction was off by " + fmt(errAvg) +
        " trips a day on average (" + (errAvg / actAvg * 100).toFixed(1) + "% of actual demand); simply expecting a " +
        "normal day would have been off by " + fmt(normAvg) + " (" + (normAvg / actAvg * 100).toFixed(1) + "%)." +
        (known.length < pts.length ? " The rest are forecasts." : "");
    }
    box.innerHTML = svg + "<p>" + note + "</p>";
    // the heading states the finding, not just the topic
    $("trend-title").textContent = known.length
      ? "Around this date the prediction was off by " +
        (known.reduce((a, p) => a + Math.abs(p.pred - p.actual), 0) / known.reduce((a, p) => a + p.actual, 0) * 100).toFixed(1) +
        "% a day"
      : "Forecast peaks at " + fmt(peak.pred) + " trips on " + longDate(peak.d);

    box.querySelectorAll(".hit").forEach((rect) => {
      const p = pts.find((q) => q.d === rect.dataset.d);
      rect.addEventListener("click", () => { dateIn.value = p.d; render(); });
    });
  }

  // ---- biggest predicted surges
  function renderPeaks() {
    const avg = {};
    rows.forEach((r) => ((avg[r.district] = avg[r.district] || []).push(r.pred)));
    const big = new Set(Object.keys(avg).filter((k) => avg[k].reduce((a, b) => a + b, 0) / avg[k].length >= 100).map(Number));
    const pool = FC ? rows.filter((r) => r.forecast && r.date >= FC.issued) : rows;
    if (FC) {
      $("peaks-title").textContent = "Biggest upcoming surge in each district";
      $("peaks-hint").textContent = "Each district's busiest day from " + shortDate(FC.issued) + " onward. Bar: extra trips " +
        "above a normal day, longest first. Select one to open it.";
    }
    const ranked = pool.filter((r) => big.has(r.district))
      .map((r) => ({ r, pct: (r.pred / r.normalSameWeekday - 1) * 100, extra: r.pred - r.normalSameWeekday }))
      .sort((a, b) => b.extra - a.extra)
      .filter((x, i, all) => all.findIndex((y) => y.r.district === x.r.district) === i);   // biggest per district
    renderMap(ranked);
    ranked.splice(12);
    const ol = $("peaks");
    const most = ranked.length ? ranked[0].extra : 1;          // bars start at zero and share one scale
    ranked.forEach(({ r, pct, extra }) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      const name = D.districts[r.district].name.replace("W.P. ", "");
      const day = shortDate(r.date) + (r.festival ? ", " + r.festival : "");
      b.setAttribute("aria-label", name + ": +" + fmt(extra) + " trips (+" + pct.toFixed(0) + "%) above a normal day, " +
        longDate(r.date) + (r.festival ? ", " + r.festival : "") + ". Open this day.");
      b.innerHTML = '<span class="pk-name">' + esc(name) + '</span><span class="pk-day">' + esc(day) + "</span>" +
        '<span class="pk-bar"><i style="width:' + Math.max(2, extra / most * 100).toFixed(1) + '%"></i></span>' +
        '<span class="pk-val">+' + fmt(extra) + " <small>(+" + pct.toFixed(0) + "%)</small></span>";
      b.addEventListener("click", () => openDay(r.district, r.date));
      li.appendChild(b);
      ol.appendChild(li);
    });
    if (ranked.length) {                                      // the heading states the finding
      $("peaks-title").textContent = D.districts[ranked[0].r.district].name.replace("W.P. ", "") +
        " has the biggest " + (FC ? "upcoming " : "") + "surge: +" + fmt(ranked[0].extra) + " trips on " + shortDate(ranked[0].r.date);
    }
    return ranked[0];
  }

  // ---- where the surges are: proportional symbol map (DSC651 Topic 3 spatial-temporal; Chapter 5 spatial utility).
  //      Each circle sits at the mean position of the district's ETS stations; circle AREA = extra trips on the district's
  //      busiest upcoming day. Grey for all, the blue accent only for the largest, so the eye goes there first.
  const POS = { "W.P. Kuala Lumpur": [3.140, 101.680], "Petaling": [3.116, 101.565], "Gombak": [3.319, 101.575], "Ulu Selangor": [3.511, 101.638],
    "Ulu Langat": [2.983, 101.791], "Klang": [3.043, 101.449], "Muallim": [3.756, 101.461], "Batang Padang": [4.082, 101.250], "Kampar": [4.300, 101.154],
    "Kinta": [4.533, 101.058], "Kuala Kangsar": [4.793, 100.956], "Larut dan Matang": [4.854, 100.740], "Kerian": [5.067, 100.517],
    "Seberang Perai Selatan": [5.164, 100.478], "Seberang Perai Tengah": [5.363, 100.460], "Seberang Perai Utara": [5.437, 100.433],
    "Kuala Muda": [5.732, 100.481], "Kota Setar": [6.153, 100.367], "Perlis": [6.546, 100.296], "Seremban": [2.719, 101.941],
    "Rembau": [2.590, 102.092], "Tampin": [2.583, 102.612], "Alor Gajah": [2.464, 102.226], "Jasin": [2.463, 102.397],
    "Segamat": [2.403, 102.962], "Kluang": [1.978, 103.344], "Kulai": [1.662, 103.600], "Johor Bahru": [1.500, 103.739] };
  // Background context (drawn in light grey, DSC651 Modul p47: grey for context; Topic 3 p21 connection map):
  // land from Natural Earth 1:50m (public domain), clipped and simplified; the ETS line through its stations in order.
  const LAND = {"Thailand":[[[100.793,6.995],[101.018,6.861],[101.154,6.875],[101.302,6.908],[101.401,6.9],[101.498,6.865],[101.614,6.754],[101.799,6.475],[102.101,6.242],[102.068,6.185],[102.055,6.097],[101.936,5.979],[101.874,5.825],[101.791,5.779],[101.72,5.771],[101.678,5.779],[101.65,5.796],[101.601,5.877],[101.556,5.908],[101.257,5.789],[101.191,5.669],[101.114,5.637],[100.982,5.771],[100.993,5.846],[101.076,5.956],[101.087,6.034],[101.076,6.166],[101.054,6.243],[100.989,6.258],[100.874,6.245],[100.817,6.332],[100.794,6.426],[100.754,6.46],[100.716,6.481],[100.629,6.448],[100.345,6.55],[100.261,6.683],[100.217,6.687],[100.177,6.672],[100.119,6.442],[99.869,6.75],[99.75,6.837],[99.75,7.0],[100.793,6.995]]],"Singapore":[[[103.82,1.265],[103.65,1.326],[103.705,1.423],[103.818,1.447],[103.961,1.392],[103.996,1.365],[103.97,1.331],[103.82,1.265]]],"Malaysia":[[[100.138,6.489],[100.161,6.642],[100.177,6.672],[100.217,6.687],[100.261,6.683],[100.345,6.55],[100.629,6.448],[100.716,6.481],[100.754,6.46],[100.794,6.426],[100.817,6.332],[100.874,6.245],[100.989,6.258],[101.054,6.243],[101.076,6.166],[101.087,6.034],[101.076,5.956],[100.993,5.846],[100.982,5.771],[101.114,5.637],[101.191,5.669],[101.257,5.789],[101.556,5.908],[101.601,5.877],[101.65,5.796],[101.678,5.779],[101.72,5.771],[101.791,5.779],[101.874,5.825],[101.936,5.979],[102.055,6.097],[102.068,6.185],[102.101,6.242],[102.274,6.203],[102.34,6.172],[102.534,5.863],[102.79,5.645],[102.899,5.564],[102.982,5.525],[103.097,5.408],[103.197,5.262],[103.416,4.85],[103.454,4.669],[103.469,4.393],[103.421,3.977],[103.362,3.769],[103.373,3.671],[103.454,3.521],[103.429,3.379],[103.445,3.261],[103.439,2.933],[103.485,2.837],[103.537,2.775],[103.812,2.58],[103.832,2.508],[103.968,2.261],[104.219,1.723],[104.288,1.481],[104.28,1.416],[104.25,1.389],[104.176,1.365],[104.115,1.412],[104.094,1.446],[104.101,1.488],[104.076,1.53],[103.981,1.624],[103.992,1.455],[103.915,1.447],[103.817,1.477],[103.695,1.45],[103.55,1.333],[103.48,1.329],[103.4,1.498],[103.357,1.546],[102.897,1.792],[102.727,1.856],[102.548,2.042],[102.146,2.248],[101.89,2.449],[101.781,2.574],[101.52,2.684],[101.407,2.813],[101.351,2.839],[101.296,2.885],[101.354,3.011],[101.3,3.253],[101.115,3.472],[101.025,3.625],[100.851,3.777],[100.715,3.966],[100.796,4.023],[100.76,4.097],[100.661,4.226],[100.615,4.373],[100.615,4.652],[100.473,5.044],[100.353,5.588],[100.374,5.778],[100.343,5.984],[100.263,6.183],[100.158,6.324],[100.119,6.442],[100.138,6.489]],[[104.173,2.721],[104.147,2.728],[104.129,2.767],[104.185,2.872],[104.223,2.774],[104.222,2.732],[104.173,2.721]],[[100.264,5.267],[100.191,5.283],[100.204,5.447],[100.246,5.468],[100.31,5.438],[100.339,5.41],[100.289,5.295],[100.264,5.267]],[[99.919,6.359],[99.866,6.297],[99.823,6.313],[99.783,6.272],[99.75,6.265],[99.75,6.41],[99.848,6.466],[99.919,6.359]],[[101.268,2.97],[101.274,3.033],[101.311,3.067],[101.328,3.048],[101.319,2.988],[101.268,2.97]]]};
  const LINE = [[6.662,100.321],[6.43,100.27],[6.185,100.365],[6.121,100.368],[5.817,100.475],[5.647,100.487],[5.48,100.499],[5.363,100.46],[5.164,100.478],[5.125,100.493],[5.01,100.542],[4.854,100.74],[4.783,100.857],[4.773,100.942],[4.823,101.069],[4.597,101.074],[4.469,101.041],[4.3,101.154],[4.172,101.188],[3.992,101.312],[3.8262,101.404],[3.6853,101.5186],[3.554,101.639],[3.4686,101.6378],[3.319,101.575],[3.2064,101.5806],[3.2087,101.6285],[3.1395,101.6936],[3.134,101.6865],[3.0763,101.711],[2.9833,101.7906],[2.719,101.941],[2.59,102.092],[2.464,102.226],[2.463,102.397],[2.583,102.612]];
  const SPUR = [[5.363,100.46],[5.394,100.366]];
  let lastRanked = null;
  function renderMap(all) {
    lastRanked = all;
    const box = $("map");
    if (!box) return;
    const pts = all.filter((x) => POS[D.districts[x.r.district].name] && x.extra > 0);
    if (!pts.length) { box.innerHTML = ""; return; }
    const latLo = 1.2, latHi = 7.0, lonLo = 99.75, lonHi = 104.5;       // same box the land was clipped to
    const W = widthOf(box, 680), narrow = W < 520;                       // phones: full-width map, names are in the bar chart above
    const k = narrow ? (W - 40) / (lonHi - lonLo) : 62, ox = narrow ? 30 : 80, H = Math.round((latHi - latLo) * k);
    const X = (lon) => ox + (lon - lonLo) * k, Y = (lat) => (latHi - lat) * k;
    const path = (ring) => ring.map((p, i) => (i ? "L" : "M") + X(p[0]).toFixed(1) + "," + Y(p[1]).toFixed(1)).join("") + "Z";
    const line = (l) => l.map((p, i) => (i ? "L" : "M") + X(p[1]).toFixed(1) + "," + Y(p[0]).toFixed(1)).join("");
    const most = Math.max(...pts.map((x) => x.extra));
    const R = (v) => 4 + 20 * Math.sqrt(v / most);                     // area, not radius, is proportional to the value
    let svg = '<svg class="chart map" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Map of the biggest upcoming surge in each district along the ETS line" ' +
      'font-family="sans-serif" font-size="12">';
    svg += '<clipPath id="mapclip"><rect x="' + X(lonLo) + '" y="0" width="' + ((lonHi - lonLo) * k) + '" height="' + H + '"></rect></clipPath><g clip-path="url(#mapclip)">';
    LAND.Thailand.forEach((r) => { svg += '<path class="m-land m-th" d="' + path(r) + '"></path>'; });
    LAND.Malaysia.concat(LAND.Singapore || []).forEach((r) => { svg += '<path class="m-land" d="' + path(r) + '"></path>'; });
    svg += '<path class="m-rail" d="' + line(LINE) + '"></path><path class="m-rail" d="' + line(SPUR) + '"></path></g>';
    svg += '<text class="m-geo" x="' + X(narrow ? 102.2 : 101.2) + '" y="' + Y(6.75) + '">THAILAND</text>';
    svg += '<text class="m-geo" x="' + X(99.8) + '" y="' + Y(3.3) + '">Strait of</text><text class="m-geo" x="' + X(99.8) + '" y="' + (Y(3.3) + 13) + '">Malacca</text>';
    const pb = pts.find((x) => D.districts[x.r.district].name === "Perlis");          // keep the end label clear of the Perlis circle
    const pbR = (pb ? R(pb.extra) : 0) + 8;
    svg += '<text class="m-sub" x="' + (X(LINE[0][1]) + (narrow ? pbR : -pbR)).toFixed(1) + '" y="' + (Y(LINE[0][0]) + 4).toFixed(1) + '" text-anchor="' + (narrow ? "start" : "end") + '">Padang Besar</text>';
    const g = LINE[LINE.length - 1];
    svg += '<text class="m-sub" x="' + (X(g[1]) + 14).toFixed(1) + '" y="' + (Y(g[0]) + 18).toFixed(1) + '">Gemas</text>';
    const order = pts.slice().sort((a, b) => b.extra - a.extra);
    order.slice().reverse().forEach((x) => {                           // small circles drawn last stay clickable
      const p = POS[D.districts[x.r.district].name];
      svg += '<circle class="m-dot' + (x === order[0] ? " m-top" : "") + '" data-k="' + x.r.district + '" data-d="' + x.r.date + '" cx="' + X(p[1]).toFixed(1) +
        '" cy="' + Y(p[0]).toFixed(1) + '" r="' + R(x.extra).toFixed(1) + '"><title>' + esc(D.districts[x.r.district].name.replace("W.P. ", "")) +
        ": +" + fmt(x.extra) + " trips on " + shortDate(x.r.date) + (x.r.festival ? ", " + esc(x.r.festival) : "") + " (click to open)</title></circle>";
    });
    // label the five largest directly, to the side, with a leader line
    const lab = order.slice(0, narrow ? 1 : 5).map((x) => { const p = POS[D.districts[x.r.district].name]; return { x, cx: X(p[1]), cy: Y(p[0]), y: Y(p[0]) + 4 }; })
      .sort((a, b) => a.y - b.y);
    for (let j = 1; j < lab.length; j++) lab[j].y = Math.max(lab[j].y, lab[j - 1].y + 32);
    lab.forEach((l) => {
      const tx = narrow ? Math.min(l.cx + R(l.x.extra) + 14, W - 130) : W - 235;
      svg += '<line class="m-lead" x1="' + (l.cx + R(l.x.extra) + 2).toFixed(1) + '" y1="' + l.cy.toFixed(1) + '" x2="' + (tx - 6) + '" y2="' + (l.y - 4).toFixed(1) + '"></line>';
      svg += '<text class="m-lbl' + (l.x === order[0] ? " m-lbl-top" : "") + '" x="' + tx + '" y="' + l.y.toFixed(1) + '">' + esc(D.districts[l.x.r.district].name.replace("W.P. ", "")) +
        " +" + fmt(l.x.extra) + "</text>";
      svg += '<text class="m-sub" x="' + tx + '" y="' + (l.y + 14).toFixed(1) + '">' + shortDate(l.x.r.date) + (l.x.r.festival ? ", " + esc(l.x.r.festival) : "") + "</text>";
    });
    // size key: two reference circles, so the reader can judge an area (DSC651 Modul p48: explain what size encodes)
    const nice = (v) => { const m = Math.pow(10, Math.floor(Math.log10(v))); return [1, 2, 5, 10].map((q) => q * m).filter((q) => q <= v).pop(); };
    const big = nice(most), small = nice(most / 8);
    const kx = narrow ? 8 : W - 235, ky = H - 22;
    svg += '<text class="m-sub" x="' + kx + '" y="' + (ky - 2 * R(big) - 10).toFixed(1) + '">Circle area = extra trips</text>';
    [[big, 0], [small, 2 * R(big) + 34]].forEach(([v, dx]) => {
      svg += '<circle class="m-key" cx="' + (kx + R(big) + dx).toFixed(1) + '" cy="' + (ky - R(v)).toFixed(1) + '" r="' + R(v).toFixed(1) + '"></circle>';
      svg += '<text class="m-sub" x="' + (kx + R(big) + dx).toFixed(1) + '" y="' + (ky + 14) + '" text-anchor="middle">+' + fmt(v) + "</text>";
    });
    box.innerHTML = svg + "</svg>";
    box.querySelectorAll("circle.m-dot").forEach((c) => c.addEventListener("click", () => openDay(c.dataset.k, c.dataset.d)));
    // the title says what the map adds to the bar chart: WHERE the big surges are (not which is biggest again)
    const KLLAT = POS["W.P. Kuala Lumpur"][0];
    const top5 = order.slice(0, 5), north = top5.filter((x) => POS[D.districts[x.r.district].name][0] > KLLAT + 0.15).length;
    const WORD = ["None", "One", "Two", "Three", "Four", "Five"];
    $("map-title").textContent = WORD[north] + " of the " + (top5.length === 5 ? "five" : WORD[top5.length].toLowerCase()) +
      " largest surges " + (north === 1 ? "is" : "are") + " north of Kuala Lumpur";
  }

  // ---- views (tabs). Keyboard: arrows move between tabs (WAI-ARIA tabs pattern). The view is kept in the URL hash.
  const TABS = ["day", "surges", "data"];
  function showTab(name, focus) {
    if (!TABS.includes(name)) name = "day";
    document.querySelectorAll("#main > section[data-tab]").forEach((s) => (s.hidden = s.dataset.tab !== name));
    document.querySelectorAll('#tabs [role="tab"]').forEach((b) => {
      const on = b.dataset.tab === name;
      b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
    document.body.dataset.view = name;
    try { history.replaceState(null, "", name === "day" ? location.pathname + location.search : "#" + name); } catch (e) { /* file:// */ }
    if (name !== "day") $("crumb").hidden = true;
    if (name === "day" && dateIn.value) render();
    if (name === "surges" && lastRanked) renderMap(lastRanked);
  }
  let rsz = 0, lastW = innerWidth;
  addEventListener("resize", () => {
    if (innerWidth === lastW) return; lastW = innerWidth;            // ignore height-only changes (phone toolbars)
    clearTimeout(rsz); rsz = setTimeout(() => showTab(document.body.dataset.view || "day"), 150);
  });
  window.ETS_TAB = showTab;
  document.querySelectorAll('#tabs [role="tab"]').forEach((b, i, all) => {
    b.addEventListener("click", () => { showTab(b.dataset.tab); scrollTo({ top: 0 }); });
    b.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (d) { e.preventDefault(); showTab(all[(i + d + all.length) % all.length].dataset.tab, true); }
    });
  });
  // opening a day from the surges view: switch view, and offer the way back
  function openDay(k, date) {
    sel.value = k; dateIn.value = date;
    showTab("day"); render(); $("crumb").hidden = false;
    $("layer-output").scrollIntoView({ behavior: "smooth", block: "start" });   // scroll-margin keeps it below the sticky tabs
  }
  $("crumb-back").addEventListener("click", () => { showTab("surges"); scrollTo({ top: 0 }); });

  // ---- wire up
  const predictBtn = $("predict");
  const markStale = () => { predictBtn.classList.add("stale"); $("stale-note").textContent = "Inputs changed: press Predict."; };
  const predict = () => { predictBtn.classList.remove("stale"); $("stale-note").textContent = ""; render(); };
  sel.addEventListener("change", markStale);
  dateIn.addEventListener("change", markStale);
  predictBtn.addEventListener("click", predict);
  $("prev").addEventListener("click", () => { if (dateIn.value > minDate) { dateIn.value = shiftDate(dateIn.value, -1); render(); } });
  $("next").addEventListener("click", () => { if (dateIn.value < maxDate) { dateIn.value = shiftDate(dateIn.value, 1); render(); } });

  const first = renderPeaks();
  const kl = D.districts.findIndex((d) => d.name.includes("Kuala Lumpur"));
  sel.value = first ? first.r.district : kl;
  dateIn.value = first ? first.r.date : minDate;
  render();
  showTab((location.hash || "").slice(1));

  const M = D.metrics;
  $("about-text").textContent = "Model: Random Forest (" + (DS.trees || 100) + " trees) implemented in NumPy, trained on ETS ridership from " +
    "2023 to 2025 with weather, public holidays, festivals and DOSM district data. Explanations: TreeSHAP. " +
    "On the 2026 validation data the network daily R² is " + M.network_r2 + " and the festive-day error is " +
    M.festive_mape + "%, against " + M.naive_festive_mape + "% for a simple same-weekday average. From May 2026 it ran " +
    "about 12% below actual demand as ridership grew. " +
    (D.levelCorrection
      ? "The dashboard therefore uses models retrained every month with a “" + LEVEL_NAME + "” input (data published " +
        D.levelCorrection.lagDays + " days earlier), which lowers the 2026 network error from " + D.levelCorrection.frozen_network_mape +
        "% to " + D.levelCorrection.network_mape + "%; it still ran " + Math.abs(D.levelCorrection.recent_bias_pct) + "% " +
        (D.levelCorrection.recent_bias_pct < 0 ? "below" : "above") + " actual demand from " + monthName(D.levelCorrection.recent_months[0]) +
        " to " + monthName(D.levelCorrection.recent_months[1]) + ", so treat forecasts as a slightly conservative estimate. Data prepared "
      : "Treat forecasts as a conservative estimate. Data prepared ") +
    D.generated + (FC ? "; forecast issued " + FC.generated : "") + ".";
  $("footer").textContent = "KTMB ETS Surge Predictor. Ridership: data.gov.my (KTMB). Weather: Open-Meteo. District data: DOSM. Map: Natural Earth. " +
    "Final Year Project, Muhammad Aiman bin Jamaluddin, FSKM UiTM.";

  // ---- light / dark mode (styling in style.css under [data-theme="dark"]; the choice is remembered per browser)
  const modeBtn = $("mode");
  const showMode = () => {
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    modeBtn.textContent = dark ? "Light mode" : "Dark mode";
    modeBtn.setAttribute("aria-pressed", String(dark));
  };
  if (modeBtn) {
    showMode();
    modeBtn.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("ets-mode", next); } catch (e) { /* storage blocked: mode still applies now */ }
      showMode();
    });
  }

  // ---- one-click data update (needs the dashboard opened through serve.py / Start Dashboard.bat)
  const U = { status: $("update-status"), prompt: $("update-prompt"), progress: $("update-progress"),
    log: $("update-log"), fc: $("update-forecast"), full: $("update-full") };
  const setButtons = (on) => { U.fc.disabled = !on; U.full.disabled = !on; };
  // the data date is context every view needs (DSC651 Topic 2 p6: time period and sources build trust)
  function showFresh(stale) {
    const f = $("fresh");
    f.innerHTML = "Actual data to <b>" + shortDate(lastActual) + "</b>" + (FC ? " &middot; forecast issued <b>" + shortDate(FC.issued) + "</b>" : "") +
      (stale ? ' &middot; <button type="button" class="linkish" id="fresh-go">Out of date: update it</button>' : "");
    const go = $("fresh-go"); if (go) go.addEventListener("click", () => window.ETS_TAB("data", true));
  }
  function showStatus(st) {
    const s = st.state || {};
    U.status.textContent = "Actual data to " + shortDate(lastActual) + ". " +
      (FC ? "Forecast issued " + shortDate(FC.issued) + "." : "No forecast yet.") +
      (s.last ? " Last updated here " + s.last + "." : "");
    if (st.public) {                       // hosted copy: updates are automatic, so no buttons or prompts
      window.ETS_PUBLIC = true;
      document.querySelector(".update-actions").hidden = true;
      if ($("update-help")) $("update-help").hidden = true;
      U.prompt.hidden = true;
      const sc = st.schedule;
      U.status.textContent = "Actual data to " + shortDate(lastActual) + ". " +
        (FC ? "Forecast issued " + shortDate(FC.issued) + ". " : "") +
        (sc ? "Updates automatically: weather forecast every day at " + sc.forecast +
          ", new ridership data on day " + sc.full_day + " of each month." : "");
      showFresh(false);
      return;
    }
    const stale = !FC || FC.issued < st.today;
    U.prompt.hidden = !(stale && !st.job.running);
    showFresh(stale && !st.job.running);
    if (stale) {
      U.prompt.textContent = FC ? "The forecast is from " + shortDate(FC.issued) + ". Update it for today's weather."
        : "No forecast yet. Run Update forecast.";
    }
  }
  const mins = (sec, pct) => (sec == null || (pct === 0 && !sec) ? "estimating time" :
    sec >= 90 ? "about " + Math.round(sec / 60) + " min left" : sec > 15 ? "under 2 min left" : "almost done");
  function showJob(j) {
    const run = $("update-run");
    if (!j.name) { run.hidden = true; $("update-details").hidden = true; return; }
    run.hidden = false;
    $("update-details").hidden = false;
    const bar = $("update-bar");
    bar.value = Math.round((j.progress || 0) * 100);
    $("update-pct").textContent = bar.value + "%";
    if (j.running) {
      $("update-eta").textContent = mins(j.eta, bar.value);
      U.progress.textContent = (j.name === "full" ? "Full data update" : "Updating forecast") + ": " +
        (j.phase || "working") + (j.steps > 1 ? " (step " + j.step + " of " + j.steps + ")" : "") + ".";
    } else {
      $("update-eta").textContent = j.ok ? "done" : "stopped";
      U.progress.textContent = j.ok ? "Updated at " + j.finished + "." :
        "The update stopped with an error at " + j.finished + ". The previous data is still shown; open Show details to see why.";
      if (!j.ok) $("update-details").open = true;
    }
    U.log.textContent = j.lines.join("\n");
    U.log.scrollTop = U.log.scrollHeight;
  }
  let polling = null;
  function poll() {
    fetch("/api/status", { cache: "no-store" }).then((r) => r.json()).then((st) => {
      showStatus(st);
      showJob(st.job);
      setButtons(!st.job.running);
      if (st.job.running && !polling) polling = setInterval(poll, 2000);
      if (!st.job.running && !st.job.ok && st.job.name) $("update-run").hidden = false;
      if (!st.job.running && polling) {
        clearInterval(polling);
        polling = null;
        if (st.job.ok) { U.progress.textContent = "Done. Loading the new data..."; setTimeout(() => location.reload(), 1500); }
      }
    }).catch(() => {
      U.status.textContent = "The update server is not responding. Close this page and start it again with Start Dashboard.bat.";
      setButtons(false);
    });
  }
  function start(mode) {
    if (mode === "full" && !window.confirm("A full data update downloads new ETS ridership and weather, rebuilds the " +
      "dataset and retrains the forecast model. It takes about 30 to 60 minutes. Start now?")) return;
    setButtons(false);
    U.prompt.hidden = true;
    fetch("/api/update?mode=" + mode, { method: "POST" }).then((r) => r.json()).then((res) => {
      if (res.error) U.progress.textContent = res.error;
      poll();
    });
  }
  U.fc.addEventListener("click", () => start("forecast"));
  U.full.addEventListener("click", () => start("full"));
  if (location.protocol === "file:") {
    setButtons(false);
    U.status.textContent = "Updates are off because this page was opened as a file. Open it with Start Dashboard.bat to update.";
    if (FC && FC.issued < new Date().toISOString().slice(0, 10)) {
      U.prompt.hidden = false;
      U.prompt.textContent = "The forecast is from " + shortDate(FC.issued) + ".";
    }
  } else {
    poll();
  }
})();

// ---- "How to use": tutorial video + guided spotlight tour (same idea as the pantun-coherence app's "Cara guna").
// The tour dims the page and highlights one part at a time with a plain-words note; Next / Back / Skip, arrow keys
// and Esc work. It opens by itself on a browser's first visit (remembered in localStorage) and again from the
// "How to use" button. Steps whose part is not on the page are skipped.
(function () {
  const $ = (id) => document.getElementById(id);
  // The video is served from GitHub through the jsDelivr CDN, so it does not use the home server's upload.
  // It is pinned to the commit that added it (jsDelivr can serve an old copy for up to 12 hours under "@main"):
  // after re-rendering the video, commit it and put the new commit id here.
  const VIDEO = "https://cdn.jsdelivr.net/gh/CaribbeanGreen/KTMB-ETS-Ridership-XAI@9eeaf41f5be094a702af576ebb6a4b282c172ead/dashboard/tutorial/how-to-use.mp4";
  const POSTER = VIDEO.replace(".mp4", ".jpg");
  const DONE_KEY = "ets-tour-done";

  const STEPS = [
    ["#district", "1. Choose a district",
     "Pick the area where passengers get on the train, for example Kuala Lumpur or Kinta (Ipoh)."],
    [".date-row", "2. Choose a date",
     "Type a date, or use the ‹ › arrows to move one day. Past days also show what really happened; " +
     "future days are forecasts."],
    ["#predict", "3. Press Predict", "The answer appears below."],
    ["#hx .k27", "4. What: read the four numbers",
     "<b>Predicted trips</b> for that day, how much busier or quieter it is than a <b>normal</b> day of the same week, " +
     "the <b>demand level</b> (Quieter, Normal, Busier or Surge, filled in blue) and the district's share of the whole line. " +
     "For a past day the last number is the <b>actual</b> trips instead."],
    ["#hx .st28", "5. The three weeks around it",
     "The heading says what matters in the chart. Blue: predicted trips. Grey: a normal day, so the gap is the surge. " +
     "Black: what really happened (past days). <b>1</b> marks the chosen day and <b>2</b> the peak."],
    ["#why", "6. Why: see the reasons",
     "Read it from top to bottom: it starts at the district's base level, each bar is one reason that adds trips " +
     "(<b>navy</b>, for example a public holiday) or removes them (<b>grey</b>), and it ends at the prediction. The longest bar is the main reason."],
    ["#todo", "7. How: what to do", "Suggested actions for station and train staff on that day. The first one is also the page title."],
    ["#sx", "8. The whole line ahead",
     "The Upcoming surges tab: where to add capacity first, four numbers for the whole ETS line, then one chart of every coming day with the festive peaks numbered.", "surges"],
    ["#extra-map", "9. Where the surges are",
     "Each district's busiest coming day as a sorted bar list and on a map of the ETS line: a bigger circle means more extra trips. Click one to open that day.", "surges"],
    ["#dx", "10. How it works and how accurate it is",
     "The Data & model tab: how the data becomes a forecast, the four data sources and the accuracy. " +
     "The date of the latest data is always shown beside the tabs; the forecast updates by itself every morning.", "data"],
  ];

  function tour() {
    const old = $("tour"); if (old) old.remove();
    const steps = STEPS.filter((s) => document.querySelector(s[0]));
    if (!steps.length) return;
    const root = document.createElement("div");
    root.id = "tour";
    root.innerHTML = '<div class="hole"></div><div class="tip" role="dialog" aria-live="polite"></div>';
    document.body.appendChild(root);
    const hole = root.querySelector(".hole"), tip = root.querySelector(".tip");
    let i = 0;

    const place = () => {
      const el = document.querySelector(steps[i][0]);
      if (!el) return;
      const r = el.getBoundingClientRect(), pad = 6, W = innerWidth, H = innerHeight;
      const L = Math.max(4, r.left - pad), T = Math.max(4, r.top - pad);
      const R = Math.min(W - 4, r.right + pad), B = Math.min(H - 4, r.bottom + pad);
      Object.assign(hole.style, { left: L + "px", top: T + "px", width: Math.max(0, R - L) + "px", height: Math.max(0, B - T) + "px" });
      const th = tip.offsetHeight || 180;
      if (W < 640) {                                   // phone: full-width note on the edge away from the part
        tip.style.width = W - 24 + "px"; tip.style.left = "12px";
        tip.style.top = (H - B >= th + 16 || H - B >= T ? H - th - 12 : 12) + "px";
        return;
      }
      const tw = Math.min(340, W - 24);
      tip.style.width = tw + "px";
      let left = r.right + 16, top = r.top;
      if (left + tw > W - 12) { left = Math.max(12, Math.min(W - tw - 12, r.left)); top = r.bottom + 14; }
      if (top + th > H - 12) top = Math.max(12, r.top - th - 14);
      tip.style.left = left + "px"; tip.style.top = Math.max(12, top) + "px";
    };
    const finish = () => {
      try { localStorage.setItem(DONE_KEY, "1"); } catch (e) { /* storage blocked */ }
      root.remove(); removeEventListener("resize", place); document.removeEventListener("scroll", place, true);
      document.removeEventListener("keydown", keys, true);
      $("help").focus();
    };
    const keys = (e) => {
      if (e.key === "Escape") finish();
      else if (e.key === "ArrowRight" && i < steps.length - 1) { i++; show(); }
      else if (e.key === "ArrowLeft" && i > 0) { i--; show(); }
    };
    const show = () => {
      const [sel, title, text, view] = steps[i], last = i === steps.length - 1;
      if (window.ETS_TAB) window.ETS_TAB(view || "day");
      tip.innerHTML = '<p class="n">STEP ' + (i + 1) + " OF " + steps.length + "</p><h4>" + title + "</h4><p>" + text + "</p>" +
        '<p class="row">' + (last ? "" : '<button type="button" class="skip">Skip tour</button>') +
        (i ? '<button type="button" class="back">Back</button>' : "") +
        '<button type="button" class="go">' + (last ? "Done" : "Next") + "</button></p>";
      tip.querySelector(".go").onclick = () => (last ? finish() : (i++, show()));
      const b = tip.querySelector(".back"); if (b) b.onclick = () => { i--; show(); };
      const k = tip.querySelector(".skip"); if (k) k.onclick = finish;
      tip.querySelector(".go").focus({ preventScroll: true });
      const el = document.querySelector(sel);
      el.style.scrollMarginTop = "16px";
      el.scrollIntoView(innerWidth < 640 ? { block: "start" } : { block: "center", behavior: "smooth" });
      place(); [120, 350, 700, 1100].forEach((ms) => setTimeout(place, ms));
    };
    addEventListener("resize", place); document.addEventListener("scroll", place, true);
    document.addEventListener("keydown", keys, true);
    show();
  }

  const dlg = $("guide"), video = $("guide-video");
  if (!dlg || !$("help")) return;
  $("help").addEventListener("click", () => {
    if (!video.src) { video.poster = POSTER; video.src = VIDEO; }   // load the video only when asked for
    dlg.showModal();
  });
  const close = () => { video.pause(); dlg.close(); };
  $("guide-close").addEventListener("click", close);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });   // click outside the box
  dlg.addEventListener("close", () => video.pause());
  $("guide-tour").addEventListener("click", () => { close(); setTimeout(tour, 150); });

  let seen = false;
  try { seen = localStorage.getItem(DONE_KEY) === "1" || new URLSearchParams(location.search).has("notour"); } catch (e) {}
  if (!seen) setTimeout(tour, 900);                    // first visit: start the tour once the page has drawn
  window.ETS_TOUR = tour;
})();

/* ===================== D31 layout ===================== */
/* KTMB ETS Surge Predictor - D31 layout: a four-number strip, one annotated chart and Context > Insight > Action steps
   in every view (DSC651: annotated line graph T1P2 p23, storytelling Topic 4 Part 2; Knaflic 2015; Few 2006). */
document.documentElement.dataset.pv="d31";
(function(){
  
  var $=function(i){return document.getElementById(i)};
  var hero=document.createElement("section"); hero.id="hero"; hero.dataset.tab="day";
  hero.innerHTML='<p id="hero-kicker"></p><h1 id="hero-title"></h1><p id="hero-sub"></p>';
  $("main").insertBefore(hero,$("layer-input"));
  function upd(){
    var d=$("b-district").textContent, dt=$("b-date").textContent, st=$("b-status").textContent,
        p=$("b-pred").textContent, ch=$("b-change").textContent, lab=$("b-compare-label").textContent.replace("Compared with a ","");
    if(!d||!p) return;
    var m=dt.match(/^(\w+), (\d+) (\w+) (\d+)/), short=m?m[1].slice(0,3)+" "+m[2]+" "+m[3].slice(0,3)+" "+m[4]:dt;
    var s=st.toLowerCase(), t;
    if(/surge/.test(s)) t=d+" expects a surge on "+short;
    else if(/busier/.test(s)) t=d+" will be busier than usual on "+short;
    else if(/quiet/.test(s)) t=d+" will be quieter than usual on "+short;
    else t=d+" looks like a normal day on "+short;
    $("hero-kicker").textContent="Day forecast · "+$("b-state").textContent;
    $("hero-title").textContent=t;
    $("hero-sub").innerHTML="<b>"+p+" trips</b> predicted, <b>"+ch+"</b> compared with a "+lab+".";
  }
  new MutationObserver(upd).observe($("b-pred"),{childList:true,characterData:true,subtree:true});
  upd();
})();

(function(){
  var N=31;
  var $=function(i){return document.getElementById(i)}, F=window.ETS_FORECAST, ED=window.ETS_DATA,
    // past days from data.js (actual trips kept as .act) followed by the forecast days from forecast.js
    rows=ED.rows.map(function(r){var x=[r[0],ED.districts[r[1]].name,r[3],r[4],r[5],r[6],r[7],r[8],r[9]];x.act=r[2];return x}).concat(F.rows);
  var fmt=function(n){return Math.round(n).toLocaleString("en-US")}, nm=function(r){return r[1].replace("W.P. ","")};
  var I={train:'<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 21l1.5-4M15 21l-1.5-4"/><circle cx="9" cy="14" r="1"/><circle cx="15" cy="14" r="1"/></svg>',
   staff:'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2c3 .2 5.5 2.6 5.5 5.8"/></svg>',
   arrows:'<svg viewBox="0 0 24 24"><path d="M4 8h14l-4-4M20 16H6l4 4"/></svg>',
   cloud:'<svg viewBox="0 0 24 24"><path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18z"/></svg>',
   clock:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
   person:'<svg viewBox="0 0 24 24"><circle cx="12" cy="6" r="3.2"/><path d="M6 22v-7a6 6 0 0 1 12 0v7z"/></svg>'};
  function icon(t){t=t.toLowerCase();if(/coach|service|capacity/.test(t))return I.train;if(/staff|counter/.test(t))return I.staff;if(/weather|rain/.test(t))return I.cloud;if(/festive|return|travel|eve/.test(t))return I.arrows;return I.clock;}
  function short(t){var s=t.split(/: |; |, and |\. /)[0];return s.replace(/ on departures from .*$/,"").replace(/^This far ahead the weather is a monthly average$/,"Weather is a monthly average for now");}
  function data(){
    var d=$("b-district").textContent, date=$("date").value, row=null, net=0, all=[];
    rows.forEach(function(r){ if(r[0]===date){ net+=r[2]; all.push(r); if(nm(r)===d) row=r; } });
    var ser=rows.filter(function(r){return nm(r)===d}), i0=ser.findIndex(function(r){return r[0]===date});
    var cls=$("b-status").className.replace("status","").trim();
    return {d:d,date:date,row:row,net:net,all:all,ser:ser,i0:i0,st:$("b-status").textContent,cls:cls,lvl:({quiet:0,busy:2,surge:3})[cls]!=null?({quiet:0,busy:2,surge:3})[cls]:1, act:(row&&row.act!=null)?row.act:null,
      pred:row?row[2]:0, norm:row?row[3]:0, pct:row?(row[2]/row[3]-1)*100:0, wd:($("b-compare-label").textContent.match(/normal (\w+)/)||[,"day"])[1],
      ddate:$("b-date").textContent, sdate:$("b-date").textContent.replace(/(\w+), (\d+) (\w+) (\d+)/,function(m,a,b,c){return a.slice(0,3)+" "+b+" "+c.slice(0,3)})};
  }
  function win(D,n){var a=Math.max(0,D.i0-Math.floor(n/2));return {a:a,w:D.ser.slice(a,a+n),k:D.i0-a};}
  function scale(D){return '<div class="scale">'+["Quieter","Normal","Busier","Surge"].map(function(t,j){return '<span class="'+(j===D.lvl?"on":"")+'">'+t+'</span>'}).join("")+'</div>';}
  var hx=document.createElement("div"); hx.id="hx"; $("layer-output").insertBefore(hx,$("readout"));
  var lg=document.createElement("p"); lg.className="wf-legend"; lg.innerHTML='<i class="lg-up"></i>adds trips <i class="lg-down"></i>removes trips <i class="lg-end"></i>prediction'; $("shap-figure").appendChild(lg);
  var R={};
  var pctOf=function(r){return (r[2]/r[3]-1)*100}, pf=function(p){return (p>0?"+":"")+Math.round(p)+"%"};
  function lineChart(D,W,H,opt){opt=opt||{};var o=win(D,opt.n||21),w=o.w;if(w.length<2)return'';var vals=[];w.forEach(function(r){vals.push(r[2],r[3]);if(r.act!=null)vals.push(r.act)});var wa=w.map(function(r,j){return r.act!=null?j:-1}).filter(function(j){return j>=0});
    var mx=Math.max.apply(null,vals),mn=Math.min.apply(null,vals),pad=(mx-mn)*.15;mx+=pad;mn-=pad;
    var L=opt.l||10,Rr=opt.r||10,T=opt.t||10,B=opt.b||24,X=function(j){return L+j*((W-L-Rr)/(w.length-1))},Y=function(v){return T+(mx-v)/(mx-mn)*(H-T-B)};
    var s='<svg viewBox="0 0 '+W+' '+H+'" class="lc">';
    if(opt.area) s+='<path class="lc-a" d="M'+X(0)+' '+(H-B)+' '+w.map(function(r,j){return 'L'+X(j)+' '+Y(r[2])}).join(' ')+' L'+X(w.length-1)+' '+(H-B)+'Z"/>';
    s+='<polyline class="lc-n" points="'+w.map(function(r,j){return X(j)+","+Y(r[3])}).join(" ")+'"/>'+(wa.length>1?'<polyline class="lc-act" points="'+wa.map(function(j){return X(j)+","+Y(w[j].act)}).join(" ")+'"/><text class="an-t" x="'+(X(wa[wa.length-1])+6)+'" y="'+(Y(w[wa[wa.length-1]].act)+16)+'">actual</text>':'')+'<polyline class="lc-p" points="'+w.map(function(r,j){return X(j)+","+Y(r[2])}).join(" ")+'"/>';
    s+='<line class="lc-k" x1="'+X(o.k)+'" x2="'+X(o.k)+'" y1="'+T+'" y2="'+(H-B)+'"/><circle class="lc-d" cx="'+X(o.k)+'" cy="'+Y(w[o.k][2])+'" r="6"/>';
    w.forEach(function(r,j){if(j%5===0||j===o.k)s+='<text class="lc-t'+(j===o.k?' on':'')+'" x="'+X(j)+'" y="'+(H-6)+'" text-anchor="middle">'+(+r[0].slice(8))+' '+(["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+r[0].slice(5,7)-1])+'</text>';});
    if(opt.ann){ var pk=0;w.forEach(function(r,j){if(r[2]>w[pk][2])pk=j});
      var fx=-1;w.forEach(function(r,j){if(fx<0&&r[7])fx=j});
      var lab=function(j,t,n,dy){return '<circle class="an-c" cx="'+X(j)+'" cy="'+Y(w[j][2])+'" r="13"/><text class="an-n" x="'+X(j)+'" y="'+(Y(w[j][2])+5)+'" text-anchor="middle">'+n+'</text><text class="an-t" x="'+X(j)+'" y="'+(Y(w[j][2])+dy)+'" text-anchor="middle">'+t+'</text>'};
      s+='<text class="an-t" x="'+(X(w.length-1)+4)+'" y="'+(Y(w[w.length-1][3])+4)+'">normal day</text>';
      if(pk!==o.k) s+=lab(pk,"peak",2,-22);
      s+=lab(o.k,"this day",1,36);
    }
    return s+'</svg>';}
  function insightTitle(D){var o=win(D,21),w=o.w;if(D.act!=null){var e=(D.pred-D.act)/D.act*100;return 'Actual trips were '+fmt(D.act)+': the forecast was '+Math.abs(e).toFixed(0)+'% '+(e>=0?'over':'under');}
    var pk=0;w.forEach(function(r,j){if(r[2]>w[pk][2])pk=j});var dd=Math.round((new Date(w[pk][0])-new Date(D.date))/864e5);
    if(pk===o.k) return 'This is the busiest day of the three weeks';
    return 'Demand peaks '+Math.abs(dd)+' day'+(Math.abs(dd)>1?'s':'')+' '+(dd>0?'later':'earlier')+', at '+fmt(w[pk][2])+' trips on '+(+w[pk][0].slice(8))+' '+MON3[+w[pk][0].slice(5,7)-1];}
  var MON3=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  R[31]=function(D){var past=D.act!=null;
    var k4=past?'<div><p class="lab">Actual trips</p><p class="big">'+fmt(D.act)+'</p></div>'
               :'<div><p class="lab">Share of the ETS line</p><p class="big">'+Math.round(D.pred/D.net*100)+'%</p><p class="cap">of '+fmt(D.net)+' trips that day</p></div>';
    return '<h3 class="sec">What: the forecast</h3><div class="k27"><div class="k1"><p class="lab">Predicted trips</p><p class="big">'+fmt(D.pred)+'</p></div><div><p class="lab">vs a normal '+D.wd+'</p><p class="big">'+pf(D.pct)+'</p><p class="cap">normal '+D.wd+': '+fmt(D.norm)+'</p></div><div><p class="lab">Demand level</p>'+scale(D)+'</div>'+k4+'</div>'+
     '<div class="card st28"><h3 class="ttl">'+insightTitle(D)+'</h3><p class="key"><i class="kp"></i>predicted <i class="kn"></i>normal '+D.wd+(past?' <i class="ka"></i>actual':'')+'</p>'+lineChart(D,innerWidth<760?640:1100,innerWidth<760?360:260,{ann:1,l:20,r:90,t:40,b:30})+'</div>';};
  function relabel(){ document.querySelectorAll("#factors svg text").forEach(function(t){ if(/^Normal level for /.test(t.textContent)) t.textContent=t.textContent.replace(/^Normal level for /,"Base level, ")+" (all days)"; });
    var ft=$("factor-total"); if(ft&&/normal level/.test(ft.textContent)) ft.textContent=ft.textContent.replace("normal level","base level");
    var names=[].filter.call(document.querySelectorAll("#factors svg text.wf-name"),function(t){return !t.classList.contains("wf-key")}).map(function(t){return t.textContent}),
        vals=[].filter.call(document.querySelectorAll("#factors svg text.wf-val"),function(t){return !t.classList.contains("wf-key")}).map(function(t){return +t.textContent.replace(/[−–]/,"-").replace(/[+,]/g,"")}),bi=-1;
    vals.forEach(function(v,i){if(v>0&&(bi<0||v>vals[bi])&&!/^Other/.test(names[i]))bi=i});
    $("h-why").textContent=bi<0?"Why: no condition adds trips on this day":"Why: "+names[bi].replace(/ \(.*\)$/,"")+" adds the most (+"+fmt(vals[bi])+" trips)";
    $("h-todo").textContent="How: recommended action"; }
  function draw(){ var D=data(); setTimeout(relabel,50); if(!D.d||!D.row){ hx.innerHTML=''; return; }
    var a1=document.querySelector("#actions li"),ta=a1?short(a1.title||a1.textContent):"Run the normal timetable";
    $("hero-kicker").textContent=D.st+" · "+D.d; $("hero-title").textContent=ta+" on "+D.sdate;
    hx.innerHTML=R[N](D);
    [].forEach.call($("actions").children,function(li){ if(li.dataset.done) return; var t=li.textContent; li.dataset.done=1; li.title=t;
      var ti=short(t), rest=t.indexOf(ti)===0?t.slice(ti.length).replace(/^[:;,.]?\s*(and\s+)?/,""):t; rest=rest.charAt(0).toUpperCase()+rest.slice(1);
      li.innerHTML='<span class="ai">'+icon(t)+'</span><b>'+ti+'</b>'+(rest?'<small>'+rest+'</small>':''); });
  }
  new MutationObserver(function(){setTimeout(draw,30)}).observe($("b-pred"),{childList:true,characterData:true,subtree:true});
  setTimeout(draw,300);
})();

(function(){
  var N=31;
  document.documentElement.classList.add("v3");
  var $=function(i){return document.getElementById(i)}, F=window.ETS_FORECAST, rows=F.rows, D=window.ETS_DATA, DS=D.dataset, M=D.metrics;
  var fmt=function(n){return Math.round(n).toLocaleString("en-US")}, nm=function(r){return r[1].replace("W.P. ","")};
  var MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"], sd=function(iso){return (+iso.slice(8))+" "+MON[+iso.slice(5,7)-1]};
  var ic={rail:'<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 21l1.5-4M15 21l-1.5-4"/></svg>',
    cloud:'<svg viewBox="0 0 24 24"><path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18z"/></svg>',
    people:'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2c3 .2 5.5 2.6 5.5 5.8"/></svg>',
    cal:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    clean:'<svg viewBox="0 0 24 24"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
    split:'<svg viewBox="0 0 24 24"><path d="M12 3v18M4 7h5M15 7h5M4 12h5M15 12h5"/></svg>',
    tree:'<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="2"/><circle cx="6" cy="13" r="2"/><circle cx="18" cy="13" r="2"/><circle cx="3" cy="20" r="1.5"/><circle cx="9" cy="20" r="1.5"/><circle cx="15" cy="20" r="1.5"/><circle cx="21" cy="20" r="1.5"/><path d="M11 6.5 7 11.5M13 6.5l4 5M5 15l-1.5 3.5M7 15l1.5 3.5M17 15l-1.5 3.5M19 15l1.5 3.5"/></svg>',
    why:'<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>'};
  // ---------- data ----------
  var issued=F.issued||"2026-10-22", fut=rows.filter(function(r){return r[0]>=issued});
  var dates=[];fut.forEach(function(r){if(dates.indexOf(r[0])<0)dates.push(r[0])});dates.sort();
  var tot={};fut.forEach(function(r){var t=tot[r[0]]||(tot[r[0]]={p:0,n:0,f:""});t.p+=r[2];t.n+=r[3];if(r[8])t.f=r[8]});
  var best={};fut.forEach(function(r){var e=r[2]-r[3],k=nm(r);if(!best[k]||e>best[k].e)best[k]={k:k,e:e,p:r[2],n:r[3],d:r[0],f:r[8]}});
  var peaks=Object.keys(best).map(function(k){return best[k]}).sort(function(a,b){return b.e-a.e});
  var fests=[];dates.forEach(function(d){if(tot[d].f&&fests.indexOf(tot[d].f)<0)fests.push(tot[d].f)});
  var top=peaks[0], busiest=dates.reduce(function(a,d){return tot[d].p>tot[a].p?d:a},dates[0]);
  // ---------- shared charts ----------
  function totChart(W,H,opt){opt=opt||{};var L=40,R=opt.r||60,T=opt.t||16,B=26,ps=dates.map(function(d){return tot[d].p}),ns=dates.map(function(d){return tot[d].n});
    var mx=Math.max.apply(null,ps.concat(ns))*1.05,mn=Math.min.apply(null,ps.concat(ns))*.92,X=function(j){return L+j*(W-L-R)/(dates.length-1)},Y=function(v){return T+(mx-v)/(mx-mn)*(H-T-B)};
    var s='<svg viewBox="0 0 '+W+' '+H+'" class="tc">';
    var run=null;dates.forEach(function(d,j){var f=tot[d].f;if(f&&!run)run={a:j,f:f};if(run&&(!f||j===dates.length-1)){var b=f?j:j-1;s+='<rect class="tc-span" x="'+(X(run.a)-4)+'" y="'+T+'" width="'+(X(b)-X(run.a)+8)+'" height="'+(H-T-B)+'"/><text class="tc-sl" x="'+(X(run.a)+4)+'" y="'+(H-B-8)+'">'+run.f+'</text>';run=null}});
    if(opt.area)s+='<path class="tc-a" d="M'+X(0)+' '+(H-B)+dates.map(function(d,j){return ' L'+X(j)+' '+Y(tot[d].p)}).join('')+' L'+X(dates.length-1)+' '+(H-B)+'Z"/>';
    s+='<polyline class="tc-n" points="'+dates.map(function(d,j){return X(j)+','+Y(tot[d].n)}).join(' ')+'"/><polyline class="tc-p" points="'+dates.map(function(d,j){return X(j)+','+Y(tot[d].p)}).join(' ')+'"/>';
    [mn+(mx-mn)*.2,mn+(mx-mn)*.6].forEach(function(v){var r=Math.round(v/1000)*1000;s+='<text class="tc-y" x="'+(L-6)+'" y="'+(Y(r)+4)+'" text-anchor="end">'+(r/1000)+'k</text>'});
    dates.forEach(function(d,j){if(d.slice(8)==="01"||j===0)s+='<text class="tc-x" x="'+X(j)+'" y="'+(H-8)+'">'+sd(d)+'</text>'});
    s+='<text class="tc-ll" x="'+(X(dates.length-1)+4)+'" y="'+(Y(tot[dates[dates.length-1]].n)+4)+'">normal</text>';
    if(opt.ann){var seen={},n=0;dates.forEach(function(d,j){var f=tot[d].f;if(!f||seen[f])return;var grp=dates.filter(function(x){return tot[x].f===f});var pk=grp.reduce(function(a,x){return tot[x].p>tot[a].p?x:a},grp[0]);seen[f]=1;n++;var k=dates.indexOf(pk);
      s+='<circle class="an-c" cx="'+X(k)+'" cy="'+Y(tot[pk].p)+'" r="13"/><text class="an-n" x="'+X(k)+'" y="'+(Y(tot[pk].p)+5)+'" text-anchor="middle">'+n+'</text><text class="an-t" x="'+(X(k)<W*0.4?X(k)+18:X(k)-18)+'" y="'+(Y(tot[pk].p)-6)+'" text-anchor="'+(X(k)<W*0.4?'start':'end')+'">'+f+' peak · '+sd(pk)+'</text>'});}
    else{var k=dates.indexOf(busiest);s+='<circle class="tc-d" cx="'+X(k)+'" cy="'+Y(tot[busiest].p)+'" r="6"/><text class="an-t" x="'+(X(k)-10)+'" y="'+(Y(tot[busiest].p)-10)+'" text-anchor="end">Busiest: '+fmt(tot[busiest].p)+' trips · '+sd(busiest)+'</text>';}
    return s+'</svg>';}
  // ---------- data & model view (shared, visual) ----------
  function dataView(){var tp=DS.trainPeriod,te=DS.testPeriod,t0=new Date("2023-01-01"),fc0=F.rows[0][0],fc1=F.rows[F.rows.length-1][0],t1=new Date(fc1>"2026-12-31"?fc1:"2026-12-31"),f=function(d){return (new Date(d)-t0)/(t1-t0)*100};
    var acc=function(v,c,l){return '<div class="ab"><span>'+l+'</span><i><b class="'+c+'" style="width:'+(v/25*100)+'%"></b></i><em>'+v+'%</em></div>'};
    return '<div class="dxg">'+
     '<div class="card dx-src"><p class="lab">4 data sources</p><div class="srcs">'+[[ic.rail,"ETS ridership","data.gov.my"],[ic.cloud,"Weather","Open-Meteo"],[ic.people,"Population & income","DOSM"],[ic.cal,"Public holidays","Federal & state"]].map(function(x){return '<div class="src"><span class="si">'+x[0]+'</span><b>'+x[1]+'</b><small>'+x[2]+'</small></div>'}).join('')+'</div></div>'+
     '<div class="card dx-pipe"><p class="lab">From raw data to an explained forecast</p><div class="pipe">'+[[ic.clean,"Clean & join",fmt(DS.studyRows)+" district-days"],[ic.split,"Split by date","80% train · 20% test"],[ic.tree,"Random Forest",DS.params.n_trees+" trees · depth "+DS.params.max_depth],[ic.why,"TreeSHAP","a reason for every number"]].map(function(x,j){return (j?'<i class="arr">→</i>':'')+'<div class="st"><span class="si">'+x[0]+'</span><b>'+x[1]+'</b><small>'+x[2]+'</small></div>'}).join('')+'</div>'+
       '<div class="tl"><i class="tl-tr" style="left:0;width:'+f(tp[1])+'%">Train '+tp[0].slice(0,4)+' – '+MON[+tp[1].slice(5,7)-1]+' '+tp[1].slice(0,4)+'</i><i class="tl-te" style="left:'+f(te[0])+'%;width:'+(f(te[1])-f(te[0]))+'%">Test</i><i class="tl-fc" style="left:'+f(fc0)+'%;width:'+(100-f(fc0))+'%">Forecast</i></div><div class="tl-x"><span>2023</span><span>2024</span><span>2025</span><span>2026</span></div></div>'+
     '<div class="card dx-acc"><p class="lab">How accurate?</p><div class="r2"><p class="big">'+M.network_r2+'</p><small>R² on daily network trips (0 to 1, higher is better)</small><i><b style="width:'+(M.network_r2*100)+'%"></b></i></div>'+
       '<p class="lab" style="margin-top:14px">Error on festive days (lower is better)</p>'+acc(M.festive_mape,"m","This model")+acc(M.naive_festive_mape,"b","Same-weekday average")+
       '<p class="cap">'+(D.levelCorrection?'Since May 2026 the 2023–2025 model ran about 12% below actual; with the monthly “'+D.levelCorrection.label+'” correction the error is '+D.levelCorrection.network_mape+'% instead of '+D.levelCorrection.frozen_network_mape+'%, and forecasts still run about '+Math.abs(D.levelCorrection.recent_bias_pct)+'% below actual.':'Since May 2026 forecasts run about 12% below actual: read them as a conservative estimate.')+'</p></div></div>';}
  // ---------- surges view per design ----------
  function kpis(){return '<div class="k27 kx"><div><p class="lab">Surge days ahead</p><p class="big">'+fut.filter(function(r){return r[2]/r[3]-1>=.15}).length+'</p><p class="cap">district-days 15% or more above normal</p></div><div><p class="lab">Busiest day on the line</p><p class="big">'+fmt(tot[busiest].p)+'</p><p class="cap">'+sd(busiest)+'</p></div><div><p class="lab">Extra trips on the busiest day</p><p class="big">+'+fmt(tot[busiest].p-tot[busiest].n)+'</p><p class="cap">whole line, above a normal day</p></div><div><p class="lab">Festive periods ahead</p><p class="big">'+fests.length+'</p><p class="cap">'+(fests.join(' · ')||'none in the forecast')+'</p></div></div>';}
  var S={};
  S[31]=function(){
    return '<h3 class="sec">What: the whole line</h3>'+kpis()+'<div class="card st28"><h3 class="ttl">'+(fests.length?fests.join(' and ')+' lift the whole line above a normal day':'No festive period in the forecast')+'</h3><p class="key"><i class="kp"></i>predicted, whole ETS line <i class="kn"></i>normal day <i class="kf"></i>festive period</p>'+totChart(innerWidth<760?640:1100,innerWidth<760?380:280,{ann:1,t:40,r:70})+'</div>';};
  function dataKpis(){return '<div class="k27 kx"><div><p class="lab">Fit on daily network trips</p><p class="big">R² '+M.network_r2+'</p><p class="cap">2026 validation data</p></div><div><p class="lab">Festive-day error</p><p class="big">'+M.festive_mape+'%</p><p class="cap">vs '+M.naive_festive_mape+'% for a same-weekday average</p></div><div><p class="lab">Training data</p><p class="big">'+fmt(DS.studyRows)+'</p><p class="cap">district-days, '+DS.districts+' districts, '+DS.features+' inputs</p></div><div><p class="lab">Forecast refresh</p><p class="big">06:00</p><p class="cap">daily · model retrained monthly</p></div></div>';}
  function build(){
    var sx=document.createElement("section"); sx.id="sx"; sx.dataset.tab="surges"; sx.innerHTML=S[N](); $("main").insertBefore(sx,$("extra-peaks"));
    var dx=document.createElement("section"); dx.id="dx"; dx.dataset.tab="data"; dx.innerHTML=(N===31?dataKpis():'')+dataView(); $("main").insertBefore(dx,$("layer-status"));
    var h=document.createElement("section"); h.className="vhero"; h.dataset.tab="surges"; h.innerHTML='<p id="hk2">Upcoming surges</p><h1>Add capacity first in '+top.k+': +'+fmt(top.e)+' trips on '+sd(top.d)+'</h1>'; $("main").insertBefore(h,sx);
    var h2=document.createElement("section"); h2.className="vhero"; h2.dataset.tab="data"; h2.innerHTML='<p id="hk3">Data & model</p><h1>Trained on '+fmt(DS.studyRows)+' district-days; '+Math.round((1-M.festive_mape/M.naive_festive_mape)*100)+'% less error on festive days than a simple average</h1>'; $("main").insertBefore(h2,dx);
    var pt=$("peaks-title"); if(pt) pt.textContent="Busiest day per district, by extra trips";
    [sx,dx,h,h2].forEach(function(e){e.hidden=(e.dataset.tab!==(window.ETS_TAB||"day"))});
  }
  // tab switching must also show/hide the new sections
  document.addEventListener("click",function(ev){var b=ev.target.closest&&ev.target.closest("[role=tab]");if(!b)return;setTimeout(function(){var t=b.dataset.tab;document.querySelectorAll("#sx,#dx,.vhero").forEach(function(e){e.hidden=e.dataset.tab!==t})},0)});
  setTimeout(build,350);
})();
