"""python3 design/v2/_build/build.py -> design/v2/variant-{1,2,3}.html, index.html, _canvas/project/*"""
import importlib, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from common import STATUS, HOME_IND

BASE_CSS = """
.scr{width:390px;position:relative;overflow:hidden;box-sizing:border-box;padding-top:50px}
.scr *,.scr *::before,.scr *::after{box-sizing:border-box}
.scr button{cursor:pointer;font-family:inherit}
.scr h1,.scr h2,.scr h3,.scr p{margin:0}
.scr .sb{position:absolute;top:0;left:0;right:0;height:50px;display:flex;justify-content:space-between;align-items:center;padding:6px 30px 0 38px;font:600 16px/1 -apple-system,system-ui,sans-serif;color:#000;z-index:5}
.scr .sbr{display:flex;gap:3px;align-items:flex-end}.scr .sbr i{width:3px;height:10px;background:#000;border-radius:1px}.scr .sbr i:first-child{height:6px}.scr .sbr i:nth-child(2){height:8px}
.scr .sbr b{width:24px;height:11px;border:1.5px solid #000;border-radius:3px;margin-left:5px;background:linear-gradient(90deg,#000 70%,transparent 70%)}
.scr .hi{position:absolute;bottom:8px;left:50%;width:134px;height:5px;margin-left:-67px;border-radius:3px;background:#000;z-index:6}
"""

PAGE_CSS = """
body{margin:0;background:#e9e7ec;font:15px/1.5 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#1c1b1f}
header{padding:28px 32px 8px}header h1{margin:0;font-size:30px}header p{margin:6px 0 0;color:#444;max-width:80ch}
.row{display:flex;gap:36px;padding:16px 32px 40px;overflow-x:auto;align-items:flex-start}
figure{margin:0;flex:none}figcaption{font-weight:600;margin:0 0 10px;color:#333}
.phone{border-radius:44px;overflow:hidden;box-shadow:0 0 0 10px #1c1b1f,0 20px 50px rgba(0,0,0,.25);margin:10px}
.phone.long{border-radius:16px;box-shadow:0 0 0 1px #ccc,0 10px 30px rgba(0,0,0,.12)}
"""


def load(k):
    return importlib.import_module("v" + k)


def screen(v, h, html):
    return f'<div class="scr v{v.KEY}" style="height:{h}px">{STATUS}{html}{HOME_IND if h == 844 else ""}</div>'


def variant_page(v):
    figs = "".join(f'<figure><figcaption>{t}</figcaption><div class="phone {"long" if h != 844 else ""}">{screen(v, h, fn())}</div></figure>'
                   for _, t, h, fn in v.SCREENS)
    return f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Variant {v.KEY}: {v.NAME}</title><style>{PAGE_CSS}{BASE_CSS}{v.CSS}</style></head><body>
<header><h1>Variant {v.KEY}: {v.NAME} (modeled on {v.SOURCE})</h1><p>{v.LINE}</p><p><b>Tradeoff:</b> {v.TRADEOFF}</p>
<p style="font-size:13px">Sample data, fictional. On-track today Fri Jan 8; during period Fri Dec 18; late Thu Jan 21.</p></header>
<div class="row">{figs}</div></body></html>"""


def main():
    keys = sys.argv[1:] or ["1", "2", "3"]
    vs = [load(k) for k in keys]
    for v in vs:
        with open(os.path.join(OUT, f"variant-{v.KEY}.html"), "w") as f:
            f.write(variant_page(v))
    if len(vs) == 3:
        import canvas
        canvas.write(vs, BASE_CSS, screen)
    print("built", keys)


if __name__ == "__main__":
    main()
