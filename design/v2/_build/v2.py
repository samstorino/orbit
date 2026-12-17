"""Variant 2: Apple Health Cycle Tracking style. Horizontal day-circle timeline, Cycle Log list,
grouped inset sections, striped circles for predicted days, light blue fertile, system look."""
from common import *

KEY = "2"
NAME = "Apple Health-style"
SOURCE = "Apple Health Cycle Tracking"
LINE = ("Native iOS: a sentence on top, a swipeable timeline of day circles (solid = logged, striped = "
        "predicted, blue = fertile), then plain grouped lists for the log, the prediction and history.")
TRADEOFF = ("Clearest about what's an estimate and feels built into the iPhone, but it's calmer and "
            "plainer than Flo, and symptoms are a checklist rather than a one-glance grid.")

RED = "#d70015"     # iOS accessible red
PINK = "#c4134f"    # tint for buttons/links (AA on white and on #f2f2f7)
BLUE = "#7cc8f2"    # fertile fill (marker only, no text on it)
BLUE_D = "#0a63b8"
GREY = "#6c6c70"    # secondaryLabel-ish, AA on #f2f2f7
SEP = "#d1d1d6"

STRIPE = f"repeating-linear-gradient(135deg,{RED} 0 2px,#fff 2px 5px)"

CSS = f"""
.v2{{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;color:#000;background:#f2f2f7}}
.v2 .nav{{display:flex;justify-content:space-between;align-items:center;padding:0 8px 0 16px;height:44px}}
.v2 .nav a,.v2 .lnk{{color:{PINK};font-size:17px;text-decoration:none;min-height:44px;display:inline-flex;align-items:center;padding:0 8px;background:none;border:0}}
.v2 .lt{{font-size:34px;font-weight:700;letter-spacing:.01em;padding:0 16px 6px;line-height:1.15}}
.v2 .sum{{text-align:center;padding:6px 16px 0}}
.v2 .sum .c{{font-size:13px;color:{GREY};font-weight:600}}
.v2 .sum .h{{font-size:28px;font-weight:700;line-height:1.15;margin-top:2px}}
.v2 .sum .s{{font-size:15px;color:#3a3a3c;margin-top:4px}}
.v2 .tl{{position:relative;display:grid;grid-template-columns:repeat(11,1fr);padding:14px 6px 6px;margin-top:8px}}
.v2 .big{{display:block;margin:10px 16px 0;width:calc(100% - 32px);height:50px;border-radius:14px;border:0;background:{PINK};color:#fff;font-size:17px;font-weight:600}}
.v2 .tl::after{{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#f2f2f7 0,transparent 12%,transparent 88%,#f2f2f7 100%);pointer-events:none}}
.v2 .td{{display:flex;flex-direction:column;align-items:center;gap:3px;font-size:12px;color:{GREY};min-height:44px;min-width:42px}}
.v2 .td .n{{font-size:15px;color:#000;font-weight:500;width:28px;height:24px;display:grid;place-items:center;border-radius:12px}}
.v2 .td.sel .n{{background:#000;color:#fff;font-weight:700}}
.v2 .td .o{{width:34px;height:34px;border-radius:17px;border:1.5px solid #c7c7cc;background:#fff}}
.v2 .td.logged .o{{background:{RED};border-color:{RED}}}
.v2 .td.pred .o,.v2 .td.pred-ml .o{{background:{STRIPE};border-color:{RED}}}
.v2 .td.pred-ml .o{{box-shadow:0 0 0 2px #fff,0 0 0 4px {RED}}}
.v2 .td.fert .o{{background:{BLUE};border-color:{BLUE}}}
.v2 .td.ov .o{{background:{BLUE};border:2px solid {BLUE_D}}}
.v2 .td.poss .o{{border:1.5px dashed {BLUE_D}}}
.v2 .td.lateg .o{{background:repeating-linear-gradient(135deg,#8e8e93 0 2px,#fff 2px 5px);border-color:#8e8e93}}
.v2 .td i{{width:5px;height:5px;border-radius:3px;background:#8944ab}}
.v2 .td i.no{{background:transparent}}
.v2 .hint{{text-align:center;font-size:13px;color:{GREY};padding:2px 0 0}}
.v2 .gh{{font-size:13px;color:{GREY};padding:18px 32px 6px;text-transform:uppercase;letter-spacing:.02em}}
.v2 .gh.bigh{{text-transform:none;letter-spacing:0;font-size:22px;font-weight:700;color:#000;padding:20px 20px 8px}}
.v2 .grp{{margin:0 16px;background:#fff;border-radius:12px;overflow:hidden}}
.v2 .r{{min-height:44px;display:flex;align-items:center;gap:12px;padding:10px 16px;font-size:17px;position:relative}}
.v2 .r + .r::before{{content:"";position:absolute;top:0;left:16px;right:0;height:.5px;background:{SEP}}}
.v2 .r.ind + .r.ind::before{{left:58px}}
.v2 .r .v{{margin-left:auto;color:{GREY};text-align:right;font-size:17px}}
.v2 .r .v.b{{color:#000;font-weight:600}}
.v2 .r svg.ch{{color:#c4c4c6;flex:none;margin-right:-4px}}
.v2 .r .a{{color:{PINK}}}
.v2 .r .sub{{font-size:13px;color:{GREY};display:block}}
.v2 .r .ck{{margin-left:auto;color:{PINK}}}
.v2 .gf{{font-size:13px;color:{GREY};padding:6px 32px 0;line-height:1.4}}
.v2 .ico{{width:29px;height:29px;border-radius:7px;display:grid;place-items:center;color:#fff;flex:none}}
.v2 .tg{{margin-left:auto;width:51px;height:31px;border-radius:16px;background:#e9e9ea;position:relative;flex:none}}
.v2 .tg::after{{content:"";position:absolute;left:2px;top:2px;width:27px;height:27px;border-radius:14px;background:#fff;box-shadow:0 2px 4px rgba(0,0,0,.2)}}
.v2 .tg.on{{background:#34c759}}.v2 .tg.on::after{{left:22px}}
.v2 .card{{margin:12px 16px 0;background:#fff;border-radius:12px;padding:14px 16px}}
.v2 .card h3{{font-size:17px;font-weight:600}}
.v2 .card p{{font-size:15px;color:#3a3a3c;margin-top:4px;line-height:1.4}}
.v2 .card .bt{{display:flex;gap:8px;margin-top:12px}}
.v2 .pill{{height:44px;padding:0 18px;border-radius:22px;border:0;font-size:17px;font-weight:600;background:{PINK};color:#fff}}
.v2 .pill.g{{background:#e5e5ea;color:#000}}
.v2 .hist{{display:flex;gap:2px;margin-top:6px}}
.v2 .hist b{{width:6px;height:6px;border-radius:3px;background:#d1d1d6}}
.v2 .hist b.p{{background:{RED}}}
.v2 .hist b.f{{background:{BLUE}}}
.v2 .tab{{position:absolute;left:16px;right:16px;bottom:26px;height:62px;border-radius:31px;background:rgba(255,255,255,.82);
  backdrop-filter:blur(20px);box-shadow:0 4px 24px rgba(0,0,0,.12),inset 0 0 0 .5px rgba(0,0,0,.06);display:grid;grid-template-columns:repeat(3,1fr);padding:5px}}
.v2 .tab a{{display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:11px;font-weight:600;color:#3a3a3c;text-decoration:none;border-radius:26px;gap:1px}}
.v2 .tab a.on{{color:{PINK};background:rgba(196,19,79,.1)}}
/* calendar */
.v2 .wkh{{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));text-align:center;font-size:13px;color:{GREY};padding:4px 8px;border-bottom:.5px solid {SEP};background:#f9f9f9}}
.v2 .mon{{background:#fff;padding:8px 8px 6px}}
.v2 .mon h2{{font-size:20px;font-weight:700;padding:2px 12px 2px}}
.v2 .grid{{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));row-gap:2px}}
.v2 .c{{height:40px;display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative}}
.v2 .c span{{width:34px;height:34px;border-radius:17px;display:grid;place-items:center;font-size:17px}}
.v2 .c.out span{{visibility:hidden}}
.v2 .c.logged span{{background:{RED};color:#fff;font-weight:600}}
.v2 .c.pred span,.v2 .c.pred-ml span{{background:repeating-linear-gradient(135deg,rgba(215,0,21,.28) 0 2px,#fff 2px 5px);box-shadow:inset 0 0 0 1.5px {RED};font-weight:600}}
.v2 .c.pred-ml span{{box-shadow:inset 0 0 0 2.5px {RED}}}
.v2 .c.fert span{{background:#d4ecfa;color:#00315e}}
.v2 .c.ov span{{background:#d4ecfa;color:#00315e;box-shadow:inset 0 0 0 2px {BLUE_D};font-weight:600}}
.v2 .c.poss span{{border:1.5px dashed {BLUE_D};color:#00315e}}
.v2 .c.today span{{color:{PINK};font-weight:700;text-decoration:underline;text-underline-offset:3px}}
.v2 .c.today.logged span{{color:#fff}}
.v2 .c i{{position:absolute;bottom:0;width:5px;height:5px;border-radius:3px;background:#8944ab}}
.v2 .key{{display:flex;flex-wrap:wrap;gap:6px 14px;padding:10px 20px;font-size:13px;color:#3a3a3c;background:#fff;border-top:.5px solid {SEP}}}
.v2 .key span{{display:inline-flex;align-items:center;gap:6px}}
.v2 .key em{{width:14px;height:14px;border-radius:7px;display:inline-block}}
/* sheet */
.v2 .sheet{{position:absolute;left:0;right:0;top:58px;bottom:0;background:#f2f2f7;border-radius:12px 12px 0 0;box-shadow:0 -1px 0 rgba(0,0,0,.05)}}
.v2 .dimbg{{position:absolute;inset:0;background:#8a8a8e}}
.v2 .sh-nav{{display:flex;justify-content:space-between;align-items:center;padding:8px 8px 0;height:52px}}
.v2 .sh-nav h2{{font-size:17px;font-weight:600}}
.v2 .seg{{margin:0 16px;display:grid;grid-template-columns:repeat(5,1fr);background:#e3e3e8;border-radius:9px;padding:2px;height:36px}}
.v2 .seg span{{display:grid;place-items:center;font-size:13px;font-weight:500;border-radius:7px}}
.v2 .seg span.on{{background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.12);font-weight:600}}
.v2 .cols{{display:grid;grid-template-columns:1fr 1fr}}
.v2 .cols .r{{font-size:16px;padding:10px 12px 10px 16px}}
.v2 .cols .r::before{{display:none}}
.v2 .cols .r{{border-top:.5px solid {SEP}}}
.v2 .cols .r:nth-child(-n+2){{border-top:0}}
.v2 .cols .r:nth-child(odd){{border-right:.5px solid {SEP}}}
.v2 .cols .r .ck{{width:22px;height:22px;border-radius:11px;border:1.5px solid #c7c7cc;display:grid;place-items:center;flex:none}}
.v2 .cols .r.on .ck{{background:{PINK};border-color:{PINK};color:#fff}}
.v2 .tx{{min-height:80px;align-items:flex-start;color:#000}}
"""


def tab(on):
    items = [("today", "Cycle"), ("cal", "Calendar"), ("gear", "Settings")]
    return '<nav class="tab">' + "".join(
        f'<a href="#" class="{"on" if n == on else ""}">{ic(i, 24)}{n}</a>' for i, n in items) + "</nav>"


def timeline(center, late=False):
    out = []
    for k in range(-4, 5):
        d = center + ONE * k
        c = kind(d, center)
        if late and d >= center:
            c = "lateg"
        if late and d < center and c in ("pred", "pred-ml"):
            c = ""
        dot = "" if d in TAGGED and d <= center else " no"
        out.append(f'<div class="td {c} {"sel" if k == 0 else ""}"><span>{"SMTWTFS"[(d.weekday() + 1) % 7]}</span>'
                   f'<span class="n">{d.day}</span><span class="o"></span><i class="{dot}"></i></div>')
    return '<div class="tl">' + "".join(out) + "</div>"


CHEV = ic("chev", 16, 2.4).replace("<svg", '<svg class="ch"')


def r(label, value="", chev=True, cls="", vcls=""):
    v = f'<span class="v {vcls}">{value}</span>' if value else '<span class="v"></span>'
    c = CHEV if chev else ""
    return f'<div class="r {cls}">{label}{v}{c}</div>'


def head(title="Cycle Tracking", right="Add Period"):
    return f'<div class="nav"><span></span><a href="#">{right}</a></div><div class="lt">{title}</div>'


def hist():
    rows = []
    for start, L, p in [("Dec 17", 0, 5), ("Nov 19", 28, 5), ("Oct 21", 29, 4)]:
        n = L or 23
        dots = "".join(f'<b class="{"p" if k < p else ""}"></b>' for k in range(n))
        lab = f"Current cycle: {n} days" if not L else f"{L} days"
        rows.append(f'<div class="r" style="display:block"><span style="font-size:15px;font-weight:600">{lab}</span>'
                    f'<span class="sub">Started {start}</span><div class="hist">{dots}</div></div>')
    return "".join(rows)


def home():
    return f"""{head()}
<div class="sum"><div class="c">FRI, JAN 8 · CYCLE DAY 23</div><div class="h">Period likely in 6 days</div>
<div class="s">Thu, Jan 14 · range Jan 12 – 17</div></div>
{timeline(TODAY)}<button class="big">Log Period</button><div class="hint" style="padding-top:6px">Or tap any day's circle</div>
<div class="gh">Cycle Log</div><div class="grp">
{r("Period", "None")}{r("Symptoms", "Bloating, Tender breasts")}{r("Mood", "Calm")}{r("Notes", "1")}
</div>
<div class="gh">Prediction</div><div class="grp">
{r("Next period", "Thu, Jan 14", False, vcls="b")}{r("Likely range", "Jan 12 – 17", False)}
{r("Phase", "Luteal (estimated)")}</div>
<div class="gf">Estimates from your last 5 cycles. Fertile window (estimate) Dec 27 – Jan 1, possibly Dec 23 – Jan 5. Don't use these estimates as birth control.</div>
<div class="gh bigh">Your Cycles</div>
<div class="gh" style="padding-top:0">Cycle History</div><div class="grp">{hist()}</div>
<div class="gh">Statistics</div><div class="grp">{r("Typical cycle", "28 days (27 – 29)", False)}{r("Typical period", "5 days", False)}{r("Variation", "Regular", False)}</div>
<div style="height:110px"></div>
{tab("Cycle")}"""


def during():
    return f"""{head()}
<div class="sum"><div class="c">FRI, DEC 18</div><div class="h">Period: Day 2</div>
<div class="s">Usually about 5 days</div></div>
{timeline(DURING)}
<div class="card"><h3>Has your period ended?</h3><p>Tell us when it stops so the next prediction stays accurate.</p>
<div class="bt"><button class="pill">Ended today</button><button class="pill g">Pick a day</button></div></div>
<div class="gh">Cycle Log</div><div class="grp">
{r("Period", "Heavy", vcls="b")}{r("Symptoms", "Cramps, Tired")}{r("Mood", "Sensitive")}{r("Notes", "")}
</div>
<div class="gh">Prediction</div><div class="grp">
{r("Next period", "Thu, Jan 14", False, vcls="b")}{r("Likely range", "Jan 12 – 17", False)}</div>
{tab("Cycle")}"""


def late():
    return f"""{head()}
<div class="sum"><div class="c">THU, JAN 21 · CYCLE DAY 36</div><div class="h">Period 7 days late</div>
<div class="s">Expected Jan 14. It could still start any day.</div></div>
{timeline(LATE, late=True)}<button class="big">Log Period</button><div class="hint" style="padding-top:6px">Grey stripes: could start any day</div>
<div class="gh">Cycle Log</div><div class="grp">{r("Period", "None")}{r("Symptoms", "")}</div>
<div class="gh">About this cycle</div><div class="grp">
<div class="r" style="display:block;font-size:15px;line-height:1.4">Stress, illness and travel can all delay a period. If pregnancy is possible, a home test is reliable from the first day of a missed period.</div>
{r("Ovulation this cycle", "Unknown", False)}</div>
<div class="gf">Ovulation was probably later than estimated, or didn't happen.</div>
{tab("Cycle")}"""


def states():
    rows = [
        ("Due · Jan 15", "Period could start any day", "Still within your usual range, Jan 12 – 17.", ""),
        ("Very late · Jan 31", "It's been 45 days", "Did you have a period you didn't log?",
         '<button class="pill">Yes, add it</button><button class="pill g">No</button>'),
        ("Long gap · 60+ days", "No prediction for now", "If this isn't expected (pregnancy, birth control, breastfeeding), it's worth mentioning to a doctor.",
         '<button class="pill g">I missed logging</button>'),
        ("No prediction · 90+ days", "90+ days since your last period", "This app can't diagnose anything. A doctor can help work out why.",
         '<button class="pill g">I missed logging</button>'),
        ("Paused · Cycle factor", "Predictions paused", "Hormonal contraception is on. You can still log bleeding and symptoms.",
         '<button class="pill g">Cycle Factors</button>'),
        ("Awaiting first period", "Log your next period", "Predictions start once you log a period.",
         '<button class="pill">Add Period</button>'),
        ("Backup reminder · 7+ days unsaved", "Not backed up since Dec 30", "Shown above the timeline until you back up.",
         '<button class="pill">Back Up Now</button>'),
        ("Irregular", "Period likely in about 12 days", "Range Jan 14 – 28. Your cycles vary more than average, so the range is wider and ovulation isn't estimated.", ""),
    ]
    return '<div class="lt" style="font-size:28px;padding-top:6px">Other states</div>' + "".join(
        f'<div class="gh">{h}</div><div class="card" style="margin-top:0"><h3>{t}</h3><p>{p}</p>'
        f'{f"<div class=bt>{q}</div>" if q else ""}</div>' for h, t, p, q in rows)


def cal():
    def mon(y, m, title):
        cells = []
        for d in month_cells(y, m):
            if d.month != m:
                cells.append('<div class="c out"><span>.</span></div>')
                continue
            k = kind(d, TODAY)
            cls = k + (" today" if d == TODAY else "")
            dot = "<i></i>" if d in TAGGED else ""
            cells.append(f'<div class="c {cls}"><span>{d.day}</span>{dot}</div>')
        return f'<div class="mon"><h2>{title}</h2><div class="grid">{"".join(cells)}</div></div>'
    key = (f'<div class="key"><span><em style="background:{RED}"></em>Period</span>'
           f'<span><em style="background:{STRIPE};box-shadow:inset 0 0 0 1.5px {RED}"></em>Predicted</span>'
           f'<span><em style="background:#d4ecfa"></em>Fertile (estimate)</span>'
           f'<span><em style="border:1.5px dashed {BLUE_D}"></em>Possibly fertile</span>'
           f'<span><em style="background:#8944ab;width:6px;height:6px"></em>Logged</span>'
           f'<span style="width:100%;color:{GREY}">Fertile days are estimates, not birth control.</span></div>')
    return f"""<div class="nav"><a href="#">Today</a><b style="font-size:17px">Calendar</b><a href="#">Edit</a></div>
<div class="wkh">{''.join(f'<div>{x}</div>' for x in 'SMTWTFS')}</div>
{mon(2026, 12, "December")}{mon(2027, 1, "January 2027")}{key}{tab("Calendar")}"""


def log():
    def checks(items, sel):
        return '<div class="grp cols">' + "".join(
            f'<div class="r {"on" if x in sel else ""}"><span>{x}</span><span class="ck">{ic("check", 14, 3) if x in sel else ""}</span></div>'
            for x in items) + "</div>"
    return f"""<div class="dimbg"></div><div class="sheet">
<div class="sh-nav"><a class="lnk" href="#">Cancel</a><h2>Fri, Jan 8</h2><a class="lnk" href="#" style="font-weight:600">Done</a></div>
<div class="gh" style="padding-top:6px">Flow</div>
<div class="seg"><span class="on">None</span><span>Spotting</span><span>Light</span><span>Medium</span><span>Heavy</span></div>
<div class="gh">Symptoms</div>{checks(SYMPTOMS, SEL_SYM)}
<div class="gh">Mood</div>{checks(MOODS, SEL_MOOD)}
<div class="gh">Notes</div><div class="grp"><div class="r tx">{NOTE}</div></div></div>"""


def tg(on):
    return f'<span class="tg {"on" if on else ""}"></span>'


def sq(name, color):
    return f'<span class="ico" style="background:{color}">{ic(name, 17, 2.2)}</span>'


def settings():
    return f"""<div class="nav"></div><div class="lt">Settings</div>
<div class="gh">Backup</div><div class="grp">
<div class="r ind">{sq("cloud", "#007aff")}<span>iCloud Drive<span class="sub">Sent today 9:12 · 18 KB · all years</span></span><span class="v">On</span></div>
<div class="r ind">{sq("check", "#34c759")}<span class="a">Back Up Now</span></div>
<div class="r ind">{sq("search", "#5856d6")}<span class="a">Verify Backup…</span></div>
<div class="r ind">{sq("bolt", "#8e8e93")}Shortcut<span class="v">Cycle Sync 3 · Up to date</span></div></div>
<div class="gf">Backups are encrypted with your password before they leave the app.</div>
<div class="gh">Calendar</div><div class="grp">
{r("Calendar", "Personal (Google)")}{r("Event Name", "🌸")}{r("Alert", "1 day before, 9 AM")}{r("Periods Shown", "3")}</div>
<div class="gh">Cycle Factors</div><div class="grp">
<div class="r">Hormonal Contraception{tg(False)}</div><div class="r">Pregnant{tg(False)}</div><div class="r">Postpartum or Breastfeeding{tg(False)}</div></div>
<div class="gf">Cycle factors pause predictions and fertile-window estimates.</div>
<div class="gh">Personal</div><div class="grp">{r("Birth Year", "1994")}</div>
<div class="gh">Data</div><div class="grp">
<div class="r"><span class="a">Export Backup File</span></div><div class="r"><span class="a">Restore from Backup…</span></div></div>
<div class="gf">Predictions are estimates. Don't use this app as birth control. Version 1.0</div>"""


SCREENS = [("home", "Home, on track (full scroll)", 1440, home), ("during", "Home, during period", 844, during),
           ("late", "Home, late", 844, late), ("cal", "Calendar", 844, cal),
           ("log", "Daily log", 1040, log), ("settings", "Settings & backup", 1240, settings),
           ("states", "Other home states", 1440, states)]
