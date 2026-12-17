# Cycle Sync Shortcut

`Cycle Sync.shortcut` is the Apple Shortcut the app runs through
`shortcuts://run-shortcut?name=Cycle%20Sync&input=text&text=<JSON>`. It saves the encrypted backup
to iCloud Drive and replaces the predicted periods in the calendar.

## Build

```bash
python3 shortcut/build_shortcut.py
```

This reads `SHORTCUT_VERSION` from `src/version.js`, writes an unsigned plist, runs `plutil -lint`
and a self-check of the action sequence, signs it with `shortcuts sign --mode anyone`, and deletes
the unsigned file. Signing prints `Unrecognized attribute string flag` errors; they are harmless.
The Shortcut's name comes from the output file name, so keep it `Cycle Sync.shortcut`.

Bump `SHORTCUT_VERSION` whenever the payload or this Shortcut changes. A payload whose `sv` is newer
than the installed Shortcut makes the notification say `Update Cycle Sync: open the app's Settings`.

## What it does

Input: `{v: 1, sv, slot: 'a'|'b', backup?, calendar: {name, alert, events: [{start, end}]}}`,
dates `YYYY-MM-DD`, `end` inclusive. The app alternates `slot` on each sync.

**Required setup:** turn on Settings > Apps > Shortcuts > Advanced > Allow Deleting Without
Confirmation. Without it, Remove Events asks for confirmation on every sync (seen in round 2).

1. Get Dictionary from Input (Shortcut Input), then Get Dictionary Value for `backup`, `slot`,
   `sv`, `calendar`, `calendar.name`, `calendar.alert`, `calendar.events`. Each is renamed in the
   editor (Backup, Backup Slot, App Shortcut Version, Calendar Payload, Event Name, Alert, Events,
   Event Start, Event End) so bindings are readable.
2. If `backup` has a value: If Backup Slot (as Text) is `a`, save `backup` to
   `Shortcuts/Cycle/backup-a.enc`; otherwise save it to `Shortcuts/Cycle/backup-b.enc`. Both
   overwrite without asking. Since the app alternates the slot, one file holds the latest backup
   and the other the previous one. A calendar-only payload (no `backup`) skips both saves.
3. Find Calendar Events (all calendars) with Title is `calendar.name` and Start Date is today;
   Remove Events if any. Then the same with Start Date is in the next 730 days. "Is today" is there
   because today's all-day event starts at midnight, before "now".
4. Repeat with each event: Add New Event, all-day, title `calendar.name`, start/end from the item,
   no prompt, default calendar. Preset alerts on all-day events fire at midnight, so the alert is
   a custom absolute time instead: a Date action makes "Alert Time" = `<start> 09:00`. A nested
   If on `calendar.alert` picks the Add New Event with `WFAlertTime: Custom` and
   `WFAlertCustomTime` = Alert Time minus 0 (`At time of event`), 1 (`1 day before`),
   2 (`2 days before`) or 7 (`1 week before`) days, through Adjust Date. `None` and any unknown
   value add no alert.
5. Count the events. If `sv` > the built-in version, notify `Update Cycle Sync: open the app's
   Settings`; otherwise notify `Synced ✓ v<version> · <n> events`.

## Proven vs. unverified

Proven on the user's iPhone (spike and rounds 1–4): text Shortcut Input (`ExtensionInput`);
Get Dictionary from Input and Get Dictionary Value; If with Text/Number-coerced inputs; Save File
of text with `WFAskWhereToSave: false` + `WFFileDestinationPath` + overwrite (`backup.enc`);
Find Calendar Events + Remove Events (no duplicates on rerun); Repeat with Each; all-day Add New
Event with `ShowWhenRun: false` into the default (Google) calendar, end day included; 9 AM custom
alert via Date + Adjust Date + `WFAlertTime: Custom`; Count; Show Notification with a variable;
`shortcuts sign --mode anyone`.

Abandoned: Get File + re-save as `backup-prev.enc` never produced a second file (rounds 3 and 4),
so the app's alternating `slot` replaced it.

Notes on the formats used (all from community references: Cherri, scpl, Apple-built exports in
viticci/shortcuts-playground-plugin, CalShot, decompiled iOS 18.2 ActionKit):

| Action | Detail |
|---|---|
| Get Dictionary from Input (`detect.dictionary`) | Parses the JSON text from Shortcut Input. |
| Get Dictionary Value (`getvalueforkey`) | Keys read off a nested dictionary and off Repeat Item. |
| If (`conditional`) | `has any value` (100) on the backup text; `is` (4) on Alert and on Backup Slot read as Text; `is greater than` (2) with `WFNumberValue` on App Shortcut Version read as Number. Round 1 showed these red without the Text/Number coercion. |
| Save File of text | Same params for `backup-a.enc` and `backup-b.enc` as the proven `backup.enc` save; only the literal path differs. |
| Find Calendar Events (`filter.calendarevents`) | Bounded Start Date row: `is today` (1002) and `is in the next 730 days` (1000, Unit 16). Title row: `is` (4) with the name as a variable in `Values.String`. Shows as two conditions with "All". Finds events in every calendar, including Google. |
| Remove Events (`removeevents`) | Asks to confirm each run unless "Allow Deleting Without Confirmation" is on (required setup). |
| Repeat with Each (`repeat.each`) | Iterates the `events` array; `Repeat Item` is a dictionary. |
| Add New Event | All-day span and `YYYY-MM-DD` parsing passed in round 2. New in build 3: `WFAlertTime: Custom` + `WFAlertCustomTime` gives an alert at 9:00 AM local on the right day. |
| Date (`date`) | `Specified Date` parses `YYYY-MM-DD 09:00` as 9 AM local. |
| Adjust Date (`adjustdate`) | `WFDate` text + `WFAdjustOperation: Subtract` + `WFDuration` {Magnitude, Unit `days`}. |
| Count (`count`) | `Input` key gives the number of events; `events: []` gives 0. |
| Notification text | Variable inside text (`Synced ✓ v1 · 3 events`). |

## On-device check (Step 3, to do with the user)

Setup: AirDrop or open `Cycle Sync.shortcut` on the iPhone and add it. Open it once in the
Shortcuts editor and confirm no action shows red/invalid fields, the Find Calendar Events actions
show "Title is (Dictionary Value)" and the Start Date rows, and the If actions show their conditions.
Turn on Settings > Apps > Shortcuts > Advanced > Allow Deleting Without Confirmation (and Allow
Running Scripts/Sharing Large Amounts of Data only if prompted). Then open `test-payloads.html` in
Safari on the phone (serve it from the dev server or AirDrop it) and check:

1. **Three events + backup** (the page shows which slot it sent), first run: Files app shows
   `iCloud Drive/Shortcuts/Cycle/backup-a.enc` (or `-b`) containing `TEST-BACKUP <time>`. Calendar shows three all-day 🌸 events: today–+4 days, +28–+32, +56–+60,
   each covering five days (end day included), with an alert at 9:00 AM the day before. Notification:
   `Synced ✓ v1 · 3 events`.
2. **Same button again**: still exactly three 🌸 events (today's was removed and re-added, no
   duplicates); **`backup-a.enc` and `backup-b.enc` both exist**, holding the two runs' times;
   **no prompts of any kind** (calendar access, file access, delete confirmation).
3. Repeat button 1 with each alert in the dropdown (`At time of event`, `2 days before`,
   `1 week before`): the alert is 9:00 AM on the event's first day, two days before, or a week
   before.
4. **No events**: all today/future 🌸 events are gone; notification says `0 events`.
5. **Alert None**: three events with no alert.
6. **Calendar only**: events replaced; `backup-a.enc` and `backup-b.enc` unchanged.
7. **Newer app (sv: 99)**: events synced; notification is `Update Cycle Sync: open the app's
   Settings`.
8. Events land in the default (Google) calendar. A 🌸 event from yesterday or earlier is left alone.
9. After each run, swipe back to Safari works and nothing else opened.

Record the results here, then fix and re-sign until every item passes.

### Results

**Round 1 (editor only, iOS 26):** The alert Ifs showed a red `is` with no value field, and the
version If showed a red `is greater than` with no number. Cause: the If input was a bare Dictionary
Value with no known type, so the editor can't offer text/number comparisons. Fix: the inputs are now
coerced, Alert to Text and App Shortcut Version to Number (the same pattern Apple-built exports use
for untyped outputs). Add New Event looked empty because every token was named "Dictionary Value";
the values now have names, so the editor should read "Add Event Name from Event Start to Event End".
Notification and Count rendered fine.

Round 2 to check: no red Ifs; each alert If shows its value (e.g. `is 1 day before`); the version If
shows `is greater than 1`. If the Ifs are still red, try the diagnostic build
`python3 shortcut/build_shortcut.py --variant-b "<path>/Cycle Sync B.shortcut"`, which wraps the same
conditions in the iOS 18+ `WFConditions` table, and report which one renders cleanly.

**Round 2 (build 2):** Items 1 and 2 passed. Three all-day 🌸 events, each five days with the end
day included (Dec 17–21, Jan 14–18, Feb 11–15), landed in the Google calendar, and a rerun
replaced them with no duplicates. Remove Events asked for confirmation while "Allow Deleting
Without Confirmation" was off, so turning it on is a required onboarding step. Preset "1 day
before" fired at midnight; build 3 switches to 9 AM custom alerts (recheck item 1's alert and
item 3).

**Round 3 (build 3):** After several runs, `Shortcuts/Cycle/` held only `backup.enc`, with no
`backup-prev.enc`. The rotation failed silently: either Save File kept the fetched file's own name
(overwriting backup.enc with itself) or Get File returned nothing. Build 4 fixes both suspects: Get
File uses the Apple-export path form `Cycle/backup.enc`, and the old contents go through Get Text so
`backup-prev.enc` is saved as text to a path, the same as the working `backup.enc` save. Recheck:
after two runs with a backup, both files exist, and `backup-prev.enc` holds the earlier
`TEST-BACKUP` time. Also recheck that the first run, with no files at all, is silent (delete the
`Cycle` folder first). Still pending from build 3: 9 AM custom alerts.

**Round 4 (build 4):** 9 AM alerts passed: the event shows "1 day before (9 AM)". `backup-prev.enc`
was still missing (only `backup.enc`), so copying the old file inside the Shortcut was dropped.
Build 5 saves the backup to `backup-a.enc` or `backup-b.enc` by the payload's `slot`, using only
mechanisms already proven (a Text-typed If, and the Save File that writes `backup.enc`). Remaining
check: tap button 1 twice; `backup-a.enc` and `backup-b.enc` both exist. Then items 3–9 as listed.
The old `backup.enc` and any `backup-prev.enc` from earlier builds can be deleted.
