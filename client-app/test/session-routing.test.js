'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../renderer/app.js'), 'utf8');
const handler = source.slice(source.indexOf('async function handleWSMessage('), source.indexOf('// ═══ AUTO-SUBMIT'));

function makeClient(managerActive, autoSent = false) {
  const calls = [];
  const context = {
    today: '2026-12-11', userGroupId: 7,
    sessionState: { state: 'ordering', orders_lock_count: 0 },
    document: { getElementById: id => ({ classList: { contains: () => id === 'screen-manager' && managerActive } }) },
    sessionLockCount() { return context.sessionState.orders_lock_count; },
    async autoSubmitFromPreOrder(keepScreen) { calls.push(['auto', keepScreen]); return autoSent; },
    updateScreen() { calls.push(['navigate']); },
    renderManagerScreen() { calls.push(['manager']); },
    renderOrderingScreen() { calls.push(['ordering']); },
    updateTimerDisplay() { calls.push(['timer']); }
  };
  vm.createContext(context);
  vm.runInContext(handler, context);
  return { context, calls };
}

test('order confirmation keeps the manager on the summary screen', async () => {
  const { context, calls } = makeClient(true);
  await context.handleWSMessage({ type: 'session_updated', session: { date: context.today, group_id: 7, state: 'ordering', orders_lock_count: 1 } });
  assert.deepEqual(calls, [['auto', true], ['manager']]);
});

test('a session update still routes an ordinary client', async () => {
  const { context, calls } = makeClient(false);
  await context.handleWSMessage({ type: 'session_updated', session: { date: context.today, group_id: 7, state: 'ordering', orders_lock_count: 1 } });
  assert.deepEqual(calls, [['auto', false], ['navigate']]);
});

test('session updates for other groups do not change the screen', async () => {
  const { context, calls } = makeClient(true);
  await context.handleWSMessage({ type: 'session_updated', session: { date: context.today, group_id: 8, state: 'ordering', orders_lock_count: 1 } });
  assert.deepEqual(calls, []);
});
