"""Variant A: Ring. A soft, rounded cycle dial as the home screen; tab bar navigation."""
from common import *

KEY = "a"
NAME = "Ring"
LINE = "The whole cycle on one dial: where you are, what's logged and where the next period probably lands."
TRADEOFF = "Most glanceable and friendly, but a circle squeezes detail and the date range is read as an arc, not as dates."

CSS = """
.va{--bg:#fff;--ink:#2a1a2f;--mut:#665569;--line:#ece4ee;--soft:#f6f1f7;--ber:#a8285f;--berT:#f7dce8;
--fer:#3a56c4;--ferT:#e1e7fb;--ferI:#253c94;
font-family:ui-rounded,"SF Pro Rounded",-apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:var(--ink);background:var(--bg)}
.va .top{display:flex;align-items:center;justify-content:space-between;padding:4px 12px 0 24px;height:52px}
.va .top b{font-size:17px;font-weight:600}
.va .ib{width:44px;height:44px;border-radius:22px;border:0;background:transparent;color:var(--ink);display:grid;place-items:center;font:inherit}
.va .ring{position:relative;width:290px;height:290px;margin:0 auto}
.va .ring svg{display:block}
.va .ctr{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.va .big{font-size:64px;font-weight:700;line-height:1;letter-spacing:-.02em}
.va .big small{font-size:22px;font-weight:600;letter-spacing:0;margin-left:4px}
.va .ctr p{margin:4px 0 0;font-size:15px;color:var(--mut)}
.va .ctr .ab{margin:0 0 2px;font-size:15px;font-weight:600;color:var(--mut)}
.va .rk{display:flex;justify-content:center;gap:14px;margin:4px 0 0;font-size:13px;color:var(--mut)}
.va .rk span{display:flex;align-items:center;gap:5px}
.va .rk i{width:14px;height:8px;border-radius:4px}
.va .toast{position:absolute;left:16px;right:16px;bottom:167px;height:52px;border-radius:16px;background:var(--ink);color:#fff;display:flex;align-items:center;padding:0 6px 0 16px;font-size:15px;font-weight:600}
.va .toast button{margin-left:auto;height:44px;padding:0 14px;border:0;background:none;color:#f5b8d2;font:inherit;font-size:15px;font-weight:700}
.va .bot{position:absolute;left:20px;right:20px;bottom:34px}
.va .bot .done{width:100%;height:54px;border-radius:27px;font-size:17px}
.va .ctr .due{margin-top:10px;font-size:17px;font-weight:600;color:var(--ink)}
.va .ctr .rng{margin-top:2px;font-size:15px;color:var(--ber);font-weight:600}
.va .card{margin:14px 20px 0;padding:16px 18px;background:var(--soft);border-radius:22px}
.va .card h3{margin:0;font-size:17px;font-weight:650;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.va .card p{margin:6px 0 0;font-size:15px;line-height:1.45;color:var(--mut)}
.va .est{font-size:13px;font-weight:600;color:var(--mut);border:1.5px dashed #b7a8bb;border-radius:20px;padding:1px 8px}
.va .next{margin:12px 24px 0;font-size:15px;color:var(--mut);display:flex;justify-content:space-between}
.va .next b{color:var(--ink);font-weight:600}
.va .act{position:absolute;left:16px;right:16px;bottom:99px;display:flex;gap:10px}
.va .pri{flex:1;height:56px;border-radius:28px;border:0;background:var(--ber);color:#fff;font:inherit;font-size:18px;font-weight:650;display:flex;align-items:center;justify-content:center;gap:8px}
.va .sec{height:56px;padding:0 20px;border-radius:28px;border:1.5px solid var(--line);background:#fff;color:var(--ink);font:inherit;font-size:17px;font-weight:600;display:flex;align-items:center;gap:6px}
.va .tabs{position:absolute;left:0;right:0;bottom:0;height:83px;padding-bottom:34px;border-top:1px solid var(--line);background:rgba(255,255,255,.96);display:flex}
.va .tabs a{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:11px;font-weight:600;color:#66566a;text-decoration:none}
.va .tabs a.on{color:var(--ber)}
.va .warn{margin:14px 20px 0;padding:16px 18px;border-radius:22px;background:#fff;border:1.5px solid var(--line)}
.va .warn p{margin:0;font-size:15px;line-height:1.45;color:var(--mut)}
.va .warn .row{display:flex;gap:10px;margin-top:12px}
.va .chipb{height:44px;padding:0 16px;border-radius:22px;border:1.5px solid var(--line);background:#fff;font:inherit;font-size:15px;font-weight:600;color:var(--ink)}
.va .chipb.f{background:var(--ink);border-color:var(--ink);color:#fff}
/* calendar */
.va h1{margin:0;font-size:32px;font-weight:700;letter-spacing:-.01em}
.va .mh{display:flex;align-items:center;justify-content:space-between;padding:6px 12px 0 24px}
.va .wd{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));padding:12px 12px 4px;font-size:13px;color:var(--mut);text-align:center;font-weight:600}
.va .grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));row-gap:6px;padding:0 12px}
.va .c{height:50px;display:grid;place-items:center;position:relative}
.va .c span{width:42px;height:42px;border-radius:21px;display:grid;place-items:center;font-size:17px;font-weight:600;position:relative}
.va .c.o span{color:#76677a;font-weight:500}
.va .c.o.pr span{color:var(--ink);font-weight:600}
.va .c.lg span{background:var(--ber);color:#fff}
.va .c.pr span{border:2px dashed var(--ber)}
.va .c.ml span{border-style:solid}
.va .c.fl span{background:var(--ferT);color:var(--ferI)}
.va .c.fp::after{content:"";position:absolute;bottom:1px;left:12px;right:12px;height:3px;border-radius:2px;background:repeating-linear-gradient(90deg,var(--fer) 0 4px,transparent 4px 7px)}
.va .c.td span{box-shadow:0 0 0 2.5px var(--ink)}
.va .c.tg::before{content:"";position:absolute;top:3px;right:7px;width:7px;height:7px;border-radius:4px;background:#7a6880}
.va .c.sel span{outline:2px solid var(--fer);outline-offset:2px}
.va .leg{margin:14px 20px 0;display:grid;grid-template-columns:1fr 1fr;gap:10px 14px;font-size:13px;color:var(--mut)}
.va .leg div{display:flex;align-items:center;gap:8px;line-height:1.25}
.va .sw{flex:none;width:20px;height:20px;border-radius:10px}
.va .day{margin:14px 20px 0;padding:14px 16px;border-radius:20px;background:var(--soft)}
.va .day h3{margin:0;font-size:16px;font-weight:650}
.va .day .tags{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}
.va .tag{font-size:14px;font-weight:600;padding:5px 11px;border-radius:14px;background:#fff;color:var(--ink)}
.va .disc{margin:10px 24px 0;font-size:13px;color:var(--mut);line-height:1.4}
/* sheet */
.va .dim{position:absolute;inset:0;background:rgba(42,26,47,.38)}
.va .sheet{position:absolute;left:0;right:0;bottom:0;top:64px;background:#fff;border-radius:30px 30px 0 0;padding:8px 20px 34px}
.va .grab{width:40px;height:5px;border-radius:3px;background:#d9cfdc;margin:0 auto 6px}
.va .sh{display:flex;align-items:center;justify-content:space-between}
.va .sh h2{margin:0;font-size:22px;font-weight:700}
.va .done{height:44px;padding:0 18px;border-radius:22px;border:0;background:var(--ink);color:#fff;font:inherit;font-size:16px;font-weight:650}
.va .lab{margin:16px 0 8px;font-size:15px;font-weight:650;color:var(--mut)}
.va .flow{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
.va .flow button{height:66px;border-radius:18px;border:1.5px solid var(--line);background:#fff;font:inherit;font-size:13px;font-weight:600;color:var(--ink);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}
.va .flow button.on{background:var(--ber);border-color:var(--ber);color:#fff}
.va .chips{display:flex;flex-wrap:wrap;gap:8px}
.va .chip{height:44px;padding:0 15px;border-radius:22px;border:1.5px solid var(--line);background:#fff;font:inherit;font-size:15px;font-weight:600;color:var(--ink);display:flex;align-items:center;gap:6px}
.va .chip.on{background:var(--ink);border-color:var(--ink);color:#fff}
.va .chip.mo.on{background:var(--fer);border-color:var(--fer)}
.va .notein{margin-top:14px;height:48px;border-radius:16px;background:var(--soft);display:flex;align-items:center;gap:8px;padding:0 14px;font-size:16px;color:#7b6a7f}
/* settings */
.va .set{background:var(--soft);min-height:100%}
.va .set h1{padding:8px 20px 6px}
.va .grp{margin:18px 16px 0}
.va .grp>p{margin:0 4px 6px;font-size:13px;font-weight:600;color:var(--mut)}
.va .grp>small{display:block;margin:6px 4px 0;font-size:13px;color:var(--mut);line-height:1.4}
.va .lst{background:#fff;border-radius:18px;overflow:hidden}
.va .r{min-height:50px;display:flex;align-items:center;gap:12px;padding:10px 16px;border-top:1px solid var(--line);font-size:16px}
.va .r:first-child{border-top:0}
.va .r .v{margin-left:auto;color:var(--mut);display:flex;align-items:center;gap:4px;text-align:right}
.va .r.btn{color:var(--ber);font-weight:600}
.va .tog{margin-left:auto;width:51px;height:31px;border-radius:16px;background:#e5dde7;position:relative;flex:none}
.va .tog::after{content:"";position:absolute;top:2px;left:2px;width:27px;height:27px;border-radius:14px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2)}
.va .tog.on{background:var(--ber)}.va .tog.on::after{left:22px}
.va .stat{display:flex;gap:12px;align-items:flex-start;padding:16px}
.va .stat .ic{width:40px;height:40px;border-radius:20px;background:var(--berT);color:var(--ber);display:grid;place-items:center;flex:none}
.va .stat b{font-size:17px;display:block}
.va .stat span{font-size:14px;color:var(--mut);line-height:1.4;display:block;margin-top:2px}
/* onboarding */
.va .ob{padding:0 24px}
.va .prog{display:flex;gap:6px;padding:10px 24px 0}
.va .prog i{flex:1;height:5px;border-radius:3px;background:var(--line)}
.va .prog i.on{background:var(--ber)}
.va .ob .stp{margin:22px 0 0;font-size:15px;font-weight:600;color:var(--mut)}
.va .ob h1{margin-top:6px;font-size:30px;line-height:1.1}
.va .ob>p{font-size:16px;line-height:1.45;color:var(--mut);margin:10px 0 0}
.va .dt{margin-top:12px;height:58px;border-radius:18px;border:1.5px solid var(--line);display:flex;align-items:center;gap:12px;padding:0 8px 0 16px;font-size:17px;font-weight:600}
.va .dt .n{width:28px;height:28px;border-radius:14px;background:var(--berT);color:var(--ber);display:grid;place-items:center;font-size:14px}
.va .dt .ib{margin-left:auto;color:var(--mut)}
.va .add{margin-top:12px;height:52px;border-radius:18px;border:1.5px dashed #c9bccd;display:flex;align-items:center;justify-content:center;gap:8px;font-size:16px;font-weight:600;color:var(--ber)}
.va .stepper{margin-top:8px;display:flex;align-items:center;gap:10px}
.va .stepper button{width:44px;height:44px;border-radius:22px;border:1.5px solid var(--line);background:#fff;font:inherit;font-size:22px;color:var(--ink)}
.va .stepper b{font-size:20px;min-width:90px;text-align:center}
.va .stepper span{margin-left:auto;font-size:15px;color:var(--ber);font-weight:600}
.va .obb{position:absolute;left:24px;right:24px;bottom:34px}
.va .obb .pri{width:100%}
.va .skip{display:block;text-align:center;margin-top:6px;height:44px;line-height:44px;font-size:16px;font-weight:600;color:var(--mut)}
/* states */
.va .stl{padding:4px 16px 24px}
.va .st{display:flex;gap:14px;align-items:center;padding:16px 0;border-top:1px solid var(--line)}
.va .st:first-of-type{border-top:0}
.va .st h3{margin:0;font-size:17px;font-weight:650}
.va .st p{margin:3px 0 0;font-size:14px;line-height:1.4;color:var(--mut)}
.va .st .k{font-size:12px;font-weight:600;color:#8a7a8d;margin-bottom:2px}
.va .st .row{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
"""


def tabs(on):
    items = [("today", "Today"), ("cal", "Calendar"), ("gear", "Settings")]
    return '<nav class="tabs">' + "".join(
        f'<a href="#" class="{"on" if k == on else ""}">{icon(k, 26)}{t}</a>' for k, t in items) + "</nav>"


def ring_svg(size=290, n=33, today_i=22, late=False, mini=False, phases=True, pred=True, wide=False, logged=5):
    cx = cy = size / 2
    r = size / 2 - (16 if not mini else 6)
    sw = 20 if not mini else 7
    per = 360 / n
    out = [f'<svg width="{size}" height="{size}" viewBox="0 0 {size} {size}" role="img" aria-label="Cycle ring">']
    out.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="#efe8f1" stroke-width="{sw}"/>')
    g = 0.9  # small gap between segments in degrees
    if phases:
        # fertile possible (thin, dashed) and likely (thick)
        out.append(f'<path d="{arc(cx, cy, r, 6 * per + g, 20 * per - g)}" fill="none" stroke="#3a56c4" stroke-width="{max(2, sw * .22):.1f}" stroke-dasharray="3 4" stroke-linecap="round"/>')
        out.append(f'<path d="{arc(cx, cy, r, 10 * per + g, 16 * per - g)}" fill="none" stroke="#c9d3f6" stroke-width="{sw}" stroke-linecap="butt"/>')
    # logged period
    out.append(f'<path d="{arc(cx, cy, r, 0 + g, logged * per - g)}" fill="none" stroke="#a8285f" stroke-width="{sw}"/>')
    if logged < 5:
        out.append(f'<path d="{arc(cx, cy, r, logged * per + g, 5 * per - g)}" fill="none" stroke="#a8285f" stroke-opacity=".35" stroke-width="{sw}"/>')
    if pred:
        for t in range(22, n):
            day = LAST + ONE * t
            if wide:
                h = 0.22 if 24 <= t <= 40 else 0
            else:
                h = heat(day)
            if h and not (late and t > 31):
                op = (0.25 + 0.75 * h) if not late else 0.18 + 0.2 * h
                out.append(f'<path d="{arc(cx, cy, r, t * per + .25, (t + 1) * per - .25)}" fill="none" stroke="#a8285f" stroke-opacity="{op:.2f}" stroke-width="{sw}"/>')
        if not late and not wide:
            # most likely start tick
            a = 28 * per + per / 2
            x0, y0 = polar(cx, cy, r - sw / 2 - 3, a)
            x1, y1 = polar(cx, cy, r + sw / 2 + 3, a)
            out.append(f'<line x1="{x0:.1f}" y1="{y0:.1f}" x2="{x1:.1f}" y2="{y1:.1f}" stroke="#2a1a2f" stroke-width="{3 if not mini else 1.5}" stroke-linecap="round"/>')
    # day 1 tick label
    if not mini:
        x, y = polar(cx, cy, r - sw - 8, per / 2)
        out.append(f'<text x="{x:.1f}" y="{y + 4:.1f}" font-size="11" font-weight="700" fill="#a8285f" text-anchor="middle">1</text>')
    if today_i is not None:
        x, y = polar(cx, cy, r, today_i * per + per / 2)
        rr = 13 if not mini else 5
        out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{rr}" fill="#fff" stroke="#2a1a2f" stroke-width="{3.5 if not mini else 2}"/>')
    out.append("</svg>")
    return "".join(out)


def home():
    return f"""
<div class="top"><b>Wednesday, Dec 23</b><button class="ib" aria-label="Sync status: sent 2 days ago">{icon('cloudok', 24)}</button></div>
<div class="ring">{ring_svg()}
 <div class="ctr"><p class="ab">about</p><div class="big">6<small>days</small></div><p>until your period</p>
 <div class="due">Likely Tue, Dec 29</div><div class="rng">between Dec 27 and Jan 1</div></div>
</div>
<div class="rk"><span><i style="background:#a8285f"></i>Period</span><span><i style="background:linear-gradient(90deg,rgba(168,40,95,.25),#a8285f)"></i>Next, likelier = deeper</span><span><i style="background:#c9d3f6"></i>Fertile (est.)</span></div>
<div class="card" style="margin-top:10px"><h3>Day 23 · probably luteal <span class="est">estimate</span></h3>
<p>{PHASE_NOTE}</p></div>
<div class="next"><span>Then, less certain</span><span><b>Jan 26</b> (22–30) · <b>Feb 23</b> (18–28)</span></div>
<div class="act"><button class="pri">{icon('drop', 22, 2)}Period started</button><button class="sec">{icon('plus', 20, 2.2)}Log</button></div>
{tabs('today')}"""


def home_during():
    return f"""
<div class="top"><b>Tuesday, Dec 1</b><button class="ib" aria-label="Sync status">{icon('cloud', 24)}</button></div>
<div class="ring">{ring_svg(today_i=0, logged=1, pred=False, phases=False)}
 <div class="ctr"><div class="big" style="font-size:56px">Day 1</div><p>of your period</p>
 <div class="due">Likely ends around Dec 5</div><div class="rng">usually about 5 days</div></div>
</div>
<div class="card"><h3>Menstrual phase</h3><p>Cramps, lower back pain and tiredness are common in the first couple of days. Log flow each day if you like; it's optional.</p></div>
<div class="toast">Period started today. Calendar updated.<button>Undo</button></div>
<div class="act"><button class="pri">{icon('check', 22, 2.2)}Period ended</button><button class="sec">{icon('plus', 20, 2.2)}Log</button></div>
{tabs('today')}"""


def home_late():
    return f"""
<div class="top"><b>Monday, Jan 4</b><button class="ib" aria-label="Sync status">{icon('cloudok', 24)}</button></div>
<div class="ring" style="width:250px;height:250px">{ring_svg(size=250, n=36, today_i=33, late=True)}
 <div class="ctr"><div class="big" style="font-size:52px">6<small>days late</small></div>
 <p>We expected it around Dec 29.<br/>It could start any day now.</p></div>
</div>
<div class="card"><h3>Day 35 of this cycle</h3><p>Cycles vary. Stress, illness and travel can all delay a period. Phase estimates are paused until it starts.</p></div>
<div class="warn"><p>If pregnancy is possible, a home test is reliable from the first day of a missed period.</p>
<div class="row"><button class="chipb">Got it</button><button class="chipb">Don't show again</button></div></div>
<div class="act"><button class="pri">{icon('drop', 22, 2)}Period started</button><button class="sec">{icon('plus', 20, 2.2)}Log</button></div>
{tabs('today')}"""


def cal_cell(d, month, today, sel=None):
    cls = ["c"]
    style = ""
    if d.month != month:
        cls.append("o")
    if d in LOGGED:
        cls.append("lg")
    else:
        h = heat(d)
        if h and d > today:
            cls.append("pr")
            style = f' style="background:rgba(168,40,95,{0.08 + 0.32 * h:.2f});border-radius:21px"'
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
    return f'<div class="{" ".join(cls)}"><span{style}>{d.day}</span></div>'


def calendar():
    cells = month_cells(2026, 12)
    grid = "".join(cal_cell(d, 12, TODAY, sel=D(2026, 12, 18)) for d in cells)
    sw = lambda css: f'<i class="sw" style="{css}"></i>'
    return f"""
<div class="mh"><h1>December</h1><div style="display:flex"><button class="ib" aria-label="Previous month">{icon('chevl')}</button><button class="ib" aria-label="Next month">{icon('chev')}</button></div></div>
<div class="wd"><span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span></div>
<div class="grid">{grid}</div>
<div class="leg">
<div>{sw('background:#a8285f')}Logged period</div>
<div>{sw('border:2px dashed #a8285f;background:rgba(168,40,95,.25)')}Predicted, deeper = likelier</div>
<div>{sw('background:#e1e7fb')}Fertile, most likely</div>
<div><i class="sw" style="height:3px;border-radius:2px;background:repeating-linear-gradient(90deg,#3a56c4 0 4px,transparent 4px 7px)"></i>Fertile, possible</div>
</div>
<div class="day"><h3>Fri, Dec 18 · cycle day 18</h3><div class="tags"><span class="tag">Headache</span><span class="tag">Tired</span></div></div>
<p class="disc">Estimated fertile days Dec 11–16 (possible Dec 7–20), from dates alone. Don't use this app to prevent pregnancy.</p>
{tabs('cal')}"""


def log_sheet():
    sym_on = {"Bloating", "Tender breasts", "Tired"}
    chips = "".join(f'<button class="chip{" on" if s in sym_on else ""}">{s}</button>' for s in SYMPTOMS)
    moods = "".join(f'<button class="chip mo{" on" if m == "Sensitive" else ""}">{m}</button>' for m in MOODS)
    flows = [("None", 0), ("Spotting", 1), ("Light", 2), ("Medium", 3), ("Heavy", 4)]
    fb = "".join(
        f'<button class="{"on" if n == "None" else ""}">' + (
            '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 17L17 7" stroke="currentColor" stroke-width="2"/></svg>'
            if v == 0 else "".join(icon('drop', 11 + v * 3, 2) for _ in [0])) + f"{n}</button>" for n, v in flows)
    return f"""
<div class="dim"></div>
<div class="sheet"><div class="grab"></div>
<div class="sh"><h2>Today, Dec 23</h2><span style="font-size:13px;color:var(--mut)">Saves as you tap</span></div>
<div class="lab">Flow</div><div class="flow">{fb}</div>
<div class="lab">Symptoms</div><div class="chips">{chips}</div>
<div class="lab">Mood</div><div class="chips">{moods}</div>
<div class="bot" style="display:flex;gap:10px"><button class="chip" style="height:54px;border-radius:27px;flex:none">{icon('note', 20)}Add note</button><button class="done" style="flex:1">Done</button></div>
</div>"""


def settings():
    tog = lambda on=False: f'<i class="tog{" on" if on else ""}"></i>'
    v = lambda t, c=True: f'<span class="v">{t}{icon("chev", 18) if c else ""}</span>'
    return f"""<div class="set">
<h1>Settings</h1>
<div class="grp"><p>Backup and calendar sync</p><div class="lst">
<div class="stat"><div class="ic">{icon('cloudok', 22)}</div><div><b>Sync sent 2 days ago</b><span>Mon, Dec 21. Backup about 14 KB, next 3 periods on your calendar. The Shortcut's "Synced" notice is your confirmation.</span></div></div>
<div class="r btn">{icon('cloud', 22)}Back up now</div>
<div class="r btn">{icon('shield', 22)}Verify backup</div>
</div></div>
<div class="grp"><p>Cycle Sync shortcut</p><div class="lst">
<div class="r">Installed version{v('v3, up to date', False)}</div>
<div class="r">App version{v('1.0', False)}</div>
</div></div>
<div class="grp"><p>Calendar</p><div class="lst">
<div class="r">Calendar{v('Personal (Google)')}</div>
<div class="r">Event name{v('🌸')}</div>
<div class="r">Alert{v('1 day before, 9:00 AM')}</div>
<div class="r">Periods to show{v('Next 3')}</div>
</div></div>
<div class="grp"><p>About you</p><div class="lst">
<div class="r">Birth year{v('1994')}</div>
<div class="r">Hormonal birth control{tog()}</div>
<div class="r">Pregnant{tog()}</div>
<div class="r">Postpartum or breastfeeding{tog()}</div>
</div><small>These pause or adjust predictions so they stay honest. Birth year tunes the typical ranges.</small></div>
<div class="grp"><p>Your data</p><div class="lst">
<div class="r btn">{icon('share', 22)}Export backup file</div>
<div class="r btn">{icon('restore', 22)}Restore from backup</div>
<div class="r">Change backup password{v('')}</div>
</div><small>Restore replaces everything on this phone. Your data stays on this phone and in your own iCloud Drive, encrypted.</small></div>
<div style="height:110px"></div>
</div>{tabs('gear')}"""


def onboarding():
    prog = "".join(f'<i class="{"on" if i < 2 else ""}"></i>' for i in range(5))
    rows = [("1", "Tue, Dec 1, 2026"), ("2", "Mon, Nov 2, 2026"), ("3", "Tue, Oct 6, 2026")]
    dts = "".join(f'<div class="dt"><span class="n">{n}</span>{t}<button class="ib" aria-label="Remove">{icon("x", 20)}</button></div>' for n, t in rows)
    return f"""
<div class="prog">{prog}</div>
<div class="ob"><p class="stp">Step 2 of 5</p><h1>When did your last few periods start?</h1>
<p>Up to three dates. Predictions start today and get more personal as you log.</p>
{dts}
<div class="lab" style="margin-top:22px;font-size:15px;font-weight:650;color:var(--mut)">Usual cycle length, if you know it</div>
<div class="stepper"><button aria-label="Shorter">−</button><b>28 days</b><button aria-label="Longer">+</button><span>Not sure</span></div>
</div>
<div class="obb"><button class="pri">Continue</button><a class="skip" href="#">I don't remember</a></div>"""


def states():
    def st(k, title, body, ring, extra=""):
        return f'<div class="st"><div style="flex:none">{ring}</div><div><div class="k">{k}</div><h3>{title}</h3><p>{body}</p>{extra}</div></div>'
    m = lambda **kw: ring_svg(size=64, mini=True, **kw)
    btns = lambda a, b: f'<div class="row"><button class="chipb f">{a}</button><button class="chipb">{b}</button></div>'
    return f"""<div class="stl"><h1 style="margin:4px 0 6px">Home states</h1>
<p style="margin:0 0 6px;font-size:15px;color:var(--mut)">What the center of the ring says at each step of the status ladder.</p>
{st('During a period', 'Day 2 of period', 'Usually lasts about 5 days. The main button switches to Period ended; one tap closes it.', m(today_i=1, pred=False), '<div class="row"><button class="chipb f">Period ended</button></div>')}
{st('New, no history', 'About 29 days', 'Based on typical cycles. This gets more personal as you log. Likely Dec 23 – Jan 6.', m(today_i=0, phases=False, wide=True))}
{st('On track', '6 days', 'Most likely Tue, Dec 29. Likely Dec 27 – Jan 1.', m())}
{st('Due', 'Any day now', 'Your period could start any day. Still within your usual range.', m(today_i=28))}
{st('Late', '6 days late', 'Cycles vary; stress, illness and travel can delay a period. Pregnancy test note shown once.', m(n=36, today_i=33, late=True))}
{st('Very late', 'Did you miss logging a period?', 'It has been 52 days, much longer than your usual 28. Dates are hidden until we know.', m(n=53, today_i=51, late=True, phases=False), btns('Yes, add it', "No, it's just long"))}
{st('60+ days', 'No dates for now', "It's been 64 days. Did you miss logging a period? If not, and it isn't pregnancy or birth control, it's worth mentioning to a doctor. (Age 40+: this is common around perimenopause.)", m(n=65, today_i=63, pred=False, phases=False), btns('Add a missed period', 'Not now'))}
{st('90+ days', "It's been 92 days", "If that isn't expected (pregnancy, birth control, menopause), it's worth mentioning to a doctor. This app can't diagnose anything.", m(n=93, today_i=91, pred=False, phases=False), btns('Add a missed period', 'Dismiss'))}
{st('Backup reminder', 'Back up your changes', 'Shown as a one-tap banner above the ring when changes are 7+ days unsynced.', '<div style="width:64px;height:64px;border-radius:32px;background:#f7dce8;color:#a8285f;display:grid;place-items:center">'+icon('cloud', 28)+'</div>', btns('Back up now', 'Later'))}
{st('Irregular', 'Between Dec 20 and Jan 9', 'Your cycles vary more than average, so the range is wider and fertile days are hidden.', m(phases=False, wide=True))}
</div>"""


SCREENS = [
    ("home", "Home, on track", 844, home),
    ("during", "Home, during period", 844, home_during),
    ("late", "Home, late", 844, home_late),
    ("states", "Status ladder", 1600, states),
    ("cal", "Calendar", 844, calendar),
    ("log", "Daily log", 844, log_sheet),
    ("settings", "Settings and sync", 1400, settings),
    ("onboard", "Onboarding: past periods", 844, onboarding),
]
