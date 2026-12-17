"""Shared sample data and helpers for the v2 mockups (fictional data).

Last period Thu Dec 17 2026 (5 days). Cycle ~28 d, regular history.
On-track today: Fri Jan 8 2027 (cycle day 23). Most likely Thu Jan 14, range Jan 12-17.
Ovulation est. Jan 1; fertile most likely Dec 27-Jan 1, possible Dec 23-Jan 5.
During: Fri Dec 18 (period day 2). Late: Thu Jan 21 (day 36, 7 days later than predicted).
"""
import datetime as dt
D = dt.date
ONE = dt.timedelta(days=1)

LAST = D(2026, 12, 17)
TODAY = D(2027, 1, 8)
DURING = D(2026, 12, 18)
LATE = D(2027, 1, 21)
FLOW = {D(2026, 12, 17): "Medium", D(2026, 12, 18): "Heavy", D(2026, 12, 19): "Medium",
        D(2026, 12, 20): "Light", D(2026, 12, 21): "Light",
        D(2026, 11, 19): "Medium", D(2026, 11, 20): "Heavy", D(2026, 11, 21): "Medium",
        D(2026, 11, 22): "Light", D(2026, 11, 23): "Light"}
LOGGED = set(FLOW)
DUE = D(2027, 1, 14)
RANGE = (D(2027, 1, 12), D(2027, 1, 17))
OV = D(2027, 1, 1)
FERT = (D(2026, 12, 27), D(2027, 1, 1))
POSS = (D(2026, 12, 23), D(2027, 1, 5))
TAGGED = {D(2026, 12, 17), D(2026, 12, 18), D(2026, 12, 19), D(2027, 1, 4), D(2027, 1, 6), D(2027, 1, 8)}
HISTORY = [("Dec 17", None, 5), ("Nov 19", 28, 5), ("Oct 21", 29, 4), ("Sep 23", 28, 5), ("Aug 26", 28, 5)]

FLOWS = ["Spotting", "Light", "Medium", "Heavy"]
SYMPTOMS = ["Cramps", "Headache", "Bloating", "Tender breasts", "Back pain", "Acne",
            "Tired", "Cravings", "Nausea", "Trouble sleeping", "Upset stomach", "Discharge"]
MOODS = ["Calm", "Happy", "Energetic", "Sensitive", "Irritable", "Anxious", "Low", "Mood swings"]
SEL_SYM = {"Bloating", "Tender breasts"}
SEL_MOOD = {"Calm"}
NOTE = "Slept badly, long day at work."

PHASE_LUTEAL = ("In the week or so before a period, many people notice bloating, tender breasts, "
                "skin changes or lower energy. It varies a lot from person to person.")
PHASE_MENS = ("Cramps and tiredness are common in the first two days. Most periods last 3 to 7 days.")

# Emoji-free neutral glyphs for chips: simple SVG paths (24 box, stroke)
P = {
    "drop": '<path d="M12 3.5c3.5 4.4 6 7.8 6 10.7a6 6 0 0 1-12 0c0-2.9 2.5-6.3 6-10.7z"/>',
    "cal": '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    "gear": '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    "plus": '<path d="M12 5v14M5 12h14"/>',
    "check": '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    "chev": '<path d="M9.5 6l6 6-6 6"/>',
    "chevl": '<path d="M14.5 6l-6 6 6 6"/>',
    "x": '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    "info": '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.1"/>',
    "today": '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
    "list": '<path d="M8 7h11M8 12h11M8 17h11M4.5 7h.1M4.5 12h.1M4.5 17h.1"/>',
    "search": '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
    "cloud": '<path d="M7 18.5h10a4 4 0 0 0 .6-8 5.5 5.5 0 0 0-10.7 1.3A3.4 3.4 0 0 0 7 18.5z"/>',
    "ring": '<circle cx="12" cy="12" r="8"/>',
    "chart": '<path d="M5 19V11M10 19V5M15 19v-6M20 19V9"/>',
    "note": '<path d="M6 4h9l3 3v13H6z"/><path d="M9 11h6M9 15h4"/>',
    "face": '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.5c1.8 2 5.2 2 7 0M9 9.5h.1M15 9.5h.1"/>',
    "bolt": '<path d="M13 3L6 13.5h5.5L10.5 21 18 10.5h-5.5z"/>',
    "person": '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1-4 4-5.5 7-5.5s6 1.5 7 5.5"/>',
    "heart": '<path d="M12 19s-7-4.4-7-9.5A3.8 3.8 0 0 1 12 7a3.8 3.8 0 0 1 7 2.5C19 14.6 12 19 12 19z"/>',
    "down": '<path d="M6 9.5l6 6 6-6"/>',
    "pin": '<path d="M12 21s6-5.5 6-10.5a6 6 0 0 0-12 0C6 15.5 12 21 12 21z"/>',
}


def ic(name, size=24, sw=1.8, fill="none"):
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="{fill}" stroke="currentColor" '
            f'stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{P[name]}</svg>')


def inr(d, r):
    return r[0] <= d <= r[1]


def fmt(d, wd=False):
    s = d.strftime("%b ") + str(d.day)
    return (d.strftime("%a, ") + s) if wd else s


def month_cells(y, m):
    first = D(y, m, 1)
    start = first - ONE * ((first.weekday() + 1) % 7)
    cells, d = [], start
    while True:
        cells.append(d)
        d += ONE
        if len(cells) % 7 == 0 and (d.month != m) and d > first:
            return cells


def kind(d, today):
    """Day classification for markers, as seen on `today`."""
    if d in LOGGED and d <= today:
        return "logged"
    if LAST < d <= LAST + ONE * 4 and d > today:
        return "pred"
    if inr(d, RANGE) and today < RANGE[0] + ONE * 7:
        return "pred-ml" if d == DUE else "pred"
    if d == OV:
        return "ov"
    if inr(d, FERT):
        return "fert"
    if inr(d, POSS):
        return "poss"
    return ""


STATUS = """<div class="sb"><span>9:41</span><span class="sbr"><i></i><i></i><i></i><b></b></span></div>"""
HOME_IND = '<div class="hi"></div>'

# Distinct neutral glyphs per log option (24 box, stroke icons)
GL = {
    "Spotting": '<circle cx="9" cy="10" r="1.6"/><circle cx="15" cy="9" r="1.6"/><circle cx="12" cy="15" r="1.6"/>',
    "Light": '<path d="M12 5c2.6 3.3 4.5 5.8 4.5 8a4.5 4.5 0 0 1-9 0c0-2.2 1.9-4.7 4.5-8z"/>',
    "Medium": '<path d="M8.5 6c2 2.5 3.4 4.4 3.4 6a3.4 3.4 0 0 1-6.8 0c0-1.6 1.4-3.5 3.4-6zM15.5 9c2 2.5 3.4 4.4 3.4 6a3.4 3.4 0 0 1-6.8 0c0-1.6 1.4-3.5 3.4-6z"/>',
    "Heavy": '<path d="M7 5c1.7 2.1 2.9 3.7 2.9 5.1a2.9 2.9 0 0 1-5.8 0C4.1 8.7 5.3 7.1 7 5zM17 5c1.7 2.1 2.9 3.7 2.9 5.1a2.9 2.9 0 0 1-5.8 0c0-1.4 1.2-3 2.9-5.1zM12 11c1.7 2.1 2.9 3.7 2.9 5.1a2.9 2.9 0 0 1-5.8 0c0-1.4 1.2-3 2.9-5.1z"/>',
    "Cramps": '<path d="M4 12h3l2-5 3 10 2-6 2 3h4"/>',
    "Headache": '<circle cx="12" cy="13" r="6"/><path d="M7 4l1.5 2.5M12 3v3M17 4l-1.5 2.5"/>',
    "Bloating": '<ellipse cx="12" cy="13" rx="7" ry="6"/><path d="M12 7V4"/>',
    "Tender breasts": '<path d="M4 10c0 4 3 6 4 6s4-2 4-6M12 10c0 4 3 6 4 6s4-2 4-6"/><circle cx="8" cy="13" r=".8"/><circle cx="16" cy="13" r=".8"/>',
    "Back pain": '<path d="M12 3v18M9 6h6M9 10h6M9 14h6M9 18h6"/>',
    "Acne": '<circle cx="12" cy="12" r="8"/><circle cx="9" cy="10" r="1"/><circle cx="14.5" cy="9.5" r="1"/><circle cx="13" cy="14.5" r="1"/>',
    "Tired": '<path d="M5 14h6l-6 6h6M13 5h6l-6 6h6"/>',
    "Cravings": '<circle cx="12" cy="12" r="8"/><circle cx="9" cy="10" r="1.1"/><circle cx="14" cy="9" r="1.1"/><circle cx="10.5" cy="14.5" r="1.1"/><circle cx="15" cy="14" r="1.1"/>',
    "Nausea": '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 15.5c1-1 2-1 3.5 0s2.5 1 3.5 0M9 9.5h.1M15 9.5h.1"/>',
    "Trouble sleeping": '<path d="M18 14.5A7 7 0 0 1 9.5 6a7 7 0 1 0 8.5 8.5z"/><path d="M15 4l4 4M19 4l-4 4"/>',
    "Upset stomach": '<path d="M12 12a2 2 0 1 1 2 2 4 4 0 1 1-4-4 6 6 0 1 1-6 6"/>',
    "Discharge": '<path d="M12 4c2.2 3 3.8 5.2 3.8 7a3.8 3.8 0 0 1-7.6 0c0-1.8 1.6-4 3.8-7z"/><path d="M8 19h8"/>',
    "Calm": '<circle cx="12" cy="12" r="8.5"/><path d="M8 10.5q1 1 2 0M14 10.5q1 1 2 0M9.5 15q2.5 1.5 5 0"/>',
    "Happy": '<circle cx="12" cy="12" r="8.5"/><path d="M8 13.5c1.2 3 6.8 3 8 0M9 9.5h.1M15 9.5h.1"/>',
    "Energetic": '<path d="M13 3L6 13.5h5.5L10.5 21 18 10.5h-5.5z"/>',
    "Sensitive": '<circle cx="12" cy="12" r="8.5"/><path d="M9 15.5h6M9 9.5h.1M15 9.5h.1M16 11.5c.8 1 .8 2 0 2.5"/>',
    "Irritable": '<circle cx="12" cy="12" r="8.5"/><path d="M7.5 8.5l3 1.5M16.5 8.5l-3 1.5M9 16c1.5-1.5 4.5-1.5 6 0"/>',
    "Anxious": '<circle cx="12" cy="12" r="8.5"/><path d="M8 15.5l1.3-1 1.4 1 1.3-1 1.3 1 1.4-1 1.3 1M9 9.5h.1M15 9.5h.1"/>',
    "Low": '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 16c1.8-2 5.2-2 7 0M9 10h.1M15 10h.1"/>',
    "Mood swings": '<path d="M5 9h12l-3-3M19 15H7l3 3"/>',
}


def gi(name, size=24, sw=1.8):
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
            f'stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{GL[name]}</svg>')
