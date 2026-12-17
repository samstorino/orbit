"""Shared sample data, math and icons for the three UI variant mockups.

Sample scenario (fictional): last period started Tue Dec 1 2026 (5 days logged).
On-track "today" is Wed Dec 23 (cycle day 23). Late "today" is Mon Jan 4 2027.
Numbers follow docs/research/2026-12-17-cycle-prediction.md: due day 28 (Dec 29),
80% range day 26-31 (Dec 27 - Jan 1), ovulation est. Dec 16, fertile likely
Dec 11-16, possible Dec 7-20.
"""
import math
import datetime as dt

D = dt.date
ONE = dt.timedelta(days=1)

LAST = D(2026, 12, 1)
TODAY = D(2026, 12, 23)
LATE_TODAY = D(2027, 1, 4)
PERIOD_LEN = 5
LOGGED = {LAST + ONE * k for k in range(5)}
DUE = D(2026, 12, 29)
RANGE = (D(2026, 12, 27), D(2027, 1, 1))
OV = D(2026, 12, 16)
FERT_LIKELY = (D(2026, 12, 11), D(2026, 12, 16))
FERT_POSSIBLE = (D(2026, 12, 7), D(2026, 12, 20))
TAGS = {
    D(2026, 12, 2): ["Cramps", "Tired"],
    D(2026, 12, 3): ["Cramps"],
    D(2026, 12, 9): ["Energetic"],
    D(2026, 12, 18): ["Headache", "Tired"],
    D(2026, 12, 21): ["Bloating", "Note"],
}
HISTORY = [  # (start, cycle length, period length) newest first
    (D(2026, 11, 2), 29, 5),
    (D(2026, 10, 6), 27, 4),
    (D(2026, 9, 7), 29, 5),
    (D(2026, 8, 9), 29, 5),
    (D(2026, 7, 13), 27, 4),
]
SYMPTOMS = ["Cramps", "Headache", "Bloating", "Tender breasts", "Back pain", "Acne",
            "Tired", "Cravings", "Nausea", "Trouble sleeping", "Upset stomach", "Discharge"]
MOODS = ["Calm", "Happy", "Energetic", "Sensitive", "Irritable", "Anxious", "Low", "Mood swings"]
FLOWS = ["Spotting", "Light", "Medium", "Heavy"]
PHASE_NOTE = ("In the week or so before a period, many people notice bloating, tender breasts, "
              "skin changes or lower energy. It varies a lot from person to person.")

# predictive distribution of the start day (days since LAST), mean 28.4, sd 2.1
M, S = 28.4, 2.1


def p_start(cond_from=0):
    xs = range(10, 91)
    w = {x: math.exp(-((x - M) ** 2) / (2 * S * S)) for x in xs if x >= cond_from}
    t = sum(w.values())
    return {x: v / t for x, v in w.items()}


PS = p_start()


def p_period_day(date):
    """Probability that `date` is a (predicted) period day, for the next period."""
    t = (date - LAST).days
    return sum(PS.get(x, 0) for x in range(t - PERIOD_LEN + 1, t + 1))


PMAX = max(p_period_day(LAST + ONE * t) for t in range(20, 40))


def heat(date):
    """0..1 intensity for predicted shading; 0 below a visibility floor."""
    if date < RANGE[0] - ONE:
        return 0
    v = p_period_day(date) / PMAX
    return round(v, 2) if v >= 0.08 else 0


def in_(d, r):
    return r[0] <= d <= r[1]


def month_cells(year, month):
    """Sunday-start grid, 5 or 6 weeks."""
    first = D(year, month, 1)
    start = first - ONE * ((first.weekday() + 1) % 7)
    cells = []
    d = start
    while True:
        cells.append(d)
        d += ONE
        if len(cells) % 7 == 0 and (d.month != month or d.year != year) and d > first:
            break
    return cells


def fmt(d, wd=False, yr=False):
    s = d.strftime("%b ") + str(d.day)
    if wd:
        s = d.strftime("%a, ") + s
    if yr:
        s += d.strftime(", %Y")
    return s


def arc(cx, cy, r, a0, a1):
    """SVG arc path, angles in degrees, 0 = 12 o'clock, clockwise."""
    def pt(a):
        rad = math.radians(a - 90)
        return cx + r * math.cos(rad), cy + r * math.sin(rad)
    x0, y0 = pt(a0)
    x1, y1 = pt(a1)
    large = 1 if (a1 - a0) % 360 > 180 else 0
    return f"M{x0:.2f} {y0:.2f}A{r} {r} 0 {large} 1 {x1:.2f} {y1:.2f}"


def polar(cx, cy, r, a):
    rad = math.radians(a - 90)
    return cx + r * math.cos(rad), cy + r * math.sin(rad)


# Stroke icons (24 box). Each returns inline SVG with aria-hidden.
_P = {
    "today": '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
    "cal": '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    "gear": '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    "drop": '<path d="M12 3.5c3.5 4.4 6 7.8 6 10.7a6 6 0 0 1-12 0c0-2.9 2.5-6.3 6-10.7z"/>',
    "plus": '<path d="M12 5v14M5 12h14"/>',
    "check": '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    "cloud": '<path d="M7 18.5h10a4 4 0 0 0 .6-8 5.5 5.5 0 0 0-10.7 1.3A3.4 3.4 0 0 0 7 18.5z"/>',
    "cloudok": '<path d="M7 18.5h10a4 4 0 0 0 .6-8 5.5 5.5 0 0 0-10.7 1.3A3.4 3.4 0 0 0 7 18.5z"/><path d="M9.5 14l2 2 3.5-3.5"/>',
    "chev": '<path d="M9.5 6l6 6-6 6"/>',
    "chevl": '<path d="M14.5 6l-6 6 6 6"/>',
    "x": '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    "info": '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.1"/>',
    "lock": '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
    "eye": '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    "share": '<path d="M12 15V4M8 7.5l4-4 4 4"/><path d="M6 11v8.5h12V11"/>',
    "restore": '<path d="M12 4v11M8 11l4 4 4-4"/><path d="M6 19.5h12"/>',
    "shield": '<path d="M12 3l7 3v5.5c0 4.5-3 8-7 9.5-4-1.5-7-5-7-9.5V6z"/><path d="M9 12l2 2 4-4"/>',
    "bolt": '<path d="M13 3L6 13.5h5.5L10.5 21 18 10.5h-5.5z"/>',
    "list": '<path d="M8 7h11M8 12h11M8 17h11M4.5 7h.1M4.5 12h.1M4.5 17h.1"/>',
    "edit": '<path d="M5 19l1-4L15.5 5.5l3 3L9 18z"/>',
    "note": '<path d="M6 4h9l3 3v13H6z"/><path d="M9 11h6M9 15h4"/>',
    "key": '<circle cx="8" cy="12" r="3.5"/><path d="M11.5 12H20M17 12v3M20 12v2.5"/>',
    "down": '<path d="M6 9.5l6 6 6-6"/>',
}


def icon(name, size=24, sw=1.8, cls=""):
    c = f' class="{cls}"' if cls else ""
    return (f'<svg{c} width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
            f'stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{_P[name]}</svg>')
