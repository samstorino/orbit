"""Variant 3: Clue-style. Cycle wheel home with draggable day marker, center + tab for tracking,
colored category tiles, calendar with category-colored dots."""
import math
from common import *
from common import gi

KEY = "3"
NAME = "Clue-style"
SOURCE = "Clue"
LINE = ("The whole cycle as one wheel: where you are, what's logged, the fertile estimate and where the "
        "next period probably lands, with a big + in the tab bar for tracking.")
TRADEOFF = ("Best at 'where am I in my cycle' and shows the range as a shape, but a wheel is less "
            "familiar to a Flo user and the dates need reading under it.")

RED = "#c8102e"
RED_M = "#e2445c"
RED_L = "#f6b9c3"
PINK_L = "#fbe1e6"
TEAL = "#00787a"
TEAL_M = "#3fb8b3"
TEAL_L = "#c9ecea"
INK = "#1b1b1f"
GREY = "#5f6066"
FLOWC = {"Light": "#ef8a9a", "Medium": RED_M, "Heavy": RED}
CAT = {"flow": RED, "sym": "#9a4600", "mood": "#7a5c00", "note": "#4b5bb5"}
CATL = {"flow": "#fde3e7", "sym": "#ffe7d1", "mood": "#fff1bf", "note": "#e3e7fb"}

CSS = f"""
.v3{{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Rounded","SF Pro Text",system-ui,sans-serif;color:{INK};background:#fff}}
.v3 .top{{display:flex;justify-content:space-between;align-items:center;padding:2px 12px 0}}
.v3 .top h1{{font-size:17px;font-weight:700}}
.v3 .ib{{width:44px;height:44px;border-radius:22px;border:0;display:grid;place-items:center;background:#f3f1f4;color:{INK}}}
.v3 .ib.red{{background:{PINK_L};color:{RED}}}
.v3 .wheel{{position:relative;width:300px;height:300px;margin:0 auto}}
.v3 .wheel svg{{position:absolute;inset:0}}
.v3 .ctr{{position:absolute;inset:54px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}}
.v3 .ctr .k{{font-size:15px;color:{GREY};font-weight:600}}
.v3 .ctr .n{{font-size:40px;font-weight:800;line-height:1.05;letter-spacing:-.02em;margin:2px 0}}
.v3 .ctr .s{{font-size:15px;color:{INK}}}
.v3 .ctr .ph{{margin-top:8px;font-size:14px;font-weight:600;color:{TEAL};display:inline-flex;gap:4px;align-items:center;min-height:32px;padding:0 12px;border-radius:16px;background:#eef8f7}}
.v3 .pcard{{margin:4px 20px 0;padding:12px 14px;border-radius:16px;background:#faf7f8;display:flex;gap:12px;align-items:center}}
.v3 .pcard .sw{{width:12px;align-self:stretch;border-radius:5px;background:repeating-linear-gradient(135deg,{RED_M} 0 2px,{PINK_L} 2px 5px)}}
.v3 .pcard b{{font-size:17px}}
.v3 .pcard p{{font-size:14px;color:{GREY}}}
.v3 .pcard .tag{{margin-left:auto;font-size:12px;font-weight:700;color:{GREY};border:1.5px solid #d8d4da;border-radius:10px;padding:2px 8px}}
.v3 .tday{{margin:12px 20px 0}}
.v3 .tday h3{{font-size:15px;font-weight:700;margin-bottom:8px}}
.v3 .tiles{{display:flex;gap:8px;flex-wrap:wrap}}
.v3 .mt{{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 12px;border-radius:10px;font-size:14px;font-weight:600}}
.v3 .btn{{height:48px;padding:0 22px;border-radius:14px;border:0;background:{RED};color:#fff;font-size:17px;font-weight:700}}
.v3 .btn.o{{background:#f3f1f4;color:{INK}}}
.v3 .btns{{display:flex;gap:10px;justify-content:center;margin-top:12px}}
.v3 .tab{{position:absolute;left:0;right:0;bottom:0;height:86px;background:#fff;border-top:1px solid #eee;display:grid;grid-template-columns:repeat(5,1fr);padding-top:6px}}
.v3 .tab a{{display:flex;flex-direction:column;align-items:center;gap:2px;font-size:11px;font-weight:600;color:{GREY};text-decoration:none;min-height:44px}}
.v3 .tab a.on{{color:{RED}}}
.v3 .tab .plus{{width:54px;height:54px;border-radius:27px;background:{RED};color:#fff;display:grid;place-items:center;margin-top:-18px;box-shadow:0 6px 16px rgba(200,16,46,.35)}}
.v3 .card{{margin:12px 20px 0;padding:14px 16px;border-radius:16px;background:#f7f5f8}}
.v3 .card h3{{font-size:15px;font-weight:700}}
.v3 .card p{{font-size:15px;line-height:1.4;margin-top:4px;color:#3a3a40}}
/* calendar */
.v3 .mh{{display:flex;align-items:center;justify-content:space-between;padding:0 8px}}
.v3 .mh h2{{font-size:22px;font-weight:800}}
.v3 .wkh{{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));text-align:center;font-size:12px;font-weight:700;color:{GREY};padding:6px 8px}}
.v3 .grid{{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));padding:0 8px;row-gap:4px}}
.v3 .c{{height:50px;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:3px;padding-top:3px}}
.v3 .c span{{width:36px;height:36px;border-radius:12px;display:grid;place-items:center;font-size:16px;font-weight:600}}
.v3 .c.out span{{color:#b9b6bd;font-weight:500}}
.v3 .c.logged span{{background:{RED};color:#fff}}
.v3 .c.pred span{{background:{PINK_L};color:#8f0b22;border:2px dashed {RED}}}
.v3 .c.pred-ml span{{background:{RED_L};color:#7a0a1d;border:2.5px solid {RED}}}
.v3 .c.fert span{{background:{TEAL_L};color:#00494a}}
.v3 .c.ov span{{background:{TEAL_M};color:#00302f}}
.v3 .c.poss span{{color:{TEAL}}}
.v3 .c.today span{{box-shadow:0 0 0 2.5px {INK}}}
.v3 .c .dots{{display:flex;gap:2px;height:5px}}
.v3 .c .dots b{{width:5px;height:5px;border-radius:3px}}
.v3 .key{{display:flex;flex-wrap:wrap;gap:6px 14px;padding:8px 20px 0;font-size:12px;color:#3a3a40}}
.v3 .key span{{display:inline-flex;gap:6px;align-items:center}}
.v3 .key em{{width:14px;height:14px;border-radius:5px;display:inline-block}}
.v3 .dp{{margin:10px 16px 0;padding:12px 14px;border-radius:16px;background:#f7f5f8}}
.v3 .dp h3{{font-size:16px;font-weight:800}}
.v3 .dp p{{font-size:14px;color:#3a3a40;margin-top:2px}}
/* track */
.v3 .th{{display:flex;justify-content:space-between;align-items:center;padding:0 8px}}
.v3 .th h2{{font-size:17px;font-weight:800}}
.v3 .save{{height:44px;padding:0 16px;border-radius:22px;border:0;background:{RED};color:#fff;font-size:16px;font-weight:700}}
.v3 .q{{font-size:22px;font-weight:800;padding:6px 20px 0}}
.v3 .cat{{padding:14px 16px 0}}
.v3 .cat h3{{font-size:15px;font-weight:800;padding:0 4px 8px;display:flex;gap:8px;align-items:center}}
.v3 .cat h3 i{{width:10px;height:10px;border-radius:5px}}
.v3 .tg4{{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}}
.v3 .tile{{height:76px;border-radius:16px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-size:12.5px;font-weight:600;text-align:center;line-height:1.15;padding:0 4px;border:2px solid transparent}}
.v3 .tile.on{{color:#fff}}
.v3 .ta{{margin:0 4px;border-radius:14px;background:#f3f1f4;padding:12px 14px;font-size:16px;min-height:60px}}
/* settings */
.v3 .lt{{font-size:30px;font-weight:800;padding:4px 20px 6px}}
.v3 .gh{{font-size:15px;font-weight:800;padding:16px 20px 6px}}
.v3 .grp{{margin:0 16px;border-radius:16px;background:#f7f5f8;overflow:hidden}}
.v3 .r{{min-height:50px;display:flex;align-items:center;gap:10px;padding:8px 16px;font-size:16px;border-top:1px solid #ebe8ee}}
.v3 .r:first-child{{border-top:0}}
.v3 .r .v{{margin-left:auto;color:{GREY};font-size:15px;text-align:right}}
.v3 .r .a{{color:{RED};font-weight:700}}
.v3 .r .sub{{display:block;font-size:13px;color:{GREY}}}
.v3 .tg{{margin-left:auto;width:51px;height:31px;border-radius:16px;background:#dcd8de;position:relative;flex:none}}
.v3 .tg::after{{content:"";position:absolute;left:2px;top:2px;width:27px;height:27px;border-radius:14px;background:#fff;box-shadow:0 2px 4px rgba(0,0,0,.2)}}
.v3 .gf{{font-size:13px;color:{GREY};padding:6px 24px 0;line-height:1.4}}
.v3 .ok{{color:{TEAL};font-weight:700}}
.v3 .st{{display:flex;gap:14px;align-items:center;padding:14px 20px;border-bottom:1px solid #eee}}
.v3 .st .d h3{{font-size:13px;color:{GREY};font-weight:700}}
.v3 .st .d p{{font-size:15px;line-height:1.4;margin-top:2px}}
.v3 .st .d .btns{{justify-content:flex-start;margin-top:8px}}
.v3 .st .d .btn{{height:44px;font-size:15px;padding:0 14px}}
"""


def polar(cx, cy, r, a):
    t = math.radians(a - 90)
    return cx + r * math.cos(t), cy + r * math.sin(t)


def arc(cx, cy, r, a0, a1):
    x0, y0 = polar(cx, cy, r, a0)
    x1, y1 = polar(cx, cy, r, a1)
    lg = 1 if (a1 - a0) > 180 else 0
    return f"M{x0:.2f} {y0:.2f}A{r} {r} 0 {lg} 1 {x1:.2f} {y1:.2f}"


def wheel(today, n=31, late=False, size=300):
    c, r, w = size / 2, size / 2 - 24, 26
    seg = 360 / n
    parts = []
    for i in range(n):
        d = LAST + ONE * i
        k = kind(d, today)
        col = "#ebe8ee"
        if d in LOGGED and d <= today:
            col = FLOWC.get(FLOW[d], RED_M)
        elif inr(d, (LAST, LAST + ONE * 4)) and d > today:
            col = "url(#h3)"
        elif late and d >= RANGE[0]:
            col = "#c9c6cc" if d <= today else "#ebe8ee"
        elif k == "pred":
            col = "url(#h3)"
        elif k == "pred-ml":
            col = "url(#h3m)"
        elif k == "ov":
            col = TEAL
        elif k == "fert":
            col = TEAL_M
        elif k == "poss":
            col = TEAL_L
        parts.append(f'<path d="{arc(c, c, r, i * seg + 0.9, (i + 1) * seg - 0.9)}" stroke="{col}" stroke-width="{w}" fill="none"/>')
    ti = (today - LAST).days
    ang = (ti + 0.5) * seg
    x, y = polar(c, c, r, ang)
    lx, ly = polar(c, c, r + 26, 0.5 * seg)
    marker = (f'<circle cx="{x:.1f}" cy="{y:.1f}" r="19" fill="#fff" stroke="{INK}" stroke-width="3"/>'
              f'<text x="{x:.1f}" y="{y + 5:.1f}" text-anchor="middle" font-size="14" font-weight="800" fill="{INK}">{ti + 1}</text>')
    _lab = f'<text x="{lx:.1f}" y="{ly + 4:.1f}" text-anchor="middle" font-size="11" font-weight="700" fill="{GREY}">1</text>'
    defs = (f'<defs><pattern id="h3" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)">'
            f'<rect width="5" height="5" fill="{PINK_L}"/><rect width="2" height="5" fill="{RED_M}"/></pattern>'
            f'<pattern id="h3m" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)">'
            f'<rect width="5" height="5" fill="{RED_L}"/><rect width="3" height="5" fill="{RED}"/></pattern></defs>')
    tx0, ty0 = polar(c, c, r - w / 2 - 6, 0)
    tx1, ty1 = polar(c, c, r + w / 2 + 6, 0)
    tick = f'<path d="M{tx0:.1f} {ty0:.1f}L{tx1:.1f} {ty1:.1f}" stroke="{INK}" stroke-width="3" stroke-linecap="round"/>'
    nl = ""
    if not late and today < RANGE[0]:
        a = ((RANGE[0] - LAST).days + 3) * seg
        nx, ny = polar(c, c, r - w / 2 - 16, a)
        nl = f'<text x="{nx:.1f}" y="{ny + 4:.1f}" text-anchor="middle" font-size="11" font-weight="700" fill="#8f0b22">next</text>'
    return f'<svg viewBox="0 0 {size} {size}" width="{size}" height="{size}" aria-hidden="true">{defs}{"".join(parts)}{tick}{nl}{marker}</svg>'


def tab(on):
    items = [("today", "Cycle"), ("cal", "Calendar"), ("plus", ""), ("chart", "History"), ("gear", "Settings")]
    out = []
    for i, n in items:
        if not n:
            out.append(f'<a href="#" aria-label="Track today"><span class="plus">{ic("plus", 28, 2.6)}</span></a>')
        else:
            out.append(f'<a href="#" class="{"on" if n == on else ""}">{ic(i, 26)}{n}</a>')
    return '<nav class="tab">' + "".join(out) + "</nav>"


def top(title):
    return (f'<div class="top"><button class="ib red" aria-label="Log period days">{ic("drop", 22, 2.2)}</button>'
            f'<h1>{title}</h1><button class="ib" aria-label="Phase info">{ic("info", 22)}</button></div>')


def mt(label, cat):
    return f'<span class="mt" style="background:{CATL[cat]};color:{CAT[cat]}">{label}</span>'


def home():
    return f"""{top("Friday, Jan 8")}
<div class="wheel">{wheel(TODAY)}<div class="ctr"><div class="k">Day 23</div><div class="n">6 days</div>
<div class="s">until your period</div><div class="ph">Luteal phase (est.) {ic("down", 14, 2.4) if "down" in P else "›"}</div></div></div>
<div class="pcard"><span class="sw"></span><div><b>Most likely Thu, Jan 14</b><p>Could start Jan 12 – 17</p></div><span class="tag">ESTIMATE</span></div>
<div class="btns" style="margin-top:10px"><button class="btn" style="width:calc(100% - 40px)">Period started</button></div>
<p style="font-size:13px;color:{GREY};text-align:center;margin-top:8px">Teal = fertile estimate, not birth control.</p>
<div class="tday"><h3>Today</h3><div class="tiles">{mt("Bloating", "sym")}{mt("Tender breasts", "sym")}{mt("Calm", "mood")}{mt("Note", "note")}</div></div>
{tab("Cycle")}"""


def during():
    return f"""{top("Friday, Dec 18")}
<div class="wheel">{wheel(DURING)}<div class="ctr"><div class="k">Period</div><div class="n">Day 2</div>
<div class="s">usually about 5 days</div></div></div>
<div class="btns"><button class="btn">Period ended</button><button class="btn o">Edit days</button></div>
<div class="tday"><h3>Today</h3><div class="tiles">{mt("Heavy flow", "flow")}{mt("Cramps", "sym")}{mt("Tired", "sym")}</div></div>
<div class="card"><h3>Next period</h3><p>Most likely Thu, Jan 14 (Jan 12 – 17). Estimate.</p></div>
{tab("Cycle")}"""


def late():
    return f"""{top("Thursday, Jan 21")}
<div class="wheel">{wheel(LATE, n=37, late=True)}<div class="ctr"><div class="k">Day 36</div><div class="n">7 days late</div>
<div class="s">expected Jan 14</div></div></div>
<div class="btns"><button class="btn">Period started</button></div>
<div class="card"><h3>It could still start any day</h3><p>Stress, illness and travel can all delay a period. If pregnancy is possible, a home test is reliable from the first day of a missed period.</p></div>
<div class="card"><h3>Ovulation this cycle</h3><p>Unknown: probably later than estimated, or didn't happen.</p></div>
{tab("Cycle")}"""


def states():
    rows = [
        ("Due · Jan 15", "Your period could start any day now. Still within your usual range (Jan 12 – 17).", ""),
        ("Very late · Jan 31", "It's been 45 days since your last logged period. Did you have a period you didn't log?",
         '<button class="btn">Yes, add it</button><button class="btn o">No</button>'),
        ("Long gap · 60+ days", "No dates for now. If this isn't expected (pregnancy, birth control, breastfeeding), it's worth mentioning to a doctor.",
         '<button class="btn o">I missed logging</button>'),
        ("No prediction · 90+ days", "It's been 90+ days since your last logged period. This app can't diagnose anything; a doctor can help.",
         '<button class="btn o">I missed logging</button>'),
        ("Paused", "On hormonal contraception: the wheel shows logged days only, no predictions or fertile days.",
         '<button class="btn o">Change</button>'),
        ("Awaiting first period", "Tap the drop to log your period when it starts. Predictions begin from there.",
         '<button class="btn">Log period</button>'),
        ("Backup reminder", "A card above the wheel when changes are 7+ days unsaved: 'Not backed up since Dec 30.'",
         '<button class="btn">Back up now</button>'),
        ("Irregular", "Most likely in about 12 days, range Jan 14 – 28. Your cycles vary more than average, so the pink arc is longer and ovulation isn't estimated.", ""),
    ]
    return '<div class="lt">Other states</div>' + "".join(
        f'<div class="st"><div class="d"><h3>{h}</h3><p>{p}</p>{f"<div class=btns>{q}</div>" if q else ""}</div></div>'
        for h, p, q in rows)


DOTS = {D(2026, 12, 17): ["flow", "sym"], D(2026, 12, 18): ["flow", "sym", "mood"], D(2026, 12, 19): ["flow"],
        D(2027, 1, 4): ["sym"], D(2027, 1, 6): ["sym", "mood"], D(2027, 1, 8): ["sym", "mood", "note"]}


def cal():
    cells = []
    for d in month_cells(2027, 1):
        k = kind(d, TODAY)
        out = " out" if d.month != 1 else ""
        dots = "".join(f'<b style="background:{CAT[x]}"></b>' for x in DOTS.get(d, []))
        cells.append(f'<div class="c {k}{out}{" today" if d == TODAY else ""}"><span>{d.day}</span><div class="dots">{dots}</div></div>')
    key = (f'<div class="key"><span><em style="background:{RED}"></em>Period</span><span><em style="background:{PINK_L};border:2px dashed {RED}"></em>Predicted</span>'
           f'<span><em style="background:{TEAL_L}"></em>Fertile (est.)</span><span><b style="color:{TEAL}">5</b>Possibly fertile</span><span><em style="background:{TEAL_M}"></em>Ovulation (est.)</span></div>')
    return f"""<div class="mh"><button class="ib" aria-label="Previous month">{ic("chevl", 20, 2.4)}</button><h2>January 2027</h2><button class="ib" aria-label="Next month">{ic("chev", 20, 2.4)}</button></div>
<div class="wkh">{''.join(f'<div>{x}</div>' for x in ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'])}</div>
<div class="grid">{''.join(cells)}</div>{key}
<div class="dp"><h3>Fri, Jan 8 · Day 23</h3><p>Luteal phase (est.) · Bloating, Tender breasts, Calm, Note</p>
<p>Fertile days are estimates, not birth control.</p></div>{tab("Calendar")}"""


GLY = {"flow": "drop", "sym": "bolt", "mood": "face"}


def tiles(items, sel, cat):
    return '<div class="tg4">' + "".join(
        (f'<div class="tile on" style="background:{CAT[cat]}">' if x in sel else f'<div class="tile" style="background:{CATL[cat]};color:{CAT[cat]}">')
        + f'{gi(x, 22, 2)}<span>{x}</span></div>' for x in items) + "</div>"


def log():
    return f"""<div class="th"><button class="ib" aria-label="Close">{ic("x", 22)}</button><h2>Fri, Jan 8</h2><button class="save">Save</button></div>
<div class="q">How are you today?</div>
<div class="cat"><h3><i style="background:{CAT['flow']}"></i>Bleeding</h3>{tiles(FLOWS, set(), "flow")}</div>
<div class="cat"><h3><i style="background:{CAT['sym']}"></i>Symptoms</h3>{tiles(SYMPTOMS, SEL_SYM, "sym")}</div>
<div class="cat"><h3><i style="background:{CAT['mood']}"></i>Feelings</h3>{tiles(MOODS, SEL_MOOD, "mood")}</div>
<div class="cat"><h3><i style="background:{CAT['note']}"></i>Note</h3><div class="ta">{NOTE}</div></div>"""


def tg():
    return '<span class="tg"></span>'


def settings():
    return f"""<div class="lt">Settings</div>
<div class="gh">Backup</div><div class="grp">
<div class="r"><span>iCloud Drive backup<span class="sub">Sent today 9:12 · 18 KB · all years</span></span><span class="v ok">On</span></div>
<div class="r"><span class="a">Back up now</span></div><div class="r"><span class="a">Verify backup…</span></div>
<div class="r">Shortcut<span class="v">Cycle Sync v3 · up to date</span></div></div>
<div class="gh">Calendar events</div><div class="grp">
<div class="r">Calendar<span class="v">Personal (Google)</span></div><div class="r">Event name<span class="v">🌸</span></div><div class="r">Alert<span class="v">1 day before, 9 AM</span></div>
<div class="r">Periods ahead<span class="v">3</span></div></div>
<div class="gh">Pause predictions</div><div class="grp">
<div class="r">Hormonal contraception{tg()}</div><div class="r">Pregnant{tg()}</div><div class="r">Postpartum or breastfeeding{tg()}</div></div>
<div class="gh">About you</div><div class="grp"><div class="r">Birth year<span class="v">1994</span></div></div>
<div class="gf">Used to tune typical cycle ranges. Optional.</div>
<div class="gh">Your data</div><div class="grp">
<div class="r"><span class="a">Export backup file</span></div><div class="r"><span class="a">Restore from backup…</span></div></div>
<div class="gf">Estimates only. Don't use this app to prevent pregnancy. Version 1.0</div>{tab("Settings")}"""


SCREENS = [("home", "Home, on track", 844, home), ("during", "Home, during period", 844, during),
           ("late", "Home, late", 844, late), ("cal", "Calendar", 844, cal),
           ("log", "Daily log", 1080, log), ("settings", "Settings & backup", 1240, settings),
           ("states", "Other home states", 1440, states)]
