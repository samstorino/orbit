"""Writes the Design-canvas project for v2: design/v2/_canvas/project/{canvas.json, *.dc.html}."""
import json, os, datetime as dt

HERE = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.join(os.path.dirname(HERE), "_canvas", "project")
TITLE = "Cycle Tracker — UI variants v2"

SW = {"1": ["#d81b60", "#fde4ec", "#00796b", "#5f6368", "#ffffff"],
      "2": ["#d70015", "#c4134f", "#7cc8f2", "#f2f2f7", "#ffffff"],
      "3": ["#c8102e", "#f6b9c3", "#3fb8b3", "#c75a00", "#ffffff"]}

RESEARCH = [
    ("Flo", "Week strip + big countdown circle that counts to ovulation, then to the period. Pink Log Period button. "
     "Calendar behind a top-right icon: red dotted circles = predicted, teal = fertile, grey = delay. Symptoms via a + sheet. "
     "Holds a window before calling a period late. No 'estimate' label."),
    ("Apple Health", "Swipeable day timeline; solid red = logged, red-striped circles = predicted, light blue = 6-day fertile window, "
     "purple dot = logged info. Cycle Log list below; Options and Cycle Factors (pregnancy, lactation, contraception) as plain lists. "
     "Firm 'not birth control' wording."),
    ("Clue", "Cycle wheel as home: drag the day marker; period shaded by flow, fertile teal, light pink = predicted. "
     "Blood-drop button logs period days in bulk; center + tab opens tracking tiles by category; calendar shows category-colored dots."),
    ("What none of them do", "Show a range for the next period. Each variant adds 'most likely date + range' where its source app "
     "would put it: under the circle, in a Prediction list, or as an arc on the wheel. All label it an estimate."),
]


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
.ov{width:1440px;box-sizing:border-box;padding:56px 64px;background:#fff;color:#1c1b1f;font-family:-apple-system,BlinkMacSystemFont,system-ui,sans-serif;display:flex;flex-direction:column;gap:26px}
.ov h1{margin:0;font-size:48px;line-height:1.05;font-weight:750;letter-spacing:-.02em}
.ov .lede{margin:0;font-size:18px;line-height:1.5;color:#45424a;max-width:90ch}
.ov .cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:32px}
.ov .col{display:flex;flex-direction:column;gap:8px;padding-top:16px;border-top:3px solid #1c1b1f}
.ov h2{margin:0;font-size:30px;font-weight:750}
.ov .src{font-size:14px;font-weight:700;color:#5c5961}
.ov .col p{margin:0;font-size:17px;line-height:1.45;color:#2c2a30}
.ov .sw{display:flex;gap:6px;margin-top:4px}
.ov .sw i{width:32px;height:32px;border-radius:9px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}
.ov .strip{background:#f4f2f6;border-radius:20px;padding:24px 28px;display:flex;flex-direction:column;gap:14px}
.ov .strip h3{margin:0;font-size:20px;font-weight:750}
.ov .rg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px}
.ov .rg b{display:block;font-size:15px;margin-bottom:4px}
.ov .rg p{margin:0;font-size:14px;line-height:1.45;color:#3a373e}
.ov .foot{margin:0;font-size:14px;color:#5c5961}
"""


def main_board(vs):
    cols = "".join(f"""<div class="col"><h2>{v.KEY}. {v.NAME}</h2><span class="src">Modeled on {v.SOURCE}</span><p>{v.LINE}</p><p style="color:#45424a"><b>Tradeoff:</b> {v.TRADEOFF}</p>
<div class="sw">{''.join(f'<i style="background:{c}"></i>' for c in SW[v.KEY])}</div></div>""" for v in vs)
    rg = "".join(f"<div><b>{a}</b><p>{b}</p></div>" for a, b in RESEARCH)
    inner = f"""<div class="ov"><h1>Cycle Tracker: three directions borrowed from apps people already use</h1>
<p class="lede">Each row below copies the layout, interactions and color conventions of one established app, not its branding. Same seven screens in the same order and the same fictional data, so you're comparing patterns, not content. All use the iPhone system font, light mode.</p>
<div class="cols">{cols}</div>
<div class="strip"><h3>What each source app does (from their help pages and Apple's docs)</h3><div class="rg">{rg}</div></div>
<p class="foot">Sample data, fictional: last period Dec 17–21; on-track today Fri Jan 8 (cycle day 23), most likely Thu Jan 14, range Jan 12–17; fertile estimate Dec 27–Jan 1. Period screens Fri Dec 18; late screens Thu Jan 21.</p></div>"""
    return dc("Cycle Tracker UI v2 overview", 1440, 900, inner, MAIN_CSS)


def write(vs, base_css, screen):
    os.makedirs(PROJ, exist_ok=True)
    for f in os.listdir(PROJ):
        if f.endswith(".dc.html"):
            os.remove(os.path.join(PROJ, f))
    boards = {"Main.dc.html": {"x": 0, "y": 0, "w": 1440, "h": 900, "title": "Overview"}}
    order = ["Main.dc.html"]
    notes = {}
    with open(os.path.join(PROJ, "Main.dc.html"), "w") as f:
        f.write(main_board(vs))
    y = 900 + 120 + 260
    for v in vs:
        notes[f"t{v.KEY}"] = {"x": 0, "y": y - 250, "text": f"{v.KEY}. {v.NAME} (modeled on {v.SOURCE})", "kind": "title1", "maxW": 3200}
        maxh = 0
        for i, (key, title, h, fn) in enumerate(v.SCREENS):
            path = f"v{v.KEY}-{key}.dc.html"
            boards[path] = {"x": i * 470, "y": y, "w": 390, "h": h, "title": f"{v.KEY} · {title}", "radius": 40 if h == 844 else 0}
            order.append(path)
            with open(os.path.join(PROJ, path), "w") as f:
                f.write(dc(f"{v.NAME}: {title}", 390, h, screen(v, h, fn()), base_css + v.CSS))
            maxh = max(maxh, h)
        notes[f"n{v.KEY}"] = {"x": 7 * 470 + 40, "y": y, "w": 420, "text": f"{v.LINE}\n\nTradeoff: {v.TRADEOFF}", "size": "m", "fill": "gray"}
        y += maxh + 120 + 260
    idx = {"v": 3, "createdOnFiles": {"v": 1, "at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")},
           "title": TITLE, "launch": {"view": "canvas"}, "pages": [], "boards": boards, "order": order,
           "notes": notes, "designSystems": []}
    with open(os.path.join(PROJ, "canvas.json"), "w") as f:
        json.dump(idx, f, indent=1, ensure_ascii=False)
