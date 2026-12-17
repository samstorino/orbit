# Cycle Tracker — design

Date: 2026-12-17. Status: draft, awaiting approval.

## Intent

A slimmed-down replacement for the Flo period tracker for one specific person, who no longer wants
to give Flo their data. They need to log a period quickly on their iPhone, see when the next one is
due, see where they are in their cycle and what's typical for that phase, and never lose their
history to a lost or broken phone. Predicted periods should show up in their Google Calendar.

Success: they stop using Flo, logging takes a tap or two, the countdown is believable, a new phone
gets their history back from a backup they never had to think about, and nothing about their cycle
goes anywhere except their own iCloud Drive and their own calendar.

## Goals

- Installable web app (PWA) on iPhone via Safari → Add to Home Screen. Works offline.
- All data lives on the phone. No accounts, no server we run.
- Automatic encrypted backup to the user's iCloud Drive, restorable on a new phone.
- Predicted periods written to their Google Calendar, with a configurable event name and alert.
- First-version features (agreed):
  1. Log period start / end in one or two taps.
  2. Home: countdown ("Period in 6 days" / "Day 2 of period") and today's cycle phase.
  3. Month calendar: logged, predicted and fertile days shaded.
  4. Optional daily tags: flow, symptoms, mood.
  5. Short "what's typical in this phase" note.

## Non-goals (first version)

Native iOS app, Android support, accounts or multi-device sync, push notifications (calendar alerts
stand in for them), pregnancy mode, partner sharing, wearables, an article library, Flo data import,
symptom checker, doctor reports. More may come later.

## Anti-goals

- Any cycle data sent anywhere but the user's iCloud Drive (encrypted) and their calendar (event
  name and dates only). No analytics, no third-party scripts, no CDN-loaded code at runtime.
- Easy data loss. A lost phone must not mean lost history.
- Calendar clutter: duplicate or stale prediction events.
- Presenting predictions as birth control. Fertile-window shading carries an "estimate, not
  contraception" note.

## Constraints (verified in a spike on the user's iPhone, 2026-12-17)

- A web app can't write to iCloud or the calendar itself, and can't run in the background. A signed
  Apple Shortcut does both, launched by the app with
  `shortcuts://run-shortcut?name=Cycle%20Sync&input=text&text=<payload>`.
- Passing the payload **in the link** works and stops prompting after one "Always Allow". Passing it
  via the clipboard re-prompts on every run: rejected.
- Link payloads up to ~50 KB worked; 100 KB and above silently did nothing. Design cap: 45 KB.
- Events added through iOS land in the user's Google calendar (the Google account is on the phone),
  so no Google login is needed.
- The Add Event action must have `ShowWhenRun: false` or it opens an editor.
- Each sync visibly jumps to Shortcuts; the user swipes back. Accepted by the user.
- A `.shortcut` file signed on macOS (`shortcuts sign --mode anyone`) and downloaded from the site
  opens straight into "Add Shortcut". The Shortcut's name comes from the file name.

## Approaches considered

| Approach | Trade-off | Outcome |
|---|---|---|
| Google Drive + Google Calendar APIs from the web app | No extra app hop, but without a server Google sign-in lasts ~1 hour, so a reconnect tap most opens; data goes to Google | Rejected |
| Dropbox backup + .ics calendar file | Silent backups, but calendar import doesn't update and creates duplicates | Rejected |
| **Shortcut "hop"** for both backup and calendar | One visible jump per sync, one-time setup; no logins, no server, iCloud + Google Calendar both work | **Chosen** |

## How it works

### App

- Static site (HTML/CSS/JS), hosted free on GitHub Pages (my call; any static HTTPS host works).
  Service worker for offline. Data in IndexedDB.
- Data model, roughly: `periods[] {start, end?}`, `days{date: {flow?, symptoms[], moods[]}}`,
  `settings {eventName, alert, horizon, ...}`.

### Predictions

Implement the algorithm in `docs/research/2026-12-17-cycle-prediction.md` §2 and §4. Its test
scenarios (§5) become unit tests. Its status ladder and wording (§2.10, §6) drive the home screen.
In short:
- **Next period:** a recency-weighted estimate pulled toward a population prior, shown as a
  most-likely date plus an 80% range. The range re-conditions daily, so once the due date passes the
  estimate rolls forward and the app doesn't jump straight to "late".
- **Periods 2 and 3 ahead:** the ranges widen. Calendar events use the most-likely dates.
- **Missed logs:** a cycle that's far too long prompts "did you miss logging a period?" instead of
  skewing the estimate.
- **Status:** on track → due → late → very late → long gap → no prediction, with a doctor
  suggestion past clinical thresholds.
- **Ovulation:** estimated as start −12, −13 or −14 days depending on cycle length. Fertile window
  is shown as "most likely" plus a wider "possible" band, both labeled estimates, not contraception.
  Hidden when the cycle is too variable.
- **Spotting:** never starts a period. Symptom and mood tags don't affect predictions in v1.
- **Inputs this adds** (pending user approval): a per-cycle "exclude / missed a log" answer;
  hormonal contraception, pregnancy and postpartum toggles; optional birth year (adjusts the
  prior and the flag thresholds).
- Onboarding asks for the last 1–3 period start dates so predictions work on day one.

### Sync payload

JSON in the link: `{v, backup, calendar}`.

- `backup`: app data → gzip (CompressionStream) → AES-GCM-256 with a key from the backup password
  (PBKDF2-SHA256, salt and iteration count stored in the file header) → base64.
- The password is asked for once at setup. The app keeps the derived key on the device
  (non-extractable CryptoKey in IndexedDB) so backups run without asking again. The plaintext
  password is never stored. Setup tells the user to save the password in Passwords: without it a
  backup can't be opened.
- **Size cap:** if the link would exceed 45 KB, drop the oldest whole year from the *backup only*
  (the phone keeps everything) until it fits, and show a one-line notice. Estimated 10 years ≈
  15–40 KB, so this should rarely trigger.
- `calendar`: `{eventName, alert, events: [{start, end}]}` for the next N predicted periods
  (horizon setting, default 3).

### Shortcut ("Cycle Sync")

1. Read Shortcut Input as a dictionary.
2. Save `backup` to `iCloud Drive/Shortcuts/Cycle/backup.enc` (overwrite), after copying the
   previous file to `backup-prev.enc` so one bad write can't destroy the only copy.
3. Find upcoming events in the target calendar whose title is the configured event name. Delete
   them, with confirmation off.
4. Add each predicted period as an all-day event, `ShowWhenRun: false`, with the alert from the
   payload, marked Free if Shortcuts allows it.
5. Show a short "Synced" notification.

The Shortcut is generated by a script in the repo and signed on the Mac. The app's version and the
Shortcut's version are both shown, so a stale Shortcut is easy to spot. Settings (event name, alert)
travel in the payload, so changing them never needs a reinstall.

### Payload details (my calls, from builder review)

- The size cap is measured on the **final encoded link** (calendar + JSON overhead included).
  `backup` uses base64url so percent-encoding doesn't inflate it. (In the spike, a 50 KB base64 body
  was about 54 KB of link and worked; 100 KB failed.)
- If even the current year doesn't fit, the sync sends the calendar only and shows a persistent
  warning plus "Export backup".
- The Shortcut writes the `backup` string to `backup.enc` as-is (text, not decoded). Restore reads
  that same text. The file header carries format version, salt and iterations; a fresh salt per
  backup is fine because the password stays the same.
- Dates are local `YYYY-MM-DD`; `end` is inclusive. The Shortcut builds all-day events from them.
- Verify on device that "Get Dictionary from Input" handles a ~45 KB value. Fallback: put the
  backup last and split the text on a delimiter.

### Sync confirmation (my call)

The app can't learn whether the Shortcut succeeded: a callback link would open Safari, whose storage
is separate from the home-screen app's. So:
- The app records "sync sent" when it opens the link.
- The Shortcut's notification ("Synced ✓, backup 12 KB, 3 events") is the user's confirmation.
- Settings → **Verify backup** opens the Files picker, decrypts the chosen file and shows its date
  and contents summary.
- The stale banner keys off the last "sync sent" being older than unsynced changes by 7+ days.

### Device key and restore edge cases (my calls)

- If the stored key is missing (storage cleared), the next sync asks for the password again.
- A wrong password just shows an error; no retry limit.
- Restore **replaces** everything on the device, after a confirm that names what will be lost.
- If the backup was year-trimmed, restore says which years it contains.
- Updating the Shortcut: download the new signed file and choose **Replace** (not Keep Both), so the
  name stays "Cycle Sync". The app compares versions and shows the update prompt.

### Prediction robustness

Prediction logic is the most important part of the app (user decision). The algorithm comes from
research, not defaults: see "Predictions" above and the research report.

### Calendar scope (user decision)

The calendar gets predictions only. History and manual tracking live in the app.

### Calendar edge cases (my call)

The Shortcut deletes matching events from **today onward**, then adds the new ones. When a period is
logged, the prediction for it is no longer sent, so it disappears at the next sync.

### When it syncs (my call)

- Automatically after a period start or end is logged or edited, and after calendar settings
  change.
- A "Back up now" button in settings.
- Daily tags alone don't trigger a sync. If unsynced changes are more than 7 days old, the home
  screen shows a one-tap "Back up" banner.

### Onboarding

1. Add to Home Screen (instructions shown when running in Safari).
2. Enter past period start dates.
3. Set the backup password, with the "save it in Passwords" step.
4. Install the Shortcut (signed file download), then run a test sync and choose Always Allow.
5. Calendar settings: event name (default "🌸"), alert (preset), which calendar.

### Restore

On a new phone: install the app → **Restore from backup** → Files picker → iCloud Drive/Shortcuts/
Cycle/backup.enc → password → data loaded. Reinstall the Shortcut. The next sync replaces the
calendar's upcoming events, so nothing is duplicated.

### Manual safety net

Settings → "Export backup" saves the same encrypted file through the share sheet (e.g. to Files or
AirDrop).

## Left to the builder

- Visual design, layout, and the exact symptom and mood lists (Flo-like, about 12 symptoms and 8
  moods).
- Phase note copy: plain, factual, short, not medical advice.
- Whether Shortcuts can set event availability to Free; whether "Find Calendar Events" filtering by
  title and calendar is reliable; the exact alert presets Shortcuts offers. Verify on device and
  adapt.
- Whether the Shortcut asks which calendar to use as an install question, or the app passes the
  calendar name.
- Running from the home-screen icon end to end: verify during build.
