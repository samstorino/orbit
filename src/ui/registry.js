// Extension points for screens. No imports, so any screen module can register itself.
//
//   registerRoute(name, { render(root, ctx), sheet?: boolean, tab?: string })
//     render() draws into `root` (a fresh element) and may return a cleanup function.
//     sheet: true routes (e.g. 'log') draw over the current tab as a bottom sheet.
//   registerAction(name, fn(ctx, ...args)) — shared commands, e.g. 'export' (Settings, Task 9).
//
// ctx (built by app.js):
//   { state, model /* predictFromState result */, today, todayIso,
//     commit(nextState, change) /* prune answers, save, re-render, sync when shouldSync(change) */,
//     sync() /* send now */, navigate(name, params), back(), action(name, ...args), dev /* seed mode */ }
// Routes registered by Task 8: home (real); calendar, log, settings, onboarding (placeholders).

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
