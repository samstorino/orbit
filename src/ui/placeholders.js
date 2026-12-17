// Placeholder screens until Task 9 registers the real ones (import them after this file in app.js;
// a later registerRoute() replaces these).
import { registerRoute, registerAction } from './registry.js';
import { esc, openSheet, toast } from './dom.js';

function page(title, text) {
  return {
    render(root) {
      root.className = 'screen';
      root.innerHTML = `<div class="in"><div class="lt">${esc(title)}</div><div class="ph">${esc(text)}</div></div>`;
    },
  };
}

registerRoute('calendar', page('Calendar', 'The month calendar is coming soon.'));
registerRoute('settings', page('Settings', 'Settings, backup and calendar options are coming soon.'));
registerRoute('onboarding', page('Welcome to Petal', 'Setup is coming soon.'));

registerRoute('log', {
  sheet: true,
  render(_root, ctx, params) {
    const s = openSheet({ title: params.date ?? 'Log', body: '<p>The daily log is coming soon.</p>', onClose: () => ctx.back() });
    return () => s.close();
  },
});

registerAction('export', (ctx) => {
  toast('Export is in Settings.');
  ctx.navigate('settings');
});

registerAction('restore', (ctx) => {
  toast('Restore is in Settings.');
  ctx.navigate('settings');
});
