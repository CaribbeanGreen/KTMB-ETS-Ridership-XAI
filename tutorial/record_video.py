"""Record the "How to use" tutorial video from the real dashboard (same idea as pantun-coherence/tutorial).

    python -m http.server 8811 --directory dashboard      (in another window)
    python tutorial/record_video.py

Drives the dashboard in Chrome with Playwright, adds captions, a step badge, a cursor and a highlight ring on top
of the page, records it, and writes dashboard/tutorial/how-to-use.mp4 and how-to-use.jpg (poster) with ffmpeg.
The example uses a district and dates that are NOT in the user-testing tasks, so the video does not give answers.
"""
import shutil
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "dashboard" / "tutorial"
URL = "http://localhost:8811/index.html?notour&mode=light"
CHROME = shutil.which("google-chrome") or shutil.which("chrome")
FFMPEG = shutil.which("ffmpeg") or "ffmpeg"
W, H = 1280, 720
DISTRICT = "Kota Setar"          # example only; the testing tasks use Kinta and Kuala Lumpur
FUTURE, PAST = "2026-12-31", "2026-10-10"

OVERLAY = r"""
(() => {
  const css = document.createElement('style');
  css.textContent = `
  #v-cap { position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%); max-width: 1000px; z-index: 3000;
    background: #0b2a5b; color: #fff; font: 600 23px/1.35 'Segoe UI', Arial, sans-serif; padding: 12px 24px;
    border-left: 6px solid #c8102e; box-shadow: 0 10px 30px rgba(0,0,0,.35); opacity: 0; transition: opacity .35s; text-align: center; }
  #v-cap b { color: #ffd25e; }
  #v-step { position: fixed; left: 18px; top: 16px; z-index: 3000; display: flex; align-items: stretch; opacity: 0;
    transition: opacity .3s; font: 700 18px 'Segoe UI', Arial, sans-serif; box-shadow: 0 6px 18px rgba(0,0,0,.3); }
  #v-step b { background: #c8102e; color: #fff; padding: 8px 14px; }
  #v-step span { background: #fff; color: #0b2a5b; padding: 8px 16px; }
  #v-tag { position: fixed; right: 14px; top: 14px; z-index: 3000; background: rgba(255,255,255,.92); color: #5c6573;
    font: 600 13px 'Segoe UI', Arial; padding: 4px 10px; border: 1px solid #d5dae2; }
  #v-ring { position: fixed; z-index: 2900; border: 4px solid #c8102e; box-shadow: 0 0 0 9999px rgba(11,21,40,.38);
    opacity: 0; transition: all .5s cubic-bezier(.22,.8,.3,1); pointer-events: none; }
  #v-cursor { position: fixed; z-index: 3100; left: 640px; top: 400px; width: 30px; height: 30px; pointer-events: none;
    transition: left .8s cubic-bezier(.4,0,.2,1), top .8s cubic-bezier(.4,0,.2,1); }
  #v-cursor i { position: absolute; left: -14px; top: -14px; width: 28px; height: 28px; border-radius: 50%;
    border: 3px solid #c8102e; opacity: 0; }
  #v-cursor.click i { animation: vclick .5s ease-out; }
  @keyframes vclick { from { opacity: 1; transform: scale(.4); } to { opacity: 0; transform: scale(1.6); } }
  #v-card { position: fixed; inset: 0; z-index: 3200; pointer-events: none; background: #0b2a5b; color: #fff; display: flex; flex-direction: column;
    align-items: center; justify-content: center; gap: 14px; transition: opacity .6s; font-family: 'Segoe UI', Arial, sans-serif; }
  #v-card h1 { font: 700 46px 'Segoe UI', Arial; margin: 0; } #v-card p { font-size: 22px; color: #b9c4d8; margin: 0; }
  #v-card .line { width: 90px; height: 5px; background: #c8102e; }`;
  document.head.appendChild(css);
  const add = (h) => { const d = document.createElement('div'); d.innerHTML = h; document.body.appendChild(d.firstChild); };
  add('<div id="v-cap"></div>'); add('<div id="v-step"></div>');
  add('<div id="v-tag">Example data: numbers on the live site update every day</div>');
  add('<div id="v-ring"></div>');
  add('<div id="v-cursor"><svg viewBox="0 0 26 26" width="30" height="30"><path d="M2 2 L2 20 L7 15.5 L10.5 23 L13.5 21.7 L10 14.5 L16.5 14.5 Z" fill="#1a1f2b" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg><i></i></div>');
  add('<div id="v-card"><div class="line"></div><h1>How to use the ETS Surge Predictor</h1><p>Find a forecast, see why, and check what really happened</p></div>');
  window.V = {
    cap(html) { const c = document.getElementById('v-cap'); if (!html) { c.style.opacity = 0; return; } c.innerHTML = html; c.style.opacity = 1; },
    step(n, t) { const s = document.getElementById('v-step'); if (!n) { s.style.opacity = 0; return; } s.innerHTML = '<b>' + n + '</b><span>' + t + '</span>'; s.style.opacity = 1; },
    ring(sel) { const r = document.getElementById('v-ring'); const el = sel && document.querySelector(sel);
      if (!el) { r.style.opacity = 0; return; } const b = el.getBoundingClientRect();
      Object.assign(r.style, { left: b.left - 6 + 'px', top: b.top - 6 + 'px', width: b.width + 12 + 'px', height: b.height + 12 + 'px', opacity: 1 }); },
    point(sel, fx = 0.5, fy = 0.5) { const el = document.querySelector(sel); const b = el.getBoundingClientRect();
      const c = document.getElementById('v-cursor'); c.style.left = b.left + b.width * fx + 'px'; c.style.top = b.top + b.height * fy + 'px'; },
    click() { const c = document.getElementById('v-cursor'); c.classList.remove('click'); void c.offsetWidth; c.classList.add('click'); },
    card(on) { document.getElementById('v-card').style.opacity = on ? 1 : 0; },
  };
})();
"""


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    tmp = OUT / "_rec"
    shutil.rmtree(tmp, ignore_errors=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        ctx = browser.new_context(viewport={"width": W, "height": H}, record_video_dir=str(tmp),
                                  record_video_size={"width": W, "height": H})
        pg = ctx.new_page()
        # the hosted site runs in public mode (automatic updates, no buttons); show the same status line here
        status = {"server": True, "today": "2026-10-22", "public": True, "state": {},
                  "schedule": {"forecast": "06:00", "full_day": 1, "full": "03:00"},
                  "job": {"name": None, "running": False, "lines": []}, "jobs": {}}
        pg.route("**/api/status*", lambda route: route.fulfill(json=status))
        pg.goto(URL)
        pg.wait_for_timeout(1500)
        pg.evaluate(OVERLAY)
        js = lambda code: pg.evaluate(code)
        wait = pg.wait_for_timeout

        def scroll_to(sel, block="center"):
            js(f"document.querySelector('{sel}').scrollIntoView({{block: '{block}', behavior: 'smooth'}})")
            wait(900)

        def say(n, title, cap, ms):
            js(f"V.step({n!r}, {title!r})")
            js(f"V.cap({cap!r})")
            wait(ms)

        js("window.scrollTo(0, 0)")
        wait(3200)                                        # title card
        js("V.card(false)")
        wait(800)

        # 1. district
        scroll_to("#layer-input")
        js("V.ring('#district'); V.point('#district', .8, .5)")
        say("1", "Choose a district", "Pick the <b>district</b> where passengers get on the train.", 2600)
        js("V.click()")
        pg.select_option("#district", label=DISTRICT)
        say("1", "Choose a district", f"Here we pick <b>{DISTRICT}</b> (Alor Setar).", 2600)

        # 2. date
        js("V.ring('.date-row'); V.point('#date', .5, .5)")
        say("2", "Choose a date", "Type a <b>date</b>, or use the ‹ › arrows to move one day.", 2200)
        js("V.click()")
        pg.fill("#date", FUTURE)
        js("document.getElementById('date').dispatchEvent(new Event('change'))")
        say("2", "Choose a date", "Future dates show a <b>forecast</b>.", 2400)

        # 3. predict
        js("V.ring('#predict'); V.point('#predict')")
        say("3", "Press Predict", "Press <b>Predict</b>.", 1400)
        js("V.click()")
        pg.click("#predict")
        wait(700)

        # 4. the answer
        scroll_to("#readout", "start")
        js("V.ring('#board'); V.point('#b-pred', .3, .6)")
        say("4", "Read the answer", "<b>Predicted trips</b>: how many trips the system expects that day.", 3300)
        js("V.point('#b-change', .3, .6)")
        say("4", "Read the answer", "<b>Compared with a normal day</b>: how much busier than usual.", 3000)
        js("V.point('#b-status', .3, .6)")
        say("4", "Read the answer", "<b>Status</b> turns red when a <b>surge</b> is expected.", 3000)

        # 5. why
        scroll_to("#why")
        js("V.ring('#why'); V.point('#factors', .75, .1)")
        say("5", "See why", "Each bar is one <b>reason</b>. Red bars push the number up.", 3400)
        js("V.point('#factors', .25, .1)")
        say("5", "See why", "The <b>longest bar</b> is the main reason.", 2800)

        # 6. what to do
        js("V.ring('#todo'); V.point('#actions', .3, .2)")
        say("6", "What to do", "<b>Recommended action</b> for station and train staff.", 3200)

        # 7. a past day
        scroll_to("#layer-input")
        js("V.ring('.date-row'); V.point('#date', .5, .5)")
        say("7", "Check a past day", "Pick a <b>past date</b> to compare with what really happened.", 2400)
        js("V.click()")
        pg.fill("#date", PAST)
        js("document.getElementById('date').dispatchEvent(new Event('change'))")
        js("V.point('#predict')")
        wait(900)
        js("V.click()")
        pg.click("#predict")
        wait(500)
        scroll_to("#readout", "start")
        js("V.ring('#board'); V.point('#b-actual', .5, .6)")
        say("7", "Check a past day", "<b>Actual trips</b>: the real number, beside the prediction.", 3600)

        # 8. three weeks
        scroll_to("#extra-trend")
        js("V.ring('#extra-trend'); V.point('#trend', .7, .5)")
        say("8", "Three weeks at a glance", "<b>Black</b>: what really happened. <b>Red</b>: the prediction.", 3400)
        say("8", "Three weeks at a glance", "<b>Grey dots</b>: a normal day. The gap above it is the surge.", 3400)
        say("8", "Three weeks at a glance", "Click any day to open it.", 2200)

        # 9. busiest days
        scroll_to("#extra-peaks")
        js("V.ring('#extra-peaks'); V.point('#peaks', .3, .1)")
        say("9", "Busiest days ahead", "The <b>busiest coming day</b> in each district. Click one to open it.", 3400)

        # 10. up to date
        js("window.scrollTo({top: 0, behavior: 'smooth'})")
        wait(900)
        js("V.ring('#layer-status'); V.point('#layer-status', .8, .55)")
        say("10", "Is it up to date?", "Here: the latest <b>real data</b> and when the <b>forecast</b> was made.", 3600)

        # end
        js("V.ring(null); V.step(null); V.point('#help')")
        js("V.cap('Press <b>▶ How to use</b> any time to watch again or take the guided tour.')")
        wait(1000)
        js("V.ring('#help')")
        wait(3000)
        js("V.cap(null)")
        wait(500)
        video = pg.video.path()
        ctx.close()
        browser.close()

    mp4 = OUT / "how-to-use.mp4"
    subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-ss", "1.2", "-i", video, "-c:v", "libx264", "-pix_fmt", "yuv420p",
                    "-preset", "veryfast", "-crf", "26", "-r", "30", "-movflags", "+faststart", str(mp4)], check=True)
    subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-ss", "22", "-i", str(mp4), "-frames:v", "1",
                    "-q:v", "3", str(OUT / "how-to-use.jpg")], check=True)
    shutil.rmtree(tmp, ignore_errors=True)
    print(mp4, round(mp4.stat().st_size / 1e6, 1), "MB")


if __name__ == "__main__":
    sys.exit(main())
