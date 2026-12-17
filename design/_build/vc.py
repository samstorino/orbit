"""Variant C: Month. Calendar-first home under a deep wine status band, with a fixed thumb bar."""
from common import *

KEY = "c"
NAME = "Month"
LINE = "The calendar is the home screen: status in a bold band on top, the month underneath, actions under your thumb."
TRADEOFF = "Familiar and one tap from any day, but the countdown competes with 35 cells and the range shading has to work at cell size."

CSS = """
.vc{--bg:#f6f1f3;--ink:#221419;--mut:#5f5057;--line:#e8dde2;--wine:#4a0f2b;--pink:#c0245b;--pinkT:#f9dbe6;
--blue:#1d64a6;--blueT:#d8e8f6;--blueI:#134a7d;
font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display",system-ui,sans-serif;color:var(--ink);background:var(--bg)}
.vc.scr{padding-top:0}
.vc .band{background:var(--wine);color:#fff;padding:54px 20px 50px}
.vc .band.late{background:#42505e}
.vc .bt{display:flex;align-items:center;justify-content:space-between;height:44px;margin-right:-10px}
.vc .bt span{font-size:15px;font-weight:600;color:#f1d9e3}
.vc .ib{width:44px;height:44px;border-radius:22px;border:0;background:transparent;color:inherit;display:grid;place-items:center}
.vc .bn{font-size:68px;font-weight:800;line-height:.95;letter-spacing:-.035em;margin-top:6px}
.vc .bn .ab{display:block;font-size:17px;font-weight:650;letter-spacing:0;color:#f1d9e3;margin-bottom:4px}
.vc .bn small{font-size:28px;letter-spacing:-.01em;font-weight:700;margin-left:6px}
.vc .bs{margin-top:8px;font-size:17px;line-height:1.35;color:#fbeef3}
.vc .bs b{color:#fff}
.vc .pc{margin-top:12px;display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 14px;border-radius:18px;background:rgba(255,255,255,.14);font-size:15px;font-weight:600}
.vc .sheet{margin-top:-34px;background:#fff;border-radius:28px 28px 0 0;padding:6px 10px 0;position:relative}
.vc .mh{display:flex;align-items:center;justify-content:space-between;padding:0 0 0 12px;height:48px}
.vc .mh b{font-size:20px;font-weight:750;letter-spacing:-.01em}
.vc .wd{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));font-size:12px;font-weight:650;color:var(--mut);text-align:center;padding-bottom:4px}
.vc .grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}
.vc .c{height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:650;position:relative;color:var(--ink)}
.vc .c.o{color:#776870;font-weight:500}
.vc .c.o.pr{color:var(--ink);font-weight:650}
.vc .c.lg{background:var(--pink);color:#fff}
.vc .c.pr{color:var(--ink);outline:2px dashed var(--pink);outline-offset:-3px}
.vc .c.ml{outline:3px solid var(--ink);outline-offset:-3px}
.vc .c.fl{background:var(--blueT);color:var(--blueI)}
.vc .c.fp{box-shadow:inset 0 -4px 0 0 #3f7fc0}
.vc .c.td{box-shadow:inset 0 0 0 2.5px var(--ink)}
.vc .c.tg::after{content:"";position:absolute;bottom:5px;width:5px;height:5px;border-radius:3px;background:currentColor;opacity:.7}
.vc .c.sel{box-shadow:inset 0 0 0 2.5px var(--blue)}
.vc .big .c{height:54px;font-size:18px}
.vc .tight .c{height:38px}
.vc .band.late{padding-bottom:48px}
.vc .note{margin:12px 6px 0;padding:14px 16px;border-radius:18px;background:var(--bg)}
.vc .note b{font-size:16px;font-weight:700;display:flex;justify-content:space-between;align-items:center}
.vc .note p{margin-top:4px;font-size:15px;line-height:1.42;color:var(--mut)}
.vc .bar{position:absolute;left:0;right:0;bottom:0;padding:12px 16px 34px;background:#fff;border-top:1px solid var(--line);display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:10px}
.vc .pri{height:58px;border-radius:18px;border:0;background:var(--pink);color:#fff;font:inherit;font-size:18px;font-weight:750;display:flex;align-items:center;justify-content:center;gap:8px}
.vc .sec{height:58px;border-radius:18px;border:0;background:var(--pinkT);color:#7d1240;font:inherit;font-size:17px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:6px}
.vc .bal{margin-top:12px;display:flex;gap:4px;align-items:flex-start;padding:10px 4px 10px 14px;border-radius:16px;background:rgba(255,255,255,.13);font-size:15px;line-height:1.4}
.vc .bal p{padding-top:2px}
.vc .toast{position:absolute;left:16px;right:16px;bottom:116px;height:52px;border-radius:16px;background:var(--ink);color:#fff;display:flex;align-items:center;padding:0 6px 0 16px;font-size:15px;font-weight:600}
.vc .toast button{margin-left:auto;height:44px;padding:0 14px;border:0;background:none;color:#f5b8d2;font:inherit;font-size:15px;font-weight:700}
.vc .alert{margin:12px 6px 0;padding:14px 16px;border-radius:18px;background:#fff4dd;color:#4a3606}
.vc .alert p{font-size:15px;line-height:1.42}
.vc .alert .row{display:flex;gap:8px;margin-top:10px}
.vc .chipb{height:44px;padding:0 16px;border-radius:14px;border:0;background:#fff;font:inherit;font-size:15px;font-weight:650;color:var(--ink)}
/* calendar screen */
.vc .ch{background:#fff;padding:54px 10px 0}
.vc .ch .top{display:flex;align-items:center;height:52px}
.vc .ch h1{font-size:30px;font-weight:800;letter-spacing:-.02em;margin-left:4px;margin-right:auto}
.vc .lg2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 12px;padding:14px 12px 16px;font-size:13px;color:var(--mut);background:#fff}
.vc .lg2 span{display:flex;align-items:center;gap:8px;line-height:1.25}
.vc .lg2 i{flex:none;width:22px;height:22px;border-radius:7px}
.vc .det{margin:12px 12px 0;padding:16px;border-radius:20px;background:#fff}
.vc .det h3{font-size:18px;font-weight:750}
.vc .det .m{font-size:14px;color:var(--mut);margin-top:2px}
.vc .det .tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.vc .tag{font-size:14px;font-weight:650;padding:6px 12px;border-radius:10px;background:var(--bg)}
.vc .det .q{margin-top:10px;font-size:15px;color:var(--ink);font-style:italic}
.vc .det .row{display:flex;gap:8px;margin-top:14px}
.vc .b2{white-space:nowrap;height:46px;padding:0 16px;border-radius:14px;border:0;background:var(--wine);color:#fff;font:inherit;font-size:15px;font-weight:700;display:flex;align-items:center;gap:6px}
.vc .b2.l{background:var(--bg);color:var(--ink)}
.vc .disc{margin:12px 16px 0;font-size:13px;line-height:1.4;color:var(--mut)}
/* log sheet */
.vc .dim{position:absolute;inset:0;background:rgba(34,20,25,.45)}
.vc .ls{position:absolute;left:0;right:0;bottom:0;top:118px;background:#fff;border-radius:28px 28px 0 0;padding:10px 16px 34px}
.vc .ls .hd{display:flex;align-items:center;justify-content:space-between}
.vc .ls h2{font-size:22px;font-weight:800;letter-spacing:-.01em}
.vc .ls .lab{margin:14px 2px 8px;font-size:14px;font-weight:700;color:var(--mut)}
.vc .fl4{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.vc .fl4 button{height:70px;border-radius:16px;border:0;background:var(--bg);font:inherit;font-size:13px;font-weight:650;color:var(--ink);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px}
.vc .fl4 button.on{background:var(--pink);color:#fff}
.vc .tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.vc .tile{height:48px;border-radius:14px;border:0;background:var(--bg);font:inherit;font-size:14px;font-weight:650;color:var(--ink);padding:0 6px;line-height:1.1}
.vc .tile.on{background:var(--wine);color:#fff}
.vc .tiles.m{grid-template-columns:repeat(4,minmax(0,1fr))}
.vc .tile.mo.on{background:var(--blue)}
.vc .done{height:44px;padding:0 18px;border-radius:14px;border:0;background:var(--wine);color:#fff;font:inherit;font-size:16px;font-weight:700}
.vc .nin{margin-top:12px;height:48px;border-radius:14px;background:var(--bg);display:flex;align-items:center;gap:8px;padding:0 14px;font-size:16px;color:#76666d}
/* settings */
.vc .stp{background:var(--wine);color:#fff;padding:54px 20px 22px}
.vc .stp h1{font-size:34px;font-weight:800;letter-spacing:-.02em;margin-top:4px}
.vc .sync{margin-top:14px;padding:16px;border-radius:20px;background:rgba(255,255,255,.12)}
.vc .sync b{font-size:20px;font-weight:750;display:block}
.vc .sync span{display:block;margin-top:4px;font-size:15px;line-height:1.4;color:#f6e3ea}
.vc .sync .row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:14px}
.vc .wb{width:100%;white-space:nowrap;height:48px;border-radius:14px;border:0;background:#fff;color:var(--wine);font:inherit;font-size:16px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:6px}
.vc .wb.g{background:rgba(255,255,255,.18);color:#fff}
.vc .gp{margin:18px 14px 0}
.vc .gp>p{margin:0 6px 6px;font-size:14px;font-weight:700;color:var(--mut)}
.vc .gp>small{display:block;margin:6px 6px 0;font-size:13px;line-height:1.4;color:var(--mut)}
.vc .ls2{background:#fff;border-radius:18px;overflow:hidden}
.vc .r{min-height:52px;display:flex;align-items:center;gap:10px;padding:10px 16px;border-top:1px solid var(--line);font-size:16px}
.vc .r:first-child{border-top:0}
.vc .r .v{margin-left:auto;color:var(--mut);text-align:right}
.vc .r.a{color:var(--pink);font-weight:650}
.vc .upd{padding:14px 16px;background:#fff4dd;color:#4a3606;font-size:15px;line-height:1.4}
.vc .upd b{display:block;font-size:16px}
.vc .tg2{margin-left:auto;width:51px;height:31px;border-radius:16px;background:#e3d8dd;position:relative;flex:none}
.vc .tg2::after{content:"";position:absolute;top:2px;left:2px;width:27px;height:27px;border-radius:14px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2)}
/* onboarding */
.vc .obt{background:var(--wine);color:#fff;padding:54px 22px 28px}
.vc .obt .k{font-size:15px;font-weight:600;color:#f1d9e3;margin-top:8px}
.vc .obt h1{font-size:36px;font-weight:800;line-height:1.02;letter-spacing:-.025em;margin-top:8px}
.vc .obt p{margin-top:10px;font-size:16px;line-height:1.42;color:#fbeef3}
.vc .obb{padding:22px}
.vc .fld{display:block;font-size:14px;font-weight:700;color:var(--mut);margin:0 0 6px 4px}
.vc .inp{height:56px;border-radius:16px;background:#fff;border:2px solid var(--line);display:flex;align-items:center;padding:0 6px 0 16px;font-size:20px;letter-spacing:.2em;margin-bottom:14px}
.vc .inp .ib{margin-left:auto;color:var(--mut)}
.vc .meter{display:flex;gap:4px;margin:-6px 4px 14px}
.vc .meter i{flex:1;height:5px;border-radius:3px;background:var(--line)}.vc .meter i.on{background:#2f7d4f}
.vc .tip{display:flex;gap:12px;padding:14px 16px;border-radius:18px;background:#fff;font-size:15px;line-height:1.42}
.vc .tip .ic{width:36px;height:36px;border-radius:12px;background:var(--pinkT);color:var(--pink);display:grid;place-items:center;flex:none}
.vc .chk{display:flex;align-items:center;gap:12px;margin-top:14px;min-height:44px;font-size:16px;font-weight:600}
.vc .chk i{width:26px;height:26px;border-radius:8px;background:var(--wine);color:#fff;display:grid;place-items:center;flex:none}
.vc .obf{position:absolute;left:22px;right:22px;bottom:34px}
.vc .obf .pri{width:100%}
/* states */
.vc .sx{padding:54px 0 20px}
.vc .sx>h1{font-size:30px;font-weight:800;letter-spacing:-.02em;margin:0 20px 4px}
.vc .sx>p{margin:0 20px 12px;font-size:15px;color:var(--mut)}
.vc .mb{margin:0 12px 10px;border-radius:20px;background:var(--wine);color:#fff;padding:14px 16px 16px}
.vc .mb .k{font-size:13px;font-weight:650;color:#efcfdc}
.vc .mb h2{font-size:30px;font-weight:800;letter-spacing:-.02em;line-height:1.05;margin-top:2px}
.vc .mb p{margin-top:4px;font-size:15px;line-height:1.38;color:#fbeef3}
.vc .mb.n{background:#42505e}
.vc .mb.n .k{color:#dccbd3}
.vc .mb .row{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.vc .mb .wb{height:44px;padding:0 14px;width:auto}
"""


def cell(d, month, today, sel=None, show_pred=True, logged=LOGGED, cont=()):
    cls = ["c"]
    st = ""
    if d.month != month:
        cls.append("o")
    if d in logged and d <= today:
        cls.append("lg")
    elif d in cont:
        cls.append("pr")
        st = ' style="background:rgba(192,36,91,.22)"'
    else:
        h = heat(d) if show_pred else 0
        if h and d > today:
            cls.append("pr")
            st = f' style="background:rgba(192,36,91,{0.06 + 0.30 * h:.2f})"'
            if d == DUE:
                cls.append("ml")
        elif in_(d, FERT_LIKELY):
            cls.append("fl")
        elif in_(d, FERT_POSSIBLE):
            cls.append("fp")
    if d == today:
        cls.append("td")
    if d in TAGS:
        cls.append("tg")
    if d == sel:
        cls.append("sel")
    return f'<div class="{" ".join(cls)}"{st}>{d.day}</div>'


WD = '<div class="wd"><span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span></div>'


def home():
    grid = "".join(cell(d, 12, TODAY) for d in month_cells(2026, 12))
    return f"""
<div class="band"><div class="bt"><span>Wednesday, Dec 23</span><button class="ib" aria-label="Settings">{icon('gear', 24)}</button></div>
<div class="bn"><span class="ab">about</span>6<small>days</small></div>
<p class="bs">until your period. Likely <b>Tue, Dec 29</b>, between Dec 27 and Jan 1.</p>
<div class="pc">Day 23 · probably luteal (estimate)</div></div>
<div class="sheet"><div class="mh"><b>December</b><span style="display:flex"><button class="ib" aria-label="Previous month">{icon('chevl')}</button><button class="ib" aria-label="Next month">{icon('chev')}</button></span></div>
{WD}<div class="grid">{grid}</div>
<div class="note"><b>What's typical now {icon('down', 18)}</b><p>Before a period, many people notice bloating, tender breasts or lower energy.</p></div>
</div>
<div class="bar"><button class="pri">{icon('drop', 22, 2.2)}Period started</button><button class="sec">{icon('plus', 20, 2.4)}Log day</button></div>"""


def home_during():
    grid = "".join(cell(d, 12, LAST, logged={LAST}, cont={LAST + ONE * k for k in range(1, 5)}) for d in month_cells(2026, 12))
    return f"""
<div class="band"><div class="bt"><span>Tuesday, Dec 1</span><button class="ib" aria-label="Settings">{icon('gear', 24)}</button></div>
<div class="bn">Day 1<small>of period</small></div>
<p class="bs">Yours usually last about 5 days, so it will likely end around <b>Sat, Dec 5</b>.</p>
<div class="pc">Menstrual phase</div></div>
<div class="sheet"><div class="mh"><b>December</b><span style="display:flex"><button class="ib" aria-label="Previous month">{icon('chevl')}</button><button class="ib" aria-label="Next month">{icon('chev')}</button></span></div>
{WD}<div class="grid">{grid}</div>
</div>
<div class="toast">Period started today. Calendar updated.<button>Undo</button></div>
<div class="bar"><button class="pri">{icon('check', 22, 2.2)}Period ended</button><button class="sec">{icon('plus', 20, 2.4)}Log day</button></div>"""


def home_late():
    cells = month_cells(2027, 1)
    grid = "".join(cell(d, 1, LATE_TODAY, show_pred=False) if d.month == 1 or d.year == 2027 else
                   cell(d, 1, LATE_TODAY, show_pred=False) for d in cells)
    return f"""
<div class="band late"><div class="bt"><span>Monday, Jan 4</span><button class="ib" aria-label="Settings">{icon('gear', 24)}</button></div>
<div class="bn">6<small>days late</small></div>
<p class="bs">We expected it around Dec 29. It could start any day. Stress, illness and travel can all delay a period.</p>
<div class="bal"><p>If pregnancy is possible, a home test is reliable from the first day of a missed period.</p><button class="ib" aria-label="Dismiss">{icon('x', 20)}</button></div></div>
<div class="sheet"><div class="mh"><b>January</b><span style="display:flex"><button class="ib" aria-label="Previous month">{icon('chevl')}</button><button class="ib" aria-label="Next month">{icon('chev')}</button></span></div>
{WD}<div class="grid">{grid}</div>
</div>
<div class="bar"><button class="pri">{icon('drop', 22, 2.2)}Period started</button><button class="sec">{icon('plus', 20, 2.4)}Log day</button></div>"""


def calendar():
    grid = "".join(cell(d, 12, TODAY, sel=D(2026, 12, 18)) for d in month_cells(2026, 12))
    return f"""<div class="ch"><div class="top"><button class="ib" aria-label="Back">{icon('chevl')}</button><h1>December 2026</h1><button class="ib" aria-label="Next month">{icon('chev')}</button></div>
{WD}<div class="grid big">{grid}</div></div>
<div class="lg2">
<span><i style="background:#c0245b"></i>Logged period</span>
<span><i style="background:rgba(192,36,91,.22);outline:2px dashed #c0245b;outline-offset:-2px"></i>Predicted, deeper = likelier</span>
<span><i style="outline:3px solid #221419;outline-offset:-3px"></i>Most likely start</span>
<span><i style="background:#d8e8f6"></i>Fertile, most likely (estimate)</span>
<span><i style="background:#fff;box-shadow:inset 0 -4px 0 0 #3f7fc0, inset 0 0 0 1px #e8dde2"></i>Fertile, possible (estimate)</span>
</div>
<div class="det"><h3>Friday, Dec 18</h3><div class="m">Cycle day 18 · probably luteal</div>
<div class="tags"><span class="tag">Headache</span><span class="tag">Tired</span></div>
<p class="q">"Slept badly, big week at work."</p>
<div class="row"><button class="b2">{icon('edit', 18, 2)}Edit this day</button><button class="b2 l">Mark as period</button></div></div>
<p class="disc">Estimated fertile days Dec 11–16, possible Dec 7–20, from period dates alone. Don't use them to prevent pregnancy.</p>"""


def log_sheet():
    on = {"Bloating", "Tender breasts", "Tired"}
    flows = [("None", 0), ("Spotting", 1), ("Light", 2), ("Medium", 3), ("Heavy", 4)]
    fb = ""
    for n, v in flows:
        if v == 0:
            g = '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 17L17 7" stroke="currentColor" stroke-width="2"/></svg>'
        else:
            g = '<span style="display:flex;gap:1px">' + icon('drop', 14 if v > 1 else 10, 2) * max(1, v - 1) + "</span>"
        fb += f'<button class="{"on" if n == "Light" else ""}">{g}{n}</button>'
    tiles = "".join(f'<button class="tile{" on" if s in on else ""}">{s}</button>' for s in SYMPTOMS)
    moods = "".join(f'<button class="tile mo{" on" if m == "Sensitive" else ""}">{m}</button>' for m in MOODS)
    return f"""<div class="band" style="padding-bottom:300px"><div class="bt"><span>Wednesday, Dec 23</span></div><div class="bn">6<small>days</small></div></div>
<div class="dim"></div>
<div class="ls"><div class="hd"><h2>Wed, Dec 23</h2><button class="done">Done</button></div>
<div class="lab">Flow</div><div class="fl4">{fb}</div>
<div class="lab">Symptoms</div><div class="tiles">{tiles}</div>
<div class="lab">Mood</div><div class="tiles m">{moods}</div>
<div class="nin">{icon('note', 20)}Add a note</div>
<p style="margin-top:10px;font-size:13px;color:var(--mut)">Light flow today starts a new period, with an Undo. Spotting never does.</p></div>"""


def settings():
    t = '<i class="tg2"></i>'
    return f"""<div class="stp"><h1>Settings</h1>
<div class="sync"><b>Sync sent 2 days ago</b><span>Mon, Dec 21. The Shortcut shows "Synced" when the backup and calendar update worked.</span>
<div class="row"><button class="wb">{icon('cloud', 20)}Back up now</button><button class="wb g">{icon('shield', 20)}Verify</button></div></div></div>
<div class="gp"><p>Cycle Sync shortcut</p><div class="ls2">
<div class="upd"><b>Update available: version 4</b>You have version 3. Download it and choose Replace so the name stays the same.</div>
<div class="r a">Get version 4</div></div></div>
<div class="gp"><p>Calendar</p><div class="ls2">
<div class="r">Calendar<span class="v">Personal (Google)</span></div>
<div class="r">Event name<span class="v">🌸</span></div>
<div class="r">Alert<span class="v">1 day before, 9:00 AM</span></div>
<div class="r">Periods ahead<span class="v">3</span></div></div></div>
<div class="gp"><p>About you</p><div class="ls2">
<div class="r">Birth year<span class="v">1994</span></div>
<div class="r">Hormonal birth control{t}</div>
<div class="r">Pregnant{t}</div>
<div class="r">Postpartum or breastfeeding{t}</div></div>
<small>These pause or adjust predictions. Birth year tunes the usual ranges.</small></div>
<div class="gp"><p>Your data</p><div class="ls2">
<div class="r a">{icon('share', 20)}Export backup file</div>
<div class="r a">{icon('restore', 20)}Restore from backup</div>
<div class="r a">{icon('key', 20)}Change backup password</div></div>
<small>Restore replaces everything on this phone. App 1.0.</small></div>
<div style="height:30px"></div>"""


def onboarding():
    return f"""<div class="obt"><div class="bt" style="margin-left:-10px"><button class="ib" aria-label="Back">{icon('chevl')}</button><span>Step 3 of 5</span></div>
<h1>Set a backup password</h1>
<p>Your backup is locked with it before it leaves this phone. You won't need to type it again here.</p></div>
<div class="obb">
<label class="fld" for="pw">Backup password</label>
<div class="inp" id="pw">••••••••••••<button class="ib" aria-label="Show password">{icon('eye', 22)}</button></div>
<div class="meter"><i class="on"></i><i class="on"></i><i class="on"></i><i></i></div>
<div class="tip"><span class="ic">{icon('key', 20)}</span><span><b>Save it in Passwords now.</b> Without it, nobody can open your backup, including you on a new phone.</span></div>
<div class="chk"><i>{icon('check', 16, 2.6)}</i>I saved it in Passwords</div>
</div>
<div class="obf"><button class="pri">Continue</button></div>"""


def states():
    def b(k, h, p, late=False, extra=""):
        return f'<div class="mb{" n" if late else ""}"><div class="k">{k}</div><h2>{h}</h2><p>{p}</p>{extra}</div>'
    btn = lambda a, c: f'<div class="row"><button class="wb">{a}</button><button class="wb g">{c}</button></div>'
    return f"""<div class="sx"><h1>Status band</h1><p>The band's big line and color at each step. Muted plum once the period is late.</p>
{b('During a period', 'Day 2', 'of your period, usually about 5 days. The thumb bar shows Period ended.', extra='<div class="row"><button class="wb">Period ended</button></div>')}
{b('New, no history', 'About 3 weeks', 'Based on typical cycles: likely Dec 23 – Jan 6. This gets more personal as you log.')}
{b('On track', '6 days', 'until your period. Most likely Tue, Dec 29, probably Dec 27 – Jan 1.')}
{b('Due', 'Any day now', 'Still within your usual range, which ends Jan 1.')}
{b('Late', '6 days late', 'Expected around Dec 29. Cycles vary. Pregnancy test note shown once.', True)}
{b('Very late', 'Missed a log?', "52 days is much longer than your usual 28. Dates are hidden until you answer.", True, btn('Yes, add it', "No, it's just long"))}
{b('60+ days', 'No dates for now', "64 days since your last period. Missed a log? If not, and it isn't pregnancy or birth control, it's worth mentioning to a doctor. Age 40+: common around perimenopause.", True, btn('Add a missed period', 'Not now'))}
{b('90+ days', '92 days', "If that isn't expected (pregnancy, birth control, menopause), it's worth mentioning to a doctor. This app can't diagnose anything.", True)}
{b('Backup reminder', 'Back up?', 'Changes from 9 days ago are only on this phone. Shown as a slim strip under the band.', extra=btn('Back up now', 'Later'))}
{b('Irregular', 'Dec 20 – Jan 9', 'Your cycles vary more than average, so the range is wider and fertile days are hidden.')}
</div>"""


SCREENS = [
    ("home", "Home, on track", 844, home),
    ("during", "Home, during period", 844, home_during),
    ("late", "Home, late", 844, home_late),
    ("states", "Status ladder", 1760, states),
    ("cal", "Calendar, day detail", 844, calendar),
    ("log", "Daily log", 844, log_sheet),
    ("settings", "Settings and sync", 1330, settings),
    ("onboard", "Onboarding: backup password", 844, onboarding),
]
