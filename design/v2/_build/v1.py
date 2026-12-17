"""Variant 1: Flo-style. Week strip + big countdown circle + pink Log button, month calendar
with dotted predicted days and teal fertile days, log sheet of round icon chips."""
from common import *
from common import gi

KEY = "1"
NAME = "Flo-style"
SOURCE = "Flo"
LINE = ("Week strip on top, one big countdown circle with a pink button under your thumb, "
        "dotted pink for predicted days, teal for fertile: the layout you already know from Flo.")
TRADEOFF = ("Most familiar and fastest to read, but the circle shows one number: the range and "
            "the 'estimate' label sit in small type under it.")

PINK = "#d81b60"      # AA on white (5.0:1) and white on it
PINK_D = "#ad1457"
PINK_L = "#fde4ec"
TEAL = "#00796b"      # AA text on white
TEAL_L = "#d7f2ee"
GREY = "#5f6368"

CSS = f"""
.v1{{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;color:#1d1b20;background:#fff}}
.v1 .bg{{position:absolute;inset:0;background:linear-gradient(180deg,#fdebf1 0,#fff 62%)}}
.v1 .bg.late{{background:linear-gradient(180deg,#eceef1 0,#fff 62%)}}
.v1 .bg.mens{{background:linear-gradient(180deg,#fbd3e0 0,#fff 62%)}}
.v1 .in{{position:relative}}
.v1 .top{{display:flex;align-items:center;justify-content:space-between;padding:4px 12px 0}}
.v1 .top h1{{font-size:17px;font-weight:600}}
.v1 .ib{{width:44px;height:44px;border:0;background:none;color:#1d1b20;display:grid;place-items:center;border-radius:22px}}
.v1 .wk{{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));padding:6px 10px 0;text-align:center}}
.v1 .wk .l{{font-size:12px;color:#6b6770;font-weight:500}}
.v1 .wk .d{{margin:6px auto 0;width:40px;height:40px;border-radius:20px;display:grid;place-items:center;font-size:16px;font-weight:500}}
.v1 .wk .d.pred{{border:2px dotted {PINK};color:{PINK_D}}}
.v1 .wk .d.pred-ml{{border:2px dotted {PINK};color:{PINK_D};font-weight:700;background:{PINK_L}}}
.v1 .wk .d.logged{{background:{PINK};color:#fff}}
.v1 .wk .d.fert,.v1 .wk .d.ov{{color:{TEAL};font-weight:700;background:{TEAL_L}}}
.v1 .wk .d.poss{{color:{TEAL}}}
.v1 .wk .d.ov{{border:2px dotted {TEAL}}}
.v1 .wk .d.late{{border:2px dotted #9aa0a6;color:{GREY}}}
.v1 .wk .d.now{{box-shadow:0 0 0 2px #1d1b20 inset}}
.v1 .wk .t{{font-size:11px;font-weight:700;color:#1d1b20;margin-top:2px;height:14px}}
.v1 .circ{{margin:14px auto 0;width:300px;height:300px;border-radius:50%;background:#fff;
  box-shadow:0 10px 40px rgba(216,27,96,.16),inset 0 0 0 10px {PINK_L};display:flex;flex-direction:column;
  align-items:center;justify-content:center;text-align:center;padding:0 34px}}
.v1 .circ.mens{{background:{PINK};box-shadow:0 10px 40px rgba(216,27,96,.3),inset 0 0 0 10px #e44d85;color:#fff}}
.v1 .circ.late{{box-shadow:0 10px 40px rgba(60,64,67,.14),inset 0 0 0 10px #e8eaed}}
.v1 .circ .k{{font-size:17px;font-weight:600}}
.v1 .circ .n{{font-size:56px;line-height:1.05;font-weight:700;letter-spacing:-.02em;margin:2px 0 4px}}
.v1 .circ .s{{font-size:15px;line-height:1.35}}
.v1 .circ .s b{{font-weight:600}}
.v1 .circ .e{{font-size:13px;color:#5c5862;margin-top:6px}}
.v1 .circ.mens .e{{color:#fff}}
.v1 .circ .btn{{margin-top:14px}}
.v1 .btn{{height:48px;padding:0 26px;border-radius:24px;border:0;background:{PINK};color:#fff;font:600 17px/1 inherit;font-family:inherit}}
.v1 .btn.w{{background:#fff;color:{PINK_D}}}
.v1 .btn.o{{background:#fff;color:#1d1b20;box-shadow:inset 0 0 0 1.5px #c9c5cc}}
.v1 .row2{{display:flex;gap:10px;justify-content:center;margin-top:12px}}
.v1 .cards{{padding:18px 16px 0;display:flex;flex-direction:column;gap:12px}}
.v1 .card{{background:#fff;border-radius:18px;padding:14px 16px;box-shadow:0 1px 3px rgba(0,0,0,.08),0 4px 14px rgba(0,0,0,.05)}}
.v1 .card h3{{font-size:15px;font-weight:600;margin-bottom:6px}}
.v1 .card p{{font-size:15px;line-height:1.4;color:#3d3a41}}
.v1 .card .sub{{font-size:13px;color:#5c5862}}
.v1 .logc{{display:flex;align-items:center;gap:12px}}
.v1 .logc .pl{{width:44px;height:44px;border-radius:22px;background:{PINK};color:#fff;display:grid;place-items:center;flex:none}}
.v1 .logc .tx{{flex:1}}
.v1 .chips{{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}}
.v1 .chip{{font-size:13px;padding:4px 10px;border-radius:12px;background:#f3eef6;color:#3d3a41}}
.v1 .stats{{display:grid;grid-template-columns:1fr 1fr;gap:10px}}
.v1 .stats b{{display:block;font-size:22px;font-weight:700}}
.v1 .ok{{color:{TEAL};font-size:13px;font-weight:600}}
.v1 .tab{{position:absolute;left:0;right:0;bottom:0;height:84px;background:rgba(255,255,255,.96);border-top:1px solid #ebe7ee;
  display:grid;grid-template-columns:repeat(3,1fr);padding-top:6px}}
.v1 .tab a{{display:flex;flex-direction:column;align-items:center;gap:2px;font-size:11px;font-weight:500;color:#6b6770;text-decoration:none;min-height:44px}}
.v1 .tab a.on{{color:{PINK_D}}}
.v1 .banner{{margin:10px 16px 0;padding:12px 14px;border-radius:14px;background:#fff4e5;color:#5d3a00;font-size:14px;line-height:1.35;display:flex;gap:10px;align-items:center}}
.v1 .banner .btn{{height:36px;padding:0 14px;font-size:15px;flex:none;background:#5d3a00}}
/* calendar */
.v1 .cal-h{{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));text-align:center;font-size:12px;color:#6b6770;font-weight:500;padding:4px 8px 6px;border-bottom:1px solid #eee}}
.v1 .mon{{padding:10px 8px 0}}
.v1 .mon h2{{font-size:17px;font-weight:700;padding:0 10px 6px}}
.v1 .grid{{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));row-gap:4px}}
.v1 .c{{height:46px;display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative}}
.v1 .c span{{width:38px;height:38px;border-radius:19px;display:grid;place-items:center;font-size:16px}}
.v1 .c.out span{{color:#8a8590}}
.v1 .c.out.fert span,.v1 .c.out.poss span{{color:{TEAL}}}
.v1 .c.logged span{{background:{PINK};color:#fff;font-weight:600}}
.v1 .c.pred span{{border:2px dotted {PINK};color:{PINK_D}}}
.v1 .c.pred-ml span{{border:2px dotted {PINK};color:{PINK_D};background:{PINK_L};font-weight:700}}
.v1 .c.fert span,.v1 .c.ov span{{color:{TEAL};font-weight:700;background:{TEAL_L}}}
.v1 .c.ov span{{border:2px dotted {TEAL}}}
.v1 .c.poss span{{color:{TEAL}}}
.v1 .c.today span{{box-shadow:0 0 0 2px #1d1b20}}
.v1 .c.sel span{{outline:2px solid #1d1b20;outline-offset:2px}}
.v1 .c i{{position:absolute;bottom:0;width:5px;height:5px;border-radius:3px;background:#7e57c2}}
.v1 .legend{{display:flex;flex-wrap:wrap;gap:6px 14px;padding:10px 18px 0;font-size:12px;color:#4a4650}}
.v1 .legend span{{display:inline-flex;align-items:center;gap:6px}}
.v1 .legend em{{width:14px;height:14px;border-radius:7px;display:inline-block}}
.v1 .dpanel{{position:absolute;left:0;right:0;bottom:84px;background:#fff;border-radius:22px 22px 0 0;box-shadow:0 -6px 24px rgba(0,0,0,.1);padding:14px 18px 14px}}
.v1 .dpanel h3{{font-size:17px;font-weight:700}}
.v1 .dpanel p{{font-size:14px;color:#4a4650;margin-top:2px}}
.v1 .dpanel .row2{{justify-content:flex-start;margin-top:12px}}
/* sheet */
.v1 .dim{{position:absolute;inset:0;background:rgba(20,10,20,.35)}}
.v1 .sheet{{position:absolute;left:0;right:0;top:64px;bottom:0;background:#fff;border-radius:22px 22px 0 0;overflow:hidden}}
.v1 .grab{{width:36px;height:5px;border-radius:3px;background:#d4d0d8;margin:8px auto 0}}
.v1 .sh-top{{display:flex;align-items:center;justify-content:space-between;padding:2px 8px 0 8px}}
.v1 .sh-top h2{{font-size:17px;font-weight:700}}
.v1 .srch{{margin:6px 16px 4px;height:40px;border-radius:12px;background:#f2eff4;display:flex;align-items:center;gap:8px;padding:0 12px;color:#6b6770;font-size:16px}}
.v1 .sec{{padding:12px 0 2px}}
.v1 .sec h3{{font-size:15px;font-weight:700;padding:0 16px 8px}}
.v1 .scr-x{{display:flex;gap:4px;overflow:hidden;padding:0 10px}}
.v1 .ch{{flex:none;width:76px;display:flex;flex-direction:column;align-items:center;gap:6px;font-size:12px;text-align:center;line-height:1.2;color:#3d3a41}}
.v1 .ch .o{{width:56px;height:56px;border-radius:28px;display:grid;place-items:center;position:relative}}
.v1 .ch.on .o::after{{content:"";position:absolute;right:-2px;bottom:-2px;width:20px;height:20px;border-radius:10px;background:#1d1b20 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3' stroke-linecap='round'%3E%3Cpath d='M6 12.5l4 4 8-8.5'/%3E%3C/svg%3E") center/14px no-repeat;border:2px solid #fff}}
.v1 .ch.on{{font-weight:600;color:#1d1b20}}
.v1 .ch.on .o{{box-shadow:0 0 0 3px #1d1b20;filter:saturate(1.6)}}
.v1 .note{{margin:4px 16px 0;border-radius:14px;background:#f7f4f9;padding:12px 14px;font-size:16px;color:#1d1b20;min-height:64px}}
.v1 .apply{{position:absolute;left:16px;right:16px;bottom:34px}}
.v1 .apply .btn{{width:100%}}
/* settings */
.v1 .lt{{font-size:34px;font-weight:700;padding:4px 16px 8px;letter-spacing:-.01em}}
.v1 .grp{{margin:0 16px 16px;background:#fff;border-radius:16px;box-shadow:0 1px 3px rgba(0,0,0,.08),0 4px 14px rgba(0,0,0,.04);overflow:hidden}}
.v1 .gh{{font-size:13px;font-weight:600;color:#6b6770;padding:6px 32px 6px}}
.v1 .r{{min-height:50px;display:flex;align-items:center;gap:12px;padding:8px 16px;border-top:1px solid #f0edf2;font-size:16px}}
.v1 .r:first-child{{border-top:0}}
.v1 .r .v{{margin-left:auto;color:#6b6770;font-size:15px;text-align:right}}
.v1 .r .v.okv{{color:{TEAL};font-weight:600}}
.v1 .r .a{{color:{PINK_D};font-weight:600}}
.v1 .tg{{margin-left:auto;width:51px;height:31px;border-radius:16px;background:#e2dfe5;position:relative;flex:none}}
.v1 .tg::after{{content:"";position:absolute;left:2px;top:2px;width:27px;height:27px;border-radius:14px;background:#fff;box-shadow:0 2px 4px rgba(0,0,0,.2)}}
.v1 .tg.on{{background:{PINK}}}
.v1 .tg.on::after{{left:22px}}
.v1 .gf{{font-size:13px;color:#5c5862;padding:0 32px 18px;margin-top:-10px;line-height:1.4}}
.v1 .ico{{width:30px;height:30px;border-radius:8px;display:grid;place-items:center;color:#fff;flex:none}}
/* states */
.v1 .st{{display:flex;gap:14px;align-items:center;padding:14px 16px;border-bottom:1px solid #f0edf2}}
.v1 .mini{{flex:none;width:118px;height:118px;border-radius:50%;background:#fff;box-shadow:inset 0 0 0 6px {PINK_L},0 4px 16px rgba(216,27,96,.12);
  display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 10px}}
.v1 .mini .k{{font-size:11px;font-weight:600}}
.v1 .mini .n{{font-size:24px;font-weight:700;line-height:1.1}}
.v1 .mini.g{{box-shadow:inset 0 0 0 6px #e8eaed,0 4px 16px rgba(0,0,0,.08)}}
.v1 .st .d h3{{font-size:13px;color:#6b6770;font-weight:600}}
.v1 .st .d p{{font-size:15px;line-height:1.4;margin-top:2px}}
.v1 .st .d .q{{display:flex;gap:8px;margin-top:8px}}
.v1 .st .d .q .btn{{height:44px;padding:0 14px;font-size:15px}}
"""


def tab(on):
    items = [("today", "Today"), ("cal", "Calendar"), ("gear", "Settings")]
    return '<nav class="tab">' + "".join(
        f'<a href="#" class="{"on" if n == on else ""}">{ic(i, 26)}{n}</a>' for i, n in items) + "</nav>"


def week(today, marks=None, late=False):
    start = today - ONE * ((today.weekday() + 1) % 7)
    out = []
    for k in range(7):
        d = start + ONE * k
        c = kind(d, today)
        if late and d > LATE - ONE * 5:
            c = "late" if d >= today else ""
        cls = c + (" now" if d == today and c != "logged" else "")
        out.append(f'<div><div class="l">{"SMTWTFS"[k]}</div><div class="d {cls}">{d.day}</div>'
                   f'<div class="t">{"TODAY" if d == today else ""}</div></div>')
    return '<div class="wk">' + "".join(out) + "</div>"


def topbar(title):
    return (f'<div class="top"><button class="ib" aria-label="Profile">{ic("person")}</button><h1>{title}</h1>'
            f'<span style="width:44px"></span></div>')


def home():
    return f"""<div class="bg"></div><div class="in">{topbar("Friday, January 8")}{week(TODAY)}
<div class="circ"><div class="k">Period in</div><div class="n">6 days</div>
<div class="s">Most likely <b>Thu, Jan 14</b><br>Could be Jan 12 – 17</div>
<div class="e">Estimate · cycle day 23</div>
<button class="btn">Log period</button></div>
<div class="cards">
<div class="card logc"><div class="pl">{ic("plus", 24, 2.4)}</div><div class="tx"><h3 style="margin:0">Today's log</h3>
<div class="chips"><span class="chip">Bloating</span><span class="chip">Tender breasts</span><span class="chip">Calm</span></div></div></div>
<div class="card"><h3>Luteal phase <span class="sub">(estimated)</span></h3><p>{PHASE_LUTEAL}</p>
<p class="sub" style="margin-top:6px">Teal dates are estimated fertile days, not birth control.</p></div>
</div></div>{tab("Today")}"""


def during():
    return f"""<div class="bg mens"></div><div class="in">{topbar("Friday, December 18")}{week(DURING)}
<div class="circ mens"><div class="k">Period</div><div class="n">Day 2</div>
<div class="s">Usually lasts about 5 days</div>
<button class="btn w">Period ended today</button>
<button class="btn" style="background:transparent;color:#fff;height:44px;margin-top:2px;text-decoration:underline">Ended another day</button></div>
<div class="cards">
<div class="card logc"><div class="pl">{ic("plus", 24, 2.4)}</div><div class="tx"><h3 style="margin:0">Today's log</h3>
<div class="chips"><span class="chip">Heavy flow</span><span class="chip">Cramps</span><span class="chip">Tired</span></div></div></div>
<div class="card"><h3>Next period</h3><p>Most likely <b>Thu, Jan 14</b> (Jan 12 – 17). Estimate.</p></div>
</div></div>{tab("Today")}"""


def late():
    return f"""<div class="bg late"></div><div class="in">{topbar("Thursday, January 21")}{week(LATE, late=True)}
<div class="circ late"><div class="k" style="color:{GREY}">Cycle day 36</div><div class="n" style="color:#3c4043;font-size:44px">7 days late</div>
<div class="s">Expected Thu, Jan 14. It could still start any day; stress, illness and travel can delay a period.</div>
<button class="btn">Log period</button></div>
<div class="cards">
<div class="card"><h3>If pregnancy is possible</h3><p>A home test is reliable from the first day of a missed period.</p></div>
<div class="card"><h3>Ovulation this cycle</h3><p>Unknown. It was probably later than estimated, or didn't happen.</p></div>
</div></div>{tab("Today")}"""


def states():
    rows = [
        ("Due · Jan 15", "", "Period", "any day", "Your period could start any day now. Still within your usual range (Jan 12 – 17).", ""),
        ("Very late · Jan 31", "g", "Day", "45", "It's been 45 days since your last logged period. Did you have a period you didn't log?",
         '<button class="btn">Yes, add it</button><button class="btn o">No</button>'),
        ("Long gap · 60+ days", "g", "Day", "62", "No dates shown for now. If this isn't expected (pregnancy, birth control, breastfeeding), it's worth mentioning to a doctor.",
         '<button class="btn o">I missed logging</button>'),
        ("No prediction · 90+ days", "g", "Day", "93", "It's been 90+ days since your last logged period. This app can't diagnose anything; a doctor can help.",
         '<button class="btn o">I missed logging</button>'),
        ("Paused", "g", "Predictions", "paused", "On hormonal contraception. You can still log bleeding and symptoms.",
         '<button class="btn o">Change in Settings</button>'),
        ("Awaiting first period", "", "Waiting for", "period", "Log your period when it starts and predictions will begin.",
         '<button class="btn">Log period</button>'),
        ("Backup reminder", "", "Period in", "6 days", "Banner above the circle when changes are 7+ days unsaved: 'Not backed up since Dec 30.'",
         '<button class="btn">Back up</button>'),
        ("Irregular cycles", "", "Period in", "~12 days", "Your cycles vary more than average, so the range is wider (Jan 14 – 28) and ovulation isn't estimated.", ""),
    ]
    return '<div class="in" style="padding-top:6px"><div class="lt" style="font-size:28px">Other home states</div>' + "".join(
        f'<div class="st"><div class="mini {g}"><div class="k">{k}</div><div class="n">{n}</div></div>'
        f'<div class="d"><h3>{h}</h3><p>{p}</p>{f"<div class=q>{q}</div>" if q else ""}</div></div>'
        for h, g, k, n, p, q in rows) + "</div>"


def cal():
    def mon(y, m, title):
        cells = []
        for d in month_cells(y, m):
            k = kind(d, TODAY)
            cls = k + (" today" if d == TODAY else "") + (" out" if d.month != m else "")
            dot = "<i></i>" if d in TAGGED else ""
            cells.append(f'<div class="c {cls}"><span>{d.day}</span>{dot}</div>')
        return f'<div class="mon"><h2>{title}</h2><div class="grid">{"".join(cells)}</div></div>'
    leg = (f'<div class="legend"><span><em style="background:{PINK}"></em>Period</span>'
           f'<span><em style="border:2px dotted {PINK}"></em>Predicted</span>'
           f'<span><em style="background:{TEAL_L};border:2px solid {TEAL}"></em>Fertile, most likely</span>'
           f'<span><b style="color:{TEAL}">5</b>Possibly fertile</span>'
           f'<span><em style="border:2px dotted {TEAL}"></em>Ovulation (est.)</span>'
           f'<span><em style="background:#7e57c2;width:6px;height:6px"></em>Logged</span></div>')
    return f"""<div class="in"><div class="top"><span style="width:44px"></span><h1>Calendar</h1><button class="ib" style="width:auto;padding:0 8px;color:#ad1457;font-size:16px;font-weight:600">Today</button></div>
<div class="cal-h">{''.join(f'<div>{x}</div>' for x in 'SMTWTFS')}</div>
{mon(2027, 1, "January 2027")}{leg}</div>
<div class="dpanel"><h3>Fri, Jan 8 · Cycle day 23</h3><p>Luteal phase (est.) · Next period most likely Jan 14 (Jan 12 – 17)</p>
<p><b>Fertile days are estimates, not birth control.</b></p>
<div class="row2"><button class="btn">Edit period dates</button><button class="btn o">Log day</button></div></div>{tab("Calendar")}"""


CHC = {"flow": ("#fde4ec", PINK_D), "sym": ("#ede7f6", "#5e35b1"), "mood": ("#fff3d6", "#8a5a00")}


def chips(items, sel, kindc, glyph):
    bg, fg = CHC[kindc]
    return '<div class="scr-x">' + "".join(
        f'<div class="ch {"on" if x in sel else ""}"><div class="o" style="background:{bg};color:{fg}">{gi(x, 26, 2)}</div>{x}</div>'
        for x in items) + "</div>"


def log():
    sym1, sym2 = SYMPTOMS[:6], SYMPTOMS[6:]
    return f"""<div class="bg"></div><div class="dim"></div><div class="sheet"><div class="grab"></div>
<div class="sh-top"><button class="ib" aria-label="Close">{ic("x")}</button><h2>Fri, Jan 8 · Today</h2><span style="width:44px"></span></div>
<div class="srch">{ic("search", 20)}Search symptoms</div>
<div class="sec"><h3>Flow</h3>{chips(FLOWS, set(), "flow", "drop")}</div>
<div class="sec"><h3>Symptoms</h3>{chips(sym1, SEL_SYM, "sym", "bolt")}<div style="height:10px"></div>{chips(sym2, SEL_SYM, "sym", "bolt")}</div>
<div class="sec"><h3>Mood</h3>{chips(MOODS, SEL_MOOD, "mood", "face")}</div>
<div class="sec"><h3>Note</h3><div class="note">{NOTE}</div></div>
<div class="apply"><button class="btn">Apply</button></div></div>"""


def tg(on):
    return f'<span class="tg {"on" if on else ""}" role="switch" aria-checked="{str(on).lower()}"></span>'


def icon_sq(name, color):
    return f'<span class="ico" style="background:{color}">{ic(name, 18, 2)}</span>'


def settings():
    return f"""<div class="bg"></div><div class="in"><div class="lt">Settings</div>
<div class="gh">Backup</div><div class="grp">
<div class="r">{icon_sq("cloud", "#1a73e8")}<div>iCloud backup<div style="font-size:13px;color:#5c5862">Last sent today 9:12 · 18 KB, all years</div></div><span class="v okv">On</span></div>
<div class="r"><span class="a">Back up now</span></div>
<div class="r"><span class="a">Verify backup…</span></div>
<div class="r">Shortcut<span class="v">Cycle Sync v3 · up to date</span></div>
</div>
<div class="gh">Calendar</div><div class="grp">
<div class="r">Calendar<span class="v">Personal (Google)</span>{ic("chev", 18)}</div>
<div class="r">Event name<span class="v">🌸</span>{ic("chev", 18)}</div>
<div class="r">Alert<span class="v">1 day before, 9 AM</span>{ic("chev", 18)}</div>
<div class="r">Periods ahead<span class="v">3</span>{ic("chev", 18)}</div>
</div>
<div class="gh">Cycle factors</div><div class="grp">
<div class="r">Hormonal contraception{tg(False)}</div>
<div class="r">Pregnant{tg(False)}</div>
<div class="r">Postpartum / breastfeeding{tg(False)}</div>
<div class="r">Birth year<span class="v">1994</span>{ic("chev", 18)}</div>
</div><div class="gf">Factors pause predictions and fertile days. Birth year tunes typical ranges.</div>
<div class="gh">Your data</div><div class="grp">
<div class="r"><span class="a">Export backup file</span></div>
<div class="r"><span class="a">Restore from backup…</span></div>
</div><div class="gf">Estimates only. Don't use this app to prevent pregnancy. App v1.0</div>
</div>{tab("Settings")}"""


SCREENS = [("home", "Home, on track", 844, home), ("during", "Home, during period", 844, during),
           ("late", "Home, late", 844, late), ("cal", "Calendar", 844, cal),
           ("log", "Daily log", 844, log), ("settings", "Settings & backup", 1240, settings),
           ("states", "Other home states", 1440, states)]
