// ETS ridership surge predictor - hand-written front end (no framework)
// Reads window.ETS_DATA (06_prepare_dashboard.py: 2026 holdout with actual figures) and, if present,
// window.ETS_FORECAST (07_forecast.py: future dates, no actual figures yet).

// ---- language: English (default) or Bahasa Melayu. The BM | EN switch in the header stores the choice
//      (localStorage "ets-lang", or ?lang=ms in the address) and reloads the page in that language.
//      Every text below is written as T("English", "Melayu"); names that come from the data files
//      (festivals, holidays, weather and source labels) are translated once here.
(function () {
  "use strict";
  let l = "en";
  try { l = new URLSearchParams(location.search).get("lang") || localStorage.getItem("ets-lang") || "en"; } catch (e) { /* storage blocked */ }
  const ms = l === "ms";
  document.documentElement.lang = ms ? "ms" : "en";
  const T = (en, m) => (ms ? m : en);
  const FEST = { "Christmas": "Krismas", "Chinese New Year": "Tahun Baharu Cina", "Hari Raya Aidilfitri": "Hari Raya Aidilfitri",
    "Hari Raya Haji": "Hari Raya Haji", "Deepavali": "Deepavali" };
  const HOL = { "new year's day": "Hari Tahun Baharu", "birthday of the sultan of negeri sembilan": "Hari Keputeraan Yang di-Pertuan Besar Negeri Sembilan",
    "isra' and mi'raj": "Israk dan Mikraj", "thaipusam": "Thaipusam", "federal territory day": "Hari Wilayah Persekutuan",
    "chinese new year": "Tahun Baharu Cina", "beginning of ramadan": "Awal Ramadan",
    "declaration of independence day": "Hari Pengisytiharan Kemerdekaan", "nuzul al-quran day": "Nuzul al-Quran",
    "eid al-fitr": "Hari Raya Aidilfitri", "labor day": "Hari Pekerja", "birthday of the raja of perlis": "Hari Keputeraan Raja Perlis",
    "eid al-adha": "Hari Raya Haji", "vesak day": "Hari Wesak",
    "birthday of hm yang di-pertuan agong": "Hari Keputeraan Seri Paduka Baginda Yang di-Pertuan Agong",
    "islamic new year": "Awal Muharram", "birthday of the sultan of kedah": "Hari Keputeraan Sultan Kedah",
    "george town heritage day": "Hari Warisan George Town", "birthday of the governor of penang": "Hari Jadi Yang di-Pertua Negeri Pulau Pinang",
    "birthday of the governor of malacca": "Hari Jadi Yang di-Pertua Negeri Melaka", "prophet muhammad's birthday": "Maulidur Rasul",
    "national day": "Hari Kebangsaan", "malaysia day": "Hari Malaysia", "birthday of the sultan of perak": "Hari Keputeraan Sultan Perak",
    "diwali": "Deepavali", "birthday of the sultan of selangor": "Hari Keputeraan Sultan Selangor", "christmas day": "Hari Krismas" };
  const PAREN = { "second day": "Hari Kedua", "third day": "Hari Ketiga", "additional holiday": "cuti tambahan", "observed": "ganti" };
  const hol = (s) => !ms || !s ? s : s.split("; ").map((one) => {
    const parts = one.split(" (");
    const base = parts.shift();
    return (HOL[base.toLowerCase()] || base) + parts.map((p) => { const k = p.replace(")", ""); return " (" + (PAREN[k.toLowerCase()] || k) + ")"; }).join("");
  }).join("; ");
  const fest = (s) => (!ms || !s ? s : FEST[s] || s);
  const WX = { "Open-Meteo recent weather": "Cuaca terkini Open-Meteo", "Open-Meteo weather forecast": "Ramalan cuaca Open-Meteo",
    "Monthly average weather (2023-2026)": "Purata cuaca bulanan (2023-2026)" };
  const SRC = { "KTMB ETS ridership (data.gov.my)": "Data penumpang ETS KTMB (data.gov.my)", "Open-Meteo historical weather": "Cuaca sejarah Open-Meteo",
    "DOSM population & household income": "Penduduk & pendapatan isi rumah DOSM", "Federal & state public holidays": "Cuti umum persekutuan & negeri" };
  const I = window.ETS_I18N = {
    ms, T, hol, fest,
    DAYS: ms ? ["Isnin", "Selasa", "Rabu", "Khamis", "Jumaat", "Sabtu", "Ahad"]
      : ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    DAYS3: ms ? ["Isn", "Sel", "Rab", "Kha", "Jum", "Sab", "Ahd"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    MONTHS: ms ? ["Januari", "Februari", "Mac", "April", "Mei", "Jun", "Julai", "Ogos", "September", "Oktober", "November", "Disember"]
      : ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    MON3: ms ? ["Jan", "Feb", "Mac", "Apr", "Mei", "Jun", "Jul", "Ogos", "Sep", "Okt", "Nov", "Dis"]
      : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  };
  // short date "Wed 23 Dec 2026" / "Rab 23 Dis 2026" from an ISO date
  I.sdate = (iso) => { const d = new Date(iso + "T00:00:00"); return I.DAYS3[(d.getDay() + 6) % 7] + " " + d.getDate() + " " + I.MON3[d.getMonth()] + " " + d.getFullYear(); };

  // translate the names that arrive in English from data.js / forecast.js (in place, before anything reads them)
  if (ms) {
    const fix = (blob, fields) => {
      if (!blob || !blob.rows) return;
      const h = fields.indexOf("holiday"), f = fields.indexOf("festival");
      blob.rows.forEach((r) => { if (h >= 0) r[h] = hol(r[h]); if (f >= 0) r[f] = fest(r[f]); });
    };
    const D0 = window.ETS_DATA, F0 = window.ETS_FORECAST;
    if (D0) {
      fix(D0, D0.rowFields);
      if (D0.dataset && D0.dataset.sources) D0.dataset.sources = D0.dataset.sources.map((s) => SRC[s] || s);
      if (D0.levelCorrection) D0.levelCorrection.label = "Tahap permintaan semasa";
    }
    if (F0) {
      fix(F0, F0.rowFields);
      if (F0.weatherLabels) F0.weatherLabels = F0.weatherLabels.map((s) => WX[s] || s);
      if (F0.levelCorrection) F0.levelCorrection.label = "Tahap permintaan semasa";
    }
    // fixed text in index.html: [selector, Malay text (HTML allowed), attribute (optional)]
    [["title", "Peramal Lonjakan ETS KTMB"],
     ["#top h1", "Peramal Lonjakan ETS KTMB"],
     ["#top .bar > p:not(.theme-pick)", "Ramalan Random Forest dengan sebab TreeSHAP bagi setiap angka"],
     ["#help", "&#9654; Cara guna"],
     ["#tab-day", "Ramalan harian"], ["#tab-surges", "Lonjakan akan datang"], ["#tab-data", "Data &amp; model"],
     ["#h-status", "Input dan pemprosesan"],
     ["#pipe-status", "Dibersihkan &amp; dibahagi (80% latihan / 20% ujian)"],
     ["#update-forecast", "Kemas kini ramalan"],
     ["#update-forecast", "Mengambil ramalan cuaca 16 hari terkini dan menjalankan semula ramalan. Mengambil masa beberapa minit. Laman yang dihoskan melakukannya secara automatik setiap hari pada 06:00.", "title"],
     ["#update-full", "Kemas kini data penuh (latih semula model)"],
     ["#update-full", "Menambah data penumpang ETS dan cuaca sebenar yang baharu diterbitkan, kemudian melatih semula model. Mengambil masa 30 hingga 60 minit. Laman yang dihoskan melakukannya secara automatik pada 1 haribulan setiap bulan pada 03:00.", "title"],
     ["#update-eta", "menganggar masa"],
     ["#update-details summary", "Tunjuk log kemas kini"],
     ["#status-details summary", "Butiran data dan model"],
     ["#update-help", "Kemas kini ramalan mengambil ramalan cuaca 16 hari terkini dan mengambil masa beberapa minit. Kemas kini data penuh menambah data penumpang ETS terkini dari data.gov.my dan cuaca sebenar, kemudian melatih semula model ramalan; ia mengambil masa 30 hingga 60 minit dan diperlukan kira-kira sebulan sekali."],
     ["#h-input", "Parameter ramalan"],
     ["label[for=district]", "Daerah berlepas"], ["label[for=date]", "Tarikh"],
     ["#prev", "Hari sebelumnya", "aria-label"], ["#next", "Hari berikutnya", "aria-label"],
     ["#predict", "Ramal"],
     ["#crumb-back", "&#8249; Kembali ke lonjakan akan datang"],
     ["#h-output", "Ramalan"],
     ["#board .kpi-main dt", "Ramalan perjalanan"],
     ["#b-compare-label", "Berbanding hari biasa"],
     ["#board .kpi:nth-child(3) dt", "Status"],
     ["#board .kpi:nth-child(4) dt", "Perjalanan sebenar"],
     ["#h-why", "Apa yang mendorong ramalan ini"],
     ["#shap-figure figcaption", "Carta air terjun sumbangan TreeSHAP dalam perjalanan, dibaca dari atas ke bawah: bar <span class=\"light-only\">biru tua</span><span class=\"dark-only\">cerah</span> menambah perjalanan, bar <span class=\"light-only\">kelabu</span><span class=\"dark-only\">kelabu gelap</span> mengurangkannya, dan baris terakhir ialah ramalan (biru); paras biasa daerah ditambah setiap bar sama dengan ramalan."],
     ["#h-todo", "Tindakan disyorkan"],
     ["#features-details summary", "Semua input model bagi hari ini"],
     ["#features thead th:nth-child(1)", "Ciri"], ["#features thead th:nth-child(2)", "Nilai yang digunakan model"],
     ["#features thead th:nth-child(3)", "Kesan (perjalanan)"],
     ["#trend-title", "Tiga minggu sekitar tarikh ini"],
     ["#extra-trend figcaption", "Setiap garisan dinamakan di hujung kanannya. <span class=\"light-only\">Hitam</span><span class=\"dark-only\">Putih</span>: perjalanan sebenar. Biru bertitik: ramalan perjalanan. Kelabu nipis: hari biasa (purata hari sama dalam minggu bagi hari-hari biasa). Berlorek: musim perjalanan perayaan. Garis menegak: tarikh dipilih. Klik satu hari untuk memilihnya."],
     ["#peaks-title", "Lonjakan ramalan terbesar di setiap daerah"],
     ["#peaks-hint", "Hari paling sibuk yang diramalkan bagi setiap daerah, disusun mengikut perjalanan tambahan berbanding hari biasa."],
     ["#map-title", "Di mana lonjakan akan datang"],
     ["#extra-map figcaption", "Setiap bulatan ialah satu daerah, diletakkan di lokasi stesen ETSnya; luas bulatan = perjalanan tambahan berbanding hari biasa pada hari paling sibuk yang akan datang. Biru: yang terbesar. Garis kelabu: laluan ETS, Padang Besar ke Gemas. Peta: Natural Earth. Klik bulatan untuk membuka hari tersebut."],
     ["#h-about", "Sejauh mana ketepatan model?"],
     ["#guide-title", "Cara menggunakan papan pemuka ini"],
     ["#guide-close", "Tutup", "aria-label"],
     [".guide-intro", "Tonton video ringkas (kira-kira 1½ minit, dalam Bahasa Inggeris), atau ikuti lawatan berpandu langkah demi langkah di halaman ini."],
     ["#guide-tour", "Mulakan lawatan berpandu"],
    ].forEach(([sel, txt, attr]) => {
      const el = document.querySelector(sel);
      if (!el) return;
      if (attr) el.setAttribute(attr, txt); else el.innerHTML = txt;
    });
  }

  // the switch itself: BM | EN, the current language pressed
  [["lang-ms", "ms"], ["lang-en", "en"]].forEach(([id, code]) => {
    const b = document.getElementById(id);
    if (!b) return;
    b.setAttribute("aria-pressed", String((code === "ms") === ms));
    b.addEventListener("click", () => {
      if ((code === "ms") === ms) return;
      try { localStorage.setItem("ets-lang", code); } catch (e) { /* storage blocked: the ?lang= address still works */ }
      try {                                            // keep the chosen district and date across the reload
        sessionStorage.setItem("ets-keep", JSON.stringify({ k: document.getElementById("district").value, d: document.getElementById("date").value }));
      } catch (e) { /* storage blocked */ }
      const u = new URL(location.href);
      u.searchParams.set("lang", code);
      location.replace(u.toString());
    });
  });
})();

(function () {
  "use strict";
  const I18 = window.ETS_I18N, T = I18.T, MS = I18.ms;
  const D = window.ETS_DATA;
  const FC = window.ETS_FORECAST || null;
  const $ = (id) => document.getElementById(id);
  if (!D) {
    document.querySelector("main").innerHTML = T(
      '<p>No data found. Run <strong>python 06_prepare_dashboard.py</strong> first; it creates dashboard/data.js next to this page.</p>',
      '<p>Tiada data. Jalankan <strong>python 06_prepare_dashboard.py</strong> dahulu; ia mencipta dashboard/data.js di sebelah halaman ini.</p>');
    return;
  }

  const DAYS = I18.DAYS;
  const MONTHS = I18.MONTHS;
  const fmt = (n) => Math.round(n).toLocaleString("en-MY");
  const signed = (n) => (n >= 0 ? "+" : "−") + fmt(Math.abs(n));
  // level correction for the 2026 demand rise (absent when 06/07 ran with --frozen)
  const LC = D.levelCorrection || (FC && FC.levelCorrection) || null;
  const LEVEL_NAME = (LC && LC.label) || T("Recent demand level", "Tahap permintaan semasa");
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
      case "is_weekend": return v.is_weekend ? T("Weekend", "Hujung minggu") : T("Weekday", "Hari bekerja");
      case "month": return MONTHS[v.month - 1];
      case "is_public_holiday": return v.is_public_holiday ? T("Public holiday: ", "Cuti umum: ") + r.holiday : T("Not a public holiday", "Bukan cuti umum");
      case "is_holiday_eve": return v.is_holiday_eve ? T("Day before a public holiday", "Sehari sebelum cuti umum") : T("Not the day before a holiday", "Bukan sehari sebelum cuti");
      case "days_to_festival":
        if (v.days_to_festival === 0) return T("First day of ", "Hari pertama ") + (r.festival || T("a festival", "perayaan"));
        if (v.days_to_festival >= 30) return T("No festival in the next 30 days", "Tiada perayaan dalam 30 hari akan datang");
        return v.days_to_festival + T(v.days_to_festival === 1 ? " day" : " days", " hari") + T(" before ", " sebelum ") + (r.festival || T("a festival", "perayaan"));
      case "days_since_festival":
        if (v.days_since_festival >= 30) return T("No festival in the past 30 days", "Tiada perayaan dalam 30 hari lepas");
        if (v.days_since_festival === 0) return T("Festival day", "Hari perayaan");
        return v.days_since_festival + T(v.days_since_festival === 1 ? " day" : " days", " hari") + T(" after ", " selepas ") + (r.festival || T("a festival", "perayaan"));
      case "is_festive_period": return v.is_festive_period ? T("Festive travel period", "Musim perjalanan perayaan") + (r.festival ? " (" + r.festival + ")" : "") : T("Outside festive travel periods", "Di luar musim perjalanan perayaan");
      case "is_ramadan": return v.is_ramadan ? "Ramadan" : T("Not Ramadan", "Bukan Ramadan");
      case "temp_mean_c": return (r.wx === 2 ? T("Typical " + MONTHS[v.month - 1] + " temperature ", "Suhu biasa bulan " + MONTHS[v.month - 1] + " ") : T("Average temperature ", "Suhu purata ")) +
        v.temp_mean_c.toFixed(1) + " °C";
      case "rain_mm":
        if (r.wx === 2) return T("Typical " + MONTHS[v.month - 1] + " rainfall ", "Hujan biasa bulan " + MONTHS[v.month - 1] + " ") + v.rain_mm.toFixed(1) + " mm";
        return v.rain_mm < 0.1 ? T("Dry day", "Hari kering") : T("Rainfall ", "Hujan ") + v.rain_mm.toFixed(1) + " mm" + (r.wx === 1 ? T(" (forecast)", " (ramalan)") : "");
      default: return feature;
    }
  }

  function shortDate(iso) {
    const d = new Date(iso + "T00:00:00");
    return d.getDate() + " " + I18.MON3[d.getMonth()] + " " + d.getFullYear();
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
    if (pct >= 15) return [T("Surge expected", "Lonjakan dijangka"), "surge"];
    if (pct >= 5) return [T("Busier than usual", "Lebih sibuk daripada biasa"), "busy"];
    if (pct <= -5) return [T("Quieter than usual", "Kurang sibuk daripada biasa"), "quiet"];
    return [T("Normal demand", "Permintaan biasa"), ""];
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
  (DS.sources || [T("KTMB ETS ridership", "Data penumpang ETS KTMB"), T("Open-Meteo weather", "Cuaca Open-Meteo"), "DOSM", T("Public holidays", "Cuti umum")]).forEach((name) => {
    const li = document.createElement("li");
    li.textContent = name;
    $("sources").appendChild(li);
  });
  if (DS.tuned && DS.params) {
    $("pipe-status").textContent = "";
    $("pipe-model").textContent = T(
      "Cleaned & partitioned (80% train / 20% test). Tuned with " + DS.cvFolds +
      "-fold time-series cross-validation inside the 80% training part: " + DS.params.n_trees + " trees, max depth " +
      DS.params.max_depth + ", min samples per leaf " + DS.params.min_samples_leaf + ".",
      "Dibersihkan & dibahagi (80% latihan / 20% ujian). Ditala dengan pengesahan silang siri masa " + DS.cvFolds +
      " lipatan dalam bahagian latihan 80%: " + DS.params.n_trees + " pokok, kedalaman maksimum " +
      DS.params.max_depth + ", sampel minimum setiap daun " + DS.params.min_samples_leaf + ".");
  }
  if (DS.studyRows) {
    $("pipe-note").textContent = T(
      "Joined dataset: " + DS.studyRows.toLocaleString("en-MY") +
      " district-days from " + DS.districts + " districts, " + DS.features + " input features. Split by date: 80% train (" +
      DS.trainPeriod[0] + " to " + DS.trainPeriod[1] + "), 20% test (" + DS.testPeriod[0] + " to " + DS.testPeriod[1] +
      "). The " + DS.trees + "-tree final model was then retrained on all of 2023 to 2025." +
      (FC ? " Forecast model: same settings, retrained on " + FC.trainRows.toLocaleString("en-MY") + " district-days (" +
        FC.trainedOn[0] + " to " + FC.trainedOn[1] + "); weather from the Open-Meteo forecast for the next 16 days, monthly averages after that." : ""),
      "Set data gabungan: " + DS.studyRows.toLocaleString("en-MY") +
      " hari-daerah dari " + DS.districts + " daerah, " + DS.features + " ciri input. Dibahagi mengikut tarikh: 80% latihan (" +
      DS.trainPeriod[0] + " hingga " + DS.trainPeriod[1] + "), 20% ujian (" + DS.testPeriod[0] + " hingga " + DS.testPeriod[1] +
      "). Model akhir " + DS.trees + " pokok kemudian dilatih semula dengan semua data 2023 hingga 2025." +
      (FC ? " Model ramalan: tetapan yang sama, dilatih semula dengan " + FC.trainRows.toLocaleString("en-MY") + " hari-daerah (" +
        FC.trainedOn[0] + " hingga " + FC.trainedOn[1] + "); cuaca daripada ramalan Open-Meteo bagi 16 hari akan datang, purata bulanan selepas itu." : ""));
  }

  const lastActual = rows.filter((r) => !r.forecast).reduce((m, r) => (r.date > m ? r.date : m), minDate);
  $("range-note").textContent = FC
    ? T("Dates up to " + shortDate(lastActual) + " show the actual figures beside the prediction; later dates, to " +
      shortDate(maxDate) + ", are forecasts.",
      "Tarikh sehingga " + shortDate(lastActual) + " menunjukkan angka sebenar di sebelah ramalan; tarikh selepasnya, hingga " +
      shortDate(maxDate) + ", ialah ramalan.")
    : T("Dates from " + shortDate(minDate) + " to " + shortDate(maxDate) + ", never used to train the model.",
      "Tarikh dari " + shortDate(minDate) + " hingga " + shortDate(maxDate) + ", tidak pernah digunakan untuk melatih model.");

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
      $("b-status").textContent = T("No data for this day", "Tiada data bagi hari ini");
      $("b-status").className = "status";
      $("b-network").textContent = T("Choose a date between ", "Pilih tarikh antara ") + longDate(minDate) + T(" and ", " dan ") + longDate(maxDate) + ".";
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
      $("b-error").textContent = T("not happened yet", "belum berlaku");
    } else {
      $("b-actual").textContent = fmt(r.actual);
      const err = r.pred - r.actual;
      $("b-error").textContent = (err >= 0 ? T("over by ", "terlebih ") : T("under by ", "terkurang ")) + fmt(Math.abs(err)) +
        " (" + (r.actual ? Math.abs(err / r.actual * 100).toFixed(1) : "—") + "%)";
    }
    const pct = (r.pred / r.normalSameWeekday - 1) * 100;
    $("b-compare-label").dataset.wd = DAYS[r.v.day_of_week];   // read by the D31 layout below (no text parsing)
    $("b-compare-label").textContent = T("Compared with a normal " + DAYS[r.v.day_of_week], "Berbanding hari " + DAYS[r.v.day_of_week] + " biasa");
    $("b-change").textContent = (pct >= 0 ? "+" : "−") + Math.abs(pct).toFixed(0) + "%";
    const [label, cls] = changeStatus(pct);
    $("b-status").textContent = label;
    $("b-status").className = "status " + cls;
    const n = networkByDate.get(date);
    $("b-network").textContent = T("Whole ETS network that day: ", "Seluruh rangkaian ETS pada hari itu: ") + fmt(n.pred) + T(" trips predicted", " perjalanan diramal") +
      (n.actual === null ? "" : ", " + fmt(n.actual) + T(" actual", " sebenar")) + T(". Weather: ", ". Cuaca: ") +
      (r.forecast ? FC.weatherLabels[r.wx] : T("observed (Open-Meteo archive)", "cerapan (arkib Open-Meteo)")) + ".";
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
    list.push({ name: T("Other conditions (", "Keadaan lain (") + (items.length - 6) + ")", value: predR - level - shown });
    const up = top.filter((it) => it.value > 0).slice(0, 3).map((it) => describe(it.f, r));
    $("why-lead").textContent = up.length
      ? T("Main reasons for extra trips: ", "Sebab utama perjalanan tambahan: ") + up.join("; ") + "."
      : T("No condition on this day adds trips; the prediction sits at or below the district's normal level.",
        "Tiada keadaan pada hari ini yang menambah perjalanan; ramalan berada pada atau di bawah paras biasa daerah.");
    $("baseline").textContent = T("Normal level for " + dist.name.replace("W.P. ", "") + " (set by its population and income): ",
      "Paras biasa bagi " + dist.name.replace("W.P. ", "") + " (ditentukan oleh penduduk dan pendapatannya): ") + fmt(r.districtLevel) + T(" trips", " perjalanan");
    $("factors").innerHTML = shapChart(list, level, predR, dist.name.replace("W.P. ", ""), widthOf($("factors"), 720));
    const NAMES = MS
      ? { day_of_week: "Hari dalam minggu", is_weekend: "Hujung minggu", month: "Bulan", is_public_holiday: "Cuti umum",
        is_holiday_eve: "Ambang cuti", days_to_festival: "Hari ke perayaan seterusnya", days_since_festival: "Hari sejak perayaan lepas",
        is_festive_period: "Musim perayaan", is_ramadan: "Ramadan", temp_mean_c: "Suhu purata", rain_mm: "Hujan" }
      : { day_of_week: "Day of week", is_weekend: "Weekend", month: "Month", is_public_holiday: "Public holiday",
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
      addRow(LEVEL_NAME, r.date >= LEVEL_START ? T("Demand period from ", "Tempoh permintaan dari ") + shortDate(LEVEL_START) : T("Before ", "Sebelum ") + shortDate(LEVEL_START),
        signed(r.level));
    }
    D.temporal.forEach((f, i) => addRow(NAMES[f] || f, describe(f, r), signed(r.shap[i])));
    if (dist.population_k !== undefined) {
      addRow(T("District population", "Penduduk daerah"), fmt(dist.population_k * 1000), "");
      addRow(T("Median household income", "Pendapatan isi rumah penengah"), "RM " + fmt(dist.income), signed(r.districtLevel - r.base) + T(" (both)", " (kedua-duanya)"));
    }
    const nIn = tb.children.length;                        // 13 inputs, 14 with the level correction
    $("features-details").querySelector("summary").textContent = T("All " + nIn + " model inputs for this day", "Semua " + nIn + " input model bagi hari ini");
    $("factor-total").textContent = fmt(level) + T(" normal level ", " paras biasa ") + signed(predR - level) +
      T(" from this day's conditions = ", " daripada keadaan hari ini = ") + fmt(predR) + T(" trips predicted", " perjalanan diramal");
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
    const rows2 = [{ name: T("Normal level for ", "Paras biasa bagi ") + place, kind: "start" }]
      .concat(list.map((x) => ({ name: x.name, value: x.value, kind: "step" })))
      .concat([{ name: T("Predicted trips", "Ramalan perjalanan"), kind: "end" }]);
    const H = top + rows2.length * rowH + 6;
    let run = level, lo = level, hi = level;
    list.forEach((x) => { run += x.value; lo = Math.min(lo, run); hi = Math.max(hi, run); });
    lo = Math.min(lo, pred); hi = Math.max(hi, pred);
    const span = Math.max(hi - lo, 20);
    const x0 = labelW + 10 + padL, x1 = W - padR;
    const X = (v) => x0 + (v - (lo - span * 0.08)) / (span * 1.16) * (x1 - x0);
    let svg = '<svg class="chart wf" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + T("Waterfall of TreeSHAP contributions in trips, from ", "Carta air terjun sumbangan TreeSHAP dalam perjalanan, dari ") +
      fmt(level) + T(" to ", " hingga ") + fmt(pred) + '" font-family="sans-serif" font-size="13">';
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
        '"><title>' + esc(row.name) + ": " + signed(row.value) + T(" trips", " perjalanan") + "</title></rect>";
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
    // Malay sentences keep the same shape (short title, then ": " / "; " / ", dan " and the detail), because the
    // D31 layout below shows the part before the first separator as the bold title of each action
    if (pct >= 15) {
      out.push(T("Add coaches or extra ETS services on departures from " + place + ", and roster extra ticketing and platform staff.",
        "Tambah koc atau perkhidmatan ETS tambahan bagi perlepasan dari " + place + ", dan tambah kakitangan tiket dan platform."));
    } else if (pct >= 5) {
      out.push(T("Keep standby coaches ready and add counter staff for the peak departure hours at " + place + ".",
        "Sediakan koc simpanan dan tambah kakitangan kaunter pada waktu puncak perlepasan di " + place + "."));
    } else if (pct <= -5) {
      out.push(T("Run the normal timetable; a suitable day for planned maintenance or staff leave at " + place + ".",
        "Jalankan jadual biasa; hari yang sesuai untuk penyelenggaraan terancang atau cuti kakitangan di " + place + "."));
    } else {
      out.push(T("Run the normal timetable and staffing at " + place + ".", "Jalankan jadual dan perjawatan biasa di " + place + "."));
    }
    const shap = {};
    D.temporal.forEach((f, i) => (shap[f] = r.shap[i]));
    const festivePush = FESTIVE.reduce((s, f) => s + Math.max(shap[f], 0), 0);
    const fest = r.festival || T("the festival", "perayaan");
    if (festivePush >= 0.05 * r.pred && pct >= 5) {
      if (v.days_to_festival <= 7 && v.days_to_festival <= v.days_since_festival) {
        out.push(T("Outbound festive travel before " + fest + ": prioritise departures in the days before it and expect a return wave after it.",
          "Perjalanan keluar sebelum " + fest + ": utamakan perlepasan pada hari-hari sebelumnya dan jangkakan gelombang pulang selepasnya."));
      } else if (v.days_since_festival <= 7) {
        out.push(T("Return travel after " + fest + ": plan extra capacity on return journeys.",
          "Perjalanan pulang selepas " + fest + ": rancang kapasiti tambahan untuk perjalanan pulang."));
      } else if (v.is_holiday_eve) {
        out.push(T("Eve of " + (r.holiday || "a public holiday") + ": expect the heaviest departures in the afternoon and evening.",
          "Ambang " + (r.holiday || "cuti umum") + ": jangkakan perlepasan paling ramai pada waktu petang dan malam."));
      } else if (v.is_public_holiday) {
        out.push(T("Public holiday (" + r.holiday + "): expect leisure trips spread through the day.",
          "Cuti umum (" + r.holiday + "): jangkakan perjalanan santai sepanjang hari."));
      }
    }
    if (v.rain_mm >= 20) {
      out.push(T("Heavy rain expected (" + v.rain_mm.toFixed(0) + " mm): prepare for crowded sheltered platforms and possible delays; check flood alerts.",
        "Hujan lebat dijangka (" + v.rain_mm.toFixed(0) + " mm): bersedia untuk platform berbumbung yang sesak dan kemungkinan kelewatan; semak amaran banjir."));
    }
    if (v.is_ramadan && shap.is_ramadan < 0) {
      out.push(T("Ramadan lowers demand; expect it to build sharply in the final week before Hari Raya.",
        "Ramadan mengurangkan permintaan; jangkakan ia meningkat mendadak pada minggu terakhir sebelum Hari Raya."));
    }
    if (r.forecast && r.wx === 2) {
      out.push(window.ETS_PUBLIC
        ? T("This far ahead the weather is a monthly average; it switches to a real weather forecast automatically within 16 days of the date.",
          "Sejauh ini ke hadapan cuaca ialah purata bulanan; ia bertukar kepada ramalan cuaca sebenar secara automatik dalam tempoh 16 hari sebelum tarikh.")
        : T("This far ahead the weather is a monthly average; press Update forecast within 16 days of the date for a real weather forecast.",
          "Sejauh ini ke hadapan cuaca ialah purata bulanan; tekan Kemas kini ramalan dalam tempoh 16 hari sebelum tarikh untuk ramalan cuaca sebenar."));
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
      if (r) pts.push({ i, d, actual: r.actual, pred: r.pred, normal: r.normalSameWeekday, fest: r.v.is_festive_period ? (r.festival || T("Festive", "Perayaan")) : "" });
    }
    if (!pts.length) { box.innerHTML = T("<p>No data around this date.</p>", "<p>Tiada data sekitar tarikh ini.</p>"); return; }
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
    let svg = '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + T("Actual and predicted trips for 21 days", "Perjalanan sebenar dan ramalan bagi 21 hari") + '" ' +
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
        I18.MON3[d.getMonth()] + "</text>";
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
        svg += '<text class="fest-lbl" x="' + ((xa + xb) / 2).toFixed(1) + '" y="' + (m.t - 8) + '" text-anchor="middle">' + T(esc(runStart.fest) + " travel period", "Musim perjalanan " + esc(runStart.fest)) + "</text>";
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
    const pTxt = (peakKey === "actual" ? T("Peak ", "Puncak ") : T("Forecast peak ", "Puncak ramalan ")) + fmt(peak[peakKey]) + ", " + I18.DAYS3[(pd.getDay() + 6) % 7] + " " + pd.getDate() + " " + I18.MON3[pd.getMonth()];
    const px = Math.min(Math.max(x(peak.i), m.l + 70), W - m.r - 70);
    svg += '<text class="peak-lbl" x="' + px.toFixed(1) + '" y="' + (y(peak[peakKey]) - 10).toFixed(1) + '" text-anchor="middle">' + pTxt + "</text>";
    const sel0 = pts.find((p) => p.i === 0);
    if (sel0) svg += '<circle class="psel" cx="' + x(0) + '" cy="' + y(sel0.pred) + '" r="5" fill="#1e6fd9"></circle>';
    // name each line at its right end (direct labels instead of a legend), nudged apart so they never overlap
    const lastOf = (key) => { for (let j = pts.length - 1; j >= 0; j--) if (pts[j][key] !== null) return pts[j]; return null; };
    const tags = [["actual", T("Actual", "Sebenar"), "lbl-act"], ["pred", T("Predicted", "Ramalan"), "lbl-pred"], ["normal", T("Normal day", "Hari biasa"), "lbl-norm"]]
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
        (p.actual === null ? T("forecast ", "ramalan ") + fmt(p.pred) : T("actual ", "sebenar ") + fmt(p.actual) + T(", predicted ", ", ramalan ") + fmt(p.pred)) +
        T(", normal day ", ", hari biasa ") + fmt(p.normal) + T(" trips (click to select)", " perjalanan (klik untuk memilih)") + "</title></rect>";
    });
    svg += "</svg>";
    const known = pts.filter((p) => p.actual !== null);
    let note;
    if (!known.length) {
      note = T("Forecast only: these days have not happened yet, so there is no actual line to compare.",
        "Ramalan sahaja: hari-hari ini belum berlaku, jadi tiada garisan sebenar untuk dibandingkan.");
    } else {
      const errAvg = known.reduce((a, p) => a + Math.abs(p.pred - p.actual), 0) / known.length;
      const actAvg = known.reduce((a, p) => a + p.actual, 0) / known.length;
      const normAvg = known.reduce((a, p) => a + Math.abs(p.normal - p.actual), 0) / known.length;
      note = T("Over the " + known.length + " days with actual figures the prediction was off by " + fmt(errAvg) +
        " trips a day on average (" + (errAvg / actAvg * 100).toFixed(1) + "% of actual demand); simply expecting a " +
        "normal day would have been off by " + fmt(normAvg) + " (" + (normAvg / actAvg * 100).toFixed(1) + "%)." +
        (known.length < pts.length ? " The rest are forecasts." : ""),
        "Bagi " + known.length + " hari yang mempunyai angka sebenar, ramalan tersasar purata " + fmt(errAvg) +
        " perjalanan sehari (" + (errAvg / actAvg * 100).toFixed(1) + "% daripada permintaan sebenar); andaian hari biasa " +
        "sahaja akan tersasar " + fmt(normAvg) + " (" + (normAvg / actAvg * 100).toFixed(1) + "%)." +
        (known.length < pts.length ? " Selebihnya ialah ramalan." : ""));
    }
    box.innerHTML = svg + "<p>" + note + "</p>";
    // the heading states the finding, not just the topic
    $("trend-title").textContent = known.length
      ? T("Around this date the prediction was off by ", "Sekitar tarikh ini ramalan tersasar ") +
        (known.reduce((a, p) => a + Math.abs(p.pred - p.actual), 0) / known.reduce((a, p) => a + p.actual, 0) * 100).toFixed(1) +
        T("% a day", "% sehari")
      : T("Forecast peaks at " + fmt(peak.pred) + " trips on " + longDate(peak.d),
        "Ramalan memuncak pada " + fmt(peak.pred) + " perjalanan pada " + longDate(peak.d));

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
      $("peaks-title").textContent = T("Biggest upcoming surge in each district", "Lonjakan terbesar akan datang di setiap daerah");
      $("peaks-hint").textContent = T("Each district's busiest day from " + shortDate(FC.issued) + " onward. Bar: extra trips " +
        "above a normal day, longest first. Select one to open it.",
        "Hari paling sibuk setiap daerah mulai " + shortDate(FC.issued) + ". Bar: perjalanan tambahan berbanding hari biasa, " +
        "yang terpanjang dahulu. Pilih satu untuk membukanya.");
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
      b.setAttribute("aria-label", name + ": +" + fmt(extra) + T(" trips (+", " perjalanan (+") + pct.toFixed(0) + T("%) above a normal day, ", "%) melebihi hari biasa, ") +
        longDate(r.date) + (r.festival ? ", " + r.festival : "") + T(". Open this day.", ". Buka hari ini."));
      b.innerHTML = '<span class="pk-name">' + esc(name) + '</span><span class="pk-day">' + esc(day) + "</span>" +
        '<span class="pk-bar"><i style="width:' + Math.max(2, extra / most * 100).toFixed(1) + '%"></i></span>' +
        '<span class="pk-val">+' + fmt(extra) + " <small>(+" + pct.toFixed(0) + "%)</small></span>";
      b.addEventListener("click", () => openDay(r.district, r.date));
      li.appendChild(b);
      ol.appendChild(li);
    });
    if (ranked.length) {                                      // the heading states the finding
      $("peaks-title").textContent = D.districts[ranked[0].r.district].name.replace("W.P. ", "") +
        T(" has the biggest " + (FC ? "upcoming " : "") + "surge: +", " mempunyai lonjakan terbesar" + (FC ? " akan datang" : "") + ": +") +
        fmt(ranked[0].extra) + T(" trips on ", " perjalanan pada ") + shortDate(ranked[0].r.date);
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
    let svg = '<svg class="chart map" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + T("Map of the biggest upcoming surge in each district along the ETS line", "Peta lonjakan terbesar akan datang di setiap daerah sepanjang laluan ETS") + '" ' +
      'font-family="sans-serif" font-size="12">';
    svg += '<clipPath id="mapclip"><rect x="' + X(lonLo) + '" y="0" width="' + ((lonHi - lonLo) * k) + '" height="' + H + '"></rect></clipPath><g clip-path="url(#mapclip)">';
    LAND.Thailand.forEach((r) => { svg += '<path class="m-land m-th" d="' + path(r) + '"></path>'; });
    LAND.Malaysia.concat(LAND.Singapore || []).forEach((r) => { svg += '<path class="m-land" d="' + path(r) + '"></path>'; });
    svg += '<path class="m-rail" d="' + line(LINE) + '"></path><path class="m-rail" d="' + line(SPUR) + '"></path></g>';
    svg += '<text class="m-geo" x="' + X(narrow ? 102.2 : 101.2) + '" y="' + Y(6.75) + '">THAILAND</text>';
    svg += '<text class="m-geo" x="' + X(99.8) + '" y="' + Y(3.3) + '">' + T("Strait of", "Selat") + '</text><text class="m-geo" x="' + X(99.8) + '" y="' + (Y(3.3) + 13) + '">' + T("Malacca", "Melaka") + "</text>";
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
        ": +" + fmt(x.extra) + T(" trips on ", " perjalanan pada ") + shortDate(x.r.date) + (x.r.festival ? ", " + esc(x.r.festival) : "") + T(" (click to open)", " (klik untuk buka)") + "</title></circle>";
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
    svg += '<text class="m-sub" x="' + kx + '" y="' + (ky - 2 * R(big) - 10).toFixed(1) + '">' + T("Circle area = extra trips", "Luas bulatan = perjalanan tambahan") + "</text>";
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
    const WMS = ["Tiada", "Satu", "Dua", "Tiga", "Empat", "Lima"];
    $("map-title").textContent = T(WORD[north] + " of the " + (top5.length === 5 ? "five" : WORD[top5.length].toLowerCase()) +
      " largest surges " + (north === 1 ? "is" : "are") + " north of Kuala Lumpur",
      WMS[north] + " daripada " + WMS[top5.length].toLowerCase() + " lonjakan terbesar berada di utara Kuala Lumpur");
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
  const markStale = () => { predictBtn.classList.add("stale"); $("stale-note").textContent = T("Inputs changed: press Predict.", "Input berubah: tekan Ramal."); };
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
  try {                                     // after a language switch: come back to the same district and date
    const keep = JSON.parse(sessionStorage.getItem("ets-keep") || "null");
    sessionStorage.removeItem("ets-keep");
    if (keep && byKey.has(keep.k + "|" + keep.d)) { sel.value = keep.k; dateIn.value = keep.d; }
  } catch (e) { /* storage blocked */ }
  render();
  showTab((location.hash || "").slice(1));

  const M = D.metrics;
  const LCD = D.levelCorrection;
  $("about-text").textContent = MS
    ? "Model: Random Forest (" + (DS.trees || 100) + " pokok) yang dibina dengan NumPy, dilatih dengan data penumpang ETS " +
      "2023 hingga 2025 bersama cuaca, cuti umum, perayaan dan data daerah DOSM. Penjelasan: TreeSHAP. " +
      "Pada data pengesahan 2026, R² harian rangkaian ialah " + M.network_r2 + " dan ralat hari perayaan ialah " +
      M.festive_mape + "%, berbanding " + M.naive_festive_mape + "% bagi purata mudah hari yang sama dalam minggu. Mulai Mei 2026 ramalannya " +
      "kira-kira 12% di bawah permintaan sebenar apabila bilangan penumpang meningkat. " +
      (LCD
        ? "Oleh itu papan pemuka ini menggunakan model yang dilatih semula setiap bulan dengan input “" + LEVEL_NAME + "” (data yang diterbitkan " +
          LCD.lagDays + " hari lebih awal), yang menurunkan ralat rangkaian 2026 daripada " + LCD.frozen_network_mape +
          "% kepada " + LCD.network_mape + "%; ramalan masih " + Math.abs(LCD.recent_bias_pct) + "% " +
          (LCD.recent_bias_pct < 0 ? "di bawah" : "di atas") + " permintaan sebenar dari " + monthName(LCD.recent_months[0]) +
          " hingga " + monthName(LCD.recent_months[1]) + ", jadi anggap ramalan sebagai anggaran yang sedikit konservatif. Data disediakan "
        : "Anggap ramalan sebagai anggaran konservatif. Data disediakan ") +
      D.generated + (FC ? "; ramalan dikeluarkan " + FC.generated : "") + "."
    : "Model: Random Forest (" + (DS.trees || 100) + " trees) implemented in NumPy, trained on ETS ridership from " +
      "2023 to 2025 with weather, public holidays, festivals and DOSM district data. Explanations: TreeSHAP. " +
      "On the 2026 validation data the network daily R² is " + M.network_r2 + " and the festive-day error is " +
      M.festive_mape + "%, against " + M.naive_festive_mape + "% for a simple same-weekday average. From May 2026 it ran " +
      "about 12% below actual demand as ridership grew. " +
      (LCD
        ? "The dashboard therefore uses models retrained every month with a “" + LEVEL_NAME + "” input (data published " +
          LCD.lagDays + " days earlier), which lowers the 2026 network error from " + LCD.frozen_network_mape +
          "% to " + LCD.network_mape + "%; it still ran " + Math.abs(LCD.recent_bias_pct) + "% " +
          (LCD.recent_bias_pct < 0 ? "below" : "above") + " actual demand from " + monthName(LCD.recent_months[0]) +
          " to " + monthName(LCD.recent_months[1]) + ", so treat forecasts as a slightly conservative estimate. Data prepared "
        : "Treat forecasts as a conservative estimate. Data prepared ") +
      D.generated + (FC ? "; forecast issued " + FC.generated : "") + ".";
  $("footer").textContent = T("KTMB ETS Surge Predictor. Ridership: data.gov.my (KTMB). Weather: Open-Meteo. District data: DOSM. Map: Natural Earth. " +
    "Final Year Project, Muhammad Aiman bin Jamaluddin, FSKM UiTM.",
    "Peramal Lonjakan ETS KTMB. Penumpang: data.gov.my (KTMB). Cuaca: Open-Meteo. Data daerah: DOSM. Peta: Natural Earth. " +
    "Projek Tahun Akhir, Muhammad Aiman bin Jamaluddin, FSKM UiTM.");

  // ---- light / dark mode (styling in style.css under [data-theme="dark"]; the choice is remembered per browser)
  const modeBtn = $("mode");
  const showMode = () => {
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    modeBtn.textContent = dark ? T("Light mode", "Mod cerah") : T("Dark mode", "Mod gelap");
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
    f.innerHTML = T("Actual data to <b>", "Data sebenar hingga <b>") + shortDate(lastActual) + "</b>" +
      (FC ? T(" &middot; forecast issued <b>", " &middot; ramalan dikeluarkan <b>") + shortDate(FC.issued) + "</b>" : "") +
      (stale ? ' &middot; <button type="button" class="linkish" id="fresh-go">' + T("Out of date: update it", "Sudah lapuk: kemas kini") + "</button>" : "");
    const go = $("fresh-go"); if (go) go.addEventListener("click", () => window.ETS_TAB("data", true));
  }
  function showStatus(st) {
    const s = st.state || {};
    U.status.textContent = T("Actual data to ", "Data sebenar hingga ") + shortDate(lastActual) + ". " +
      (FC ? T("Forecast issued ", "Ramalan dikeluarkan ") + shortDate(FC.issued) + "." : T("No forecast yet.", "Belum ada ramalan.")) +
      (s.last ? T(" Last updated here ", " Kali terakhir dikemas kini di sini ") + s.last + "." : "");
    if (st.public) {                       // hosted copy: updates are automatic, so no buttons or prompts
      window.ETS_PUBLIC = true;
      document.querySelector(".update-actions").hidden = true;
      if ($("update-help")) $("update-help").hidden = true;
      U.prompt.hidden = true;
      const sc = st.schedule;
      U.status.textContent = T("Actual data to ", "Data sebenar hingga ") + shortDate(lastActual) + ". " +
        (FC ? T("Forecast issued ", "Ramalan dikeluarkan ") + shortDate(FC.issued) + ". " : "") +
        (sc ? T("Updates automatically: weather forecast every day at " + sc.forecast + ", new ridership data on day " + sc.full_day + " of each month.",
          "Dikemas kini secara automatik: ramalan cuaca setiap hari pada " + sc.forecast + ", data penumpang baharu pada " + sc.full_day + " haribulan setiap bulan.") : "");
      showFresh(false);
      return;
    }
    const stale = !FC || FC.issued < st.today;
    U.prompt.hidden = !(stale && !st.job.running);
    showFresh(stale && !st.job.running);
    if (stale) {
      U.prompt.textContent = FC ? T("The forecast is from " + shortDate(FC.issued) + ". Update it for today's weather.",
        "Ramalan ini dari " + shortDate(FC.issued) + ". Kemas kini untuk cuaca hari ini.")
        : T("No forecast yet. Run Update forecast.", "Belum ada ramalan. Jalankan Kemas kini ramalan.");
    }
  }
  const mins = (sec, pct) => (sec == null || (pct === 0 && !sec) ? T("estimating time", "menganggar masa") :
    sec >= 90 ? T("about " + Math.round(sec / 60) + " min left", "kira-kira " + Math.round(sec / 60) + " minit lagi")
      : sec > 15 ? T("under 2 min left", "kurang 2 minit lagi") : T("almost done", "hampir siap"));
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
      U.progress.textContent = (j.name === "full" ? T("Full data update", "Kemas kini data penuh") : T("Updating forecast", "Mengemas kini ramalan")) + ": " +
        (j.phase || T("working", "sedang berjalan")) + (j.steps > 1 ? T(" (step " + j.step + " of " + j.steps + ")", " (langkah " + j.step + " daripada " + j.steps + ")") : "") + ".";
    } else {
      $("update-eta").textContent = j.ok ? T("done", "siap") : T("stopped", "berhenti");
      U.progress.textContent = j.ok ? T("Updated at ", "Dikemas kini pada ") + j.finished + "." :
        T("The update stopped with an error at " + j.finished + ". The previous data is still shown; open Show details to see why.",
          "Kemas kini berhenti kerana ralat pada " + j.finished + ". Data sebelumnya masih dipaparkan; buka log kemas kini untuk melihat sebabnya.");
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
        if (st.job.ok) { U.progress.textContent = T("Done. Loading the new data...", "Siap. Memuatkan data baharu..."); setTimeout(() => location.reload(), 1500); }
      }
    }).catch(() => {
      U.status.textContent = T("The update server is not responding. Close this page and start it again with Start Dashboard.bat.",
        "Pelayan kemas kini tidak bertindak balas. Tutup halaman ini dan mulakan semula dengan Start Dashboard.bat.");
      setButtons(false);
    });
  }
  function start(mode) {
    if (mode === "full" && !window.confirm(T("A full data update downloads new ETS ridership and weather, rebuilds the " +
      "dataset and retrains the forecast model. It takes about 30 to 60 minutes. Start now?",
      "Kemas kini data penuh memuat turun data penumpang ETS dan cuaca baharu, membina semula set data dan melatih semula " +
      "model ramalan. Ia mengambil masa kira-kira 30 hingga 60 minit. Mulakan sekarang?"))) return;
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
    U.status.textContent = T("Updates are off because this page was opened as a file. Open it with Start Dashboard.bat to update.",
      "Kemas kini dimatikan kerana halaman ini dibuka sebagai fail. Buka dengan Start Dashboard.bat untuk mengemas kini.");
    if (FC && FC.issued < new Date().toISOString().slice(0, 10)) {
      U.prompt.hidden = false;
      U.prompt.textContent = T("The forecast is from ", "Ramalan ini dari ") + shortDate(FC.issued) + ".";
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
  const VIDEO = "https://cdn.jsdelivr.net/gh/CaribbeanGreen/KTMB-ETS-Ridership-XAI@98dcbe7a23e8d08adcda8523c47a188149bafcda/dashboard/tutorial/how-to-use.mp4";
  const POSTER = VIDEO.replace(".mp4", ".jpg");
  const DONE_KEY = "ets-tour-done";

  const T = window.ETS_I18N.T;
  const STEPS = window.ETS_I18N.ms ? [
    ["#district", "1. Pilih daerah",
     "Pilih kawasan tempat penumpang menaiki kereta api, contohnya Kuala Lumpur atau Kinta (Ipoh)."],
    [".date-row", "2. Pilih tarikh",
     "Taip tarikh, atau gunakan anak panah ‹ › untuk bergerak sehari. Hari lepas turut menunjukkan apa yang sebenarnya berlaku; " +
     "hari akan datang ialah ramalan."],
    ["#predict", "3. Tekan Ramal", "Jawapan dipaparkan di bawah."],
    ["#hx .k27", "4. Apa: baca empat angka",
     "<b>Ramalan perjalanan</b> bagi hari itu, sejauh mana ia lebih sibuk atau kurang sibuk berbanding hari <b>biasa</b> yang sama dalam minggu, " +
     "<b>tahap permintaan</b> (Kurang sibuk, Biasa, Lebih sibuk atau Lonjakan, diisi biru) dan bahagian daerah daripada seluruh laluan. " +
     "Bagi hari lepas, angka terakhir ialah perjalanan <b>sebenar</b>."],
    ["#hx .st28", "5. Tiga minggu sekitarnya",
     "Tajuk menyatakan perkara penting dalam carta. Biru: ramalan perjalanan. Kelabu: hari biasa, jadi jaraknya ialah lonjakan. " +
     "Hitam: apa yang sebenarnya berlaku (hari lepas). <b>1</b> menandakan hari dipilih dan <b>2</b> puncaknya."],
    ["#why", "6. Mengapa: lihat sebabnya",
     "Baca dari atas ke bawah: ia bermula pada paras asas daerah, setiap bar ialah satu sebab yang menambah perjalanan " +
     "(<b>biru tua</b>, contohnya cuti umum) atau mengurangkannya (<b>kelabu</b>), dan ia berakhir pada ramalan. Bar terpanjang ialah sebab utama."],
    ["#todo", "7. Bagaimana: apa perlu dibuat", "Cadangan tindakan untuk kakitangan stesen dan kereta api pada hari itu. Cadangan pertama juga menjadi tajuk halaman."],
    ["#sx", "8. Seluruh laluan ke hadapan",
     "Tab Lonjakan akan datang: di mana perlu menambah kapasiti dahulu, empat angka bagi seluruh laluan ETS, kemudian satu carta setiap hari akan datang dengan puncak perayaan bernombor.", "surges"],
    ["#extra-map", "9. Di mana lonjakan berlaku",
     "Hari paling sibuk akan datang bagi setiap daerah sebagai senarai bar tersusun dan pada peta laluan ETS: bulatan lebih besar bermakna lebih banyak perjalanan tambahan. Klik satu untuk membuka hari itu.", "surges"],
    ["#dx", "10. Cara ia berfungsi dan ketepatannya",
     "Tab Data & model: bagaimana data menjadi ramalan, empat sumber data dan ketepatannya. " +
     "Tarikh data terkini sentiasa dipaparkan di sebelah tab; ramalan dikemas kini sendiri setiap pagi.", "data"],
  ] : [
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
      removeEventListener("wheel", noScroll, { passive: false, capture: true });
      removeEventListener("touchmove", noScroll, { passive: false, capture: true });
      document.documentElement.classList.remove("tour-lock");
      $("help").focus();
    };
    // scroll is locked while the tour is open: only the tour moves the page, so the highlight and the note
    // always sit on the part they describe (a long note can still scroll inside itself)
    const noScroll = (e) => { if (!(e.target instanceof Node && tip.contains(e.target))) e.preventDefault(); };
    const SCROLL_KEYS = ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "];
    const keys = (e) => {
      if (SCROLL_KEYS.includes(e.key) && !(e.target.closest && e.target.closest("button, input, select, textarea"))) e.preventDefault();
      if (e.key === "Escape") finish();
      else if (e.key === "ArrowRight" && i < steps.length - 1) { i++; show(); }
      else if (e.key === "ArrowLeft" && i > 0) { i--; show(); }
    };
    const show = () => {
      const [sel, title, text, view] = steps[i], last = i === steps.length - 1;
      if (window.ETS_TAB) window.ETS_TAB(view || "day");
      tip.innerHTML = '<p class="n">' + T("STEP ", "LANGKAH ") + (i + 1) + T(" OF ", " DARIPADA ") + steps.length + "</p><h4>" + title + "</h4><p>" + text + "</p>" +
        '<p class="row">' + (last ? "" : '<button type="button" class="skip">' + T("Skip tour", "Langkau lawatan") + "</button>") +
        (i ? '<button type="button" class="back">' + T("Back", "Kembali") + "</button>" : "") +
        '<button type="button" class="go">' + (last ? T("Done", "Selesai") : T("Next", "Seterusnya")) + "</button></p>";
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
    addEventListener("wheel", noScroll, { passive: false, capture: true });
    addEventListener("touchmove", noScroll, { passive: false, capture: true });
    document.documentElement.classList.add("tour-lock");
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
  
  var $=function(i){return document.getElementById(i)}, I18=window.ETS_I18N, TR=I18.T;
  var hero=document.createElement("section"); hero.id="hero"; hero.dataset.tab="day";
  hero.innerHTML='<p id="hero-kicker"></p><h1 id="hero-title"></h1><p id="hero-sub"></p>';
  $("main").insertBefore(hero,$("layer-input"));
  // reads the status class and the weekday stored by render(), never the (translated) text
  function upd(){
    var d=$("b-district").textContent, date=$("date").value, cls=$("b-status").className,
        p=$("b-pred").textContent, ch=$("b-change").textContent, wd=$("b-compare-label").dataset.wd||"";
    if(!d||!p||!date) return;
    var short=I18.sdate(date), t;
    if(/surge/.test(cls)) t=TR(d+" expects a surge on "+short, d+" dijangka mengalami lonjakan pada "+short);
    else if(/busy/.test(cls)) t=TR(d+" will be busier than usual on "+short, d+" akan lebih sibuk daripada biasa pada "+short);
    else if(/quiet/.test(cls)) t=TR(d+" will be quieter than usual on "+short, d+" akan kurang sibuk daripada biasa pada "+short);
    else t=TR(d+" looks like a normal day on "+short, d+" dijangka seperti hari biasa pada "+short);
    $("hero-kicker").textContent=TR("Day forecast · ","Ramalan harian · ")+$("b-state").textContent;
    $("hero-title").textContent=t;
    $("hero-sub").innerHTML=TR("<b>"+p+" trips</b> predicted, <b>"+ch+"</b> compared with a normal "+wd+".",
      "<b>"+p+" perjalanan</b> diramal, <b>"+ch+"</b> berbanding hari "+wd+" biasa.");
  }
  new MutationObserver(upd).observe($("b-pred"),{childList:true,characterData:true,subtree:true});
  upd();
})();

(function(){
  var N=31;
  var I18=window.ETS_I18N, TR=I18.T;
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
  // English and Malay keywords (the actions are written in the chosen language)
  function icon(t){t=t.toLowerCase();if(/coach|service|capacity|koc|perkhidmatan|kapasiti/.test(t))return I.train;if(/staff|counter|kakitangan|kaunter/.test(t))return I.staff;if(/weather|rain|cuaca|hujan/.test(t))return I.cloud;if(/festive|return|travel|eve|perjalanan|pulang|ambang|perayaan/.test(t))return I.arrows;return I.clock;}
  function short(t){var s=t.split(/: |; |, and |, dan |\. /)[0];return s.replace(/ on departures from .*$/,"").replace(/ bagi perlepasan dari .*$/,"")
    .replace(/^This far ahead the weather is a monthly average$/,"Weather is a monthly average for now").replace(/^Sejauh ini ke hadapan cuaca ialah purata bulanan$/,"Cuaca masih purata bulanan buat masa ini");}
  function data(){
    var d=$("b-district").textContent, date=$("date").value, row=null, net=0, all=[];
    rows.forEach(function(r){ if(r[0]===date){ net+=r[2]; all.push(r); if(nm(r)===d) row=r; } });
    var ser=rows.filter(function(r){return nm(r)===d}), i0=ser.findIndex(function(r){return r[0]===date});
    var cls=$("b-status").className.replace("status","").trim();
    return {d:d,date:date,row:row,net:net,all:all,ser:ser,i0:i0,st:$("b-status").textContent,cls:cls,lvl:({quiet:0,busy:2,surge:3})[cls]!=null?({quiet:0,busy:2,surge:3})[cls]:1, act:(row&&row.act!=null)?row.act:null,
      pred:row?row[2]:0, norm:row?row[3]:0, pct:row?(row[2]/row[3]-1)*100:0, wd:$("b-compare-label").dataset.wd||TR("day","hari"),
      ddate:$("b-date").textContent, sdate:date?I18.sdate(date):""};
  }
  function win(D,n){var a=Math.max(0,D.i0-Math.floor(n/2));return {a:a,w:D.ser.slice(a,a+n),k:D.i0-a};}
  function scale(D){return '<div class="scale">'+(I18.ms?["Kurang sibuk","Biasa","Lebih sibuk","Lonjakan"]:["Quieter","Normal","Busier","Surge"]).map(function(t,j){return '<span class="'+(j===D.lvl?"on":"")+'">'+t+'</span>'}).join("")+'</div>';}
  var hx=document.createElement("div"); hx.id="hx"; $("layer-output").insertBefore(hx,$("readout"));
  var lg=document.createElement("p"); lg.className="wf-legend"; lg.innerHTML=TR('<i class="lg-up"></i>adds trips <i class="lg-down"></i>removes trips <i class="lg-end"></i>prediction','<i class="lg-up"></i>menambah perjalanan <i class="lg-down"></i>mengurangkan perjalanan <i class="lg-end"></i>ramalan'); $("shap-figure").appendChild(lg);
  var R={};
  var pctOf=function(r){return (r[2]/r[3]-1)*100}, pf=function(p){return (p>0?"+":"")+Math.round(p)+"%"};
  function lineChart(D,W,H,opt){opt=opt||{};var o=win(D,opt.n||21),w=o.w;if(w.length<2)return'';var vals=[];w.forEach(function(r){vals.push(r[2],r[3]);if(r.act!=null)vals.push(r.act)});var wa=w.map(function(r,j){return r.act!=null?j:-1}).filter(function(j){return j>=0});
    var mx=Math.max.apply(null,vals),mn=Math.min.apply(null,vals),pad=(mx-mn)*.15;mx+=pad;mn-=pad;
    var L=opt.l||10,Rr=opt.r||10,T=opt.t||10,B=opt.b||24,X=function(j){return L+j*((W-L-Rr)/(w.length-1))},Y=function(v){return T+(mx-v)/(mx-mn)*(H-T-B)};
    var s='<svg viewBox="0 0 '+W+' '+H+'" class="lc">';
    if(opt.area) s+='<path class="lc-a" d="M'+X(0)+' '+(H-B)+' '+w.map(function(r,j){return 'L'+X(j)+' '+Y(r[2])}).join(' ')+' L'+X(w.length-1)+' '+(H-B)+'Z"/>';
    s+='<polyline class="lc-n" points="'+w.map(function(r,j){return X(j)+","+Y(r[3])}).join(" ")+'"/>'+(wa.length>1?'<polyline class="lc-act" points="'+wa.map(function(j){return X(j)+","+Y(w[j].act)}).join(" ")+'"/><text class="an-t" x="'+(X(wa[wa.length-1])+6)+'" y="'+(Y(w[wa[wa.length-1]].act)+16)+'">'+TR("actual","sebenar")+'</text>':'')+'<polyline class="lc-p" points="'+w.map(function(r,j){return X(j)+","+Y(r[2])}).join(" ")+'"/>';
    s+='<line class="lc-k" x1="'+X(o.k)+'" x2="'+X(o.k)+'" y1="'+T+'" y2="'+(H-B)+'"/><circle class="lc-d" cx="'+X(o.k)+'" cy="'+Y(w[o.k][2])+'" r="6"/>';
    w.forEach(function(r,j){if(j%5===0||j===o.k)s+='<text class="lc-t'+(j===o.k?' on':'')+'" x="'+X(j)+'" y="'+(H-6)+'" text-anchor="middle">'+(+r[0].slice(8))+' '+I18.MON3[+r[0].slice(5,7)-1]+'</text>';});
    if(opt.ann){ var pk=0;w.forEach(function(r,j){if(r[2]>w[pk][2])pk=j});
      var fx=-1;w.forEach(function(r,j){if(fx<0&&r[7])fx=j});
      var lab=function(j,t,n,dy){return '<circle class="an-c" cx="'+X(j)+'" cy="'+Y(w[j][2])+'" r="13"/><text class="an-n" x="'+X(j)+'" y="'+(Y(w[j][2])+5)+'" text-anchor="middle">'+n+'</text><text class="an-t" x="'+X(j)+'" y="'+(Y(w[j][2])+dy)+'" text-anchor="middle">'+t+'</text>'};
      s+='<text class="an-t" x="'+(X(w.length-1)+4)+'" y="'+(Y(w[w.length-1][3])+4)+'">'+TR("normal day","hari biasa")+'</text>';
      if(pk!==o.k) s+=lab(pk,TR("peak","puncak"),2,-22);
      s+=lab(o.k,TR("this day","hari ini"),1,36);
    }
    return s+'</svg>';}
  function insightTitle(D){var o=win(D,21),w=o.w;if(D.act!=null){var e=(D.pred-D.act)/D.act*100;
      return TR('Actual trips were '+fmt(D.act)+': the forecast was '+Math.abs(e).toFixed(0)+'% '+(e>=0?'over':'under'),
        'Perjalanan sebenar ialah '+fmt(D.act)+': ramalan '+(e>=0?'terlebih ':'terkurang ')+Math.abs(e).toFixed(0)+'%');}
    var pk=0;w.forEach(function(r,j){if(r[2]>w[pk][2])pk=j});var dd=Math.round((new Date(w[pk][0])-new Date(D.date))/864e5);
    if(pk===o.k) return TR('This is the busiest day of the three weeks','Ini hari paling sibuk dalam tiga minggu ini');
    var on=(+w[pk][0].slice(8))+' '+I18.MON3[+w[pk][0].slice(5,7)-1];
    return TR('Demand peaks '+Math.abs(dd)+' day'+(Math.abs(dd)>1?'s':'')+' '+(dd>0?'later':'earlier')+', at '+fmt(w[pk][2])+' trips on '+on,
      'Permintaan memuncak '+Math.abs(dd)+' hari '+(dd>0?'kemudian':'lebih awal')+', iaitu '+fmt(w[pk][2])+' perjalanan pada '+on);}
  R[31]=function(D){var past=D.act!=null;
    var k4=past?'<div><p class="lab">'+TR("Actual trips","Perjalanan sebenar")+'</p><p class="big">'+fmt(D.act)+'</p></div>'
               :'<div><p class="lab">'+TR("Share of the ETS line","Bahagian laluan ETS")+'</p><p class="big">'+Math.round(D.pred/D.net*100)+'%</p><p class="cap">'+TR("of "+fmt(D.net)+" trips that day","daripada "+fmt(D.net)+" perjalanan hari itu")+'</p></div>';
    return '<h3 class="sec">'+TR("What: the forecast","Apa: ramalan")+'</h3><div class="k27"><div class="k1"><p class="lab">'+TR("Predicted trips","Ramalan perjalanan")+'</p><p class="big">'+fmt(D.pred)+'</p></div><div><p class="lab">'+TR("vs a normal "+D.wd,"berbanding "+D.wd+" biasa")+'</p><p class="big">'+pf(D.pct)+'</p><p class="cap">'+TR("normal "+D.wd,D.wd+" biasa")+': '+fmt(D.norm)+'</p></div><div><p class="lab">'+TR("Demand level","Tahap permintaan")+'</p>'+scale(D)+'</div>'+k4+'</div>'+
     '<div class="card st28"><h3 class="ttl">'+insightTitle(D)+'</h3><p class="key"><i class="kp"></i>'+TR("predicted","ramalan")+' <i class="kn"></i>'+TR("normal "+D.wd,D.wd+" biasa")+(past?' <i class="ka"></i>'+TR("actual","sebenar"):'')+'</p>'+lineChart(D,innerWidth<760?640:1100,innerWidth<760?360:260,{ann:1,l:20,r:90,t:40,b:30})+'</div>';};
  // relabel the waterfall's first row and the headings (patterns for both languages)
  var NL=TR("Normal level for ","Paras biasa bagi "), BL=TR("Base level, ","Paras asas, "), ALL=TR(" (all days)"," (semua hari)");
  function relabel(){ document.querySelectorAll("#factors svg text").forEach(function(t){ if(t.textContent.indexOf(NL)===0) t.textContent=BL+t.textContent.slice(NL.length)+ALL; });
    var ft=$("factor-total"), nl=TR("normal level","paras biasa"); if(ft&&ft.textContent.indexOf(nl)>=0) ft.textContent=ft.textContent.replace(nl,TR("base level","paras asas"));
    var names=[].filter.call(document.querySelectorAll("#factors svg text.wf-name"),function(t){return !t.classList.contains("wf-key")}).map(function(t){return t.textContent}),
        vals=[].filter.call(document.querySelectorAll("#factors svg text.wf-val"),function(t){return !t.classList.contains("wf-key")}).map(function(t){return +t.textContent.replace(/[−–]/,"-").replace(/[+,]/g,"")}),bi=-1;
    vals.forEach(function(v,i){if(v>0&&(bi<0||v>vals[bi])&&!/^(Other|Keadaan lain)/.test(names[i]))bi=i});
    $("h-why").textContent=bi<0?TR("Why: no condition adds trips on this day","Mengapa: tiada keadaan yang menambah perjalanan pada hari ini")
      :TR("Why: "+names[bi].replace(/ \(.*\)$/,"")+" adds the most (+"+fmt(vals[bi])+" trips)","Mengapa: "+names[bi].replace(/ \(.*\)$/,"")+" paling banyak menambah (+"+fmt(vals[bi])+" perjalanan)");
    $("h-todo").textContent=TR("How: recommended action","Bagaimana: tindakan disyorkan"); }
  function draw(){ var D=data(); setTimeout(relabel,50); if(!D.d||!D.row){ hx.innerHTML=''; return; }
    var a1=document.querySelector("#actions li"),ta=a1?short(a1.title||a1.textContent):TR("Run the normal timetable","Jalankan jadual biasa");
    $("hero-kicker").textContent=D.st+" · "+D.d; $("hero-title").textContent=ta+TR(" on "," pada ")+D.sdate;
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
  var I18=window.ETS_I18N, TR=I18.T;
  var MON=I18.MON3, sd=function(iso){return (+iso.slice(8))+" "+MON[+iso.slice(5,7)-1]};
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
    s+='<text class="tc-ll" x="'+(X(dates.length-1)+4)+'" y="'+(Y(tot[dates[dates.length-1]].n)+4)+'">'+TR("normal","biasa")+'</text>';
    if(opt.ann){var seen={},n=0;dates.forEach(function(d,j){var f=tot[d].f;if(!f||seen[f])return;var grp=dates.filter(function(x){return tot[x].f===f});var pk=grp.reduce(function(a,x){return tot[x].p>tot[a].p?x:a},grp[0]);seen[f]=1;n++;var k=dates.indexOf(pk);
      s+='<circle class="an-c" cx="'+X(k)+'" cy="'+Y(tot[pk].p)+'" r="13"/><text class="an-n" x="'+X(k)+'" y="'+(Y(tot[pk].p)+5)+'" text-anchor="middle">'+n+'</text><text class="an-t" x="'+(X(k)<W*0.4?X(k)+18:X(k)-18)+'" y="'+(Y(tot[pk].p)-6)+'" text-anchor="'+(X(k)<W*0.4?'start':'end')+'">'+TR(f+' peak · ','Puncak '+f+' · ')+sd(pk)+'</text>'});}
    else{var k=dates.indexOf(busiest);s+='<circle class="tc-d" cx="'+X(k)+'" cy="'+Y(tot[busiest].p)+'" r="6"/><text class="an-t" x="'+(X(k)-10)+'" y="'+(Y(tot[busiest].p)-10)+'" text-anchor="end">'+TR('Busiest: ','Paling sibuk: ')+fmt(tot[busiest].p)+TR(' trips · ',' perjalanan · ')+sd(busiest)+'</text>';}
    return s+'</svg>';}
  // ---------- data & model view (shared, visual) ----------
  function dataView(){var tp=DS.trainPeriod,te=DS.testPeriod,t0=new Date("2023-01-01"),fc0=F.rows[0][0],fc1=F.rows[F.rows.length-1][0],t1=new Date(fc1>"2026-12-31"?fc1:"2026-12-31"),f=function(d){return (new Date(d)-t0)/(t1-t0)*100};
    var acc=function(v,c,l){return '<div class="ab"><span>'+l+'</span><i><b class="'+c+'" style="width:'+(v/25*100)+'%"></b></i><em>'+v+'%</em></div>'};
    return '<div class="dxg">'+
     '<div class="card dx-src"><p class="lab">'+TR("4 data sources","4 sumber data")+'</p><div class="srcs">'+[[ic.rail,TR("ETS ridership","Penumpang ETS"),"data.gov.my"],[ic.cloud,TR("Weather","Cuaca"),"Open-Meteo"],[ic.people,TR("Population & income","Penduduk & pendapatan"),"DOSM"],[ic.cal,TR("Public holidays","Cuti umum"),TR("Federal & state","Persekutuan & negeri")]].map(function(x){return '<div class="src"><span class="si">'+x[0]+'</span><b>'+x[1]+'</b><small>'+x[2]+'</small></div>'}).join('')+'</div></div>'+
     '<div class="card dx-pipe"><p class="lab">'+TR("From raw data to an explained forecast","Daripada data mentah kepada ramalan yang dijelaskan")+'</p><div class="pipe">'+[[ic.clean,TR("Clean & join","Bersih & gabung"),fmt(DS.studyRows)+TR(" district-days"," hari-daerah")],[ic.split,TR("Split by date","Bahagi ikut tarikh"),TR("80% train · 20% test","80% latihan · 20% ujian")],[ic.tree,"Random Forest",DS.params.n_trees+TR(" trees · depth "," pokok · kedalaman ")+DS.params.max_depth],[ic.why,"TreeSHAP",TR("a reason for every number","sebab bagi setiap angka")]].map(function(x,j){return (j?'<i class="arr">→</i>':'')+'<div class="st"><span class="si">'+x[0]+'</span><b>'+x[1]+'</b><small>'+x[2]+'</small></div>'}).join('')+'</div>'+
       '<div class="tl"><i class="tl-tr" style="left:0;width:'+f(tp[1])+'%">'+TR("Train ","Latihan ")+tp[0].slice(0,4)+' – '+MON[+tp[1].slice(5,7)-1]+' '+tp[1].slice(0,4)+'</i><i class="tl-te" style="left:'+f(te[0])+'%;width:'+(f(te[1])-f(te[0]))+'%">'+TR("Test","Ujian")+'</i><i class="tl-fc" style="left:'+f(fc0)+'%;width:'+(100-f(fc0))+'%">'+TR("Forecast","Ramalan")+'</i></div><div class="tl-x"><span>2023</span><span>2024</span><span>2025</span><span>2026</span></div></div>'+
     '<div class="card dx-acc"><p class="lab">'+TR("How accurate?","Sejauh mana tepat?")+'</p><div class="r2"><p class="big">'+M.network_r2+'</p><small>'+TR("R² on daily network trips (0 to 1, higher is better)","R² bagi perjalanan harian rangkaian (0 hingga 1, lebih tinggi lebih baik)")+'</small><i><b style="width:'+(M.network_r2*100)+'%"></b></i></div>'+
       '<p class="lab" style="margin-top:14px">'+TR("Error on festive days (lower is better)","Ralat pada hari perayaan (lebih rendah lebih baik)")+'</p>'+acc(M.festive_mape,"m",TR("This model","Model ini"))+acc(M.naive_festive_mape,"b",TR("Same-weekday average","Purata hari yang sama"))+
       '<p class="cap">'+(D.levelCorrection
         ?TR('Since May 2026 the 2023–2025 model ran about 12% below actual; with the monthly “'+D.levelCorrection.label+'” correction the error is '+D.levelCorrection.network_mape+'% instead of '+D.levelCorrection.frozen_network_mape+'%, and forecasts still run about '+Math.abs(D.levelCorrection.recent_bias_pct)+'% below actual.',
            'Sejak Mei 2026 model 2023–2025 kira-kira 12% di bawah nilai sebenar; dengan pembetulan bulanan “'+D.levelCorrection.label+'” ralatnya '+D.levelCorrection.network_mape+'% berbanding '+D.levelCorrection.frozen_network_mape+'%, dan ramalan masih kira-kira '+Math.abs(D.levelCorrection.recent_bias_pct)+'% di bawah nilai sebenar.')
         :TR('Since May 2026 forecasts run about 12% below actual: read them as a conservative estimate.','Sejak Mei 2026 ramalan kira-kira 12% di bawah nilai sebenar: anggap ia sebagai anggaran konservatif.'))+'</p></div></div>';}
  // ---------- surges view per design ----------
  function kpis(){return '<div class="k27 kx"><div><p class="lab">'+TR("Surge days ahead","Hari lonjakan akan datang")+'</p><p class="big">'+fut.filter(function(r){return r[2]/r[3]-1>=.15}).length+'</p><p class="cap">'+TR("district-days 15% or more above normal","hari-daerah 15% atau lebih melebihi biasa")+'</p></div><div><p class="lab">'+TR("Busiest day on the line","Hari paling sibuk di laluan")+'</p><p class="big">'+fmt(tot[busiest].p)+'</p><p class="cap">'+sd(busiest)+'</p></div><div><p class="lab">'+TR("Extra trips on the busiest day","Perjalanan tambahan pada hari paling sibuk")+'</p><p class="big">+'+fmt(tot[busiest].p-tot[busiest].n)+'</p><p class="cap">'+TR("whole line, above a normal day","seluruh laluan, melebihi hari biasa")+'</p></div><div><p class="lab">'+TR("Festive periods ahead","Musim perayaan akan datang")+'</p><p class="big">'+fests.length+'</p><p class="cap">'+(fests.join(' · ')||TR('none in the forecast','tiada dalam ramalan'))+'</p></div></div>';}
  var S={};
  S[31]=function(){
    return '<h3 class="sec">'+TR("What: the whole line","Apa: seluruh laluan")+'</h3>'+kpis()+'<div class="card st28"><h3 class="ttl">'+(fests.length?TR(fests.join(' and ')+' lift the whole line above a normal day',fests.join(' dan ')+' menaikkan seluruh laluan melebihi hari biasa'):TR('No festive period in the forecast','Tiada musim perayaan dalam ramalan'))+'</h3><p class="key"><i class="kp"></i>'+TR("predicted, whole ETS line","ramalan, seluruh laluan ETS")+' <i class="kn"></i>'+TR("normal day","hari biasa")+' <i class="kf"></i>'+TR("festive period","musim perayaan")+'</p>'+totChart(innerWidth<760?640:1100,innerWidth<760?380:280,{ann:1,t:40,r:70})+'</div>';};
  // with the level correction, its 2026 result takes the last box (the 06:00 refresh is already in the status line below)
  function dataKpis(){var LC=D.levelCorrection;return '<div class="k27 kx"><div><p class="lab">'+TR("Fit on daily network trips","Padanan perjalanan harian rangkaian")+'</p><p class="big">R² '+M.network_r2+'</p><p class="cap">'+(LC?TR("2026 data, model trained on 2023–2025","data 2026, model dilatih dengan 2023–2025"):TR("2026 validation data","data pengesahan 2026"))+'</p></div><div><p class="lab">'+TR("Festive-day error","Ralat hari perayaan")+'</p><p class="big">'+M.festive_mape+'%</p><p class="cap">'+TR("vs "+M.naive_festive_mape+"% for a same-weekday average","berbanding "+M.naive_festive_mape+"% bagi purata hari yang sama")+'</p></div><div><p class="lab">'+TR("Training data","Data latihan")+'</p><p class="big">'+fmt(DS.studyRows)+'</p><p class="cap">'+TR("district-days, "+DS.districts+" districts, "+DS.features+" inputs","hari-daerah, "+DS.districts+" daerah, "+DS.features+" input")+'</p></div>'+(LC
      ?'<div><p class="lab">'+TR("With level correction","Dengan pembetulan tahap")+'</p><p class="big">'+LC.network_mape+'%</p><p class="cap">'+TR("2026 network error, vs "+LC.frozen_network_mape+"% without it · R² "+LC.network_r2,"ralat rangkaian 2026, berbanding "+LC.frozen_network_mape+"% tanpanya · R² "+LC.network_r2)+'</p></div>'
      :'<div><p class="lab">'+TR("Forecast refresh","Kemas kini ramalan")+'</p><p class="big">06:00</p><p class="cap">'+TR("daily · model retrained monthly","harian · model dilatih semula setiap bulan")+'</p></div>')+'</div>';}
  function build(){
    var sx=document.createElement("section"); sx.id="sx"; sx.dataset.tab="surges"; sx.innerHTML=S[N](); $("main").insertBefore(sx,$("extra-peaks"));
    var dx=document.createElement("section"); dx.id="dx"; dx.dataset.tab="data"; dx.innerHTML=(N===31?dataKpis():'')+dataView(); $("main").insertBefore(dx,$("layer-status"));
    var h=document.createElement("section"); h.className="vhero"; h.dataset.tab="surges"; h.innerHTML='<p id="hk2">'+TR("Upcoming surges","Lonjakan akan datang")+'</p><h1>'+TR('Add capacity first in '+top.k+': +'+fmt(top.e)+' trips on '+sd(top.d),'Tambah kapasiti dahulu di '+top.k+': +'+fmt(top.e)+' perjalanan pada '+sd(top.d))+'</h1>'; $("main").insertBefore(h,sx);
    var pctLess=Math.round((1-M.festive_mape/M.naive_festive_mape)*100);
    var h2=document.createElement("section"); h2.className="vhero"; h2.dataset.tab="data"; h2.innerHTML='<p id="hk3">'+TR("Data & model","Data & model")+'</p><h1>'+TR('Trained on '+fmt(DS.studyRows)+' district-days; '+pctLess+'% less error on festive days than a simple average','Dilatih dengan '+fmt(DS.studyRows)+' hari-daerah; '+pctLess+'% kurang ralat pada hari perayaan berbanding purata mudah')+'</h1>'; $("main").insertBefore(h2,dx);
    var pt=$("peaks-title"); if(pt) pt.textContent=TR("Busiest day per district, by extra trips","Hari paling sibuk setiap daerah, ikut perjalanan tambahan");
    [sx,dx,h,h2].forEach(function(e){e.hidden=(e.dataset.tab!==(window.ETS_TAB||"day"))});
  }
  // tab switching must also show/hide the new sections
  document.addEventListener("click",function(ev){var b=ev.target.closest&&ev.target.closest("[role=tab]");if(!b)return;setTimeout(function(){var t=b.dataset.tab;document.querySelectorAll("#sx,#dx,.vhero").forEach(function(e){e.hidden=e.dataset.tab!==t})},0)});
  setTimeout(build,350);
})();
