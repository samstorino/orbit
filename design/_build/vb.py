"""Variant B: Runway. Text-first, a horizontal timeline from last period to next, with the
forecast drawn as a probability hill. No tab bar: two header buttons."""
from common import *

KEY = "b"
NAME = "Runway"
LINE = "Says it in a sentence, then draws time left to right, with the forecast as a hill of likely start days."
TRADEOFF = "Most honest about uncertainty and long or irregular cycles, but it reads more than it glances and asks more of the eye."

RED, REDT, BLUE, BLUET, INK, MUT = "#b03a55", "#f8e1e7", "#1f56a8", "#dde8f7", "#1b1c20", "#5a5d66"

CSS = """
.vb{--bg:#fff;--ink:#1b1c20;--mut:#5a5d66;--line:#e3e3e8;--red:#b03a55;--redT:#f8e1e7;--blue:#1f56a8;--blueT:#dde8f7;--soft:#f5f5f7;
font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;color:var(--ink);background:var(--bg)}
.vb .serif,.vb h1,.vb h2{font-family:ui-serif,"New York","Iowan Old Style",Georgia,serif;font-weight:600}
.vb .top{display:flex;align-items:center;justify-content:space-between;padding:0 8px 0 22px;height:48px}
.vb .top span{font-size:15px;color:var(--mut)}
.vb .ib{width:44px;height:44px;border-radius:12px;border:0;background:transparent;color:var(--ink);display:grid;place-items:center}
.vb .hero{padding:6px 22px 0}
.vb .hero h1{font-size:34px;line-height:1.05;letter-spacing:-.01em}
.vb .hero p{margin-top:10px;font-size:17px;line-height:1.4}
.vb .hero p b{font-weight:650}
.vb .rw{margin:18px 0 0;padding:0 20px}
.vb .rw svg{display:block;overflow:visible}
.vb .cap{margin:6px 22px 0;font-size:13px;color:var(--mut)}
.vb .sec{margin:22px 22px 0;padding-top:16px;border-top:1px solid var(--line)}
.vb .sec h2{font-size:21px;line-height:1.2}
.vb .sec h2 em{font-style:normal;color:var(--mut);font-weight:400;font-size:17px}
.vb .sec p{margin-top:6px;font-size:15px;line-height:1.45;color:var(--mut)}
.vb .up{margin-top:8px;display:grid;grid-template-columns:58px minmax(0,1fr) 118px;gap:4px 10px;align-items:center;font-size:15px}
.vb .up b{font-weight:650}
.vb .up .bar{position:relative;height:22px}
.vb .up .bar i{position:absolute;top:5px;height:12px;border-radius:6px;background:var(--redT);border:1.5px solid var(--red)}
.vb .up .bar i.e{border-style:dashed}
.vb .up .bar s{position:absolute;top:2px;width:3px;height:18px;border-radius:2px;background:var(--ink)}
.vb .up small{font-size:13px;color:var(--mut);text-align:right}
.vb .acts{position:absolute;left:0;right:0;bottom:0;padding:12px 16px 34px;background:linear-gradient(rgba(255,255,255,0),#fff 22%);display:flex;gap:10px}
.vb .pri{flex:1;height:56px;border-radius:14px;border:0;background:var(--red);color:#fff;font:inherit;font-size:18px;font-weight:650}
.vb .scd.sq{width:56px;padding:0;display:grid;place-items:center}
.vb .scd{height:56px;padding:0 22px;border-radius:14px;border:1.5px solid var(--ink);background:#fff;color:var(--ink);font:inherit;font-size:17px;font-weight:600}
.vb .toast{position:absolute;left:16px;right:16px;bottom:108px;height:52px;border-radius:14px;background:var(--ink);color:#fff;display:flex;align-items:center;padding:0 6px 0 16px;font-size:15px;font-weight:600}
.vb .toast button{margin-left:auto;height:44px;padding:0 14px;border:0;background:none;color:#f3b6c4;font:inherit;font-size:15px;font-weight:700}
.vb .box{margin:18px 22px 0;padding:14px 16px;border-radius:14px;background:var(--soft)}
.vb .box p{font-size:15px;line-height:1.45}
.vb .box .row{display:flex;gap:16px;margin-top:6px}
.vb .lnk{height:44px;border:0;background:none;padding:0;font:inherit;font-size:15px;font-weight:600;color:var(--blue)}
/* calendar */
.vb .mh{display:flex;align-items:center;padding:0 8px 0 22px;height:56px}
.vb .mh h1{font-size:32px;margin-right:auto}
.vb .wd{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));padding:8px 14px 6px;font-size:13px;color:var(--mut);text-align:center}
.vb .grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));padding:0 14px;border-top:1px solid var(--line)}
.vb .c{height:62px;position:relative;border-bottom:1px solid var(--line);font-size:16px;font-weight:500}
.vb .c .n{position:absolute;top:8px;left:0;right:0;text-align:center;z-index:2;height:26px;line-height:26px}
.vb .c.o .n{color:#6b6e76}
.vb .c.o.pr .n{color:var(--ink)}
.vb .c .run{position:absolute;top:8px;height:26px;left:0;right:0}
.vb .c.lg .run{background:var(--red)}
.vb .c.lg .n{color:#fff;font-weight:650}
.vb .c.pr .run{background:repeating-linear-gradient(135deg,var(--red) 0 2px,transparent 2px 6px)}
.vb .c.pr .n{font-weight:650}
.vb .c.pr .n span{background:#fff;border-radius:9px;padding:0 4px}
.vb .c.rs .run{left:4px;border-radius:13px 0 0 13px}.vb .c.re .run{right:4px;border-radius:0 13px 13px 0}.vb .c.rs.re .run{border-radius:13px}
.vb .c .fb{position:absolute;bottom:12px;left:0;right:0;height:5px}
.vb .c.fl .fb{background:var(--blue)}
.vb .c.fp .fb{height:3px;bottom:13px;background:repeating-linear-gradient(90deg,var(--blue) 0 3px,transparent 3px 6px)}
.vb .c.td .n span{display:inline-block;width:30px;height:30px;margin-top:-2px;line-height:30px;border-radius:15px;background:var(--ink);color:#fff}
.vb .c.tg::after{content:"";position:absolute;bottom:3px;left:50%;margin-left:-3px;width:6px;height:6px;border-radius:3px;background:var(--mut)}
.vb .keys{margin:12px 22px 0;display:flex;flex-wrap:wrap;gap:8px 16px;font-size:13px;color:var(--mut)}
.vb .keys span{display:flex;align-items:center;gap:6px}
.vb .keys i{display:inline-block;width:22px;height:12px;border-radius:6px}
.vb .hist{margin-top:10px;display:grid;grid-template-columns:62px minmax(0,1fr) 30px;gap:8px 10px;align-items:center;font-size:14px}
.vb .hist .t{height:12px;border-radius:6px;background:#e9e9ee;position:relative;overflow:hidden}
.vb .hist .t i{position:absolute;left:0;top:0;bottom:0;background:var(--red)}
.vb .hist b{font-weight:650;text-align:right}
/* log */
.vb .lt{display:flex;align-items:center;justify-content:space-between;padding:0 8px;height:48px}
.vb .lt h1{font-size:22px}
.vb .week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;padding:6px 14px 10px;border-bottom:1px solid var(--line)}
.vb .week button{height:58px;border:0;border-radius:12px;background:transparent;font:inherit;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;color:var(--ink)}
.vb .week button small{font-size:12px;color:var(--mut)}
.vb .week button b{font-size:17px;font-weight:600}
.vb .week button.on{background:var(--ink);color:#fff}.vb .week button.on small{color:#d4d5da}
.vb .week button.p b{color:var(--red)}
.vb .lh{margin:18px 22px 8px;font-size:19px}
.vb .scale{margin:0 22px;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));border:1.5px solid var(--ink);border-radius:14px;overflow:hidden}
.vb .scale button{height:52px;border:0;border-left:1.5px solid var(--ink);background:#fff;font:inherit;font-size:14px;font-weight:600;color:var(--ink)}
.vb .scale button:first-child{border-left:0}
.vb .scale button.on{background:var(--red);color:#fff}
.vb .two{margin:0 22px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:14px}
.vb .ck{height:46px;display:flex;align-items:center;gap:10px;border-bottom:1px solid var(--line);font-size:16px}
.vb .ck i{flex:none;width:24px;height:24px;border-radius:7px;border:1.8px solid #9a9ca4;display:grid;place-items:center;color:#fff}
.vb .ck.on i{background:var(--ink);border-color:var(--ink)}
.vb .pills{margin:0 22px;display:flex;flex-wrap:wrap;gap:8px}
.vb .pill{height:44px;padding:0 16px;border-radius:22px;border:1.5px solid var(--line);background:#fff;font:inherit;font-size:15px;font-weight:500;color:var(--ink)}
.vb .pill.on{border-color:var(--blue);background:var(--blueT);color:#163f7d;font-weight:650}
.vb .nt{margin:16px 22px 0;min-height:76px;border:1.5px solid var(--line);border-radius:14px;padding:12px 14px;font-size:16px;color:#7a7d85}
.vb .saved{margin:10px 22px 0;font-size:13px;color:var(--mut);display:flex;align-items:center;gap:6px}
/* settings */
.vb .sh1{padding:0 22px 4px;font-size:34px}
.vb .sg{margin:24px 22px 0}
.vb .sg h2{font-size:20px;padding-bottom:6px;border-bottom:1.5px solid var(--ink)}
.vb .sr{min-height:52px;display:flex;align-items:center;gap:10px;border-bottom:1px solid var(--line);font-size:16px}
.vb .sr .v{margin-left:auto;color:var(--mut);text-align:right}
.vb .sr .a{color:var(--blue);font-weight:600}
.vb .sg small{display:block;margin-top:8px;font-size:13px;line-height:1.4;color:var(--mut)}
.vb .sw2{margin-left:auto;width:51px;height:31px;border-radius:16px;background:#dcdce1;position:relative;flex:none}
.vb .sw2::after{content:"";position:absolute;top:2px;left:2px;width:27px;height:27px;border-radius:14px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25)}
.vb .sw2.on{background:var(--ink)}.vb .sw2.on::after{left:22px}
.vb .big2{font-family:ui-serif,"New York",Georgia,serif;font-size:24px;font-weight:600;line-height:1.15;margin-top:12px}
.vb .btns{display:flex;gap:10px;margin-top:12px}
.vb .ob2{height:46px;padding:0 16px;border-radius:12px;border:1.5px solid var(--ink);background:#fff;font:inherit;font-size:15px;font-weight:600;color:var(--ink);display:flex;align-items:center;gap:6px}
.vb .ob2.f{background:var(--ink);color:#fff}
/* onboarding */
.vb .obh{padding:8px 22px 0}
.vb .obh .k{font-size:15px;color:var(--mut)}
.vb .obh h1{margin-top:8px;font-size:34px;line-height:1.08}
.vb .obh p{margin-top:12px;font-size:16px;line-height:1.45;color:var(--mut)}
.vb .steps{margin:22px 22px 0;padding:0;list-style:none}
.vb .steps li{display:grid;grid-template-columns:36px minmax(0,1fr);gap:12px;padding:14px 0;border-top:1px solid var(--line)}
.vb .steps .no{width:32px;height:32px;border-radius:16px;border:1.5px solid var(--ink);display:grid;place-items:center;font-weight:650;font-size:15px}
.vb .steps li.dn .no{background:var(--ink);color:#fff}
.vb .steps b{font-size:17px;font-weight:650;display:block}
.vb .steps span{font-size:15px;color:var(--mut);line-height:1.4;display:block;margin-top:2px}
.vb .steps .ob2{margin-top:10px}
/* states */
.vb .stt{padding:0 22px 24px}
.vb .stt h1{font-size:32px;margin:6px 0 4px}
.vb .s1{padding:16px 0;border-top:1px solid var(--line)}
.vb .s1 .k{font-size:13px;color:var(--mut)}
.vb .s1 h2{font-size:24px;line-height:1.12;margin-top:2px}
.vb .s1 p{margin-top:5px;font-size:15px;line-height:1.4;color:var(--mut)}
"""

X0 = D(2026, 11, 30)


def runway(today, w=350, start=X0, days=36, late=False, hill=True, cond=0, logged=5, fert=True):
    px = w / days
    X = lambda d: (d - start).days * px
    h = 150
    base = 100
    o = [f'<svg width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="Timeline from last period to the next">']
    # day ticks
    for t in range(days + 1):
        d = start + ONE * t
        tall = d.day == 1 or d.weekday() == 0
        o.append(f'<line x1="{t * px:.1f}" x2="{t * px:.1f}" y1="{base}" y2="{base + (7 if tall else 4)}" stroke="#b9bbc2" stroke-width="1"/>')
    o.append(f'<line x1="0" x2="{w}" y1="{base}" y2="{base}" stroke="#1b1c20" stroke-width="1.5"/>')
    # logged period
    if start <= LAST:
        o.append(f'<rect x="{X(LAST):.1f}" y="{base - 20}" width="{logged * px:.1f}" height="20" rx="3" fill="{RED}"/>' + (f'<rect x="{X(LAST) + logged * px + 1:.1f}" y="{base - 19}" width="{(5 - logged) * px - 2:.1f}" height="18" rx="3" fill="none" stroke="{RED}" stroke-width="1.5" stroke-dasharray="3 2"/>' if logged < 5 else ""))
    # fertile
    if fert and X(FERT_POSSIBLE[0]) >= 0:
        o.append(f'<rect x="{X(FERT_POSSIBLE[0]):.1f}" y="{base - 7}" width="{14 * px:.1f}" height="7" rx="3.5" fill="none" stroke="{BLUE}" stroke-width="1.3" stroke-dasharray="3 2.5"/>')
        o.append(f'<rect x="{X(FERT_LIKELY[0]):.1f}" y="{base - 7}" width="{6 * px:.1f}" height="7" rx="3.5" fill="{BLUE}"/>')
    # hill
    if hill:
        ps = p_start(cond) if cond else PS
        pts = []
        top = max(ps.values())
        for x in range(10, 60):
            d = LAST + ONE * x
            if (d - start).days < 0 or (d - start).days > days:
                continue
            v = ps.get(x, 0) / top
            pts.append((X(d) + px / 2, base - 1 - v * 74))
        if pts:
            path = f"M{pts[0][0]:.1f} {base - 1}" + "".join(f"L{a:.1f} {b:.1f}" for a, b in pts) + f"L{pts[-1][0]:.1f} {base - 1}Z"
            op = .22 if not late else .10
            o.append(f'<path d="{path}" fill="{RED}" fill-opacity="{op}" stroke="{RED}" stroke-width="1.6" {"stroke-dasharray=\"3 3\"" if late else ""}/>')
        if not late:
            mx = X(DUE) + px / 2
            o.append(f'<line x1="{mx:.1f}" x2="{mx:.1f}" y1="{base - 78}" y2="{base}" stroke="{INK}" stroke-width="2"/>')
            o.append(f'<text x="{mx:.1f}" y="{base - 83}" text-anchor="middle" font-size="14" font-weight="700" fill="{INK}">Dec 29</text>')
            lo, hi = X(RANGE[0]), X(RANGE[1]) + px
            o.append(f'<path d="M{lo:.1f} {base + 14}h{hi - lo:.1f}" stroke="{RED}" stroke-width="2"/><path d="M{lo:.1f} {base + 10}v8M{hi:.1f} {base + 10}v8" stroke="{RED}" stroke-width="2"/>')
    # today needle
    tx = X(today) + px / 2
    o.append(f'<line x1="{tx:.1f}" x2="{tx:.1f}" y1="{base - 70 if not late else base - 84}" y2="{base + 4}" stroke="{INK}" stroke-width="1.5" stroke-dasharray="2 2"/>')
    o.append(f'<circle cx="{tx:.1f}" cy="{base}" r="5" fill="{INK}"/>')
    lbl_y = base - 74 if not late else base - 88
    anc, dx = ("start", 6) if tx < 50 else (("end", -4) if not late else ("end", -6))
    o.append(f'<text x="{tx:.1f}" y="{lbl_y}" text-anchor="{anc}" dx="{dx}" font-size="14" font-weight="600" fill="{INK}">Today</text>')
    # labels
    labs = [(LAST, "Dec 1", "start"), (D(2026, 12, 16), "Dec 16", "middle")] if start <= LAST else []
    labs += [(D(2027, 1, 1), "Jan 1", "middle")]
    for d, t, a in labs:
        o.append(f'<text x="{X(d) + (0 if a == "start" else px / 2):.1f}" y="{base + 36}" text-anchor="{a}" font-size="13" fill="{MUT}">{t}</text>')
    o.append("</svg>")
    return "".join(o)


def upcoming():
    rows = [("Dec 29", D(2026, 12, 29), RANGE, False, "Dec 27 – Jan 1"),
            ("Jan 26", D(2027, 1, 26), (D(2027, 1, 22), D(2027, 1, 30)), True, "Jan 22 – 30"),
            ("Feb 23", D(2027, 2, 23), (D(2027, 2, 18), D(2027, 2, 28)), True, "Feb 18 – 28")]
    o = []
    for lab, ml, (lo, hi), e, txt in rows:
        L = (lo - ml).days
        W = (hi - lo).days + 1
        # map -6..+6 days onto bar width
        left = (L + 6) / 13 * 100
        width = W / 13 * 100
        o.append(f'<b>{lab}</b><div class="bar"><i class="{"e" if e else ""}" style="left:{left:.1f}%;width:{width:.1f}%"></i><s style="left:calc({6.5 / 13 * 100:.1f}% - 1px)"></s></div><small>{txt}</small>')
    return '<div class="up">' + "".join(o) + "</div>"


def home():
    return f"""
<div class="top"><span>Wednesday, December 23</span><button class="ib" aria-label="Settings">{icon('gear', 24)}</button></div>
<div class="hero"><h1>Period likely in about 6 days</h1>
<p>Most likely <b>Tuesday, Dec 29</b>, and probably between Dec 27 and Jan 1.</p></div>
<div class="rw">{runway(TODAY)}</div>
<p class="cap">Hill: how likely each start day is. Blue: estimated fertile days, not birth control.</p>
<div class="sec"><h2>Day 23 <em>· probably luteal (estimated)</em></h2><p>Bloating, tender breasts and lower energy are common now. It varies a lot.</p></div>
<div class="sec"><h2>Next three <em>· less certain further out</em></h2>{upcoming()}</div>
<div class="acts"><button class="pri">Period started</button><button class="scd">Log today</button><button class="scd sq" aria-label="Calendar">{icon('cal', 24)}</button></div>"""


def home_during():
    return f"""
<div class="top"><span>Tuesday, December 1</span><button class="ib" aria-label="Settings">{icon('gear', 24)}</button></div>
<div class="hero"><h1>Day 1 of your period</h1>
<p>Yours usually last about 5 days, so it will likely end around <b>Saturday, Dec 5</b>.</p></div>
<div class="rw">{runway(LAST, logged=1, fert=False)}</div>
<p class="cap">Solid: logged. Dashed: the days it usually lasts. The hill is your next period, about four weeks out.</p>
<div class="sec"><h2>Menstrual phase</h2><p>Cramps, lower back pain and tiredness are common in the first couple of days.</p></div>
<div class="toast">Period started today. Calendar updated.<button>Undo</button></div>
<div class="acts"><button class="pri">Period ended</button><button class="scd">Log today</button><button class="scd sq" aria-label="Calendar">{icon('cal', 24)}</button></div>"""


def home_late():
    return f"""
<div class="top"><span>Monday, January 4</span><button class="ib" aria-label="Settings">{icon('gear', 24)}</button></div>
<div class="hero"><h1>Period is 6 days later than predicted</h1>
<p>We expected it around Dec 29. It could start any day now. Stress, illness and travel can all delay a period.</p></div>
<div class="rw">{runway(LATE_TODAY, start=D(2026, 12, 1), days=37, late=True)}</div>
<p class="cap">Dashed hill: the earlier forecast. Phase and fertile estimates are paused until your period starts.</p>
<div class="box"><p>If pregnancy is possible, a home test is reliable from the first day of a missed period.</p>
<div class="row"><button class="lnk">Got it</button><button class="lnk">Don't show again</button></div></div>
<div class="acts"><button class="pri">Period started</button><button class="scd">Earlier day</button><button class="scd sq" aria-label="Calendar">{icon('cal', 24)}</button></div>"""


def cal_cell(d, month, today):
    cls = ["c"]
    run = ""
    if d.month != month:
        cls.append("o")
    prev, nxt = d - ONE, d + ONE
    if d in LOGGED:
        cls.append("lg")
        run = '<i class="run"></i>'
        if prev not in LOGGED:
            cls.append("rs")
        if nxt not in LOGGED:
            cls.append("re")
    else:
        h = heat(d)
        if h and d > today:
            cls.append("pr")
            run = f'<i class="run" style="opacity:{0.3 + 0.7 * h:.2f}"></i>'
            if not (heat(prev) and prev > today):
                cls.append("rs")
            if not heat(nxt):
                cls.append("re")
        if in_(d, FERT_LIKELY):
            cls.append("fl")
        elif in_(d, FERT_POSSIBLE):
            cls.append("fp")
    if d == today:
        cls.append("td")
    if d in TAGS:
        cls.append("tg")
    return f'<div class="{" ".join(cls)}">{run}<span class="n"><span>{d.day}</span></span><i class="fb"></i></div>'


def calendar():
    cells = month_cells(2026, 12)
    grid = "".join(cal_cell(d, 12, TODAY) for d in cells)
    hist = "".join(
        f'<span>{fmt(s)}</span><div class="t" style="width:{L / 35 * 100:.0f}%"><i style="width:{p / L * 100:.0f}%"></i></div><b>{L}</b>'
        for s, L, p in HISTORY)
    return f"""
<div class="mh"><h1>December</h1><button class="ib" aria-label="Previous month">{icon('chevl')}</button><button class="ib" aria-label="Next month">{icon('chev')}</button></div>
<div class="wd"><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span></div>
<div class="grid">{grid}</div>
<div class="keys"><span><i style="background:{RED}"></i>Logged</span><span><i style="background:repeating-linear-gradient(135deg,{RED} 0 2px,transparent 2px 6px)"></i>Predicted, solid = likelier</span><span><i style="height:5px;background:{BLUE}"></i>Fertile, likely</span><span><i style="height:3px;background:repeating-linear-gradient(90deg,{BLUE} 0 3px,transparent 3px 6px)"></i>Fertile, possible</span></div>
<p class="cap" style="margin-top:8px">Estimated fertile days Dec 11–16, possible Dec 7–20. From dates alone; not birth control.</p>
<div class="sec"><h2>Recent cycles <em>· usually 27 to 29 days</em></h2><div class="hist">{hist}</div></div>
<div class="acts"><button class="scd" style="flex:1">Back to today</button></div>"""


def log_page():
    sym_on = {"Bloating", "Tender breasts", "Tired"}
    week = ""
    for i, d in enumerate([D(2026, 12, 20) + ONE * k for k in range(7)]):
        cls = "on" if d == TODAY else ""
        week += f'<button class="{cls}"><small>{d.strftime("%a")[0]}</small><b>{d.day}</b></button>'
    scale = "".join(f'<button class="{"on" if f == "None" else ""}">{f}</button>' for f in ["None"] + FLOWS)
    chk = icon('check', 16, 2.6)
    two = "".join(f'<div class="ck{" on" if s in sym_on else ""}"><i>{chk if s in sym_on else ""}</i>{s}</div>' for s in SYMPTOMS)
    pills = "".join(f'<button class="pill{" on" if m == "Sensitive" else ""}">{m}</button>' for m in MOODS)
    return f"""
<div class="lt"><button class="ib" aria-label="Close">{icon('x')}</button><h1>Wed, Dec 23</h1><span style="width:44px"></span></div>
<div class="week">{week}</div>
<h2 class="lh">Flow</h2><div class="scale">{scale}</div>
<h2 class="lh">Symptoms</h2><div class="two">{two}</div>
<h2 class="lh">Mood</h2><div class="pills">{pills}</div>
<div class="nt">Anything else? (optional)</div>
<p class="saved">{icon('check', 16, 2.2)}Saved as you tap. Tags don't change predictions.</p>"""


def settings():
    sw = lambda on=False: f'<i class="sw2{" on" if on else ""}"></i>'
    return f"""
<div class="top"><span></span><button class="ib" aria-label="Close">{icon('x')}</button></div>
<h1 class="sh1">Settings</h1>
<div class="sg"><h2>Backup</h2>
<p class="big2">Sync sent 2 days ago</p>
<p style="margin-top:4px;font-size:15px;color:var(--mut);line-height:1.45">Monday, Dec 21, 8:14 PM. Encrypted, about 14 KB, to iCloud Drive › Shortcuts › Cycle. You saw "Synced" from the Shortcut if it worked.</p>
<div class="btns"><button class="ob2 f">{icon('cloud', 20)}Back up now</button><button class="ob2">{icon('shield', 20)}Verify backup</button></div>
</div>
<div class="sg"><h2>Cycle Sync shortcut</h2>
<div class="sr">Installed<span class="v">Version 3</span></div>
<div class="sr">This app expects<span class="v">Version 4</span></div>
<div class="sr"><span class="a">Get the updated shortcut</span><span class="v">Choose Replace, not Keep Both</span></div></div>
<div class="sg"><h2>Calendar</h2>
<div class="sr">Calendar<span class="v">Personal (Google)</span></div>
<div class="sr">Event name<span class="v">🌸</span></div>
<div class="sr">Alert<span class="v">1 day before, 9:00 AM</span></div>
<div class="sr">How many periods ahead<span class="v">3</span></div>
<small>Only predicted dates go to your calendar. History stays in the app.</small></div>
<div class="sg"><h2>Things that change your cycle</h2>
<div class="sr">Hormonal birth control{sw()}</div>
<div class="sr">Pregnant{sw()}</div>
<div class="sr">Postpartum or breastfeeding{sw()}</div>
<div class="sr">Birth year<span class="v">1994</span></div>
<small>Turning one on pauses or adjusts predictions. Birth year tunes the usual ranges.</small></div>
<div class="sg"><h2>Your data</h2>
<div class="sr"><span class="a">Export backup file</span></div>
<div class="sr"><span class="a">Restore from a backup</span><span class="v">Replaces this phone's data</span></div>
<div class="sr"><span class="a">Change backup password</span></div>
<small>App 1.0. Nothing leaves this phone except your encrypted backup and the calendar dates.</small></div>
<div style="height:40px"></div>"""


def onboarding():
    return f"""
<div class="top"><button class="ib" aria-label="Back">{icon('chevl')}</button><span>Step 4 of 5</span></div>
<div class="obh"><h1>Add the Cycle Sync shortcut</h1>
<p>It saves your encrypted backup to your iCloud Drive and puts predicted periods on your calendar. Nothing goes anywhere else.</p></div>
<ol class="steps">
<li class="dn"><span class="no">{icon('check', 16, 2.6)}</span><div><b>Download the shortcut</b><span>Opens in Shortcuts.</span></div></li>
<li class="dn"><span class="no">{icon('check', 16, 2.6)}</span><div><b>Tap Add Shortcut</b><span>Keep the name "Cycle Sync".</span></div></li>
<li><span class="no">3</span><div><b>Run a test sync</b><span>Your phone jumps to Shortcuts. Choose Always Allow, then swipe back here.</span><button class="ob2 f">Run test sync</button></div></li>
</ol>
<div class="box"><p>Every sync makes that same quick jump. You'll see a "Synced" notice when it worked.</p></div>
<div class="acts"><button class="pri" style="background:var(--ink)">I saw "Synced"</button></div>"""


def states():
    def s(k, h, p, extra=""):
        return f'<div class="s1"><div class="k">{k}</div><h2>{h}</h2><p>{p}</p>{extra}</div>'
    b = lambda a, c: f'<div class="btns"><button class="ob2 f">{a}</button><button class="ob2">{c}</button></div>'
    return f"""<div class="stt"><h1>Headline at each status</h1>
<p style="font-size:15px;color:var(--mut);margin-bottom:10px">The sentence carries the state; the runway below it changes to match.</p>
{s('During a period', 'Day 2 of your period', 'Usually about 5 days. The red button becomes Period ended.', '<div class="btns"><button class="ob2 f">Period ended</button></div>')}
{s('New, no history', 'Period likely in about 3 weeks', 'Based on typical cycles, between Dec 23 and Jan 6. This gets more personal as you log.')}
{s('On track', 'Period likely in about 6 days', 'Most likely Tuesday, Dec 29, and probably between Dec 27 and Jan 1.')}
{s('Due', 'Your period could start any day now', 'Still within your usual range, which ends Jan 1.')}
{s('Late', 'Period is 6 days later than predicted', 'Cycles vary. If pregnancy is possible, a home test is reliable from the first day of a missed period.')}
{s('Very late', 'Did you have a period you didn\'t log?', '52 days is much longer than your usual 28. We\'ve paused dates until you answer.', b('Yes, add it', "No, it's just long"))}
{s('60+ days', 'No dates for now: 64 days since your last period', "Did you miss logging one? If not, and it isn't pregnancy or birth control, it's worth mentioning to a doctor. Age 40+: common around perimenopause.")}
{s('Backup reminder', 'Your last backup is 9 days older than your changes', 'Shown as a line above the headline with one button.', '<div class="btns"><button class="ob2 f">Back up now</button></div>')}
{s('90+ days', "It's been 92 days since your last logged period", "If that isn't expected (pregnancy, birth control or menopause), it's worth mentioning to a doctor. This app can't diagnose anything.")}
{s('Irregular', 'Next period between Dec 20 and Jan 9', 'Your cycles vary more than average, so we show a wider range and don\'t estimate ovulation.')}
</div>"""


SCREENS = [
    ("home", "Home, on track", 844, home),
    ("during", "Home, during period", 844, home_during),
    ("late", "Home, late", 844, home_late),
    ("states", "Status ladder", 1780, states),
    ("cal", "Calendar and history", 844, calendar),
    ("log", "Daily log", 1010, log_page),
    ("settings", "Settings and sync", 1490, settings),
    ("onboard", "Onboarding: install Shortcut", 844, onboarding),
]
