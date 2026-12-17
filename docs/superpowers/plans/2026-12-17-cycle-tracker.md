# Cycle Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A private, offline iPhone PWA for logging periods, with researched predictions, encrypted
iCloud backup and Google Calendar predictions written through a signed Apple Shortcut.

**Architecture:** Static ES-module site with no build step and no runtime dependencies. Pure logic
lives in `src/core/` and is unit-tested with Node's built-in test runner; browser-only glue lives in
`src/store/` and `src/ui/`. A Python script generates and signs the "Cycle Sync" Shortcut, which
receives one JSON payload through a `shortcuts://` link.

**Tech Stack:** Vanilla JS (ES2022 modules), IndexedDB, WebCrypto, CompressionStream, service
worker, `node --test` (Node ≥ 20), Python 3 + `plistlib`, macOS `shortcuts sign`.

**Spec:** `docs/superpowers/specs/2026-12-17-cycle-tracker-design.md`. Prediction algorithm:
`docs/research/2026-12-17-cycle-prediction.md` (§2 rules and constants, §4 pseudocode, §5 tests, §6
wording). Both travel with this plan; implementers read the sections their task names.

## Global Constraints

- No runtime dependencies, CDNs, analytics or third-party scripts. Dev dependencies: none (use `node --test`).
- Dates are local `YYYY-MM-DD` strings in storage and payloads, and integer day numbers inside `predict`. Never use millisecond arithmetic across days (DST).
- Sync link: `shortcuts://run-shortcut?name=Cycle%20Sync&input=text&text=<encodeURIComponent(JSON)>`. Never use the clipboard.
- Hard cap: the final encoded link must be ≤ 45 × 1024 characters.
- Shortcut name is exactly `Cycle Sync`. Its file is served as `Cycle Sync.shortcut`.
- Backup file: `iCloud Drive/Shortcuts/Cycle/backup.enc`, previous copy `backup-prev.enc`.
- Calendar gets predictions only; default event name `🌸`; all-day events; `ShowWhenRun: false`.
- Spotting never starts a period. Symptom and mood tags never affect predictions.
- Fertile-window UI always carries "Estimate, not birth control."
- American English in all copy and code.

## Review Focus

1. **Timezone/DST:** a user in a DST-shifting zone logs across the March change. Day counts must not drift by one. (Task 1 test.)
2. **Restoring an older-format or trimmed backup:** restore must succeed and say which years it contains. (Task 4 test.)
3. **Backup too big even after trimming:** sync must still send calendar events and surface a warning, never silently do nothing. (Task 5 test.)
4. **Editing or deleting past periods:** predictions and missed-log prompts recompute, and stale answers for cycles that no longer exist are ignored. (Task 2 test, research §5 test c.)
5. **Wrong or missing backup key:** a cleared key must re-prompt for the password instead of throwing. A wrong password on restore must show an error and leave existing data untouched. (Task 4 and Task 9 tests.)

---

## File structure

```
index.html, manifest.webmanifest, sw.js, icons/           app shell (Task 8)
src/version.js                                            APP_VERSION, SHORTCUT_VERSION
src/core/dates.js                                         Task 1
src/core/periods.js                                       Task 2
src/core/predict.js                                       Task 3
src/core/backup.js                                        Task 4
src/core/sync.js                                          Task 5
src/store/db.js                                           Task 7
src/ui/*.js, src/ui/styles.css                            Tasks 8–10 (after UI variant chosen)
shortcut/build_shortcut.py, shortcut/Cycle Sync.shortcut  Task 6
test/*.test.js                                            one per core module
```

### Shared data model (all tasks)

```js
// state, persisted in IndexedDB and inside backups
{
  v: 1,
  days: { 'YYYY-MM-DD': { flow?: 'spotting'|'light'|'medium'|'heavy', symptoms: string[], moods: string[], note?: string } },
  answers: { 'YYYY-MM-DD' /* cycle start */: 'excluded' | 'confirmedReal' },
  settings: {
    eventName: '🌸', alert: '1 day before', horizon: 3,
    birthYear?: number, typicalLength?: number,
    factors: [{ type: 'contraception'|'pregnancy'|'postpartum', from: 'YYYY-MM-DD', to?: 'YYYY-MM-DD' }],
  },
  sync: { lastSentAt?: ISOString, lastChangeAt?: ISOString, lastTrim?: { droppedYears: number[] } },
}
```

---

## Wave 1 (start immediately; Tasks 2–7 run in parallel after Task 1)

### Task 1: Scaffold and dates

**Files:** Create `package.json` (`"type": "module"`, `"scripts": {"test": "node --test test/"}`), `src/version.js`, `src/core/dates.js`, `test/dates.test.js`, `.gitignore`.

**Interfaces — Produces:**
- `toDay(iso: string): number`: days since 1970-01-01 for a local calendar date (compute with `Date.UTC(y, m-1, d) / 86400000`).
- `fromDay(n: number): string`: inverse.
- `todayIso(now = new Date()): string`: local date.
- `addDays(iso: string, n: number): string`.
- `src/version.js`: `export const APP_VERSION = '0.1.0'; export const SHORTCUT_VERSION = 1;`

- [ ] **Step 1:** Write tests: round-trip for 2024-02-29 and 2026-12-31; `toDay('2027-03-15') - toDay('2027-03-13') === 2` (crosses the US DST change); `addDays('2026-12-30', 3) === '2027-01-02'`; `todayIso(new Date(2026, 11, 17, 23, 59)) === '2026-12-17'`.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement `dates.js`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: scaffold and date helpers`.

### Task 2: Periods from day logs

**Files:** Create `src/core/periods.js`, `test/periods.test.js`.

**Interfaces:**
- Consumes: `toDay`, `fromDay` (Task 1); `state.days`.
- Produces:
  - `buildPeriods(days): { periods: {start: number, end: number}[], closePairs: number[] }`. Periods use day numbers, sorted. `closePairs` lists start days merged because they were < 10 days after the previous start (research §2.3.1).
  - `startPeriod(days, iso): days`, which sets `flow: 'medium'` on `iso` if it has no flow.
  - `endPeriod(days, iso): days`, which fills days with no flow between the open period's start and `iso` with `'medium'`. "Open period" = the last period whose last flow day is within 2 days of `iso`.
  - `answersToDays(answers): { [day: number]: string }`.

- [ ] **Step 1:** Tests, from research §5 non-numeric (a), (b) and (c):
  - spotting 2 days before flow doesn't move the start;
  - flow, empty, flow → 1 period;
  - flow, empty, empty, flow → 2 starts < 10 days apart → merged, `closePairs` has the second start;
  - deleting a middle period's days yields one longer cycle;
  - `endPeriod` fills gaps but never overwrites `'heavy'` or `'spotting'`;
  - same `days` object in a different key order → identical output.
- [ ] **Step 2:** Run `npm test`. Expected: the new tests FAIL.
- [ ] **Step 3:** Implement. Rule: a period starts on a flow day (light, medium or heavy) preceded by ≥ 2 non-flow days; one non-flow or spotting day inside a run doesn't split it.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: derive periods from day logs`.

### Task 3: Prediction engine

**Files:** Create `src/core/predict.js`, `test/predict.test.js`.

**Interfaces:**
- Consumes: the `periods` shape from Task 2 (day numbers).
- Produces: `predict(periods, today: number, answers = {}, settings = {}): Prediction`. This exactly follows research §4, including `estimatePeriodLength` (§2.7), `phaseFor` (§2.9), `healthFlags` (§2.11), `activeFactor` and `overlapsFactor` (factors are converted to day numbers by the caller). Also exports `C` (constants) and `priorsFor({birthYear, typicalLength}, today): {mu0, sigma0}` per §2.2.
  - `Prediction` = `{status, lateBy, cycleDay, typicalCycle, rangeDays, sd, cyclesUsed, upcoming: [{start, earliest, latest, length}], periodLen, fertility: null | {ovulation, likely: [a,b], possible: [a,b]}, phase: 'menstrual'|'follicular'|'ovulation'|'luteal'|null, prompts: [{type, cycleStart}], flags: [{id, severity: 'info'|'nudge', text}], label: 'regular'|'variable'|null}`.
  - `status` is one of `no_data | paused | on_track | due | late | very_late | long_gap | no_prediction`.

- [ ] **Step 1:** Encode research §5 scenarios 1–20 as tests: `m` and `s` to ±0.05 (expose them through `typicalCycle` and an internal `_m` field on the result), day values exact, plus non-numeric (d), (e) and (f). Phase test: history #4 at d = 3 → `'menstrual'`, d = 15 → `'ovulation'`, d = 22 → `'luteal'`; status late → `phase === null`.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement from §4 pseudocode. Where §2 and §4 disagree, §5's expected values decide; note the choice in a code comment.
- [ ] **Step 4:** Run `npm test`. Expected: all 20 scenarios PASS.
- [ ] **Step 5:** Commit `feat: prediction engine per research §2/§4`.

### Task 4: Encrypted backup format

**Files:** Create `src/core/backup.js`, `test/backup.test.js`.

**Interfaces — Produces:**
- `deriveKey(password: string, salt: Uint8Array, iterations = 600000): Promise<CryptoKey>` (PBKDF2-SHA256 → AES-GCM-256, non-extractable).
- `newKeyMaterial(password): Promise<{key, salt, iterations}>`.
- `encryptState(state, {key, salt, iterations}): Promise<string>`. Output: `CT1.<iterations>.<b64url salt>.<b64url iv>.<b64url ciphertext of gzip(JSON)>`.
- `decryptBackup(text, password): Promise<{state, years: number[]}>`. Throws `BackupError('wrong_password' | 'bad_format')`.
- `b64url(bytes)`, `unb64url(str)`.

- [ ] **Step 1:** Tests:
  - round-trip a state with 2 years of days;
  - wrong password → `BackupError` code `'wrong_password'`;
  - corrupted text → `'bad_format'`;
  - output matches `/^CT1\.\d+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/` (no `+ / =`);
  - `years` lists the distinct years present in `days`;
  - 10 years of synthetic daily logs (flow during periods, 2 tags on 30% of days) encrypt to < 40 × 1024 characters. If not, report the actual size.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement with `globalThis.crypto.subtle` and `CompressionStream('gzip')`; both work in Node 20 and Safari 16.4+.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: encrypted backup format`.

### Task 5: Sync link builder

**Files:** Create `src/core/sync.js`, `test/sync.test.js`.

**Interfaces:**
- Consumes: `encryptState` (Task 4); `upcoming` from `predict` (Task 3); `fromDay` (Task 1).
- Produces: `buildSyncLink(state, keyMaterial, prediction, lastStartDay): Promise<{url, payloadBytes, mode: 'full'|'calendar-only', droppedYears: number[]}>`.
  - The payload is JSON `{v: 1, sv: SHORTCUT_VERSION, backup?: string, calendar: {name, alert, events: [{start: 'YYYY-MM-DD', end: 'YYYY-MM-DD'}]}}`.
  - `end = start + periodLen - 1` (inclusive), for `settings.horizon` entries of `prediction.upcoming`, using `start` (most likely).
  - If `url.length > 46080`, drop the oldest year from a copy of `days` and retry. If even the current year alone doesn't fit, omit `backup` and return `mode: 'calendar-only'`.
  - `prediction.upcoming` empty → `events: []`. The Shortcut then only clears old events.

- [ ] **Step 1:** Tests:
  - the URL starts with `shortcuts://run-shortcut?name=Cycle%20Sync&input=text&text=`;
  - decoding the `text` param gives JSON with `sv === 1` and 3 events with inclusive `end`;
  - a 15-year state gets trimmed: `droppedYears` contains the oldest years and `url.length <= 46080`;
  - a pathological single-year state (huge notes) → `mode === 'calendar-only'`, URL still ≤ cap and has events;
  - status `very_late` (empty upcoming) → `events: []`.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: sync link builder with size cap`.

### Task 6: "Cycle Sync" Shortcut generator

**Files:** Create `shortcut/build_shortcut.py`, `shortcut/README.md`, and the output `shortcut/Cycle Sync.shortcut` (committed). Start from the spike's script at `/private/tmp/claude-501/s/646197101608/scratchpad/spike/build_shortcut.py`. Proven there: `ExtensionInput` as text, `documentpicker.save`, `addnewevent` with `ShowWhenRun: False`, and `shortcuts sign --mode anyone`.

**Interfaces — Consumes:** the Task 5 payload JSON. Produces: a signed file whose actions are:
1. `Get Dictionary from Input` (Shortcut Input).
2. If `backup` has a value: get `Shortcuts/Cycle/backup.enc` (if it exists) and save it as `backup-prev.enc` (overwrite), then save `backup` text as `backup.enc` (overwrite, `WFAskWhereToSave: False`).
3. Find Calendar Events where title is `calendar.name` and start date is on or after today (any calendar) → Remove Events, with confirmation off.
4. Repeat with each `calendar.events`: Add New Event, all-day, title `calendar.name`, start and end from the item, alert from `calendar.alert`, `ShowWhenRun: False`. If the alert can't be a variable, branch with If on these values: `None`, `At time of event`, `1 day before`, `2 days before`, `1 week before`.
5. Show Notification `Synced ✓ v<SHORTCUT_VERSION> · <n> events`. If the payload's `sv` is greater than the version built in, the notification says `Update Cycle Sync: open the app's Settings`. The app can't see the installed version, so the Shortcut reports it.
- The script reads `SHORTCUT_VERSION` from `src/version.js`, writes the unsigned plist, runs `shortcuts sign --mode anyone --input … --output "shortcut/Cycle Sync.shortcut"`, and deletes the unsigned file.

- [ ] **Step 1:** `python3 shortcut/build_shortcut.py`. Expected: a signed file over 10 KB. `plutil -lint` passes on the unsigned intermediate (lint it before deleting).
- [ ] **Step 2:** Write `shortcut/test-payloads.html`, a page with buttons that open sync links for: 3 events + backup; `events: []`; alert `None`; calendar-only.
- [ ] **Step 3:** **On-device check by the user** (the controller asks them): install the Shortcut, run each button, and confirm the files appear, old events are removed, new events are all-day with the right alert, and the second run shows no prompts. Record the results in `shortcut/README.md`. Fix and re-sign until it passes.
- [ ] **Step 4:** Commit `feat: Cycle Sync shortcut generator`.

### Task 7: Storage

**Files:** Create `src/store/db.js`, `test/db.test.js` (in-memory fake via an injectable `idb` factory).

**Interfaces — Produces:**
- `loadState(): Promise<state>` (default state from the data model when empty) and `saveState(state): Promise<void>`. `saveState` sets `sync.lastChangeAt`.
- `loadKey(): Promise<{key, salt, iterations} | null>` and `saveKey(material)`, storing the non-extractable `CryptoKey` directly in IndexedDB.
- `clearAll()`.
- `createDb({ indexedDB } = globalThis)`, so tests inject a fake.

- [ ] **Step 1:** Tests with a minimal fake: load returns defaults; save then load round-trips; `lastChangeAt` is set; `loadKey` returns null when unset.
- [ ] **Step 2–4:** fail → implement → pass (`npm test`).
- [ ] **Step 5:** Commit `feat: IndexedDB storage`.

---

## Wave 2 (blocked until the user picks a UI variant; the design agent's artifact)

Tasks 8–10 follow the chosen variant's mockups in `design/`. UI code reads all logic through the
Wave 1 interfaces and adds no prediction logic.

### Task 8: App shell, PWA and home screen

**Files:** `index.html`, `manifest.webmanifest`, `sw.js` (cache-first for all app files, versioned by `APP_VERSION`), `icons/`, `src/ui/app.js`, `src/ui/home.js`, `src/ui/styles.css`.
- Home renders from `predict(...)`, using the status ladder and wording from research §6.
- "Period started/ended" call `startPeriod`/`endPeriod`, then save, then trigger sync (Task 10).
- Missed-log prompts write to `answers`.
- When `navigator.standalone` is false, show Add to Home Screen instructions.
- [ ] Verify with a local static server plus a browser screenshot of the on-track, late and very-late states (seed state through a `?seed=` dev param that's stripped in production). Commit.

### Task 9: Calendar, log sheet, settings, onboarding, restore

**Files:** `src/ui/calendar.js`, `src/ui/log.js`, `src/ui/settings.js`, `src/ui/onboarding.js`.
- Settings covers: event name, alert (the 5 Task 6 values), horizon, birth year, typical length, factors, Back up now, Verify backup (file input → `decryptBackup` → show date and years), Export (`navigator.share` with a File, falling back to download), Shortcut version and update link.
- Restore: file input → password → `decryptBackup` → confirm that names what will be replaced → `saveState`. A wrong password leaves existing data untouched (test via a unit test of the restore handler with an injected store).
- Onboarding order: past period dates → backup password (with the "save in Passwords" step) → install Shortcut → test sync → calendar settings.
- [ ] Screenshot each screen against the chosen mockup. Commit.

### Task 10: Sync trigger and status

**Files:** `src/ui/sync-trigger.js`.
- `triggerSync()`: load the key (if missing, prompt for the password and re-derive) → `buildSyncLink` → set `sync.lastSentAt` → `location.href = url`.
- Called after start/end edits and calendar-setting changes, and from Back up now. Never called after tag-only edits.
- Show the stale banner when `lastChangeAt - lastSentAt > 7 days`.
- If `mode === 'calendar-only'` or `droppedYears` is non-empty, show a persistent notice with an Export button.
- [ ] Unit-test the decision logic (when to trigger, when to show the banner) as a pure function in `src/core/sync.js`. Commit.

### Task 11: Deploy and end-to-end check

- [ ] **Hosting:** GitHub Pages from this repo. **Ask the user before creating a public repo or pushing.** The repo holds no personal data.
- [ ] **On-device run with the user:** install from the home screen, onboarding, log a period, sync, check Google Calendar and iCloud files, delete the app's data, restore. Record the results in `docs/e2e-checklist.md`.
