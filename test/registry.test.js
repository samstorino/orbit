import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, routeHash, registerRoute, getRoute, registerAction, getAction, TABS } from '../src/ui/registry.js';

test('parseRoute: hash → {name, params}; empty is home', () => {
  assert.deepEqual(parseRoute(''), { name: 'home', params: {} });
  assert.deepEqual(parseRoute('#/'), { name: 'home', params: {} });
  assert.deepEqual(parseRoute('#/calendar'), { name: 'calendar', params: {} });
  assert.deepEqual(parseRoute('#/log?date=2027-01-08'), { name: 'log', params: { date: '2027-01-08' } });
});

test('routeHash is the inverse', () => {
  assert.equal(routeHash('home'), '#/');
  assert.equal(routeHash('log', { date: '2027-01-08' }), '#/log?date=2027-01-08');
  assert.deepEqual(parseRoute(routeHash('settings', { a: 'b c' })), { name: 'settings', params: { a: 'b c' } });
});

test('later registrations replace earlier ones (placeholders → real screens)', () => {
  const a = { render() {} }, b = { render() {} };
  registerRoute('x-test', a);
  registerRoute('x-test', b);
  assert.equal(getRoute('x-test'), b);
  const f = () => 1;
  registerAction('x-act', f);
  assert.equal(getAction('x-act'), f);
  assert.deepEqual(TABS.map((t) => t.route), ['home', 'calendar', 'settings']);
});
