#!/usr/bin/env python3
"""
Layer 2 Cross-Browser Playwright E2E Verification (Chromium + WebKit)
6 Required Viewports + reduced-motion + resize path + functional invariants + screenshot dump.
Screenshots saved outside git repo into --shots-dir (default: /tmp/circle_e2e_shots).
"""

from __future__ import annotations

import sys

sys.dont_write_bytecode = True

import argparse
import http.server
import json
from pathlib import Path
import socketserver
import threading

from playwright.sync_api import sync_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent

VIEWPORTS = [
    ("desktop_1440x900", 1440, 900, False),
    ("embed_1180x740", 1180, 740, False),
    ("tablet_768x1024", 768, 1024, False),
    ("iphone_390x844", 390, 844, True),
    ("squarespace_390x743", 390, 743, True),
    ("landscape_844x390", 844, 390, True),
]


def start_server():
    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(REPO_ROOT), **kwargs)

        def log_message(self, format, *args):
            pass

    class Reusable(socketserver.ThreadingTCPServer):
        allow_reuse_address = True
        daemon_threads = True

    httpd = Reusable(("127.0.0.1", 0), Handler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


def run_browser_suite(playwright, browser_name: str, base_url: str, shots_dir: Path | None) -> dict:
    launcher = getattr(playwright, browser_name)
    browser = launcher.launch()
    errors: list[str] = []
    checks: list[dict] = []

    try:
        # 0. Verify flagship default is dark even if OS prefers light
        def_ctx = browser.new_context(viewport={"width": 1440, "height": 900}, color_scheme="light")
        def_page = def_ctx.new_page()
        def_page.goto(f"{base_url}/", wait_until="domcontentloaded")
        def_page.wait_for_function("() => window.__ready === true", timeout=15000)
        def_theme = def_page.evaluate("() => document.documentElement.dataset.theme")
        if def_theme != "dark":
            errors.append(f"{browser_name}: default theme under prefers-color-scheme:light was {def_theme}, expected dark")
        def_ctx.close()

        # 1. Six required viewports
        for vp_name, w, h, is_mobile in VIEWPORTS:
            ctx = browser.new_context(
                viewport={"width": w, "height": h},
                device_scale_factor=2 if w == 390 else 1,
                color_scheme="dark",
            )
            page = ctx.new_page()
            console_errs: list[str] = []
            page_errs: list[str] = []
            failed_reqs: list[str] = []
            page.on("console", lambda m, ce=console_errs: ce.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e, pe=page_errs: pe.append(str(e)))
            page.on("requestfailed", lambda r, fr=failed_reqs: fr.append(f"{r.url} ({r.failure})"))

            page.goto(f"{base_url}/", wait_until="domcontentloaded")
            page.wait_for_function("() => window.__ready === true", timeout=15000)
            page.wait_for_timeout(120)

            res = page.evaluate("""() => {
                const m = window.__sim.getMetrics();
                const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
                const truncBtns = [];
                document.querySelectorAll('button.tbtn, button.sbtn, button.dock-pill, button.btn-options, button.pbtn').forEach(b => {
                    const st = getComputedStyle(b);
                    if (st.display === 'none' || st.visibility === 'hidden') return;
                    if (b.closest('.dock-pills')) return; // horizontal scroll dock on mobile
                    if (b.scrollWidth > b.clientWidth + 2) truncBtns.push(b.textContent.trim());
                });
                const cv = document.getElementById('main-canvas');
                const rect = cv.getBoundingClientRect();
                const tele = document.getElementById('stage-tele');
                const teleDisplay = tele ? getComputedStyle(tele).display : 'none';
                const hasShare = Boolean(document.querySelector('#btn-share, #share-modal'));
                const rawHtml = document.documentElement.outerHTML;
                const leak = /github\\.com|github\\.io|Tai-sura|UniplusMathsmap|MathVow|SM16|豆包/i.test(rawHtml);
                return {
                    theme: document.documentElement.dataset.theme,
                    scrollW: document.documentElement.scrollWidth,
                    innerW: window.innerWidth,
                    overflow,
                    aspectDiff: Math.abs(m.sx - m.sy),
                    canvasW: Math.round(rect.width),
                    canvasH: Math.round(rect.height),
                    teleDisplay,
                    truncBtns,
                    hasShare,
                    leak,
                };
            }""")
            if res["theme"] != "dark":
                errors.append(f"{browser_name}/{vp_name}: expected dark theme, got {res['theme']}")
            if console_errs or page_errs or failed_reqs:
                errors.append(f"{browser_name}/{vp_name}: errors c={console_errs} p={page_errs} r={failed_reqs}")
            if res["overflow"]:
                errors.append(f"{browser_name}/{vp_name}: horizontal overflow {res['scrollW']} > {res['innerW']}")
            if res["aspectDiff"] > 1e-6:
                errors.append(f"{browser_name}/{vp_name}: aspect ratio mismatch {res['aspectDiff']}")
            if res["canvasW"] < 200 or res["canvasH"] < 150:
                errors.append(f"{browser_name}/{vp_name}: canvas too small {res['canvasW']}x{res['canvasH']}")
            if w < 860 and res["teleDisplay"] != "none":
                errors.append(f"{browser_name}/{vp_name}: floating #stage-tele must be hidden on <860px (got {res['teleDisplay']})")
            if w >= 860 and res["teleDisplay"] == "none":
                errors.append(f"{browser_name}/{vp_name}: #stage-tele should be visible on >=860px")
            if res["truncBtns"]:
                errors.append(f"{browser_name}/{vp_name}: truncated buttons {res['truncBtns']}")
            if res["hasShare"] or res["leak"]:
                errors.append(f"{browser_name}/{vp_name}: IP/UI leak hasShare={res['hasShare']} leak={res['leak']}")

            # Mobile telemetry drawer toggle check
            if vp_name == "iphone_390x844":
                page.click("#btn-telemetry-toggle")
                page.wait_for_timeout(60)
                mtele_open = page.evaluate("() => document.getElementById('mobile-telemetry-drawer').classList.contains('open') && document.getElementById('mobile-telemetry').textContent.length > 10")
                if not mtele_open:
                    errors.append(f"{browser_name}/{vp_name}: #btn-telemetry-toggle did not open populated telemetry drawer")
                if shots_dir and browser_name == "chromium":
                    page.screenshot(path=str(shots_dir / "iphone_390x844_telemetry_open.png"), full_page=False)
                page.click("#btn-telemetry-toggle")
                page.wait_for_timeout(40)

            # Test Theatre mode clear canvas on portrait mobile & wide desktop
            if vp_name in ("desktop_1440x900", "iphone_390x844"):
                page.evaluate("() => window.__sim.setTheatre(true)")
                page.wait_for_timeout(120)
                ratio = page.evaluate("""() => {
                    const r = document.getElementById('main-canvas').getBoundingClientRect();
                    return (r.width * r.height) / (window.innerWidth * window.innerHeight);
                }""")
                if ratio < 0.68:
                    errors.append(f"{browser_name}/{vp_name}: Theatre canvas ratio {ratio:.3f} < 0.68")
                if shots_dir and browser_name == "chromium" and vp_name == "iphone_390x844":
                    page.screenshot(path=str(shots_dir / "iphone_390x844_theatre_dark.png"), full_page=False)
                page.evaluate("() => window.__sim.setTheatre(false)")
                page.wait_for_timeout(80)

            if shots_dir and browser_name == "chromium" and vp_name in ("desktop_1440x900", "iphone_390x844", "squarespace_390x743", "tablet_768x1024", "landscape_844x390"):
                page.screenshot(path=str(shots_dir / f"{vp_name}_dark.png"), full_page=False)

            if shots_dir and browser_name == "chromium" and vp_name in ("desktop_1440x900", "iphone_390x844"):
                page.evaluate("() => window.__sim.setTheme('light')")
                page.wait_for_timeout(100)
                page.screenshot(path=str(shots_dir / f"{vp_name}_light.png"), full_page=False)

            checks.append({"vp": vp_name, "overflow": res["overflow"], "aspectDiff": res["aspectDiff"], "canvas": f"{res['canvasW']}x{res['canvasH']}"})
            ctx.close()

        # 2. Functional interaction & state checks (Chromium full + WebKit sanity)
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce", color_scheme="dark")
        page = ctx.new_page()
        page.goto(f"{base_url}/", wait_until="domcontentloaded")
        page.wait_for_function("() => window.__ready === true", timeout=15000)

        # Equal aspect across all 11 sub-modes
        for st_i, subs in [(0, ["perp", "equal"]), (1, ["centre", "semi", "same"]), (2, ["opp", "ext", "concyclic"]), (3, ["rad", "kite", "alt"])]:
            for sb in subs:
                page.evaluate("([st, sub]) => window.__sim.goTo(st, sub)", [st_i, sb])
                m = page.evaluate("() => window.__sim.getMetrics()")
                if abs(m["sx"] - m["sy"]) > 1e-6:
                    errors.append(f"{browser_name}: aspect mismatch on station {st_i}/{sb}")

        # Language & Theme toggle preserve dragged angle
        page.evaluate("() => window.__sim.goTo(1, 'centre', { cDeg: 270 })")
        page.evaluate("() => window.__sim.setLang('en')")
        page.evaluate("() => window.__sim.setTheme('light')")
        st = page.evaluate("() => ({ lang: document.documentElement.lang, theme: document.documentElement.dataset.theme, cDeg: window.__sim.getState().cDeg, comp: window.__sim.getComputed() })")
        if st["lang"] != "en" or st["theme"] != "light" or abs(st["cDeg"] - 270) > 0.5 or not st["comp"]["isReflex"]:
            errors.append(f"{browser_name}: lang/theme state preservation failed: {st}")

        if shots_dir and browser_name == "chromium":
            page.screenshot(path=str(shots_dir / "desktop_light_reflex.png"))

        # Pointer drag on canvas changes angle
        page.evaluate("() => { window.__sim.setTheme('dark'); window.__sim.setLang('zh-HK'); window.__sim.goTo(1, 'centre', { cDeg: 102 }); }")
        page.wait_for_timeout(80)
        drag_info = page.evaluate("""() => {
            const cv = document.getElementById('main-canvas');
            const rect = cv.getBoundingClientRect();
            const h = window.__sim.getMetrics().handles.find(x => x.id === 'C');
            return { sx: rect.left + h.x, sy: rect.top + h.y, ex: rect.left + rect.width * 0.68, ey: rect.top + rect.height * 0.30 };
        }""")
        page.mouse.move(drag_info["sx"], drag_info["sy"])
        page.mouse.down()
        page.mouse.move(drag_info["ex"], drag_info["ey"], steps=5)
        page.mouse.up()
        new_c = page.evaluate("() => window.__sim.getState().cDeg")
        if abs(new_c - 102) < 5:
            errors.append(f"{browser_name}: canvas pointer drag did not move C (still {new_c})")

        # OABC Trap verification
        page.evaluate("() => window.__sim.applyPreset('P3')")
        oabc = page.evaluate("() => window.__sim.getComputed()")
        if oabc["isCyclic"] is not False or abs(oabc["interiorAOC"] - 140) > 0.5:
            errors.append(f"{browser_name}: OABC trap invariant failed: {oabc}")
        if shots_dir and browser_name == "chromium":
            page.screenshot(path=str(shots_dir / "desktop_oabc_trap.png"))

        # Concyclic converse snap check
        page.evaluate("() => window.__sim.goTo(2, 'concyclic', { dx: 4.5, dy: 4.9 })")
        before_cc = page.evaluate("() => window.__sim.getComputed().isConcyclic")
        page.click("#btn-snap-circle")
        after_cc = page.evaluate("() => window.__sim.getComputed().isConcyclic")
        if before_cc is not False or after_cc is not True:
            errors.append(f"{browser_name}: concyclic snap failed before={before_cc} after={after_cc}")

        # Alt-segment limit proof check
        page.evaluate("() => window.__sim.goTo(3, 'alt', { pDeg: 270, qDeg: 38, rDeg: 148, side: 'right', limitT: 0.2 })")
        lim0 = page.evaluate("() => window.__sim.getComputed()")
        if lim0["limitErrDeg"] > 0.05:
            errors.append(f"{browser_name}: alt-seg limit t=0.2 err={lim0['limitErrDeg']}")
        if shots_dir and browser_name == "chromium":
            page.screenshot(path=str(shots_dir / "desktop_alt_limit.png"))
        page.evaluate("() => window.__film.setLimitT(1)")
        lim1 = page.evaluate("() => window.__sim.getComputed()")
        if abs(lim1["tanChordDeg"] - 64) > 0.05 or abs(lim1["altInscribedDeg"] - 64) > 0.05:
            errors.append(f"{browser_name}: alt-seg t=1 mismatch: {lim1}")

        # 3x3 Cheat Sheet + SessionStateStack Esc restore
        page.evaluate("() => window.__sim.goTo(0, 'perp', { chordA: 195 })")
        page.evaluate("() => window.__sim.openCheatSheet(true)")
        page.wait_for_timeout(120)
        cs_count = page.evaluate("() => document.querySelectorAll('#cs-grid .cs-tile canvas').length")
        if cs_count != 9:
            errors.append(f"{browser_name}: expected 9 cheat-sheet canvases, got {cs_count}")
        if shots_dir and browser_name == "chromium":
            page.screenshot(path=str(shots_dir / "desktop_cheatsheet_modal.png"))
        page.keyboard.press("Escape")
        page.wait_for_timeout(80)
        restored = page.evaluate("() => window.__sim.getState()")
        if restored["station"] != 0 or restored["sub"] != "perp" or abs(restored["chordA"] - 195) > 0.5:
            errors.append(f"{browser_name}: Escape did not restore state: {restored}")

        # 60s Challenge & Teacher Mode check
        page.evaluate("() => window.__sim.openQuiz(true, 'speedrun')")
        page.wait_for_timeout(80)
        page.click("#btn-sr-start")
        page.wait_for_timeout(100)
        if shots_dir and browser_name == "chromium":
            page.screenshot(path=str(shots_dir / "desktop_speedrun_modal.png"))
        page.click("#sr-opts button:first-child")
        page.wait_for_timeout(80)
        page.keyboard.press("Escape")

        # 3. All-Sliders Continuous Drag Suite (DOM identity + smooth span + live readout)
        def drag_slider_check(slider_id: str, val_id: str, f0: float, f1: float, min_delta: float, label: str) -> tuple[float, float]:
            page.wait_for_selector(f"#{slider_id}", timeout=5000)
            info = page.evaluate(f"""() => {{
                const el = document.getElementById({json.dumps(slider_id)});
                el.scrollIntoView({{ block: 'center' }});
                window.__sliderRef = el;
                const r = el.getBoundingClientRect();
                const vEl = document.getElementById({json.dumps(val_id)});
                return {{
                    left: r.left, top: r.top, width: r.width, height: r.height,
                    val0: Number(el.value),
                    txt0: vEl ? vEl.textContent : ''
                }};
            }}""")
            y = info["top"] + info["height"] / 2
            x0 = info["left"] + info["width"] * f0
            x1 = info["left"] + info["width"] * f1
            page.mouse.move(x0, y)
            page.mouse.down()
            page.mouse.move(x1, y, steps=10)
            page.mouse.up()
            page.wait_for_timeout(40)
            after = page.evaluate(f"""() => {{
                const el = document.getElementById({json.dumps(slider_id)});
                const vEl = document.getElementById({json.dumps(val_id)});
                return {{
                    sameNode: window.__sliderRef === el,
                    val1: Number(el.value),
                    txt1: vEl ? vEl.textContent : ''
                }};
            }}""")
            if not after["sameNode"]:
                errors.append(f"{browser_name}/slider[{label}]: DOM node recreated during drag!")
            delta = abs(after["val1"] - info["val0"])
            if delta < min_delta:
                errors.append(f"{browser_name}/slider[{label}]: drag delta too small ({info['val0']} -> {after['val1']}, min {min_delta})")
            if after["txt1"] == info["txt0"]:
                errors.append(f"{browser_name}/slider[{label}]: readout #{val_id} did not update ({after['txt1']})")
            return info["val0"], after["val1"]

        page.evaluate("() => { window.__sim.setLang('zh-HK'); window.__sim.setTheme('dark'); window.__sim.setTeacherMode(false); window.__sim.setTheatre(false); }")

        # Station 0: perp chordA/chordB + off-centre refX slider, equal chordA/chordC + unlock span slider
        page.evaluate("() => window.__sim.goTo(0, 'perp', { offCentre: false })")
        drag_slider_check("rng-chorda", "val-chorda", 0.20, 0.70, 50.0, "perp:chorda")
        drag_slider_check("rng-chordb", "val-chordb", 0.80, 0.30, 50.0, "perp:chordb")
        page.click("#chk-offcentre")
        if not page.evaluate("() => window.__sim.getState().offCentre"):
            errors.append(f"{browser_name}: #chk-offcentre did not toggle ON")
        drag_slider_check("rng-refx", "val-refx", 0.80, 0.20, 1.0, "perp:refx")

        page.evaluate("() => window.__sim.goTo(0, 'equal', { chordA: 205, chordC: 35, lockEqual: true })")
        drag_slider_check("rng-chorda", "val-chorda", 0.25, 0.75, 50.0, "equal:chorda")
        drag_slider_check("rng-chordc", "val-chordc", 0.20, 0.75, 50.0, "equal:chordc")
        drag_slider_check("rng-equald", "val-equald", 0.20, 0.75, 50.0, "equal:equald-locked")
        if not page.evaluate("() => window.__sim.getComputed().chordsEqual"):
            errors.append(f"{browser_name}: equal:equald-locked broke chordsEqual invariant")
        page.click("#chk-lockeq")
        if page.evaluate("() => window.__sim.getState().lockEqual"):
            errors.append(f"{browser_name}: #chk-lockeq did not unlock")
        c_eq_before = page.evaluate("() => window.__sim.getComputed().cDeg")
        drag_slider_check("rng-equald", "val-equald", 0.75, 0.25, 45.0, "equal:equald-unlocked")
        c_eq_after = page.evaluate("() => window.__sim.getComputed().cDeg")
        if abs(c_eq_after - c_eq_before) > 1.0:
            errors.append(f"{browser_name}: equal:equald-unlocked unexpectedly moved C ({c_eq_before} -> {c_eq_after})")
        # Live canvas drag test on handle D in equal mode
        hd_eq = page.evaluate("""() => {
            const rect = document.getElementById('main-canvas').getBoundingClientRect();
            const h = window.__sim.getMetrics().handles.find(x => x.id === 'D');
            if (!h) return null;
            return { sx: rect.left + h.x, sy: rect.top + h.y, ex: rect.left + rect.width * 0.35, ey: rect.top + rect.height * 0.25, d0: window.__sim.getComputed().dDeg };
        }""")
        if not hd_eq:
            errors.append(f"{browser_name}: equal handle D missing from getMetrics().handles")
        else:
            page.mouse.move(hd_eq["sx"], hd_eq["sy"])
            page.mouse.down()
            page.mouse.move(hd_eq["ex"], hd_eq["ey"], steps=6)
            page.mouse.up()
            d_eq_after = page.evaluate("() => window.__sim.getComputed().dDeg")
            if abs(d_eq_after - hd_eq["d0"]) < 5.0:
                errors.append(f"{browser_name}: equal canvas drag on D did not move D ({hd_eq['d0']} -> {d_eq_after})")
        drag_slider_check("rng-span", "val-span", 0.20, 0.85, 30.0, "equal:span")

        page.evaluate("() => window.__sim.goTo(0, 'bisect', { threePtMode: false, hideCentre: false, showChord1: true, showChord2: true, showBisect1: true, showBisect2: true, chordA: 142, chordB: 208, chordC: 290, chordD: 48 })")
        drag_slider_check("rng-chordd", "val-chordd", 0.15, 0.80, 50.0, "bisect:chordd")
        page.click("#btn-toggle-l2")
        st_l2 = page.evaluate("() => ({ s: window.__sim.getState(), h: window.__sim.getMetrics().handles.map(x => x.id), txt: document.getElementById('readout-grid')?.textContent || '' })")
        if st_l2["s"]["showBisect2"] or not st_l2["s"]["showChord2"] or "C" not in st_l2["h"] or "D" not in st_l2["h"]:
            errors.append(f"{browser_name}: #btn-toggle-l2 did not decouple L2 from CD handles {st_l2}")
        page.click("#btn-toggle-l1")
        st_l12 = page.evaluate("() => ({ s: window.__sim.getState(), h: window.__sim.getMetrics().handles.map(x => x.id), txt: document.getElementById('metric-grid')?.textContent || document.getElementById('metrics-grid')?.textContent || document.getElementById('kpi-grid')?.textContent || document.body.innerText })")
        if st_l12["s"]["showBisect1"] or "需開 L₁, L₂" not in st_l12["txt"] or "A" not in st_l12["h"]:
            errors.append(f"{browser_name}: #btn-toggle-l1 did not hide L1 while keeping chords/KPI {st_l12['s']}")
        page.click("#btn-toggle-ch2")
        st_h2 = page.evaluate("() => ({ s: window.__sim.getState(), h: window.__sim.getMetrics().handles.map(x => x.id) })")
        if st_h2["s"]["showChord2"] or "C" in st_h2["h"] or "D" in st_h2["h"]:
            errors.append(f"{browser_name}: #btn-toggle-ch2 did not hide CD handles {st_h2}")
        page.click("#btn-toggle-ch1")
        st_h12 = page.evaluate("() => ({ s: window.__sim.getState(), h: window.__sim.getMetrics().handles.map(x => x.id) })")
        if st_h12["s"]["showChord1"] or len(st_h12["h"]) != 0:
            errors.append(f"{browser_name}: #btn-toggle-ch1 did not hide AB handles {st_h12}")
        page.click("#btn-toggle-ch1")
        page.click("#btn-toggle-ch2")
        page.click("#btn-toggle-l1")
        page.click("#btn-toggle-l2")
        page.click("#chk-threept")
        if not page.evaluate("() => window.__sim.getState().threePtMode"):
            errors.append(f"{browser_name}: #chk-threept did not toggle ON")
        lbl_3pt = page.evaluate("() => ({ c1: document.querySelector('#btn-toggle-ch1 .vis-lbl')?.textContent || '', l1: document.querySelector('#btn-toggle-l1 .vis-lbl')?.textContent || '', l2: document.querySelector('#btn-toggle-l2 .vis-lbl')?.textContent || '' })")
        if "PQ" not in lbl_3pt["c1"] or "PQ 垂直平分線 L₁" not in lbl_3pt["l1"] or "PR 垂直平分線 L₂" not in lbl_3pt["l2"]:
            errors.append(f"{browser_name}: bisect 3-pt toggle labels wrong: {lbl_3pt}")
        page.click("#btn-toggle-l1")
        if page.evaluate("() => window.__sim.getState().showBisect1") or not page.evaluate("() => window.__sim.getState().showBisect2"):
            errors.append(f"{browser_name}: #btn-toggle-l1 failed independently in 3-pt mode")
        page.click("#btn-toggle-l1")
        page.click("#chk-threept")
        if page.evaluate("() => window.__sim.getState().threePtMode"):
            errors.append(f"{browser_name}: #chk-threept did not toggle OFF")
        page.click("#chk-hidecentre")
        if not page.evaluate("() => window.__sim.getState().hideCentre"):
            errors.append(f"{browser_name}: #chk-hidecentre did not toggle ON")
        page.click("#chk-hidecentre")
        if page.evaluate("() => window.__sim.getState().hideCentre"):
            errors.append(f"{browser_name}: #chk-hidecentre did not toggle OFF")
        page.click("#btn-toggle-ch2")
        page.click("#btn-toggle-l1")
        page.click("#btn-toggle-l2")
        page.click("#btn-parallel-trap")
        par_st = page.evaluate("() => ({ p: window.__sim.getComputed().isParallel, s1: window.__sim.getState().showChord1, s2: window.__sim.getState().showChord2, b1: window.__sim.getState().showBisect1, b2: window.__sim.getState().showBisect2 })")
        if not par_st["p"] or not par_st["s1"] or not par_st["s2"] or not par_st["b1"] or not par_st["b2"]:
            errors.append(f"{browser_name}: #btn-parallel-trap did not restore all 4 flags & trigger parallel state {par_st}")

        # Station 1: centre aDeg/cDeg, semi diamDeg/cDeg, same aDeg/dDeg
        page.evaluate("() => window.__sim.goTo(1, 'centre', { cDeg: 90 })")
        drag_slider_check("rng-adeg", "val-adeg", 0.25, 0.75, 50.0, "centre:adeg")
        drag_slider_check("rng-cdeg", "val-cdeg", 0.20, 0.80, 60.0, "centre:cdeg")
        # Canvas handle drag keeps slider DOM intact & syncs slider value
        page.evaluate("() => { window.__sliderRef = document.getElementById('rng-cdeg'); }")
        c_before = page.evaluate("() => Number(document.getElementById('rng-cdeg').value)")
        hd = page.evaluate("""() => {
            const rect = document.getElementById('main-canvas').getBoundingClientRect();
            const h = window.__sim.getMetrics().handles.find(x => x.id === 'C');
            return { sx: rect.left + h.x, sy: rect.top + h.y, ex: rect.left + rect.width * 0.25, ey: rect.top + rect.height * 0.35 };
        }""")
        page.mouse.move(hd["sx"], hd["sy"])
        page.mouse.down()
        page.mouse.move(hd["ex"], hd["ey"], steps=6)
        page.mouse.up()
        c_sync = page.evaluate("() => ({ same: window.__sliderRef === document.getElementById('rng-cdeg'), v: Number(document.getElementById('rng-cdeg').value) })")
        if not c_sync["same"] or abs(c_sync["v"] - c_before) < 5:
            errors.append(f"{browser_name}: canvas drag failed slider sync {c_sync} (before {c_before})")

        page.evaluate("() => window.__sim.goTo(1, 'semi', { cDeg: 90 })")
        drag_slider_check("rng-diamdeg", "val-diamdeg", 0.20, 0.75, 50.0, "semi:diamdeg")
        drag_slider_check("rng-cdeg", "val-cdeg", 0.20, 0.80, 60.0, "semi:cdeg")

        page.evaluate("() => window.__sim.goTo(1, 'same', { dDeg: 52 })")
        drag_slider_check("rng-ddeg", "val-ddeg", 0.18, 0.82, 60.0, "same:ddeg")

        # Station 2: opp dDeg, opp trap bDeg, ext dDeg (verify A stays fixed!), concyclic od/dang
        page.evaluate("() => window.__sim.goTo(2, 'opp', { trapOABC: false, dDeg: 52 })")
        drag_slider_check("rng-ddeg", "val-ddeg", 0.18, 0.82, 60.0, "opp:ddeg")
        page.click("#chk-oabc")
        if not page.evaluate("() => window.__sim.getState().trapOABC"):
            errors.append(f"{browser_name}: #chk-oabc did not toggle ON")
        drag_slider_check("rng-bdeg", "val-bdeg", 0.20, 0.80, 60.0, "opp-trap:bdeg")

        page.evaluate("() => window.__sim.goTo(2, 'ext', { aDeg: 132, bDeg: 220, cDeg: 324, dDeg: 42 })")
        ext_a0 = page.evaluate("() => window.__sim.getComputed().aDeg")
        drag_slider_check("rng-ddeg", "val-ddeg", 0.12, 0.30, 20.0, "ext:ddeg")
        ext_after = page.evaluate("() => ({ a: window.__sim.getComputed().aDeg, d: window.__sim.getComputed().dDeg, vk: window.__sim.getComputed().vertexKeys })")
        if abs(ext_after["a"] - ext_a0) > 0.5:
            errors.append(f"{browser_name}: ext slider D moved vertex A ({ext_a0} -> {ext_after['a']})")

        page.evaluate("() => window.__sim.goTo(2, 'concyclic', { dx: 4.5, dy: 4.9 })")
        drag_slider_check("rng-od", "val-od", 0.80, 0.25, 1.0, "concyclic:od")
        drag_slider_check("rng-dang", "val-dang", 0.15, 0.75, 50.0, "concyclic:dang")

        # Station 3: rad pDeg, kite distK/kang, alt limitT + rDeg
        page.evaluate("() => window.__sim.goTo(3, 'rad', { pDeg: 0 })")
        drag_slider_check("rng-pdeg", "val-pdeg", 0.15, 0.85, 80.0, "rad:pdeg")

        page.evaluate("() => window.__sim.goTo(3, 'kite', { kx: 9.435, ky: 0 })")
        drag_slider_check("rng-distk", "val-distk", 0.20, 0.85, 1.5, "kite:distk")
        drag_slider_check("rng-kang", "val-kang", 0.15, 0.75, 50.0, "kite:kang")

        page.evaluate("() => window.__sim.goTo(3, 'alt', { pDeg: 270, qDeg: 38, rDeg: 148, side: 'right', limitT: 1 })")
        drag_slider_check("rng-pdeg", "val-pdeg", 0.70, 0.15, 60.0, "alt:pdeg")
        drag_slider_check("rng-limitt", "val-limitt", 0.90, 0.15, 0.35, "alt:limitt")
        drag_slider_check("rng-rdeg", "val-rdeg", 0.20, 0.80, 60.0, "alt:rdeg")

        # Live canvas pointer drag test on tangent point P in alt mode
        page.evaluate("() => { window.__sim.setTheme('light'); window.__sim.goTo(3, 'alt', { pDeg: 270, qDeg: 38, rDeg: 148, side: 'right', limitT: 1 }); }")
        page.wait_for_timeout(80)
        p_drag_info = page.evaluate("""() => {
            const cv = document.getElementById('main-canvas');
            const cr = cv.getBoundingClientRect();
            const m = window.__sim.getMetrics();
            const hp = (m.handles || []).find(h => h.id === 'P');
            if (!hp) return null;
            // Target ~0° (right side of circle): circle radius in px = m.sx * 5
            const cx = cr.width * 0.5; // fallback only; derive exact cx from P(270°)
            const rPx = m.sx * 5;
            const ox = hp.x;
            const oy = hp.y - rPx;
            return {
                x0: cr.left + hp.x,
                y0: cr.top + hp.y,
                x1: cr.left + ox + rPx,
                y1: cr.top + oy,
                p0: window.__sim.getComputed().pDeg,
            };
        }""")
        if not p_drag_info:
            errors.append(f"{browser_name}: alt handle P missing from getMetrics().handles")
        else:
            page.mouse.move(p_drag_info["x0"], p_drag_info["y0"])
            page.mouse.down()
            page.mouse.move((p_drag_info["x0"] + p_drag_info["x1"]) / 2, (p_drag_info["y0"] + p_drag_info["y1"]) / 2, steps=6)
            page.mouse.move(p_drag_info["x1"], p_drag_info["y1"], steps=6)
            page.mouse.up()
            page.wait_for_timeout(80)
            after_p = page.evaluate("""() => ({
                pDeg: window.__sim.getComputed().pDeg,
                val: document.getElementById('val-pdeg')?.textContent || '',
                err: window.__sim.getComputed().theoremErrDeg,
            })""")
            delta_p = abs(((after_p["pDeg"] - p_drag_info["p0"] + 540) % 360) - 180)
            if delta_p < 20 or after_p["err"] > 1e-4 or f"{round(after_p['pDeg']) % 360}°" not in after_p["val"]:
                errors.append(f"{browser_name}: alt canvas drag P failed before={p_drag_info['p0']} after={after_p} delta={delta_p}")
            if shots_dir and browser_name == "chromium":
                page.screenshot(path=str(shots_dir / "desktop_alt_p_controls.png"), full_page=False)
        page.evaluate("() => window.__sim.setTheme('dark')")

        # 4. All-Buttons Audit
        # Side toggles & play/pause animation button
        page.click("#btn-side-l")
        if page.evaluate("() => window.__sim.getState().side") != "left":
            errors.append(f"{browser_name}: #btn-side-l failed")
        page.click("#btn-side-r")
        if page.evaluate("() => window.__sim.getState().side") != "right":
            errors.append(f"{browser_name}: #btn-side-r failed")
        page.click("#btn-play-limit")
        page.wait_for_function("() => window.__sim.getState().limitT > 0.02", timeout=3000)
        t_run = page.evaluate("() => window.__sim.getState().limitT")
        page.click("#btn-play-limit")  # pause
        page.wait_for_timeout(120)
        t_paused = page.evaluate("() => window.__sim.getState().limitT")
        page.wait_for_timeout(150)
        t_still = page.evaluate("() => window.__sim.getState().limitT")
        if t_run <= 0.02 or abs(t_still - t_paused) > 0.01:
            errors.append(f"{browser_name}: #btn-play-limit failed play/pause run={t_run} paused={t_paused} still={t_still}")

        # Transport bar: prev/next, speed, auto-demo play/pause, demo scrub, console mode cycle
        page.evaluate("() => window.__sim.goTo(1, 'centre', { cDeg: 90 })")
        page.click("#btn-next-sub")
        if page.evaluate("() => window.__sim.getState().sub") != "semi":
            errors.append(f"{browser_name}: #btn-next-sub failed")
        page.click("#btn-prev-sub")
        if page.evaluate("() => window.__sim.getState().sub") != "centre":
            errors.append(f"{browser_name}: #btn-prev-sub failed")
        page.click("#btn-speed")
        if page.evaluate("() => window.__sim.getState().demoSpeed") != 1.5:
            errors.append(f"{browser_name}: #btn-speed did not cycle to 1.5x")
        page.click("#btn-play")
        page.wait_for_function("() => window.__sim.getState().demoProgress > 0.35", timeout=5000)
        page.click("#btn-play")
        p_stopped = page.evaluate("() => window.__sim.getState().demoProgress")
        page.wait_for_timeout(120)
        p_still = page.evaluate("() => window.__sim.getState().demoProgress")
        if abs(p_still - p_stopped) > 0.5:
            errors.append(f"{browser_name}: #btn-play pause failed ({p_stopped} -> {p_still})")
        drag_slider_check("demo-scrub", "demo-badge", 0.20, 0.75, 25.0, "transport:demo-scrub")
        page.evaluate("() => window.__sim.stopTour()")

        # Sub-scenario timeline markers: 3 per station, clicking iii jumps to bisect, Play starts at c0-5
        for st_check in (0, 1, 2, 3):
            page.evaluate(f"() => window.__sim.goTo({st_check}, ['perp','centre','opp','rad'][{st_check}])")
            mc = page.evaluate("() => document.querySelectorAll('#scrub-markers .scrub-mark').length")
            if mc != 3:
                errors.append(f"{browser_name}: station {st_check} expected 3 #scrub-markers, got {mc}")
        page.evaluate("() => window.__sim.goTo(0, 'perp')")
        page.locator("#scrub-markers .scrub-mark").nth(2).locator(".sm-tag").click()
        st_m3 = page.evaluate("() => window.__sim.getState()")
        if st_m3["sub"] != "bisect" or st_m3["demoProgress"] < 65:
            errors.append(f"{browser_name}: clicking marker iii did not jump to bisect ({st_m3})")
        page.click("#btn-play")
        page.wait_for_timeout(120)
        st_play_sub = page.evaluate("() => window.__sim.getState()")
        if not st_play_sub["tourActive"] or st_play_sub["sub"] != "bisect" or st_play_sub["demoProgress"] < 65:
            errors.append(f"{browser_name}: #btn-play on bisect did not start at c0-5 ({st_play_sub})")
        if st_play_sub["showBisect1"] or st_play_sub["showBisect2"]:
            errors.append(f"{browser_name}: c0-5 tour start must hide perpendicular bisectors initially ({st_play_sub})")
        tour_3pt_check = page.evaluate("""() => {
            const m = window.__sim.getStationMarkers()[2];
            window.__sim.seekTourMs(m.startMs + (23190 * 0.60), false);
            const s60 = window.__sim.getState();
            window.__sim.seekTourMs(m.startMs + (23190 * 0.85), false);
            const s85 = window.__sim.getState();
            return { s60: { p3: s60.threePtMode, b1: s60.showBisect1, b2: s60.showBisect2 }, s85: { p3: s85.threePtMode, b1: s85.showBisect1, b2: s85.showBisect2 } };
        }""")
        if not tour_3pt_check["s60"]["p3"] or tour_3pt_check["s60"]["b1"] or tour_3pt_check["s60"]["b2"]:
            errors.append(f"{browser_name}: c0-5 3-pt entry (u~0.60) must hide L1/L2 initially ({tour_3pt_check})")
        if not tour_3pt_check["s85"]["p3"] or not tour_3pt_check["s85"]["b1"] or not tour_3pt_check["s85"]["b2"]:
            errors.append(f"{browser_name}: c0-5 3-pt reveal (u~0.85) must show L1/L2 ({tour_3pt_check})")
        page.evaluate("() => window.__sim.stopTour()")

        page.click("#btn-console-mode")
        cm1 = page.evaluate("() => document.body.dataset.consoleMode")
        page.click("#btn-console-mode")
        cm2 = page.evaluate("() => document.body.dataset.consoleMode")
        page.click("#btn-console-mode")
        cm3 = page.evaluate("() => document.body.dataset.consoleMode")
        if (cm1, cm2, cm3) != ("sliders", "hidden", "full"):
            errors.append(f"{browser_name}: #btn-console-mode cycle failed: {(cm1, cm2, cm3)}")

        # Stage Zoom controls
        page.click("#btn-zoom-in")
        z_in = page.evaluate("() => window.__sim.getState().zoom")
        page.click("#btn-zoom-out")
        page.click("#btn-zoom-out")
        z_out = page.evaluate("() => window.__sim.getState().zoom")
        page.click("#btn-zoom-fit")
        z_fit = page.evaluate("() => window.__sim.getState().zoom")
        if z_in <= 1.0 or z_out >= 1.0 or abs(z_fit - 1.0) > 1e-4:
            errors.append(f"{browser_name}: zoom controls failed in={z_in} out={z_out} fit={z_fit}")

        # Reset button restores canonical sub-mode default & zoom
        page.evaluate("() => { window.__sim.goTo(3, 'rad', { pDeg: 155 }); window.__sim.setZoom(1.3); }")
        page.click("#btn-reset")
        rst = page.evaluate("() => window.__sim.getState()")
        if abs(rst["pDeg"] - 0) > 0.5 or abs(rst["zoom"] - 1.0) > 1e-4:
            errors.append(f"{browser_name}: #btn-reset on rad did not reset pDeg/zoom: {rst}")

        # All 4 station dock pills & all 11 sub-mode pills
        expected_subs = {0: ["perp", "equal"], 1: ["centre", "semi", "same"], 2: ["opp", "ext", "concyclic"], 3: ["rad", "kite", "alt"]}
        for st_i in range(4):
            page.locator("#station-dock .dock-pill").nth(st_i).click()
            page.wait_for_timeout(30)
            if page.evaluate("() => window.__sim.getState().station") != st_i:
                errors.append(f"{browser_name}: dock pill {st_i} failed")
            for sub_i, sub_name in enumerate(expected_subs[st_i]):
                page.locator("#sub-row .dock-pill").nth(sub_i).click()
                page.wait_for_timeout(20)
                if page.evaluate("() => window.__sim.getState().sub") != sub_name:
                    errors.append(f"{browser_name}: sub pill {sub_name} failed")

        # All 8 preset chips P1..P8 inside #options-popover
        for p_i in range(8):
            pid = f"P{p_i + 1}"
            page.click("#btn-options")
            page.wait_for_selector(f"#options-popover:not([hidden])", timeout=3000)
            page.click(f"#preset-pills .pchip[data-preset='{pid}']")
            page.wait_for_timeout(20)
            if page.evaluate("() => window.__sim.getState().activePreset") != pid:
                errors.append(f"{browser_name}: preset chip {pid} failed")

        # Topbar buttons: theme, lang (check document.title & SVG preservation!), theatre + exit
        page.click("#btn-theme")
        if page.evaluate("() => document.documentElement.dataset.theme") != "light":
            errors.append(f"{browser_name}: #btn-theme did not toggle light")
        page.click("#btn-theme")
        page.click("#btn-lang")
        en_check = page.evaluate("""() => ({
            title: document.title,
            csSvg: Boolean(document.querySelector('#btn-cheatsheet svg')),
            quizSvg: Boolean(document.querySelector('#btn-quiz svg')),
            themeSvg: Boolean(document.querySelector('#btn-theme svg')),
            theatreSvg: Boolean(document.querySelector('#btn-theatre svg')),
        })""")
        if "Circle Universe" not in en_check["title"] or not all([en_check["csSvg"], en_check["quizSvg"], en_check["themeSvg"], en_check["theatreSvg"]]):
            errors.append(f"{browser_name}: #btn-lang failed title/SVG check: {en_check}")
        page.click("#btn-lang")
        page.click("#btn-theatre")
        if page.evaluate("() => document.body.dataset.theatre") != "1":
            errors.append(f"{browser_name}: #btn-theatre did not turn ON")
        page.click("#btn-theatre-exit")
        if page.evaluate("() => document.body.dataset.theatre") != "0":
            errors.append(f"{browser_name}: #btn-theatre-exit did not turn OFF")

        # Cheat Sheet tile jump & close
        page.click("#btn-cheatsheet")
        page.wait_for_timeout(60)
        page.locator("#cs-grid .cs-tile").nth(8).click()  # Tile 9 -> alt
        if page.evaluate("() => window.__sim.getState().sub") != "alt":
            errors.append(f"{browser_name}: cheat-sheet tile 9 jump failed")

        # Drawer all 4 tabs + trap jump + preset jump
        page.click("#btn-notes")
        for tab_i in range(4):
            page.locator("#drawer-tabs .sbtn").nth(tab_i).click()
            page.wait_for_timeout(20)
        page.locator("#drawer-tabs .sbtn").nth(1).click()  # traps
        page.locator("#drawer-body .tbtn").first.click()  # trap 1 -> OABC
        if not page.evaluate("() => window.__sim.getState().trapOABC"):
            errors.append(f"{browser_name}: drawer trap 1 jump failed")
        page.click("#btn-notes")
        page.locator("#drawer-tabs .sbtn").nth(2).click()  # presets
        page.locator("#drawer-body .tbtn").first.click()  # P1
        if page.evaluate("() => window.__sim.getState().activePreset") != "P1":
            errors.append(f"{browser_name}: drawer preset jump failed")
        page.click("#btn-notes")
        page.click("#btn-close-drawer")

        # Quiz modal: Teacher Mode (inside #options-popover!) .selected on MC & disabled LQ toggle
        page.click("#btn-options")
        page.click("#btn-teacher")
        page.keyboard.press("Escape")  # close popover
        page.click("#btn-quiz")
        page.locator("#quiz-tabs .sbtn").nth(1).click()  # MC
        page.locator("#mc-opts-0 .opt-btn").first.click()
        if not page.locator("#mc-opts-0 .opt-btn").first.evaluate("el => el.classList.contains('selected')"):
            errors.append(f"{browser_name}: Teacher Mode MC selection missing .selected class")
        page.locator("#quiz-tabs .sbtn").nth(2).click()  # LQ
        if not page.locator("#lq-list .lq-item [data-toggle]").first.is_disabled():
            errors.append(f"{browser_name}: Teacher Mode LQ reveal button should be disabled")
        page.click("#btn-close-quiz")
        page.click("#btn-options")
        page.click("#btn-teacher")  # OFF
        page.keyboard.press("Escape")

        page.click("#btn-quiz")
        page.locator("#quiz-tabs .sbtn").nth(1).click()  # MC
        page.click("#btn-mc-reset")
        page.locator("#mc-opts-0 .opt-btn").nth(1).click()
        if not page.locator("#mc-opts-0 .opt-btn").nth(1).evaluate("el => el.classList.contains('correct')"):
            errors.append(f"{browser_name}: MC01 correct answer did not highlight green")
        page.locator("#quiz-tabs .sbtn").nth(2).click()  # LQ
        page.locator("#lq-list .lq-item [data-toggle]").first.click()
        if page.locator("#lq-list .step-line").count() < 2:
            errors.append(f"{browser_name}: LQ reveal steps failed")
        page.locator("#lq-list .lq-item [data-toggle]").first.click()  # collapse
        if page.locator("#lq-list .step-line").count() != 0:
            errors.append(f"{browser_name}: LQ collapse steps failed")
        page.locator("#quiz-tabs .sbtn").nth(0).click()  # speedrun
        page.click("#btn-sr-start")
        page.click("#sr-opts button:first-child")
        page.click("#btn-sr-next")
        page.click("#sr-opts button:first-child")
        page.click("#btn-sr-jump")
        if page.evaluate("() => document.getElementById('modal-quiz').classList.contains('open')"):
            errors.append(f"{browser_name}: #btn-sr-jump did not close quiz modal")

        # Stack leak check: switching modals must leave stackDepth === 0
        page.click("#btn-cheatsheet")
        page.click("#btn-close-cs")
        if page.evaluate("() => window.__sim.getMetrics().stackDepth") != 0:
            errors.append(f"{browser_name}: stateStack leaked non-zero depth")

        # Desktop -> Mobile resize path
        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_timeout(120)
        resize_ov = page.evaluate("() => document.documentElement.scrollWidth > window.innerWidth + 1")
        if resize_ov:
            errors.append(f"{browser_name}: overflow after resize to 390x844")

        # 5. Post-Drag Formula & Display Consistency Audit (all extreme/crossed states!)
        page.set_viewport_size({"width": 1440, "height": 900})
        page.wait_for_timeout(120)
        # 5a. User screenshot repro: alt-segment Q dragged past R (188.4° vs 148°)
        page.evaluate("() => { window.__sim.setLang('zh-HK'); window.__sim.setTheme('light'); window.__sim.goTo(3, 'alt', { pDeg: 270, qDeg: 188.4, rDeg: 148, side: 'right', limitT: 1 }); }")
        alt_cr = page.evaluate("""() => ({
            comp: window.__sim.getComputed(),
            formula: document.getElementById('formula-card').textContent,
            status: document.getElementById('ui-reason-status').textContent,
            metrics: document.getElementById('metric-grid').textContent,
        })""")
        if alt_cr["comp"]["theoremErrDeg"] > 1e-4 or "∠T_L" not in alt_cr["formula"] or "40.8°" not in alt_cr["formula"] or alt_cr["status"] != "成立":
            errors.append(f"{browser_name}/math[alt-crossed-qr]: inconsistent formula/status: {alt_cr}")
        if shots_dir and browser_name == "chromium":
            page.screenshot(path=str(shots_dir / "desktop_alt_crossed_qr.png"), full_page=False)
        page.evaluate("() => window.__sim.goTo(3, 'alt', { pDeg: 270, qDeg: 188.4, rDeg: 148, side: 'right', limitT: 0.35 })")
        alt_lim_cr = page.evaluate("() => window.__sim.getComputed().limitErrDeg")
        if alt_lim_cr > 1e-4:
            errors.append(f"{browser_name}/math[alt-crossed-limit]: limitErrDeg={alt_lim_cr}")

        # 5b. Equal chords unlocked span=95 must NOT claim AB = CD
        page.evaluate("() => { window.__sim.setTheme('dark'); window.__sim.goTo(0, 'equal', { chordA: 205, chordB: 305, chordC: 35, spanDeg: 95, lockEqual: false }); }")
        eq_chk = page.evaluate("""() => ({
            comp: window.__sim.getComputed(),
            formula: document.getElementById('formula-card').textContent,
        })""")
        if eq_chk["comp"]["chordsEqual"] or eq_chk["comp"]["equidistant"] or "AB = CD" in eq_chk["formula"] or "CD < AB" not in eq_chk["formula"]:
            errors.append(f"{browser_name}/math[equal-95]: inconsistent formula: {eq_chk}")

        # 5c. Perp off-centre: 4.31 vs 4.51 must use ≠; refX=0 special case; extension foot
        page.evaluate("() => window.__sim.goTo(0, 'perp', { chordA: 208, chordB: 332, offCentre: true, refX: -0.1, refY: 0.6 })")
        pp_near = page.evaluate("""() => ({
            isBisected: window.__sim.getComputed().isBisected,
            formula: document.getElementById('formula-card').textContent,
        })""")
        if pp_near["isBisected"] or "≠" not in pp_near["formula"]:
            errors.append(f"{browser_name}/math[perp-near]: expected ≠, got {pp_near}")
        page.evaluate("() => window.__sim.goTo(0, 'perp', { chordA: 208, chordB: 332, offCentre: true, refX: 0, refY: 0.6 })")
        pp_spec = page.evaluate("""() => ({
            isBisected: window.__sim.getComputed().isBisected,
            status: document.getElementById('ui-reason-status').textContent,
        })""")
        if not pp_spec["isBisected"] or pp_spec["status"] != "特例成立":
            errors.append(f"{browser_name}/math[perp-special]: expected 特例成立, got {pp_spec}")
        page.evaluate("() => window.__sim.goTo(0, 'perp', { chordA: 0, chordB: 30, offCentre: true, refX: 0, refY: 2 })")
        if page.evaluate("() => window.__sim.getComputed().footOnSegment"):
            errors.append(f"{browser_name}/math[perp-ext-foot]: expected footOnSegment=false")
        if shots_dir and browser_name == "chromium":
            page.screenshot(path=str(shots_dir / "desktop_perp_ext_foot.png"), full_page=False)

        # 5d. Concyclic near-circle OD=4.80 must NOT be green/concyclic; snap -> 5.00; collinear -> degenerate
        d48_x = 4.8 * 0.6967067
        d48_y = 4.8 * 0.7173561
        page.evaluate("([dx, dy]) => window.__sim.goTo(2, 'concyclic', { aDeg: 148, bDeg: 224, cDeg: 326, dx, dy })", [d48_x, d48_y])
        cc_near = page.evaluate("""() => ({
            isConcyclic: window.__sim.getComputed().isConcyclic,
            status: document.getElementById('ui-reason-status').textContent,
        })""")
        if cc_near["isConcyclic"] or cc_near["status"] != "唔成立":
            errors.append(f"{browser_name}/math[concyclic-4.8]: expected 唔成立, got {cc_near}")
        if shots_dir and browser_name == "chromium":
            page.screenshot(path=str(shots_dir / "desktop_concyclic_near.png"), full_page=False)
        page.click("#btn-snap-circle")
        cc_snap = page.evaluate("() => ({ ok: window.__sim.getComputed().isConcyclic, od: window.__sim.getComputed().distOD, status: document.getElementById('ui-reason-status').textContent })")
        if not cc_snap["ok"] or abs(cc_snap["od"] - 5.0) > 1e-4 or cc_snap["status"] != "成立":
            errors.append(f"{browser_name}/math[concyclic-snap]: {cc_snap}")
        col_xy = page.evaluate("""() => {
            const c = window.__sim.getComputed();
            return [(c.A.x + c.C.x) / 2, (c.A.y + c.C.y) / 2];
        }""")
        page.evaluate("([dx, dy]) => window.__sim.goTo(2, 'concyclic', { aDeg: 148, bDeg: 224, cDeg: 326, dx, dy })", col_xy)
        cc_deg = page.evaluate("() => ({ deg: window.__sim.getComputed().isDegenerate, status: document.getElementById('ui-reason-status').textContent })")
        if not cc_deg["deg"] or cc_deg["status"] != "退化":
            errors.append(f"{browser_name}/math[concyclic-degenerate]: {cc_deg}")

        # 5e. OABC trap minor-arc reflex (220° = 2 * 110°)
        page.evaluate("() => window.__sim.goTo(2, 'opp', { trapOABC: true, aDeg: 205, bDeg: 275, cDeg: 345 })")
        oabc_refl = page.evaluate("""() => ({
            subtSweep: window.__sim.getComputed().subtSweep,
            formula: document.getElementById('formula-card').textContent,
        })""")
        if oabc_refl["subtSweep"] <= 180 or "反角 ∠AOC = 2∠ABC = 220°" not in oabc_refl["formula"]:
            errors.append(f"{browser_name}/math[oabc-reflex]: {oabc_refl}")
        if shots_dir and browser_name == "chromium":
            page.screenshot(path=str(shots_dir / "desktop_oabc_reflex.png"), full_page=False)

        # 5f. Ext crossed D (260°) updates dynamic names in formula
        page.evaluate("() => window.__sim.goTo(2, 'ext', { aDeg: 132, bDeg: 220, cDeg: 324, dDeg: 260 })")
        ext_cr = page.evaluate("""() => ({
            err: window.__sim.getComputed().errDeg,
            vk: window.__sim.getComputed().vertexKeys,
            formula: document.getElementById('formula-card').textContent,
        })""")
        if ext_cr["err"] > 1e-4 or ext_cr["vk"] != ["A", "B", "D", "C"] or "∠CDE" not in ext_cr["formula"] or "∠BAC" not in ext_cr["formula"]:
            errors.append(f"{browser_name}/math[ext-crossed]: {ext_cr}")

        # Deep-link allowlist ignores unknown keys & unsafe payloads
        page.goto(f"{base_url}/?station=3&sub=alt&theme=light&lang=en&unknown=evil&limitT=0.35", wait_until="domcontentloaded")
        page.wait_for_function("() => window.__ready === true", timeout=15000)
        dl = page.evaluate("() => window.__sim.getState()")
        if dl["station"] != 3 or dl["sub"] != "alt" or dl["theme"] != "light" or dl["lang"] != "en" or abs(dl["limitT"] - 0.35) > 0.01:
            errors.append(f"{browser_name}: deep link allowlist check failed: {dl}")

        ctx.close()

        # 6. Zero-Overlap & Safe-Zone Regression Audit across all 11 sub-modes (Desktop, Mobile, Landscape)
        overlap_hook = """
        (() => {
          window.__canvasLabels = [];
          const origFillText = CanvasRenderingContext2D.prototype.fillText;
          const origFillRect = CanvasRenderingContext2D.prototype.fillRect;
          CanvasRenderingContext2D.prototype.fillRect = function(x, y, w, h) {
            if (this.canvas && this.canvas.id === 'main-canvas' && x === 0 && y === 0 && w >= 200 && h >= 200) {
              window.__canvasLabels = [];
            }
            return origFillRect.apply(this, arguments);
          };
          CanvasRenderingContext2D.prototype.fillText = function(text, x, y) {
            if (this.canvas && this.canvas.id === 'main-canvas') {
              const m = this.measureText(String(text));
              const fsMatch = /(\\d+(?:\\.\\d+)?)px/.exec(this.font || '');
              const fs = fsMatch ? parseFloat(fsMatch[1]) : 13;
              const isPill = this.font.includes('monospace') || this.font.includes('800');
              const padX = isPill ? (fs <= 10.6 ? 4.5 : 6.5) : 2;
              const padY = isPill ? (fs <= 10.6 ? 2.0 : 3.0) : 2;
              const w = m.width + padX * 2;
              const h = fs + padY * 2;
              let left = x - w / 2;
              if (this.textAlign === 'left' || this.textAlign === 'start') left = x - padX;
              else if (this.textAlign === 'right' || this.textAlign === 'end') left = x - m.width - padX;
              let top = y - h / 2;
              if (this.textBaseline === 'top') top = y - padY;
              else if (this.textBaseline === 'bottom') top = y - h + padY;
              window.__canvasLabels.push({
                text: String(text),
                kind: isPill ? 'pill' : 'label',
                x, y, left, top, right: left + w, bottom: top + h, w, h, fs
              });
            }
            return origFillText.apply(this, arguments);
          };
        })();
        """
        sub_to_st = {
            "perp": 0, "equal": 0, "bisect": 0,
            "centre": 1, "semi": 1, "same": 1,
            "opp": 2, "ext": 2, "concyclic": 2,
            "rad": 3, "kite": 3, "alt": 3,
        }
        desktop_cases = [
            ("perp_default", "perp", {}),
            ("perp_top", "perp", {"chordA": 60, "chordB": 120}),
            ("perp_vert", "perp", {"chordA": 310, "chordB": 50}),
            ("perp_diam", "perp", {"chordA": 180, "chordB": 0}),
            ("perp_off_near_a", "perp", {"offCentre": True, "chordA": 210, "chordB": 330, "refX": -3.0, "refY": -1.5}),
            ("perp_off_ext_top", "perp", {"offCentre": True, "chordA": 0, "chordB": 30, "refX": 0, "refY": 2.0}),
            ("equal_default", "equal", {}),
            ("equal_close", "equal", {"chordA": 120, "chordB": 210, "chordC": 125}),
            ("equal_diam", "equal", {"lockEqual": False, "chordA": 0, "chordB": 175, "chordC": 90, "spanDeg": 180}),
            ("bisect_default", "bisect", {"threePtMode": False, "hideCentre": False}),
            ("bisect_3pt", "bisect", {"threePtMode": True, "hideCentre": False}),
            ("bisect_blind", "bisect", {"threePtMode": False, "hideCentre": True}),
            ("bisect_parallel", "bisect", {"threePtMode": False, "chordA": 145, "chordB": 35, "chordC": 215, "chordD": 325}),
            ("centre_default", "centre", {}),
            ("centre_close_ca", "centre", {"aDeg": 215, "bDeg": 325, "cDeg": 195}),
            ("semi_default", "semi", {}),
            ("semi_close_a", "semi", {"diamDeg": 0, "cDeg": 168}),
            ("semi_vert", "semi", {"diamDeg": 90, "cDeg": 180}),
            ("same_default", "same", {}),
            ("same_close_cd", "same", {"aDeg": 215, "bDeg": 325, "cDeg": 95, "dDeg": 75}),
            ("opp_default", "opp", {"trapOABC": False}),
            ("opp_oabc", "opp", {"trapOABC": True}),
            ("ext_default", "ext", {}),
            ("ext_user_repro", "ext", {"aDeg": 213, "bDeg": 325, "cDeg": 45, "dDeg": 67}),
            ("ext_bottom_e", "ext", {"aDeg": 45, "bDeg": 135, "cDeg": 250, "dDeg": 330}),
            ("concyclic_default", "concyclic", {}),
            ("concyclic_far_top", "concyclic", {"dx": 0.0, "dy": 7.5}),
            ("rad_default", "rad", {}),
            ("rad_q3", "rad", {"pDeg": 220}),
            ("kite_default", "kite", {}),
            ("kite_close", "kite", {"kx": 5.8, "ky": 0.2}),
            ("kite_left", "kite", {"kx": -7.5, "ky": 2.0}),
            ("kite_top", "kite", {"kx": 0.0, "ky": 8.0}),
            ("kite_bottom", "kite", {"kx": 0.0, "ky": -8.0}),
            ("alt_default", "alt", {"limitT": 1, "side": "right"}),
            ("alt_low_q", "alt", {"limitT": 1, "side": "right", "qDeg": 295, "rDeg": 130}),
            ("alt_limit_035", "alt", {"limitT": 0.35, "side": "right"}),
            ("alt_limit_092", "alt", {"limitT": 0.92, "side": "right"}),
            ("alt_p0_user_repro", "alt", {"pDeg": 0, "qDeg": 255, "rDeg": 115, "side": "right", "limitT": 1}),
            ("alt_p90_top", "alt", {"pDeg": 90, "qDeg": 210, "rDeg": 325, "side": "right", "limitT": 1}),
            ("alt_p180_left", "alt", {"pDeg": 180, "qDeg": 38, "rDeg": 310, "side": "right", "limitT": 1}),
            ("alt_p0_limit_035", "alt", {"pDeg": 0, "qDeg": 255, "rDeg": 115, "side": "right", "limitT": 0.35}),
        ]
        mobile_cases = [
            ("perp_default", "perp", {}),
            ("equal_default", "equal", {}),
            ("bisect_default", "bisect", {"threePtMode": False, "hideCentre": False}),
            ("bisect_3pt", "bisect", {"threePtMode": True, "hideCentre": False}),
            ("centre_default", "centre", {}),
            ("semi_default", "semi", {}),
            ("same_default", "same", {}),
            ("same_close_cd", "same", {"aDeg": 215, "bDeg": 325, "cDeg": 95, "dDeg": 75}),
            ("opp_default", "opp", {"trapOABC": False}),
            ("opp_oabc", "opp", {"trapOABC": True}),
            ("ext_default", "ext", {}),
            ("ext_close_cd", "ext", {"aDeg": 215, "bDeg": 325, "cDeg": 45, "dDeg": 65}),
            ("concyclic_default", "concyclic", {}),
            ("rad_default", "rad", {}),
            ("kite_default", "kite", {}),
            ("kite_close", "kite", {"kx": 5.8, "ky": 0.2}),
            ("alt_default", "alt", {"limitT": 1, "side": "right"}),
            ("alt_limit_035", "alt", {"limitT": 0.35, "side": "right"}),
            ("alt_p0", "alt", {"pDeg": 0, "qDeg": 255, "rDeg": 115, "side": "right", "limitT": 1}),
        ]
        landscape_cases = [(f"{s}_default", s, {}) for s in sub_to_st.keys()]
        shot_map = {
            ("desktop", "ext_user_repro"): "desktop_ext_user_repro.png",
            ("mobile", "perp_default"): "mobile_perp_default.png",
            ("mobile", "opp_oabc"): "mobile_oabc_default.png",
            ("landscape", "kite_default"): "landscape_kite_default.png",
            ("landscape", "alt_default"): "landscape_alt_default.png",
            ("desktop", "kite_top"): "desktop_kite_top.png",
            ("desktop", "kite_left"): "desktop_kite_left.png",
            ("desktop", "alt_limit_092"): "desktop_alt_limit_092.png",
            ("desktop", "alt_p0_user_repro"): "desktop_alt_p0_draggable.png",
            ("desktop", "alt_p90_top"): "desktop_alt_p90_top.png",
            ("desktop", "equal_diam"): "desktop_equal_diameter.png",
            ("desktop", "perp_vert"): "desktop_perp_vert.png",
        }

        def check_ov(a, b):
            ox = min(a["right"], b["right"]) - max(a["left"], b["left"])
            oy = min(a["bottom"], b["bottom"]) - max(a["top"], b["top"])
            return ox * oy if (ox > 0 and oy > 0) else 0.0

        for vp_name, vp_sz, cases in [
            ("desktop", {"width": 1440, "height": 900}, desktop_cases),
            ("mobile", {"width": 390, "height": 844}, mobile_cases),
            ("landscape", {"width": 844, "height": 390}, landscape_cases),
        ]:
            octx = browser.new_context(viewport=vp_sz, device_scale_factor=2)
            octx.add_init_script(overlap_hook)
            opage = octx.new_page()
            opage.goto(f"{base_url}/?theme=light", wait_until="domcontentloaded")
            opage.wait_for_function("() => window.__ready === true", timeout=15000)
            opage.wait_for_timeout(150)

            for cname, sub, patch in cases:
                opage.evaluate(
                    """([st, s, pa]) => {
                        window.__sim.goTo(st, s);
                        window.__sim.reset();
                        if (pa && Object.keys(pa).length) window.__film.setState(pa);
                    }""",
                    [sub_to_st[sub], sub, patch],
                )
                opage.wait_for_timeout(35)
                info = opage.evaluate("""() => {
                    const cv = document.getElementById('main-canvas');
                    const cr = cv.getBoundingClientRect();
                    const labels = window.__canvasLabels || [];
                    const handles = (window.__sim.getMetrics().handles) || [];
                    const sels = ['#stage-tele', '.hud', '#stage-zoom', '#reason-bar', '.stage-scale'];
                    const overlays = [];
                    for (const sel of sels) {
                        const el = document.querySelector(sel);
                        if (!el) continue;
                        const st = getComputedStyle(el);
                        if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) continue;
                        const r = el.getBoundingClientRect();
                        if (r.width <= 0 || r.height <= 0) continue;
                        overlays.push({ sel, left: r.left - cr.left, top: r.top - cr.top, right: r.right - cr.left, bottom: r.bottom - cr.top });
                    }
                    return { cw: cr.width, ch: cr.height, labels, handles, overlays };
                }""")
                labels = info["labels"]
                handles = info["handles"]
                overlays = info["overlays"]
                cw, ch = info["cw"], info["ch"]

                for i in range(len(labels)):
                    for j in range(i + 1, len(labels)):
                        area = check_ov(labels[i], labels[j])
                        if area > 8:
                            errors.append(f"{browser_name}/overlap[{vp_name}/{cname}]: label '{labels[i]['text']}' vs '{labels[j]['text']}' (area={area:.1f})")
                for lb in labels:
                    if lb["w"] > 120 and lb["y"] < 100:
                        pass
                    else:
                        for h in handles:
                            hb = {"left": h["x"] - 10, "right": h["x"] + 10, "top": h["y"] - 10, "bottom": h["y"] + 10}
                            area = check_ov(lb, hb)
                            if area > 12:
                                errors.append(f"{browser_name}/overlap[{vp_name}/{cname}]: '{lb['text']}' vs handle:{h['id']} (area={area:.1f})")
                    for ovl in overlays:
                        area = check_ov(lb, ovl)
                        if area > 10:
                            errors.append(f"{browser_name}/overlap[{vp_name}/{cname}]: '{lb['text']}' vs {ovl['sel']} (area={area:.1f})")
                    if lb["left"] < 2 or lb["right"] > cw - 2 or lb["top"] < 2 or lb["bottom"] > ch - 2:
                        errors.append(f"{browser_name}/clip[{vp_name}/{cname}]: '{lb['text']}' out of canvas bounds")

                if shots_dir and browser_name == "chromium" and (vp_name, cname) in shot_map:
                    opage.locator("#canvas-shell").screenshot(path=str(shots_dir / shot_map[(vp_name, cname)]))

            octx.close()

        def is_webkit_blob_media_cancel(url: str) -> bool:
            return browser_name == "webkit" and (url or "").startswith("blob:")

        # 7. Guided Tour, Audio-Master Manifest, Tour Caption Zero-Overlap & Voice Review Page
        tctx = browser.new_context(viewport={"width": 1440, "height": 900}, color_scheme="dark")
        tctx.add_init_script(overlap_hook)
        tpage = tctx.new_page()
        t_console_errs: list[str] = []
        t_page_errs: list[str] = []
        t_failed_reqs: list[str] = []
        tpage.on(
            "console",
            lambda m: t_console_errs.append(m.text)
            if m.type == "error"
            and not (is_webkit_blob_media_cancel((m.location or {}).get("url", "")) and "Failed to load resource" in m.text)
            else None,
        )
        tpage.on("pageerror", lambda e: t_page_errs.append(str(e)))
        tpage.on(
            "requestfailed",
            lambda r: t_failed_reqs.append(f"{r.url} ({r.failure})")
            if not is_webkit_blob_media_cancel(r.url)
            else None,
        )
        tpage.goto(f"{base_url}/", wait_until="domcontentloaded")
        tpage.wait_for_function("() => window.__ready === true", timeout=15000)
        tpage.wait_for_function("() => window.__sim.getAudioState().manifestLoaded === true", timeout=10000)

        a_init = tpage.evaluate("() => window.__sim.getAudioState()")
        if not a_init["manifestLoaded"] or a_init["trackCount"] != 8:
            errors.append(f"{browser_name}/tour: audio manifest invalid {a_init}")

        # Start guided tour via #btn-tour
        tpage.click("#btn-tour")
        tpage.wait_for_timeout(450)
        ts0 = tpage.evaluate("""() => ({
            st: window.__sim.getState(),
            cap: document.getElementById('ui-tour-caption')?.textContent || '',
            capDisp: getComputedStyle(document.getElementById('ui-tour-caption')).display,
            bodyTour: document.body.dataset.tour,
            mascot: window.__sim.getTutorState()?.mascot || '',
        })""")
        if not ts0["st"]["tourActive"] or ts0["bodyTour"] != "1" or ts0["capDisp"] == "none" or not ts0["cap"].strip():
            errors.append(f"{browser_name}/tour: failed to activate tour caption {ts0}")
        if shots_dir and browser_name == "chromium":
            tpage.screenshot(path=str(shots_dir / "desktop_tour_s1_dark.png"))

        # Test #btn-voice toggle & #btn-speed rate sync
        tpage.click("#btn-voice")
        if tpage.evaluate("() => window.__sim.getState().voiceEnabled"):
            errors.append(f"{browser_name}/tour: #btn-voice did not mute")
        tpage.click("#btn-voice")
        if not tpage.evaluate("() => window.__sim.getState().voiceEnabled"):
            errors.append(f"{browser_name}/tour: #btn-voice did not unmute")
        tpage.click("#btn-speed")
        if abs(tpage.evaluate("() => window.__sim.getAudioState().playbackRate") - 1.5) > 1e-4:
            errors.append(f"{browser_name}/tour: #btn-speed did not sync audio playbackRate")
        tpage.evaluate("() => window.__sim.pauseTour()")

        # Mid-tour bilingual switch preserves beat & swaps caption
        zh_cap = tpage.evaluate("() => document.getElementById('ui-tour-caption')?.textContent || ''")
        tpage.click("#btn-lang")
        tpage.wait_for_timeout(80)
        en_cap = tpage.evaluate("() => document.getElementById('ui-tour-caption')?.textContent || ''")
        if zh_cap == en_cap or "Station 1" not in en_cap:
            errors.append(f"{browser_name}/tour: mid-tour EN switch failed zh={zh_cap!r} en={en_cap!r}")
        tpage.click("#btn-lang")
        tpage.wait_for_timeout(80)

        # Light theme S4 alt-seg limit beat screenshot
        tpage.evaluate("""() => {
            window.__sim.setTheme('light');
            const total = window.__sim.getState().tourTotalMs;
            window.__sim.seekTourMs(total * 0.85, false);
        }""")
        tpage.wait_for_timeout(120)
        if shots_dir and browser_name == "chromium":
            tpage.screenshot(path=str(shots_dir / "desktop_tour_s4_light.png"))

        # Non-looping completion state & completion action bar at end of tour
        tpage.evaluate("""() => {
            const total = window.__sim.getState().tourTotalMs;
            window.__sim.seekTourMs(total - 10, false);
        }""")
        tpage.wait_for_timeout(80)
        end_st = tpage.evaluate("() => ({ s: window.__sim.getState(), d: window.__sim.getTourDirectorState(), hid: document.getElementById('tour-complete-bar')?.hidden })")
        if not end_st["s"]["tourCompleted"] or end_st["hid"] or not end_st["d"]["completeBarVisible"]:
            errors.append(f"{browser_name}/tour: expected completion bar visible at end, got {end_st}")
        if shots_dir and browser_name == "chromium":
            tpage.screenshot(path=str(shots_dir / "desktop_tour_complete_bar.png"))
        tpage.click("#btn-tc-close")
        tpage.wait_for_timeout(50)
        if not tpage.evaluate("() => document.getElementById('tour-complete-bar')?.hidden"):
            errors.append(f"{browser_name}/tour: #btn-tc-close did not hide completion bar")
        tpage.evaluate("""() => {
            const total = window.__sim.getState().tourTotalMs;
            window.__sim.seekTourMs(total - 10, false);
        }""")
        tpage.wait_for_timeout(50)
        if tpage.evaluate("() => document.getElementById('tour-complete-bar')?.hidden"):
            errors.append(f"{browser_name}/tour: seeking to end did not re-show completion bar")

        # Load exact zh station & cue windows from audio/manifest.json so voice edits never desync E2E seeks
        am = json.loads((REPO_ROOT / "audio" / "manifest.json").read_text(encoding="utf-8"))
        zh_tracks = sorted([t for t in am["tracks"] if t.get("track") == "tour_zh"], key=lambda x: x["sceneIdx"])
        st_start_ms: list[int] = []
        cue_win_ms: dict[str, tuple[int, int]] = {}
        cur_s = 0.0
        for tr in zh_tracks:
            st_start_ms.append(int(round(cur_s * 1000)))
            for cm in tr.get("cuesTiming", []):
                cue_win_ms[cm["cueCode"]] = (
                    int(round((cur_s + float(cm["tStart"])) * 1000)),
                    int(round((cur_s + float(cm["tEnd"])) * 1000)),
                )
            cur_s += float(tr["durationSec"])

        def cue_ms(code: str, frac: float = 0.5) -> int:
            t0, t1 = cue_win_ms[code]
            return int(round(t0 + (t1 - t0) * frac))

        # Tour active director state, KPI pulse, clause swap, bridge pills & morphs
        tpage.evaluate(f"() => {{ window.__sim.setTheme('dark'); window.__sim.seekTourMs({st_start_ms[0] + 500}, false); }}")
        tpage.wait_for_timeout(80)
        ch0 = tpage.evaluate("""() => ({
            dir: window.__sim.getTourDirectorState(),
            hidden: document.getElementById('tour-chapter-pill')?.hidden,
            txt: document.getElementById('tour-chapter-pill')?.textContent || '',
        })""")
        if not ch0["dir"] or not ch0["dir"]["chapterVisible"] or ch0["hidden"] or "1" not in ch0["txt"]:
            errors.append(f"{browser_name}/tour: chapter banner did not show at station start: {ch0}")

        for st_idx in (1, 2, 3):
            st_ms = st_start_ms[st_idx] + 250
            tpage.evaluate(f"() => window.__sim.seekTourMs({st_ms}, false)")
            tpage.wait_for_timeout(60)
            br = tpage.evaluate("""() => ({
                dir: window.__sim.getTourDirectorState(),
                hidden: document.getElementById('tour-chapter-pill')?.hidden,
                txt: document.getElementById('tour-chapter-pill')?.textContent || '',
            })""")
            if not br["dir"]["stationBridge"]["active"] or br["hidden"] or "→" not in br["txt"]:
                errors.append(f"{browser_name}/tour-bridge[s{st_idx}]: expected active bridge & arrow pill, got {br}")
            if st_idx == 1 and shots_dir and browser_name == "chromium":
                tpage.screenshot(path=str(shots_dir / "desktop_s2_bridge_morph.png"))

        # Verify r=5.00 pill present in c0-1 and capture 3-4-5 flash shots (dark + light)
        c01_r_ms = cue_ms("c0-1", 0.78)
        tpage.evaluate(f"() => {{ window.__sim.setTheme('dark'); window.__sim.seekTourMs({c01_r_ms}, false); }}")
        tpage.wait_for_timeout(80)
        r_lbls_dark = tpage.evaluate("() => (window.__canvasLabels || []).map(l => l.text)")
        if not any("r=5.00" in tx for tx in r_lbls_dark):
            errors.append(f"{browser_name}/tour-perp-r: missing r=5.00 pill in c0-1 labels={r_lbls_dark}")
        if shots_dir and browser_name == "chromium":
            tpage.screenshot(path=str(shots_dir / "desktop_c0_1_345_dark.png"))
        tpage.evaluate(f"() => {{ window.__sim.setTheme('light'); window.__sim.seekTourMs({c01_r_ms}, false); }}")
        tpage.wait_for_timeout(80)
        if shots_dir and browser_name == "chromium":
            tpage.screenshot(path=str(shots_dir / "desktop_c0_1_345_light.png"))
        tpage.evaluate("() => window.__sim.setTheme('dark')")

        if shots_dir and browser_name == "chromium":
            for ms, fname in [
                (cue_ms("c0-3", 0.70), "desktop_c0_3_congruent_tri.png"),
                (cue_ms("c1-3", 0.44), "desktop_c1_3_semi_flash.png"),
                (cue_ms("c2-3", 0.76), "desktop_c2_3_ext_bridge.png"),
                (cue_ms("c3-2", 0.38), "desktop_c3_2_kite_tri.png"),
            ]:
                tpage.evaluate(f"() => window.__sim.seekTourMs({ms}, false)")
                tpage.wait_for_timeout(70)
                tpage.screenshot(path=str(shots_dir / fname))

        tpage.evaluate(f"() => window.__sim.seekTourMs({st_start_ms[0] + 5000}, false)")
        tpage.wait_for_timeout(60)
        ch1 = tpage.evaluate("() => ({ dir: window.__sim.getTourDirectorState(), hidden: document.getElementById('tour-chapter-pill')?.hidden })")
        if ch1["dir"]["chapterVisible"] or not ch1["hidden"]:
            errors.append(f"{browser_name}/tour: chapter banner did not hide after intro: {ch1}")

        # Clause transition check within c1-2
        tpage.evaluate(f"() => window.__sim.seekTourMs({cue_ms('c1-2', 0.10)}, false)")
        tpage.wait_for_timeout(50)
        c12_a = tpage.evaluate("() => ({ cap: document.getElementById('ui-tour-caption')?.textContent || '', dir: window.__sim.getTourDirectorState(), pulseN: document.querySelectorAll('#metric-grid .metric-box.tour-pulse').length })")
        tpage.evaluate(f"() => window.__sim.seekTourMs({cue_ms('c1-2', 0.84)}, false)")
        tpage.wait_for_timeout(50)
        c12_b = tpage.evaluate("() => ({ cap: document.getElementById('ui-tour-caption')?.textContent || '', dir: window.__sim.getTourDirectorState(), pulseN: document.querySelectorAll('#metric-grid .metric-box.tour-pulse').length })")
        if c12_a["cap"] == c12_b["cap"] or c12_a["dir"]["clauseIndex"] == c12_b["dir"]["clauseIndex"]:
            errors.append(f"{browser_name}/tour: clause did not advance inside c1-2: a={c12_a} b={c12_b}")
        if c12_b["pulseN"] < 1:
            errors.append(f"{browser_name}/tour: expected KPI .tour-pulse active in c1-2: {c12_b}")

        # Verify reduced-motion renders dynamic tour frames cleanly with zero errors
        rm_ctx = browser.new_context(viewport={"width": 1280, "height": 800}, reduced_motion="reduce", color_scheme="dark")
        rm_page = rm_ctx.new_page()
        rm_errs: list[str] = []
        rm_page.on("pageerror", lambda e: rm_errs.append(str(e)))
        rm_page.goto(f"{base_url}/", wait_until="domcontentloaded")
        rm_page.wait_for_function("() => window.__ready === true", timeout=15000)
        rm_page.wait_for_function("() => window.__sim.getAudioState().manifestLoaded === true", timeout=10000)
        rm_page.evaluate(f"() => {{ window.__sim.seekTourMs({cue_ms('c2-4', 0.64)}, false); window.__sim.stepTutorMotion(0.7); }}")
        rm_page.wait_for_timeout(40)
        rm_page.evaluate(f"() => window.__sim.seekTourMs({cue_ms('c3-4', 0.45)}, false)")
        rm_page.wait_for_timeout(80)
        if rm_errs or not rm_page.evaluate("() => window.__sim.getTourDirectorState()?.activeEffects?.length > 0"):
            errors.append(f"{browser_name}/tour: reduced-motion failed errs={rm_errs}")
        rm_ctx.close()

        t_audio_err = tpage.evaluate("() => window.__sim.getAudioState().lastError")
        if t_audio_err is not None:
            errors.append(f"{browser_name}/tour: audio lastError={t_audio_err!r}")
        if t_console_errs or t_page_errs or t_failed_reqs:
            errors.append(f"{browser_name}/tour: runtime errors c={t_console_errs} p={t_page_errs} r={t_failed_reqs}")
        tctx.close()

        # Tour active zero-overlap check across 8 dynamic keyframes on Desktop, Mobile & Landscape
        tour_sample_ms = [
            ("c0-1", cue_ms("c0-1", 0.80)),
            ("c0-2", cue_ms("c0-2", 0.55)),
            ("c0-5", cue_ms("c0-5", 0.85)),
            ("c1-2", cue_ms("c1-2", 0.55)),
            ("c1-4", cue_ms("c1-4", 0.60)),
            ("c2-2", cue_ms("c2-2", 0.50)),
            ("c2-4", cue_ms("c2-4", 0.64)),
            ("c3-3", cue_ms("c3-3", 0.55)),
            ("c3-4", cue_ms("c3-4", 0.45)),
        ]
        tour_shot_map = {
            ("desktop", "c0-1"): "desktop_tour_c0_1_build.png",
            ("desktop", "c1-2"): "desktop_tour_c1_2_reflex.png",
            ("desktop", "c2-2"): "desktop_tour_c2_2_oabc.png",
            ("desktop", "c2-4"): "desktop_tour_c2_4_snap.png",
            ("desktop", "c3-4"): "desktop_tour_c3_4_jump.png",
            ("mobile", "c2-2"): "mobile_tour_s3.png",
            ("mobile", "c1-2"): "mobile_tour_c1_2.png",
            ("mobile", "c3-4"): "mobile_tour_c3_4.png",
        }
        for vp_name, vp_sz in [
            ("desktop", {"width": 1440, "height": 900}),
            ("mobile", {"width": 390, "height": 844}),
            ("landscape", {"width": 844, "height": 390}),
        ]:
            ov_ctx = browser.new_context(viewport=vp_sz, device_scale_factor=2 if vp_sz["width"] == 390 else 1)
            ov_ctx.add_init_script(overlap_hook)
            ov_page = ov_ctx.new_page()
            ov_page.goto(f"{base_url}/", wait_until="domcontentloaded")
            ov_page.wait_for_function("() => window.__ready === true", timeout=15000)
            ov_page.wait_for_function("() => window.__sim.getAudioState().manifestLoaded === true", timeout=10000)
            for bcode, ms in tour_sample_ms:
                ov_page.evaluate(f"() => window.__sim.seekTourMs({ms}, false)")
                ov_page.wait_for_timeout(60)
                tinfo = ov_page.evaluate("""() => {
                    const cv = document.getElementById('main-canvas');
                    const cr = cv.getBoundingClientRect();
                    const labels = window.__canvasLabels || [];
                    const handles = (window.__sim.getMetrics().handles) || [];
                    const sels = ['#stage-tele', '.hud', '#tour-chapter-pill', '#stage-zoom', '#reason-bar', '.stage-scale'];
                    const overlays = [];
                    for (const sel of sels) {
                        const el = document.querySelector(sel);
                        if (!el) continue;
                        const st = getComputedStyle(el);
                        if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) continue;
                        const r = el.getBoundingClientRect();
                        if (r.width <= 0 || r.height <= 0) continue;
                        overlays.push({ sel, left: r.left - cr.left, top: r.top - cr.top, right: r.right - cr.left, bottom: r.bottom - cr.top });
                    }
                    const dir = window.__sim.getTourDirectorState();
                    return { cw: cr.width, ch: cr.height, labels, handles, overlays, dir };
                }""")
                if not tinfo["dir"] or not tinfo["dir"]["activeEffects"]:
                    errors.append(f"{browser_name}/tour-director[{vp_name}/{bcode}]: no active effects {tinfo['dir']}")
                for lb in tinfo["labels"]:
                    for ovl in tinfo["overlays"]:
                        area = check_ov(lb, ovl)
                        if area > 10:
                            errors.append(f"{browser_name}/tour-overlap[{vp_name}/{bcode}]: '{lb['text']}' vs {ovl['sel']} (area={area:.1f})")
                reason_ovl = next((o for o in tinfo["overlays"] if o["sel"] == "#reason-bar"), None)
                if reason_ovl:
                    for h in tinfo["handles"]:
                        if h["y"] + 8 > reason_ovl["top"]:
                            errors.append(f"{browser_name}/tour-handle-occluded[{vp_name}/{bcode}]: handle:{h['id']} y={h['y']:.1f} dips into #reason-bar top={reason_ovl['top']:.1f}")
                if shots_dir and browser_name == "chromium" and (vp_name, bcode) in tour_shot_map:
                    ov_page.screenshot(path=str(shots_dir / tour_shot_map[(vp_name, bcode)]))
            ov_ctx.close()

        # Verify standalone voice-review.html
        vr_ctx = browser.new_context(viewport={"width": 1360, "height": 900}, color_scheme="dark")
        vr_page = vr_ctx.new_page()
        vr_c: list[str] = []
        vr_p: list[str] = []
        vr_r: list[str] = []
        vr_page.on("console", lambda m: vr_c.append(m.text) if m.type == "error" else None)
        vr_page.on("pageerror", lambda e: vr_p.append(str(e)))
        vr_page.on("requestfailed", lambda r: vr_r.append(f"{r.url} ({r.failure})"))
        vr_page.goto(f"{base_url}/voice-review.html", wait_until="domcontentloaded")
        vr_page.wait_for_timeout(200)
        vr_res = vr_page.evaluate("""() => ({
            audioCount: document.querySelectorAll('audio').length,
            jumpCount: document.querySelectorAll('.cue-jump').length,
            cbCount: document.querySelectorAll('.approve-cb').length,
            leak: /github\\.com|github\\.io|Tai-sura|UniplusMathsmap|DSEMaths-3D-Trigonometry|MathVow|SM16|豆包/i.test(document.documentElement.outerHTML),
        })""")
        if vr_res["audioCount"] != 8 or vr_res["cbCount"] != 8 or vr_res["jumpCount"] != 34 or vr_res["leak"]:
            errors.append(f"{browser_name}/voice-review: invalid page state {vr_res}")
        if vr_c or vr_p or vr_r:
            errors.append(f"{browser_name}/voice-review: errors c={vr_c} p={vr_p} r={vr_r}")
        if shots_dir and browser_name == "chromium":
            vr_page.screenshot(path=str(shots_dir / "desktop_voice_review.png"))
        vr_ctx.close()

        # 8. Interactive Uni+ Bird (Darwin Mascot) E2E Suite
        bctx = browser.new_context(viewport={"width": 1440, "height": 900}, color_scheme="dark")
        bctx.add_init_script(overlap_hook)
        bpage = bctx.new_page()
        b_errs: list[str] = []
        bpage.on("pageerror", lambda e: b_errs.append(str(e)))
        bpage.on(
            "console",
            lambda m: b_errs.append(m.text)
            if m.type == "error"
            and not (is_webkit_blob_media_cancel((m.location or {}).get("url", "")) and "Failed to load resource" in m.text)
            else None,
        )
        bpage.goto(f"{base_url}/", wait_until="domcontentloaded")
        bpage.wait_for_function("() => window.__ready === true", timeout=15000)
        bpage.wait_for_function("() => window.__sim.getAudioState().manifestLoaded === true", timeout=10000)
        bpage.evaluate("() => window.__sim.stepTutorMotion(0.7)")

        # 8a. Desktop Lab zero occlusion & pure __canvasLabels
        b0 = bpage.evaluate("""() => ({
            ts: window.__sim.getTutorState(),
            occ: window.__sim.getTutorOcclusion(),
            labels: (window.__canvasLabels || []).map(l => l.text),
            cvRect: document.getElementById('main-canvas').getBoundingClientRect().toJSON(),
        })""")
        if not b0["ts"]["enabled"] or b0["ts"]["mode"] != "auto" or b0["occ"]["totalArea"] > 0:
            errors.append(f"{browser_name}/tutor-lab: invalid init/occlusion {b0['ts']} occ={b0['occ']}")
        if any(("小老師" in tx or "達爾文" in tx or "自動站位" in tx or "Tutor" in tx) for tx in b0["labels"]):
            errors.append(f"{browser_name}/tutor-lab: tutor text leaked into __canvasLabels: {b0['labels']}")

        # 8b. Real canvas pointer drag -> pinned + #tutor-unpin-chip visible -> click restores auto
        hb = b0["ts"]["hitBox"]
        cr = b0["cvRect"]
        sx = cr["left"] + hb["x"] + hb["w"] / 2
        sy = cr["top"] + hb["y"] + hb["h"] / 2
        bpage.mouse.move(sx, sy)
        bpage.mouse.down()
        bpage.mouse.move(sx + 160, sy - 90, steps=8)
        bpage.mouse.up()
        bpage.wait_for_timeout(120)
        bpage.evaluate("() => window.__sim.stepTutorMotion(0.35)")
        bp = bpage.evaluate("() => window.__sim.getTutorState()")
        if bp["mode"] != "pinned" or not bp["unpinVisible"]:
            errors.append(f"{browser_name}/tutor-drag: expected pinned+unpinVisible, got {bp}")
        if shots_dir and browser_name == "chromium":
            bpage.screenshot(path=str(shots_dir / "desktop_tutor_pinned.png"))

        bpage.click("#tutor-unpin-chip")
        bpage.wait_for_timeout(80)
        bpage.evaluate("() => window.__sim.stepTutorMotion(0.7)")
        bu = bpage.evaluate("() => window.__sim.getTutorState()")
        if bu["mode"] != "auto" or bu["unpinVisible"]:
            errors.append(f"{browser_name}/tutor-unpin: click #tutor-unpin-chip failed {bu}")

        # 8c. Drag again to pin -> real double-tap restores auto
        hb2 = bu["hitBox"]
        sx2 = cr["left"] + hb2["x"] + hb2["w"] / 2
        sy2 = cr["top"] + hb2["y"] + hb2["h"] / 2
        bpage.mouse.move(sx2, sy2)
        bpage.mouse.down()
        bpage.mouse.move(sx2 + 120, sy2 - 70, steps=6)
        bpage.mouse.up()
        bpage.wait_for_timeout(100)
        bpage.evaluate("() => window.__sim.stepTutorMotion(0.35)")
        b_pin2 = bpage.evaluate("() => window.__sim.getTutorState()")
        hb3 = b_pin2["hitBox"]
        dt_x = cr["left"] + hb3["x"] + hb3["w"] / 2
        dt_y = cr["top"] + hb3["y"] + hb3["h"] / 2
        bpage.mouse.dblclick(dt_x, dt_y)
        bpage.wait_for_timeout(80)
        bpage.evaluate("() => window.__sim.stepTutorMotion(0.7)")
        b_dt = bpage.evaluate("() => window.__sim.getTutorState()")
        if b_dt["mode"] != "auto":
            errors.append(f"{browser_name}/tutor-dbltap: double-tap did not restore auto {b_dt}")

        # 8d. Keyboard H cycles bubble 0->1->2->0, Escape closes, Teacher Mode caps at 1
        bpage.keyboard.press("h")
        bpage.wait_for_timeout(80)
        b_h1 = bpage.evaluate("""() => ({
            ts: window.__sim.getTutorState(),
            bub: document.getElementById('tutor-bubble').getBoundingClientRect().toJSON(),
            tele: document.getElementById('stage-tele').getBoundingClientRect().toJSON(),
            cv: document.getElementById('main-canvas').getBoundingClientRect().toJSON(),
        })""")
        if b_h1["ts"]["bubbleLevel"] != 1 or b_h1["ts"]["bubbleHidden"]:
            errors.append(f"{browser_name}/tutor-key: H did not open bubble level 1 {b_h1['ts']}")
        if (
            b_h1["bub"]["left"] < b_h1["cv"]["left"] + 4
            or b_h1["bub"]["right"] > b_h1["cv"]["right"] - 4
            or b_h1["bub"]["top"] < b_h1["cv"]["top"] + 4
            or b_h1["bub"]["bottom"] > b_h1["cv"]["bottom"] - 4
        ):
            errors.append(f"{browser_name}/tutor-bubble-bounds: bubble outside canvas {b_h1['bub']} vs {b_h1['cv']}")
        if check_ov(
            {"left": b_h1["bub"]["left"], "top": b_h1["bub"]["top"], "right": b_h1["bub"]["right"], "bottom": b_h1["bub"]["bottom"]},
            {"left": b_h1["tele"]["left"], "top": b_h1["tele"]["top"], "right": b_h1["tele"]["right"], "bottom": b_h1["tele"]["bottom"]},
        ) > 4:
            errors.append(f"{browser_name}/tutor-bubble-tele: bubble overlaps #stage-tele {b_h1['bub']} vs {b_h1['tele']}")
        if shots_dir and browser_name == "chromium":
            bpage.screenshot(path=str(shots_dir / "desktop_tutor_bubble.png"))

        bpage.keyboard.press("h")
        bpage.wait_for_timeout(60)
        if bpage.evaluate("() => window.__sim.getTutorState().bubbleLevel") != 2:
            errors.append(f"{browser_name}/tutor-key: second H did not advance to level 2")
        bpage.keyboard.press("Escape")
        bpage.wait_for_timeout(60)
        esc_st = bpage.evaluate("() => ({ t: window.__sim.getTutorState(), s: window.__sim.getState() })")
        if esc_st["t"]["bubbleLevel"] != 0 or esc_st["s"]["theatre"] or esc_st["s"]["station"] != 1:
            errors.append(f"{browser_name}/tutor-esc: Escape should close bubble only {esc_st}")

        bpage.evaluate("() => window.__sim.setTeacherMode(true)")
        bpage.keyboard.press("h")
        bpage.wait_for_timeout(60)
        tm_title = bpage.evaluate("() => document.getElementById('tb-title')?.textContent || ''")
        bpage.keyboard.press("h")
        bpage.wait_for_timeout(60)
        tm_lvl = bpage.evaluate("() => window.__sim.getTutorState().bubbleLevel")
        if "教師提問卡" not in tm_title or tm_lvl != 0:
            errors.append(f"{browser_name}/tutor-teacher: expected 1-level teacher prompt, title={tm_title!r} lvl={tm_lvl}")
        bpage.evaluate("() => window.__sim.setTeacherMode(false)")

        # 8e. Options toggle #btn-tutor-toggle & ?tutor=0 deep link
        bpage.click("#btn-options")
        bpage.wait_for_selector("#options-popover:not([hidden])", timeout=3000)
        bpage.click("#btn-tutor-toggle")
        bpage.wait_for_timeout(60)
        if bpage.evaluate("() => window.__sim.getState().tutorEnabled"):
            errors.append(f"{browser_name}/tutor-toggle: failed to disable tutor")
        bpage.click("#btn-tutor-toggle")
        bpage.wait_for_timeout(60)
        if not bpage.evaluate("() => window.__sim.getState().tutorEnabled"):
            errors.append(f"{browser_name}/tutor-toggle: failed to re-enable tutor")
        bpage.click("#btn-options")

        # 8f. Active Tour drag keeps tour running + station switch auto-restores + moods c2-2/c2-4
        bpage.click("#btn-tour")
        bpage.evaluate("() => window.__sim.stepTutorMotion(0.7)")
        bt_init = bpage.evaluate("() => ({ ts: window.__sim.getTutorState(), cv: document.getElementById('main-canvas').getBoundingClientRect().toJSON() })")
        thb = bt_init["ts"]["hitBox"]
        tcr = bt_init["cv"]
        tsx = tcr["left"] + thb["x"] + thb["w"] / 2
        tsy = tcr["top"] + thb["y"] + thb["h"] / 2
        bpage.mouse.move(tsx, tsy)
        bpage.mouse.down()
        bpage.mouse.move(tsx + 140, tsy - 60, steps=6)
        bpage.mouse.up()
        bpage.wait_for_timeout(80)
        bt_drag = bpage.evaluate("() => ({ st: window.__sim.getState(), ts: window.__sim.getTutorState() })")
        if not bt_drag["st"]["tourActive"] or bt_drag["st"]["tourPaused"] or bt_drag["ts"]["mode"] != "pinned":
            errors.append(f"{browser_name}/tutor-tour-drag: dragging bird paused tour or failed pin {bt_drag}")

        bpage.evaluate(f"() => {{ window.__sim.seekTourMs({cue_ms('c2-2', 0.50)}, false); window.__sim.stepTutorMotion(0.7); }}")
        bt_22 = bpage.evaluate("() => ({ ts: window.__sim.getTutorState(), occ: window.__sim.getTutorOcclusion() })")
        if bt_22["ts"]["mode"] != "auto" or bt_22["ts"]["mascot"] != "darwin_warn" or not bt_22["ts"]["trap"] or bt_22["occ"]["totalArea"] > 0:
            errors.append(f"{browser_name}/tutor-tour-c2-2: invalid state/occlusion {bt_22}")
        if shots_dir and browser_name == "chromium":
            bpage.screenshot(path=str(shots_dir / "desktop_tour_bird_c2_2.png"))

        bpage.evaluate(f"() => {{ window.__sim.seekTourMs({cue_ms('c2-4', 0.64)}, false); window.__sim.stepTutorMotion(0.7); }}")
        bt_24 = bpage.evaluate("() => window.__sim.getTutorState()")
        if bt_24["mascot"] != "darwin_victory":
            errors.append(f"{browser_name}/tutor-tour-c2-4: expected darwin_victory, got {bt_24}")
        if shots_dir and browser_name == "chromium":
            bpage.screenshot(path=str(shots_dir / "desktop_tour_bird_c2_4.png"))

        b_audio_err = bpage.evaluate("() => window.__sim.getAudioState().lastError")
        if b_audio_err is not None:
            errors.append(f"{browser_name}/tutor-runtime: audio lastError={b_audio_err!r}")
        if b_errs:
            errors.append(f"{browser_name}/tutor-runtime: {b_errs}")
        bctx.close()

        # 8g. ?tutor=0 deep link verification
        qctx = browser.new_context(viewport={"width": 1280, "height": 800})
        qpage = qctx.new_page()
        qpage.goto(f"{base_url}/?tutor=0", wait_until="domcontentloaded")
        qpage.wait_for_function("() => window.__ready === true", timeout=15000)
        q_ts = qpage.evaluate("() => ({ en: window.__sim.getState().tutorEnabled, hid: document.getElementById('tutor-bubble').hidden })")
        if q_ts["en"] or not q_ts["hid"]:
            errors.append(f"{browser_name}/tutor-deeplink: ?tutor=0 failed {q_ts}")
        qctx.close()

        # 8h. Mobile 390x844 Lab + Tour c3-4 WA safe zone & zero label occlusion
        mctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        mctx.add_init_script(overlap_hook)
        mpage = mctx.new_page()
        mpage.goto(f"{base_url}/", wait_until="domcontentloaded")
        mpage.wait_for_function("() => window.__ready === true", timeout=15000)
        mpage.wait_for_function("() => window.__sim.getAudioState().manifestLoaded === true", timeout=10000)
        mpage.evaluate("() => window.__sim.stepTutorMotion(0.7)")
        mlab = mpage.evaluate("() => ({ ts: window.__sim.getTutorState(), occ: window.__sim.getTutorOcclusion(), cv: document.getElementById('main-canvas').getBoundingClientRect().toJSON() })")
        if mlab["occ"]["labelArea"] > 0 or (mlab["ts"]["x"] > mlab["cv"]["width"] - 82 and mlab["ts"]["y"] > mlab["cv"]["height"] - 86):
            errors.append(f"{browser_name}/tutor-mobile-lab: occlusion or WA zone violation {mlab}")
        if shots_dir and browser_name == "chromium":
            mpage.screenshot(path=str(shots_dir / "mobile_tutor_lab.png"))

        mpage.evaluate(f"() => {{ window.__sim.seekTourMs({cue_ms('c3-4', 0.45)}, false); window.__sim.stepTutorMotion(0.7); }}")
        mtour = mpage.evaluate("() => ({ ts: window.__sim.getTutorState(), occ: window.__sim.getTutorOcclusion(), cv: document.getElementById('main-canvas').getBoundingClientRect().toJSON() })")
        if mtour["occ"]["labelArea"] > 0 or (mtour["ts"]["x"] > mtour["cv"]["width"] - 82 and mtour["ts"]["y"] > mtour["cv"]["height"] - 86):
            errors.append(f"{browser_name}/tutor-mobile-tour: occlusion or WA zone violation {mtour}")
        if shots_dir and browser_name == "chromium":
            mpage.screenshot(path=str(shots_dir / "mobile_tour_bird_c3_4.png"))

        mpage.evaluate(f"() => {{ window.__sim.setTheme('light'); window.__sim.seekTourMs({cue_ms('c0-1', 0.78)}, false); window.__sim.stepTutorMotion(0.7); }}")
        mpage.wait_for_timeout(80)
        m345 = mpage.evaluate("() => (window.__canvasLabels || []).map(l => l.text)")
        if not any("r=5.00" in tx for tx in m345):
            errors.append(f"{browser_name}/tutor-mobile-r: missing r=5.00 pill on mobile c0-1 labels={m345}")
        if shots_dir and browser_name == "chromium":
            mpage.screenshot(path=str(shots_dir / "mobile_c0_1_345_light.png"))
        mctx.close()
    finally:
        browser.close()

    return {"browser": browser_name, "ok": len(errors) == 0, "viewports": checks, "errors": errors}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--shots-dir", default="", help="Optional outside-repo screenshot directory")
    args = parser.parse_args()
    shots_dir = Path(args.shots_dir) if args.shots_dir else None
    if shots_dir:
        shots_dir.mkdir(parents=True, exist_ok=True)

    httpd, port = start_server()
    base_url = f"http://127.0.0.1:{port}"
    results = []
    try:
        with sync_playwright() as p:
            for bname in ("chromium", "webkit"):
                results.append(run_browser_suite(p, bname, base_url, shots_dir))
    finally:
        httpd.shutdown()

    ok = all(r["ok"] for r in results)
    print(json.dumps({"ok": ok, "results": results}, ensure_ascii=False, indent=2))
    if not ok:
        sys.exit(1)


if __name__ == "__main__":
    main()
