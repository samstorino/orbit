"""Writes the Design-canvas project: design/_canvas/project/{canvas.json, *.dc.html}."""
import json
import os
import datetime as dt

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(os.path.dirname(HERE), "_canvas")
PROJ = os.path.join(ROOT, "project")

SWATCH = {
    "a": ["#a8285f", "#e1e7fb", "#3a56c4", "#2a1a2f", "#ffffff"],
    "b": ["#c22f3a", "#1f56a8", "#1b1c20", "#f5f5f7", "#ffffff"],
    "c": ["#4a0f2b", "#c0245b", "#d8e8f6", "#1d64a6", "#f6f1f3"],
}
FONTS = {"a": "SF Pro Rounded (system)", "b": "New York serif + SF Pro (system)", "c": "SF Pro Display, heavy (system)"}


def dc(title, w, h, inner, css):
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<style>
body{{margin:0}}
{css}
</style>
</helmet>
{inner}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
"""


MAIN_CSS = """
.ov{width:1440px;height:640px;box-sizing:border-box;padding:56px 64px;background:#ffffff;color:#1c1b1f;
font-family:-apple-system,BlinkMacSystemFont,system-ui,sans-serif;display:flex;flex-direction:column;gap:28px}
.ov h1{margin:0;font-size:48px;line-height:1.05;font-weight:750;letter-spacing:-.02em}
.ov .lede{margin:0;font-size:18px;line-height:1.5;color:#4d4a52;max-width:80ch}
.ov .cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:32px}
.ov .col{display:flex;flex-direction:column;gap:10px;padding-top:18px;border-top:3px solid #1c1b1f}
.ov h2{margin:0;font-size:30px;font-weight:750;letter-spacing:-.01em}
.ov .col p{margin:0;font-size:17px;line-height:1.45;color:#2c2a30}
.ov .col p.t{color:#4d4a52}
.ov .sw{display:flex;gap:6px;margin-top:6px}
.ov .sw i{width:36px;height:36px;border-radius:10px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}
.ov .f{font-size:14px;color:#5c5961}
.ov .foot{margin:0;font-size:14px;color:#5c5961}
"""


def main_board(vs):
    cols = "".join(f"""<div class="col"><h2>{v.KEY.upper()}. {v.NAME}</h2><p>{v.LINE}</p><p class="t"><b>Tradeoff:</b> {v.TRADEOFF}</p>
<div class="sw">{''.join(f'<i style="background:{c}"></i>' for c in SWATCH[v.KEY])}</div><span class="f">Type: {FONTS[v.KEY]}</span></div>""" for v in vs)
    inner = f"""<div class="ov"><h1>Cycle Tracker: three UI directions</h1>
<p class="lede">Each row below is one direction, with the same seven screens in the same order: home on track, home late, the full status ladder, calendar, daily log, settings and sync, and one onboarding step. Same sample data throughout, so you're comparing layout and tone, not content.</p>
<div class="cols">{cols}</div>
<p class="foot">Sample data, fictional: last period Dec 1–5, today Wed Dec 23 (cycle day 23), most likely Dec 29, range Dec 27 – Jan 1. Late screens are dated Mon Jan 4. Light mode only for now.</p></div>"""
    return dc("Cycle Tracker UI directions", 1440, 640, inner, MAIN_CSS)


def write(vs, base_css, screen):
    os.makedirs(PROJ, exist_ok=True)
    for f in os.listdir(PROJ):
        if f.endswith(".dc.html"):
            os.remove(os.path.join(PROJ, f))
    boards = {"Main.dc.html": {"x": 0, "y": 0, "w": 1440, "h": 640, "title": "Overview"}}
    order = ["Main.dc.html"]
    notes = {}
    with open(os.path.join(PROJ, "Main.dc.html"), "w") as f:
        f.write(main_board(vs))
    y = 640 + 120 + 260
    for v in vs:
        notes[f"t{v.KEY}"] = {"x": 0, "y": y - 250, "text": f"{v.KEY.upper()}. {v.NAME}", "kind": "title1", "maxW": 3200}
        maxh = 0
        for i, (key, title, h, fn) in enumerate(v.SCREENS):
            path = f"{v.KEY}-{key}.dc.html"
            x = i * (390 + 80)
            boards[path] = {"x": x, "y": y, "w": 390, "h": h, "title": f"{v.KEY.upper()} · {title}", "radius": 40 if h == 844 else 0}
            order.append(path)
            with open(os.path.join(PROJ, path), "w") as f:
                f.write(dc(f"{v.NAME}: {title}", 390, h, screen(v, h, fn()), base_css + v.CSS))
            maxh = max(maxh, h)
        notes[f"n{v.KEY}"] = {"x": 7 * 470 + 40, "y": y, "w": 420, "text": f"{v.LINE}\n\nTradeoff: {v.TRADEOFF}", "size": "m", "fill": "gray"}
        y += maxh + 120 + 260
    idx = {"v": 3, "createdOnFiles": {"v": 1, "at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")},
           "title": "Cycle Tracker — UI variants", "launch": {"view": "canvas"}, "pages": [],
           "boards": boards, "order": order, "notes": notes, "designSystems": []}
    with open(os.path.join(PROJ, "canvas.json"), "w") as f:
        json.dump(idx, f, indent=1, ensure_ascii=False)
