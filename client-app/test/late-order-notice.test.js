'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../renderer/app.js'), 'utf8');
const functions = source.slice(source.indexOf('function orderLateRound('), source.indexOf('// ── Helpers'));

function makeNotice() {
  const notices = {
    'late-order-notice-confirm': { hidden: true },
    'late-order-notice-manager': { hidden: true }
  };
  const context = { myOrder: null, document: { getElementById: id => notices[id] } };
  vm.createContext(context);
  vm.runInContext(functions, context);
  return { context, notices: Object.values(notices) };
}

test('late orders show the notice to clients and managers, including legacy orders', () => {
  const { context, notices } = makeNotice();
  for (const order of [{ late_round: 1 }, { is_late: true }]) {
    context.setMyOrder(order);
    assert.ok(notices.every(notice => !notice.hidden));
  }
});

test('normal or removed orders hide a previously displayed notice', () => {
  const { context, notices } = makeNotice();
  for (const order of [{ late_round: 0 }, null]) {
    context.setMyOrder({ late_round: 2 });
    context.setMyOrder(order);
    assert.ok(notices.every(notice => notice.hidden));
  }
});
