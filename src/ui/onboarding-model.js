// Pure onboarding step machine. The current step and the choices made so far live in the route
// params (#/onboarding?step=…&path=…&mode=…&flow=…), so a re-render or a trip to Shortcuts and back
// lands on the same step.
//
//   flow 'first'    (first run):   [install] → welcome → (periods → password | restore) → mode
//                                   → [shortcut → allowDelete → testSync → calendar] → done
//   flow 'shortcut' (from Settings): shortcut → allowDelete → testSync → calendar → done
import { toDay } from '../core/dates.js';
import { startPeriod } from '../core/periods.js';

export const SHORTCUT_STEPS = ['shortcut', 'allowDelete', 'testSync', 'calendar'];
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const MIN_APART = 10; // closer starts merge into one period (core/periods.js MIN_CYCLE_DAYS)
const MAX_STARTS = 3;

export const isFirstRun = (state, key) => !key && Object.keys(state?.days ?? {}).length === 0;

// empty: this phone has no logged periods (new or wiped phone). Shortcut setup then offers a
// restore first, before the first sync can overwrite the iCloud backup.
export function onboardingSteps({ flow = 'first', standalone, path = 'new', mode, empty = false } = {}) {
  const shortcut = mode === 'shortcut' ? SHORTCUT_STEPS : [];
  if (flow === 'shortcut') return [...(empty ? ['restoreOffer'] : []), ...SHORTCUT_STEPS, 'done'];
  return [
    ...(standalone ? [] : ['install']),
    'welcome',
    ...(path === 'restore' ? ['restore'] : ['periods', 'password']),
    'mode',
    ...shortcut,
    'done',
  ];
}

export function parseOnboarding(params = {}, standalone = false, { empty = false } = {}) {
  const o = {
    empty: Boolean(empty),
    flow: params.flow === 'shortcut' ? 'shortcut' : 'first',
    path: params.path === 'restore' ? 'restore' : 'new',
    mode: params.mode === 'shortcut' || params.mode === 'manual' ? params.mode : undefined,
    standalone: Boolean(standalone),
  };
  const steps = onboardingSteps(o);
  return { ...o, steps, step: steps.includes(params.step) ? params.step : steps[0] };
}

function toParams(o, step) {
  return {
    step,
    ...(o.flow === 'shortcut' ? { flow: 'shortcut' } : {}),
    ...(o.path === 'restore' ? { path: 'restore' } : {}),
    ...(o.mode ? { mode: o.mode } : {}),
  };
}

// Params for the step after this one, applying choices made on this step ({path} or {mode}).
// null at the end.
export function nextParams(o, choice = {}) {
  const n = { ...o, ...choice };
  const steps = onboardingSteps(n);
  const next = steps[steps.indexOf(o.step) + 1];
  return next ? toParams(n, next) : null;
}

export function backParams(o) {
  const i = o.steps.indexOf(o.step);
  return i > 0 ? toParams(o, o.steps[i - 1]) : null;
}

// Before the mode choice, count the longer Shortcut path so the bar never reads full too early.
export function progress(o) {
  const steps = o.flow === 'first' && !o.mode ? onboardingSteps({ ...o, mode: 'shortcut' }) : o.steps;
  const real = steps.filter((s) => s !== 'done');
  return { n: real.indexOf(o.step) + 1, of: real.length };
}

// 1–3 past period start dates, far enough apart to be separate periods. Blanks are ignored.
export function validatePeriodStarts(values, todayIso) {
  if (values.length > MAX_STARTS) return { error: `Enter up to ${MAX_STARTS} dates.` };
  const dates = values.map((v) => String(v ?? '').trim()).filter(Boolean);
  if (!dates.length) return { error: 'Enter at least one start date, or skip this step.' };
  if (dates.some((d) => !ISO.test(d))) return { error: 'One of the dates isn\'t valid.' };
  if (dates.some((d) => d > todayIso)) return { error: "Start dates can't be in the future." };
  const sorted = [...new Set(dates)].sort();
  if (sorted.length !== dates.length) return { error: 'The same date is in twice.' };
  for (let i = 1; i < sorted.length; i++) {
    if (toDay(sorted[i]) - toDay(sorted[i - 1]) < MIN_APART) {
      return { error: `Start dates need to be at least ${MIN_APART} days apart. Closer bleeding counts as the same period.` };
    }
  }
  return { value: sorted };
}

export const applyPeriodStarts = (days, isos) => isos.reduce((acc, iso) => startPeriod(acc, iso), days);

// ---------- Petal Sync test step ----------

// "It worked" is offered once a test sync was actually sent: in memory (testRan, set only after a
// sent sync), or, when iOS reloaded the app on the way back from Shortcuts, a lastSentAt newer than
// the moment this setup started (setupStartedAt, persisted when the Install step shows).
export function testSyncDone({ testRan = false, lastSentAt, setupStartedAt } = {}) {
  if (testRan) return true;
  return Boolean(lastSentAt && setupStartedAt && Date.parse(lastSentAt) > Date.parse(setupStartedAt));
}

// Backing out of these steps (back to the one before, or out to Settings) drops the test result,
// so a new pass through the setup needs a new test sync.
const BEFORE_WORKED = new Set(['restoreOffer', 'shortcut', 'allowDelete', 'testSync']);
export const resetsTestOnBack = (step) => BEFORE_WORKED.has(step);

// When this Petal Sync setup started (the Install step showed). Kept in localStorage, not memory:
// iOS may reload the app on the way back from Shortcuts, and "It worked" must still be offered when
// a sync went out after this moment (testSyncDone). Every way into the setup calls
// startShortcutSetup(), which clears it, so a stale start from an abandoned run never counts.
const SETUP_KEY = 'petal.setupStartedAt';
export const setupStart = {
  get: (ls = globalThis.localStorage) => { try { return ls.getItem(SETUP_KEY); } catch { return null; } },
  restart: (ls = globalThis.localStorage) => { try { ls.setItem(SETUP_KEY, new Date().toISOString()); } catch { /* ignored */ } },
  clear: (ls = globalThis.localStorage) => { try { ls.removeItem(SETUP_KEY); } catch { /* ignored */ } },
};
export function startShortcutSetup(navigate, ls) {
  setupStart.clear(ls);
  navigate('onboarding', { flow: 'shortcut' });
}
