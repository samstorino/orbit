// Extension points for screens. No imports, so any screen module can register itself.
//
//   registerRoute(name, { render(root, ctx, params), sheet?: boolean })
//     render() draws into `root` (a fresh <main>; set root.className = 'screen ...') and may return
//     a cleanup function. params come from the hash (#/log?date=2027-01-08).
//     sheet: true routes (e.g. 'log') get root = null and open their own sheet (dom.js openSheet)
//     over the current tab; call ctx.back() when it closes.
//   registerAction(name, fn(ctx, ...args)) — shared commands, e.g. 'export' (Settings, Task 9).
//
// ctx (built by app.js):
//   { state, model /* predictFromState result */, today, todayIso,
//     commit(nextState, change) /* prune answers, save, re-render, sync when shouldSync(change); → false if the save failed */,
//     sync(change = 'backupNow', { forceShortcut }) /* Back up now: gated by syncGate; manual mode → 'export' action; → outcome */,
//     navigate(name, params), back(), action(name, ...args), dev /* seed mode */,
//     version, store /* db.js API or the dev in-memory store: loadKey/saveKey for backup files */ }
// Routes: home.js, calendar.js, log.js (sheet), settings.js, onboarding.js. Actions (backup-sheets.js):
// 'export' (sets state.sync.lastExportAt), 'restore', 'updateSync', 'applyProtection' (backup password or none).

const routes = new Map();
const actions = new Map();

export const TABS = [
  { route: 'home', label: 'Today', icon: 'today' },
  { route: 'calendar', label: 'Calendar', icon: 'cal' },
  { route: 'settings', label: 'Settings', icon: 'gear' },
];

export const registerRoute = (name, def) => { routes.set(name, def); };
export const getRoute = (name) => routes.get(name);
export const registerAction = (name, fn) => { actions.set(name, fn); };
export const getAction = (name) => actions.get(name);

export function parseRoute(hash) {
  const [path, query = ''] = String(hash).replace(/^#\/?/, '').split('?');
  return { name: path || 'home', params: Object.fromEntries(new URLSearchParams(query)) };
}

export function routeHash(name, params = {}) {
  const q = new URLSearchParams(params).toString();
  return `#/${name === 'home' ? '' : name}${q ? `?${q}` : ''}`;
}
