"""Builds the design mockups.

python3 design/_build/build.py
  -> design/variant-a.html, variant-b.html, variant-c.html, index.html (local review pages)
  -> design/_canvas/project/*  (files for the published Design canvas)
"""
import importlib
import json
import os
import sys
import datetime as dt

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

BASE_CSS = """
.scr{width:390px;position:relative;overflow:hidden;box-sizing:border-box;padding-top:54px}
.scr *,.scr *::before,.scr *::after{box-sizing:border-box}
.scr button{cursor:pointer}
.scr button:focus-visible,.scr a:focus-visible{outline:3px solid #3a56c4;outline-offset:2px}
.scr h1,.scr h2,.scr h3,.scr p{margin:0}
"""

PAGE_CSS = """
body{margin:0;background:#e9e6ea;font:15px/1.5 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#1c1b1f}
header{padding:28px 32px 8px}
header h1{margin:0;font-size:30px}
header p{margin:6px 0 0;color:#555;max-width:70ch}
.row{display:flex;gap:40px;padding:20px 32px 40px;overflow-x:auto;align-items:flex-start}
figure{margin:0;flex:none}
figcaption{font-weight:600;margin:0 0 10px;color:#333}
.phone{border-radius:44px;overflow:hidden;box-shadow:0 0 0 10px #1c1b1f,0 20px 50px rgba(0,0,0,.25);margin:10px}
"""


def load(k):
    return importlib.import_module("v" + k)


def screen(v, h, html):
    return f'<div class="scr v{v.KEY}" style="height:{h}px">{html}</div>'


def variant_page(v):
    figs = "".join(
        f'<figure><figcaption>{t}</figcaption><div class="phone">{screen(v, h, fn())}</div></figure>'
        for _, t, h, fn in v.SCREENS)
    return f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Variant {v.KEY.upper()}: {v.NAME}</title>
<style>{PAGE_CSS}{BASE_CSS}{v.CSS}</style></head><body>
<header><h1>Variant {v.KEY.upper()}: {v.NAME}</h1><p>{v.LINE}</p><p><b>Tradeoff:</b> {v.TRADEOFF}</p>
<p style="font-size:13px">Sample data, fictional. Today is Wed Dec 23 (on-track) or Mon Jan 4 (late).</p></header>
<div class="row">{figs}</div></body></html>"""


def index_page(vs):
    css = "".join(v.CSS for v in vs)
    rows = []
    names = vs[0].SCREENS
    for i, (_, t, _, _) in enumerate(names):
        cells = "".join(
            f'<figure><figcaption>{v.KEY.upper()} · {v.SCREENS[i][1]}</figcaption><div class="phone">{screen(v, v.SCREENS[i][2], v.SCREENS[i][3]())}</div></figure>'
            for v in vs)
        rows.append(f'<h2 style="margin:24px 32px 0">{t}</h2><div class="row">{cells}</div>')
    heads = "".join(f'<div style="flex:1;min-width:260px"><h2 style="margin:0">{v.KEY.upper()}. {v.NAME}</h2><p>{v.LINE}</p><p><b>Tradeoff:</b> {v.TRADEOFF}</p></div>' for v in vs)
    return f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cycle Tracker UI variants</title>
<style>{PAGE_CSS}{BASE_CSS}{css}</style></head><body>
<header><h1>Cycle Tracker: UI variants</h1><div style="display:flex;gap:32px;flex-wrap:wrap;margin-top:12px">{heads}</div></header>
{''.join(rows)}</body></html>"""


def main():
    keys = sys.argv[1:] or ["a", "b", "c"]
    vs = [load(k) for k in keys]
    for v in vs:
        with open(os.path.join(OUT, f"variant-{v.KEY}.html"), "w") as f:
            f.write(variant_page(v))
    if len(vs) == 3:
        with open(os.path.join(OUT, "index.html"), "w") as f:
            f.write(index_page(vs))
        import canvas
        canvas.write(vs, BASE_CSS, screen)
    print("built", keys)


if __name__ == "__main__":
    main()
