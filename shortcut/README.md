# Orbit Sync Shortcut

`Orbit Sync.shortcut` is the Apple Shortcut the app runs through
`shortcuts://run-shortcut?name=Orbit%20Sync&input=text&text=<JSON>`. It saves the backup to iCloud
Drive and replaces the predicted periods in the calendar. The backup text is opaque to the Shortcut:
`CT1.…` when the user set a backup password, `CT0.…` (compressed, unencrypted) when they chose none.

**Renamed (v2):** the app is now Orbit. The Shortcut was "Cycle Sync" (builds 1–6, the device rounds
below, saving to `Shortcuts/Cycle/`), then "Petal Sync" (v1, `Shortcuts/Petal/`). It is now
"Orbit Sync" (v2) and saves to `Shortcuts/Orbit/`. Only names and paths changed. Phones set up with
v1 see an "Update your Orbit Sync Shortcut" banner and the app stops opening a Shortcut until the
setup runs again. Afterwards delete the old "Petal Sync" Shortcut from the phone; keep
`Shortcuts/Petal/backup.enc` until the first Orbit Sync backup exists (the app still restores it).

## Build

```bash
python3 shortcut/build_shortcut.py
```

This reads `SHORTCUT_VERSION` from `src/version.js`, writes an unsigned plist, runs `plutil -lint`
and a self-check of the action sequence, signs it with `shortcuts sign --mode anyone`, and deletes
the unsigned file. Signing prints `Unrecognized attribute string flag` errors; they are harmless.
The Shortcut's name comes from the output file name, so keep it `Orbit Sync.shortcut`.

Bump `SHORTCUT_VERSION` whenever the payload or this Shortcut changes. Then publish the new build as an iCloud link:
open the new `Orbit Sync.shortcut` and add it (Replace), share it from Shortcuts with Copy iCloud Link, and add
the link's 32-character id to `SHORTCUT_ICLOUD_IDS` in `src/ui/get-shortcut.js` under the new version. A test fails until
you do. The app links to the iCloud page (never this file: Safari shows a `.shortcut` file as raw bytes), and a phone
set up with an older version sees "Orbit Sync is out of date" until it installs the new one. A payload whose `sv` is newer
than the installed Shortcut makes the notification say `Update Orbit Sync: open the app's Settings`.

## What it does

Input: `{v: 1, sv, backup?, calendar: {name, alert, events: [{start, end}]}}`, dates `YYYY-MM-DD`,
`end` inclusive. Unknown fields (such as `slot` from build 5) are ignored.

**Required setup:** turn on Settings > Apps > Shortcuts > Advanced > Allow Deleting Without
Confirmation. Without it, Remove Events asks for confirmation on every sync.

1. Get Dictionary from Input (Shortcut Input), then Get Dictionary Value for `backup`, `sv`,
   `calendar`, `calendar.name`, `calendar.alert`, `calendar.events`. Each is renamed in the editor
   (Backup, App Shortcut Version, Calendar Payload, Event Name, Alert, Events, Event Start,
   Event End) so bindings are readable.
2. If `backup` has a value: save it to `Shortcuts/Orbit/backup.enc`, overwriting without asking.
   There is one backup file; a calendar-only payload leaves it alone.
3. Find Calendar Events (all calendars) with Title is `calendar.name` and Start Date is today;
   Remove Events if any. Then the same with Start Date is in the next 730 days. "Is today" is there
   because today's all-day event starts at midnight, before "now".
4. Repeat with each event: Add New Event, all-day, title `calendar.name`, start/end from the item,
   no prompt, default calendar. Preset alerts on all-day events fire at midnight, so the alert is a
   custom absolute time: a Date action makes "Alert Time" = `<start> 09:00`, and a nested If on
   `calendar.alert` picks the Add New Event with `WFAlertTime: Custom` and `WFAlertCustomTime` =
   Alert Time minus 0 (`At time of event`), 1 (`1 day before`), 2 (`2 days before`) or 7
   (`1 week before`) days through Adjust Date. `None` and any unknown value add no alert.
5. Count the events. If `sv` > the built-in version, notify `Update Orbit Sync: open the app's
   Settings`; otherwise notify `Synced ✓ v<version> · <n> events`.

## Limits

- **Free/Busy can't be set.** Add New Event (iOS 18.2 ActionKit) has no availability parameter and
  Edit Event can't change it, so events take the calendar's default.
- **One backup copy.** Every attempt to keep a second copy failed on device: re-saving a fetched
  file (rounds 3–4) and alternating a/b files (round 5). The user chose a single `backup.enc`.
- Renaming the event (`settings.eventName`) leaves events under the old name in the calendar.

## Device results

Formats came from community references: Cherri, scpl, Apple-built exports in
viticci/shortcuts-playground-plugin, CalShot, and decompiled iOS 18.2 ActionKit. All are verified
on the user's iPhone (iOS 26) except where noted.

- **Round 1 (build 1, editor):** The alert and version Ifs were red with no value field. The If
  input was an untyped Dictionary Value. Fixed in build 2 by coercing Alert to Text and `sv` to
  Number, and by naming each Dictionary Value.
- **Round 2 (build 2):** Passed. Three all-day 🌸 events, five days each with the end day included
  (Dec 17–21, Jan 14–18, Feb 11–15), in the Google calendar; a rerun replaced them with no
  duplicates; `backup.enc` written. Remove Events asked for confirmation until Allow Deleting
  Without Confirmation was on. Preset "1 day before" fired at midnight.
- **Round 3 (build 3):** No `backup-prev.enc` (Get File + Save File rotation).
- **Round 4 (build 4):** 9 AM custom alerts passed ("1 day before (9 AM)"). `backup-prev.enc`
  still missing after switching rotation to Get Text, so rotation was dropped.
- **Round 5 (build 5):** Alternating `backup-a.enc` / `backup-b.enc` produced only
  `backup-a.enc`. Multiple copies dropped.
- **Final (build 6):** Back to the single `backup.enc` save. The Save File action is identical to
  the one that worked in builds 1–4, and every other action is unchanged from build 4. No device
  run for build 6.

Final state: everything passed except keeping more than one backup copy, which was dropped.

## Test page

`test-payloads.html` (open in Safari on the phone) has buttons for three events + backup (first
event today), no events, alert None, calendar-only, and a newer-app payload (`sv: 99`), plus an
alert dropdown for button 1.
