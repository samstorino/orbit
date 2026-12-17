# How established period trackers present their UI

Date: 2026-12-17. Purpose: ground the v2 UI variants in patterns from professionally designed apps instead of
inventing new ones. Sources are company help pages, Apple's own docs and design write-ups. App Store pages
rendered without screenshot captions for our fetcher, so screenshot detail comes from help-page text.

Confidence markers: **[src]** = stated in a linked source. **[obs]** = widely seen in screenshots and
first-hand use, not confirmed by a fetched text source. Treat [obs] items as "verify on a real device".

---

## 1. Flo (the user's current app)

Sources: [How do I use the app](https://help.flo.health/hc/en-us/articles/360014347632-How-do-I-use-the-app),
[Checking your cycle predictions](https://help.flo.health/hc/en-us/articles/4406826523284-Checking-your-cycle-predictions),
[Log/edit period](https://help.flo.health/hc/en-us/articles/360015313191-How-do-I-log-the-start-end-of-my-period-or-edit-a-logged-one),
[Late period moves prediction](https://help.flo.health/hc/en-us/articles/360015317051-My-period-is-late-but-Flo-just-moves-its-prediction-to-the-next-day),
[Main screen](https://help.flo.health/hc/en-us/articles/4401756146452-What-can-I-find-on-the-main-screen-and-where-have-the-event-icons-gone),
[Pratt IxD critique 2025](https://ixd.prattsi.org/2025/09/design-critique-flo-ios-app/),
[10 tips](https://flo.health/newsroom/10-tips-for-best-flo-experience).

| Aspect | What Flo does |
|---|---|
| Home structure | Week strip of dates across the top; "swiping the dates changes the week" **[src]**. Below it a large circle with the countdown: "The circle on the main screen first displays the countdown to ovulation, and after ovulation it counts down to your period" **[src]**. A pink **Log Period** button sits in/under the circle **[src]**. Below: scrollable "stories" and a **My cycles** block (cycle/period length, "normal/regular" per ACOG: 21–35 days, ≤7 days difference) **[src]**. |
| Countdown wording | Big-number countdown inside the circle, e.g. "Period in / 6 days", "Period: Day 2", "Ovulation in 3 days", plus a small line about chance of pregnancy **[obs]**. Help pages only describe it as "countdown" **[src]**. |
| Colors | "Pink is used for periods, teal for ovulation and fertile days, and grey indicates a period delay" **[src]**. Calendar: "Predicted period days are in red dotted circles." "Predicted fertile days are marked in teal. The day inside the teal dotted circle is your predicted ovulation day." "The black days refer to the days after ovulation and before your next period." **[src]** |
| Calendar | Opened from a calendar icon at the top right of home **[src]**. Month grid, logged period = filled pink circle, predicted = dotted pink ring, fertile = teal numerals **[src]**. Editing is a separate mode: "tap the Calendar icon in the top right corner and tap **Edit period dates**", tick the days, save **[src]**. |
| Logging | Period: the pink **Log Period** button on home marks that day "and some days after it" as period; adjust and save **[src]**. Symptoms: "tap '+' at the bottom left corner of the main screen" **[src]**; this opens a full-height sheet of categories (Flow, Symptoms, Mood, Discharge, Sex…) each a horizontal row of round icon chips, a search field and an **Apply** button **[obs]**. Categories can be toggled under **Edit** **[src]**. |
| Navigation | Bottom tab bar (Today / Insights / Messages / Partner etc., varies by version) **[obs]**. Calendar lives on home, not as a tab **[src]**. |
| Uncertainty | Flo does not label predictions as estimates **[src: not mentioned]**. It does model a window: "Flo creates a window for when a period can arrive. When the window closes and a period has not been logged, the usual delay notice will be shown" **[src]**; until then the prediction rolls forward day by day. This matches our `due` → `late` ladder exactly. |

Takeaways for us: the week strip + big countdown circle + one pink primary button is the thing a Flo user
recognizes. Dotted = predicted, teal = fertile, grey = late are learned conventions we should keep. Critique
worth heeding: Flo's home is cluttered with content and paywalls (Pratt, [julianova](https://julianova.substack.com/p/flo-app-redesign));
our version keeps only the cycle part.

## 2. Apple Health — Cycle Tracking

Sources: [Track your period with Cycle Tracking (support.apple.com/120356)](https://support.apple.com/en-us/120356),
[iPhone User Guide, iOS 15](https://support.apple.com/en-asia/guide/iphone/iph51a822b18/15.0/ios),
[iOS 14 guide](https://support.apple.com/en-asia/guide/iphone/iph51a822b18/14.0/ios),
[Apple Watch guide](https://support.apple.com/guide/watch/apd26429adf0),
[Cycle Tracking IFU](https://www.apple.com/legal/ifu/cycle-tracking/4-0/0308/Cycle-IFU-en_US.pdf).

| Aspect | What Apple does |
|---|---|
| Home structure | "The timeline sits at the top of the screen. Drag it to select a day. The data you logged for that day appears below in the Cycle Log." **[src]** Below the log: "timelines of your three most recent periods, then … related statistics" (Your Cycles: Cycle History, statistics), then **Options** **[src]**. Large-title iOS navigation, grouped inset list sections **[obs]**. A short summary above the timeline, e.g. "Period: Day 2" or "Period prediction: 5 days" **[obs]**. |
| Day markers | "Solid red circles mark your logged period days." "Red stripes on a circle mark when your period is predicted to occur" (older iOS: "light red circles"). "A light blue oval marks your predicted six-day fertile window." "Purple dots mark days when you logged information." Light purple = retrospective ovulation estimate (Watch only). **[src]** |
| Calendar | Not a primary screen. **Add Period** (top right) opens a scrolling month calendar where you tick period days **[src]**. Cycle History is a list of per-cycle bars **[src]**. |
| Logging | "Swipe to the correct day, then tap the oval to log your period" **[src]**. Then rows under Cycle Log: Period (flow level), Symptoms ("choose all that apply, then tap Done"), Spotting ("Had Spotting"), plus optional categories **[src]**. Each row opens a plain iOS list with checkmarks **[obs]**. Flow levels: Light / Medium / Heavy / Unspecified **[obs]**. |
| Navigation | Lives inside Health: Summary / Sharing / Browse tabs; Cycle Tracking is reached via Browse **[src]**. |
| Settings | **Options**: Period Prediction, Period Notifications, Cycle Deviation Detection, Fertile Window Estimates, Fertility Notifications **[src]**. **Cycle Factors** (pregnancy, lactation, contraceptive) under Log **[src]**: the same as our pause toggles. |
| Uncertainty | Predictions drawn visually distinct (striped/light) but given as days, not ranges. Hard disclaimers: "Cycle Tracking should not be used as a form of birth control." **[src]** Fertile window called "the six days you're most likely to be fertile", calendar method: start − 13 days **[src]**. |

Takeaways: a horizontal day timeline with one tap target per day, a "Cycle Log" list below it, plain grouped
lists for everything else. Striped (hatched) circles for predicted days are Apple's signature cue and work
without color. Cycle Factors map 1:1 to our contraception/pregnancy/postpartum toggles.

## 3. Clue

Sources: [How to use Clue (Plus)](https://helloclue.com/articles/how-to-use-clue/how-to-use-clue-plus),
[Cycle View colors (help, via search summary)](https://support.helloclue.com/hc/en-us/articles/7955444726164-What-do-the-different-colors-in-the-Cycle-View-mean),
[Longer period than tracked](https://support.helloclue.com/hc/en-us/articles/16700928949405-Why-is-Clue-showing-a-longer-period-than-what-I-tracked),
[Fertile window](https://support.helloclue.com/hc/en-us/articles/16700925119901-What-s-the-fertile-window).

| Aspect | What Clue does |
|---|---|
| Home structure | **Cycle View**, a wheel: "your home base for understanding where you are in your current cycle." It shows tracked period days, fertile window, possible ovulation day and predicted PMS **[src]**. Drag the day marker around the wheel to move through days; tap the center text for phase details **[src]**. A blood-drop button at the top left of the wheel logs period days in bulk **[src]**. Center text reads like "Period in 6 days" with "Day 23" **[obs]**. |
| Colors | Period in shades of red by flow (light → dark), fertile window teal/blue, PMS as white clouds **[src]**. Predicted period = **light pink** (based on average of last 6 cycles) **[src]**. |
| Calendar | Month view of past and predicted; "dots on each date match the tracked category's color" **[src]**. Tap a date to see/edit what was logged **[src]**. |
| Logging | Center **+** tab opens tracking. Categories (Bleeding, Pain, Feelings, Sleep…) each with tap-to-toggle options, then **Save** **[src]**. Mood prompt "How do you feel today?" **[src]**. Categories customizable and reorderable **[src]**. Options are rounded-rect tiles with a small icon, colored by category **[obs]**. |
| Navigation | Bottom bar: **Cycle**, **Calendar**, **+**, **Analysis**, **Content** **[src]**. |
| Uncertainty | Fertile window "an estimate" and "should not be used to prevent pregnancy" **[src]**. Predictions shown as lighter tint, no explicit range **[src]**. |

Takeaways: the ring puts the whole cycle on one shape (good for "where am I"), a center + tab makes
tracking the primary action, and category colors carry through from tracking to calendar dots.

## 4. Contrast apps (brief)

- **Natural Cycles** ([red/green days](https://help.naturalcycles.com/hc/en-us/articles/360003339574-What-are-Red-and-Green-Days)):
  Today view is one large colored circle with text inside; calendar connects consecutive red days so
  color-blind users can see runs. Useful for us: **connect consecutive period days into a pill** rather
  than separate dots, so runs read without color.
- **Stardust, Ovia**: not researched in depth (no usable text sources fetched). Skipped.

## 5. Cross-app conventions to keep

| Meaning | Convention (all three agree) | Our encoding |
|---|---|---|
| Logged period | Solid red/pink fill | Solid fill, white numeral |
| Predicted period | Same hue, lighter or dotted/striped | Dotted ring (Flo) or striped (Apple) or light tint (Clue), never solid |
| Fertile window | Teal / light blue | Teal; "most likely" stronger, "possible" faint |
| Ovulation day | Ring or distinct tint inside fertile window | Teal dotted ring |
| Late / delay | Grey (Flo) | Grey/neutral, not red alarm |
| Logged info | Small dot under the date | Purple/grey dot |

## 6. Where we have to go beyond them

None of the three shows a **range** for the next period; they show days. Our spec requires "most likely date
plus range". Each variant fits it in the way its source app would:

- Flo-style: inside the circle under the big number ("likely Jan 14 · range Jan 12–17"), and the range drawn
  as dotted days in the week strip and calendar, with the most-likely day bolder.
- Apple-style: the summary row ("Period likely in 6 days") plus a grouped "Prediction" section with
  "Most likely Tue, Jan 14 / Range Jan 12 – Jan 17" rows; striped circles over the whole range.
- Clue-style: a predicted arc on the ring spanning the range, with the most-likely day marked; center text
  carries the date.

None of them uses an explicit "estimate" word on home. We add a small "Estimate" label (research §6) and the
"Estimate, not birth control" note wherever fertile days are shown, as Apple does in its disclaimers.
