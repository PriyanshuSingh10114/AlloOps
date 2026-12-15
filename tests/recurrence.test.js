const test = require('node:test');
const assert = require('node:assert/strict');
const { loadAlloOpsContext } = require('./gas_mock');

test('Recurrence: IST date math, working days, weekends and holidays', () => {
  const { ctx, ss } = loadAlloOpsContext();
  ctx.setupAlloOps(ss);
  ctx.setConfigurationValue('HOLIDAY_DATES', '2026-12-21', ss);
  const cfg = ctx.getConfigurationMap(ss);

  // 2026-12-18 is Friday, 19 Sat, 20 Sun, 21 Mon (holiday), 22 Tue (working)
  assert.equal(ctx.isWorkingDay('2026-12-18', cfg), true);
  assert.equal(ctx.isWorkingDay('2026-12-19', cfg), false);
  assert.equal(ctx.isWorkingDay('2026-12-20', cfg), false);
  assert.equal(ctx.isWorkingDay('2026-12-21', cfg), false);
  assert.equal(ctx.isWorkingDay('2026-12-22', cfg), true);

  const nextWd = ctx.getNextWorkingDay('2026-12-18 16:00', cfg, '17:00', false);
  assert.equal(ctx.formatIstDateTime(nextWd), '2026-12-22 17:00');
});

test('Recurrence: Completion-based 7, 15, and 30 day cycles and future activation', () => {
  const { ctx, ss } = loadAlloOpsContext();
  ctx.setupAlloOps(ss);
  ctx.AlloClock.set('2026-12-14 08:30'); // Before 09:00 availability

  ctx.insertTestTask_(ss, { taskId: 'TSK-7D', recurrenceDays: 7, firstDueDate: '2026-12-14' });
  ctx.insertTestTask_(ss, { taskId: 'TSK-15D', recurrenceDays: 15, firstDueDate: '2026-12-14' });
  ctx.insertTestTask_(ss, { taskId: 'TSK-30D', recurrenceDays: 30, firstDueDate: '2026-12-14' });

  ctx.runAutomation(ss, ctx.AlloClock.now());
  const wsBefore9 = ctx.getWorkspaceIndex_(ss.getSheetByName('Employee Workspace'));
  assert.equal(wsBefore9.byCycleId['TSK-7D-C001'].status, 'Future');

  // At 09:00 it activates to Pending
  ctx.AlloClock.set('2026-12-14 09:00');
  ctx.runAutomation(ss, ctx.AlloClock.now());
  const wsAt9 = ctx.getWorkspaceIndex_(ss.getSheetByName('Employee Workspace'));
  assert.equal(wsAt9.byCycleId['TSK-7D-C001'].status, 'Pending');

  const c7 = ctx.completeTaskCycle('TSK-7D-C001', 'ALLO-101', ss, ctx.AlloClock.now());
  const c15 = ctx.completeTaskCycle('TSK-15D-C001', 'ALLO-102', ss, ctx.AlloClock.now());
  const c30 = ctx.completeTaskCycle('TSK-30D-C001', 'ALLO-103', ss, ctx.AlloClock.now());

  assert.equal(c7.nextDueDate, '2026-12-21');
  assert.equal(c15.nextDueDate, '2026-12-29');
  assert.equal(c30.nextDueDate, '2027-01-13');
});

test('Recurrence: Daily backlog keeps unresolved Day 1 visible while activating Day 2', () => {
  const { ctx, ss } = loadAlloOpsContext();
  ctx.setupAlloOps(ss);
  ctx.insertTestTask_(ss, {
    taskId: 'TSK-DAILY',
    frequencyType: 'DAILY_WORKING_DAYS',
    recurrenceDays: 1,
    proofType: 'WHATSAPP_CONFIRMATION',
    firstDueDate: '2026-12-14'
  });

  ctx.AlloClock.set('2026-12-14 17:15');
  ctx.runAutomation(ss, ctx.AlloClock.now());

  ctx.AlloClock.set('2026-12-15 09:15');
  ctx.runAutomation(ss, ctx.AlloClock.now());

  const ws = ctx.getWorkspaceIndex_(ss.getSheetByName('Employee Workspace'));
  assert.equal(ws.byCycleId['TSK-DAILY-20261214'].status, 'Escalated');
  assert.equal(ws.byCycleId['TSK-DAILY-20261215'].status, 'Pending');
});
