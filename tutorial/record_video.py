"""Render the "How to use" tutorial video from the real dashboard, frame by frame (same method as
pantun-coherence/tutorial/render.py), so every movement is smooth at a steady 30 fps.

    python -m http.server 8811 --directory dashboard      (in another window)
    python tutorial/record_video.py

How it works: the script below is a timeline (captions, step badge, red highlight box, cursor, page scroll and the
real clicks on the dashboard). For each frame the page is set to exactly that moment with VF(t) and a screenshot is
piped to ffmpeg. The highlight box and cursor glide between targets with an ease curve and follow their target while
the page scrolls. Output: dashboard/tutorial/how-to-use.mp4 and how-to-use.jpg (poster).
The example uses a district and dates that are NOT in the user-testing tasks, so the video does not give answers.
"""
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "dashboard" / "tutorial"
URL = "http://localhost:8811/index.html?notour&mode=light&lang=en"
CHROME = (shutil.which("google-chrome") or shutil.which("chrome") or shutil.which("msedge")
          or next((p for p in ["C:/Program Files/Google/Chrome/Application/chrome.exe"] if Path(p).exists()), None))
FFMPEG = shutil.which("ffmpeg") or "ffmpeg"
W, H, FPS = 1280, 720, 30
DISTRICT = "Kota Setar"          # example only; the testing tasks use Kinta and Kuala Lumpur
FUTURE, PAST = "2026-12-27", "2026-02-16"   # Christmas surge (forecast) and Chinese New Year eve (with actual figures)

# ---------------------------------------------------------------------------------------------------------------
# Overlay + frame function (runs in the page)
# ---------------------------------------------------------------------------------------------------------------
OVERLAY = r"""
(() => {
  const css = document.createElement('style');
  css.textContent = `
  html { scroll-behavior: auto !important; }
  #v-cap { position: fixed; left: 50%; bottom: 22px; max-width: 1000px; z-index: 3000; background: #0b2a5b; color: #fff;
    font: 600 23px/1.35 'Segoe UI', Arial, sans-serif; padding: 12px 24px; border-left: 6px solid #c8102e;
    box-shadow: 0 10px 30px rgba(0,0,0,.35); opacity: 0; text-align: center; }
  #v-cap b { color: #ffd25e; }
  #v-step { position: fixed; left: 18px; bottom: 92px; z-index: 3000; display: flex; opacity: 0;
    font: 700 18px 'Segoe UI', Arial, sans-serif; box-shadow: 0 6px 18px rgba(0,0,0,.3); }
  #v-step b { background: #c8102e; color: #fff; padding: 8px 14px; } #v-step span { background: #fff; color: #0b2a5b; padding: 8px 16px; }
  #v-tag { position: fixed; right: 14px; bottom: 92px; z-index: 3000; background: rgba(255,255,255,.94); color: #5c6573;
    font: 600 13px 'Segoe UI', Arial; padding: 4px 10px; border: 1px solid #d5dae2; }
  #v-dim { position: fixed; z-index: 2890; pointer-events: none; box-shadow: 0 0 0 9999px rgba(11,21,40,.36); opacity: 0; }
  #v-ring { position: fixed; z-index: 2900; border: 4px solid #c8102e; pointer-events: none; opacity: 0; }
  #v-cursor { position: fixed; z-index: 3100; width: 30px; height: 30px; pointer-events: none; }
  #v-cursor i { position: absolute; left: -14px; top: -14px; width: 28px; height: 28px; border-radius: 50%; border: 3px solid #c8102e; opacity: 0; }
  #v-card { position: fixed; inset: 0; z-index: 3200; pointer-events: none; background: #0b2a5b; color: #fff; display: flex;
    flex-direction: column; align-items: center; justify-content: center; gap: 14px; font-family: 'Segoe UI', Arial, sans-serif; }
  #v-card h1 { font: 700 46px 'Segoe UI', Arial; margin: 0; } #v-card p { font-size: 22px; color: #b9c4d8; margin: 0; }
  #v-card .line { width: 90px; height: 5px; background: #c8102e; }`;
  document.head.appendChild(css);
  const add = (h) => { const d = document.createElement('div'); d.innerHTML = h; document.body.appendChild(d.firstChild); };
  add('<div id="v-dim"></div>'); add('<div id="v-ring"></div>'); add('<div id="v-cap"></div>'); add('<div id="v-step"></div>');
  add('<div id="v-tag">Example data: numbers on the live site update every day</div>');
  add('<div id="v-cursor"><svg viewBox="0 0 26 26" width="30" height="30"><path d="M2 2 L2 20 L7 15.5 L10.5 23 L13.5 21.7 L10 14.5 L16.5 14.5 Z" fill="#1a1f2b" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg><i></i></div>');
  add('<div id="v-card"><div class="line"></div><h1>How to use the ETS Surge Predictor</h1><p>Find a forecast, see why, and check what really happened</p></div>');

  const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const lerp = (a, b, k) => a + (b - a) * k;
  const rectOf = (sel, pad = 6) => { const el = sel && document.querySelector(sel); if (!el) return null;
    const b = el.getBoundingClientRect(); return { x: b.left - pad, y: b.top - pad, w: b.width + 2 * pad, h: b.height + 2 * pad }; };
  const lastBefore = (list, t) => { let i = -1; list.forEach((e, k) => { if (e.t <= t) i = k; }); return i; };
  const S = { scrollTargets: {} };
  const $ = (id) => document.getElementById(id);

  // scroll target of a segment, worked out once when the segment starts (the layout may change after clicks)
  function scrollY(seg) {
    if (seg.y !== undefined) return seg.y;
    if (seg.sel === null) return 0;
    const el = document.querySelector(seg.sel), b = el.getBoundingClientRect();
    const top = b.top + window.scrollY;
    const max = document.documentElement.scrollHeight - innerHeight;
    let y = seg.block === 'start' ? top - 70 : top - (innerHeight - b.height) / 2 + 40;
    return Math.max(0, Math.min(max, y));
  }

  window.VF = (t) => {
    const P = window.VPLAN;
    // page scroll
    const si = lastBefore(P.scroll, t);
    if (si >= 0) {
      const seg = P.scroll[si];
      if (seg.from === undefined) { seg.from = window.scrollY; seg.to = scrollY(seg); }
      window.scrollTo(0, lerp(seg.from, seg.to, ease((t - seg.t) / seg.dur)));
    }
    // highlight box: glide from the previous target to the new one, both measured at the current scroll
    const ri = lastBefore(P.ring, t), ring = $('v-ring'), dim = $('v-dim');
    let r = null, op = 0;
    if (ri >= 0) {
      const cur = P.ring[ri], prev = ri > 0 ? P.ring[ri - 1] : { sel: null };
      const k = ease((t - cur.t) / 0.6), a = rectOf(prev.sel), b = rectOf(cur.sel);
      if (a && b) { r = { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k) }; op = 1; }
      else if (b) { r = b; op = k; }
      else if (a) { r = a; op = 1 - k; }
    }
    if (r) for (const el of [ring, dim]) Object.assign(el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
    ring.style.opacity = op; dim.style.opacity = op;
    // cursor
    const ci = lastBefore(P.cursor, t), cur = $('v-cursor');
    const pt = (e) => { if (!e) return { x: 640, y: 420 }; const b = document.querySelector(e.sel).getBoundingClientRect();
      return { x: b.left + b.width * e.fx, y: b.top + b.height * e.fy }; };
    if (ci >= 0) {
      const e = P.cursor[ci], a = pt(ci > 0 ? P.cursor[ci - 1] : null), b = pt(e), k = ease((t - e.t) / 0.8);
      cur.style.left = lerp(a.x, b.x, k) + 'px'; cur.style.top = lerp(a.y, b.y, k) + 'px';
    } else { cur.style.left = '640px'; cur.style.top = '420px'; }
    const ki = lastBefore(P.click, t), ripple = cur.querySelector('i');
    const dk = ki >= 0 ? (t - P.click[ki].t) / 0.5 : 2;
    ripple.style.opacity = dk < 1 ? 1 - dk : 0; ripple.style.transform = 'scale(' + (0.4 + 1.2 * Math.min(1, dk)) + ')';
    // caption, step badge (fade 0.3 s at both ends)
    const fade = (e) => Math.max(0, Math.min(1, (t - e.t0) / .3, (e.t1 - t) / .3));
    const cap = P.cap.find((e) => t >= e.t0 && t < e.t1), cb = $('v-cap');
    if (cap) { if (cb.dataset.k !== String(cap.t0)) { cb.innerHTML = cap.html; cb.dataset.k = cap.t0; } }
    const ck = cap ? fade(cap) : 0;
    cb.style.opacity = ck; cb.style.transform = 'translate(-50%,' + (1 - ck) * 12 + 'px)';
    const st = P.step.find((e) => t >= e.t0 && t < e.t1), sb = $('v-step');
    if (st && sb.dataset.k !== st.n) { sb.innerHTML = '<b>' + st.n + '</b><span>' + st.label + '</span>'; sb.dataset.k = st.n; }
    sb.style.opacity = st ? Math.min(1, (t - st.t0) / .3, (st.t1 - t) / .3) : 0;
    // title card
    $('v-card').style.opacity = Math.max(0, Math.min(1, (P.cardEnd - t) / .6));
  };
})();
"""


class Plan:
    """Builds the timeline. `t` is the current time in seconds; each helper adds events at `t`."""

    def __init__(self):
        self.t = 0.0
        self.p = {"scroll": [], "ring": [], "cursor": [], "click": [], "cap": [], "step": [], "cardEnd": 0}
        self.actions = []          # (time, callable(page)) real interactions with the dashboard
        self._step = None

    def wait(self, s):
        self.t += s

    def scroll(self, sel, block="center", dur=1.0):
        self.p["scroll"].append({"t": self.t, "sel": sel, "block": block, "dur": dur})
        self.t += dur

    def ring(self, sel):
        self.p["ring"].append({"t": self.t, "sel": sel})

    def point(self, sel, fx=0.5, fy=0.5):
        self.p["cursor"].append({"t": self.t, "sel": sel, "fx": fx, "fy": fy})

    def click(self, action=None):
        self.p["click"].append({"t": self.t})
        if action:
            self.actions.append((self.t + 0.15, action))

    def say(self, html, secs):
        self.p["cap"].append({"t0": self.t, "t1": self.t + secs - 0.1, "html": html})
        self.t += secs

    def step(self, n, label):
        if self._step:
            self._step["t1"] = self.t
        self._step = None if n is None else {"t0": self.t, "t1": 1e9, "n": n, "label": label}
        if self._step:
            self.p["step"].append(self._step)


def build():
    P = Plan()
    P.p["cardEnd"] = 3.0
    P.wait(3.6)

    def pick_district(pg):
        pg.select_option("#district", label=DISTRICT)

    def set_date(d):
        def f(pg):
            pg.fill("#date", d)
            pg.evaluate("document.getElementById('date').dispatchEvent(new Event('change'))")
        return f

    def predict(pg):
        pg.click("#predict", force=True)

    P.step("1", "Choose a district")
    P.scroll("#layer-input")
    P.ring("#district"); P.point("#district", .8, .5)
    P.say("Pick the <b>district</b> where passengers get on the train.", 3.0)
    P.click(pick_district)
    P.say(f"Here we pick <b>{DISTRICT}</b> (Alor Setar).", 2.8)

    P.step("2", "Choose a date")
    P.ring(".date-row"); P.point("#date", .5, .5)
    P.say("Type a <b>date</b>, or use the ‹ › arrows to move one day.", 2.8)
    P.click(set_date(FUTURE))
    P.say("Future dates show a <b>forecast</b>.", 2.4)

    P.step("3", "Press Predict")
    P.ring("#predict"); P.point("#predict")
    P.say("Press <b>Predict</b>.", 1.6)
    P.click(predict)
    P.wait(0.6)

    P.step("4", "What: the four numbers")
    P.ring(None)
    P.scroll(None, dur=0.6)
    P.ring("#hero-title"); P.point("#hero-title", .3, .5)
    P.say("The title already says <b>what to do</b> on that day.", 3.0)
    P.scroll("#hx", "start", 1.1)
    P.ring("#hx .k27"); P.point("#hx .k27 > div:nth-child(1)", .4, .55)
    P.say("<b>Predicted trips</b>: how many trips the system expects that day.", 3.2)
    P.point("#hx .k27 > div:nth-child(2)", .4, .55)
    P.say("<b>Compared with a normal day</b> of the same week: how much busier.", 3.2)
    P.point("#hx .k27 > div:nth-child(3)", .5, .75)
    P.say("<b>Demand level</b>: Quieter, Normal, Busier or <b>Surge</b>, filled in blue.", 3.2)

    P.step("5", "The three weeks around it")
    P.ring("#hx .st28"); P.point("#hx .st28 .ttl", .3, .5)
    P.say("The heading tells you what matters in the chart.", 2.8)
    P.point("#hx .st28 svg", .55, .35)
    P.say("<b>Blue</b>: predicted trips. <b>Grey</b>: a normal day. The gap is the surge.", 3.4)
    P.say("<b>1</b> is the chosen day, <b>2</b> the peak of the period.", 2.8)

    P.step("6", "Why: the reasons")
    P.ring(None)
    P.scroll("#why", "center", 1.1)
    P.ring("#why"); P.point("#factors", .62, .1)
    P.say("The heading names the main reason. The chart starts at the <b>base level</b>.", 3.4)
    P.point("#factors", .7, .3)
    P.say("Each bar is one <b>reason</b>: navy adds trips, grey removes them.", 3.2)
    P.point("#factors", .8, .93)
    P.say("It ends at the <b>prediction</b>. The longest bar is the main reason.", 3.4)

    P.step("7", "How: what to do")
    P.ring("#todo"); P.point("#actions", .3, .2)
    P.say("<b>Recommended action</b> for station and train staff.", 3.0)

    P.step("8", "Check a past day")
    P.ring(None)
    P.scroll("#layer-input", "center", 1.1)
    P.ring(".date-row"); P.point("#date", .5, .5)
    P.say("Pick a <b>past date</b> to compare with what really happened.", 2.6)
    P.click(set_date(PAST))
    P.wait(0.5)
    P.point("#predict")
    P.wait(0.9)
    P.click(predict)
    P.wait(0.5)
    P.ring(None)
    P.scroll("#hx", "start", 1.1)
    P.ring("#hx .k27 > div:nth-child(4)"); P.point("#hx .k27 > div:nth-child(4)", .4, .55)
    P.say("<b>Actual trips</b>: the real number, and how far off the prediction was.", 3.4)
    P.ring("#hx .st28"); P.point("#hx .st28 svg", .5, .3)
    P.say("The <b>black</b> line is what really happened.", 2.8)

    def tab(name):
        def f(pg):
            pg.click("#tab-" + name, force=True)
        return f

    P.step("9", "The whole line ahead")
    P.ring(None)
    P.scroll(None, dur=1.2)
    P.ring("#tab-surges"); P.point("#tab-surges")
    P.say("Open the <b>Upcoming surges</b> tab.", 2.4)
    P.click(tab("surges"))
    P.wait(0.6)
    P.ring("#sx .k27"); P.point("#sx .k27 > div:nth-child(1)", .4, .55)
    P.say("The title says <b>where to add capacity first</b>; below, four numbers for the whole line.", 3.6)
    P.ring("#sx .st28"); P.point("#sx .st28 svg", .75, .2)
    P.say("Every coming day on one chart, with the <b>festive peaks</b> numbered.", 3.4)
    P.scroll("#extra-map", "center", 1.2)
    P.ring("#extra-map"); P.point("#map", .3, .55)
    P.say("Each district's busiest day on a <b>map</b>: bigger circle, more extra trips.", 3.6)

    P.step("10", "How it works")
    P.scroll(None, dur=1.0)
    P.ring("#fresh"); P.point("#fresh", .5, .5)
    P.say("Beside the tabs: the latest <b>real data</b> and when the <b>forecast</b> was made.", 3.4)
    P.ring("#tab-data"); P.point("#tab-data")
    P.say("The <b>Data &amp; model</b> tab shows how it works and how <b>accurate</b> it is.", 3.4)
    P.click(tab("data"))
    P.wait(0.6)
    P.ring("#dx"); P.point("#dx .dx-acc", .4, .3)
    P.wait(2.6)

    P.step(None, None)
    P.ring(None)
    P.scroll(None, dur=0.9)
    P.ring("#help"); P.point("#help")
    P.say("Press <b>▶ How to use</b> any time to watch again or take the guided tour.", 4.2)
    P.ring(None)
    P.wait(0.8)
    return P


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    plan = build()
    duration = plan.t
    mp4 = OUT / "how-to-use.mp4"
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        pg = browser.new_page(viewport={"width": W, "height": H})
        # the hosted site runs in public mode (automatic updates, no buttons); show the same status line here
        status = {"server": True, "today": time.strftime("%Y-%m-%d"), "public": True, "state": {},
                  "schedule": {"forecast": "06:00", "full_day": 1, "full": "03:00"},
                  "job": {"name": None, "running": False, "lines": []}, "jobs": {}}
        pg.route("**/api/status*", lambda route: route.fulfill(json=status))
        pg.goto(URL)
        pg.wait_for_timeout(1500)
        pg.evaluate(OVERLAY)
        pg.evaluate("p => { window.VPLAN = p; }", plan.p)
        ff = subprocess.Popen([FFMPEG, "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg",
                               "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "medium", "-crf", "24",
                               "-movflags", "+faststart", str(mp4)], stdin=subprocess.PIPE)
        actions = sorted(plan.actions, key=lambda a: a[0])
        start = time.perf_counter()
        frames = int(duration * FPS)
        for i in range(frames):
            t = i / FPS
            while actions and actions[0][0] <= t:
                actions.pop(0)[1](pg)
                pg.wait_for_timeout(150)          # let the dashboard redraw before the next frame
            pg.evaluate(f"VF({t})")
            ff.stdin.write(pg.screenshot(type="jpeg", quality=90))
            if i % (FPS * 10) == 0:
                print(f"  {t:4.0f}s / {duration:.0f}s", flush=True)
        ff.stdin.close()
        ff.wait()
        browser.close()
    subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-ss", "24", "-i", str(mp4), "-frames:v", "1",
                    "-q:v", "3", str(OUT / "how-to-use.jpg")], check=True)
    print(f"{mp4} {frames} frames, {mp4.stat().st_size / 1e6:.1f} MB, {time.perf_counter() - start:.0f} s")


if __name__ == "__main__":
    sys.exit(main())
