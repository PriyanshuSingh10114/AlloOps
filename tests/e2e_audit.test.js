/**
 * Comprehensive Phase 3 (E2E-01..08, exact second SLA boundaries) &
 * Phase 4 (30 negative and edge-case tests) executed against dist/AlloOps.gs.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadAlloOpsContext } = require('./gas_mock');

test('E2E-07: Exact-second SLA boundaries (16:59:59 -> 17:00:00 -> 17:00:01 -> 18:00:00 -> 18:00:01 -> NWD 10:00:01)', () => {
  const { ctx, ss } = loadAlloOpsContext();
  ctx.setupAlloOps(ss);
  ctx.insertTestTask_(ss, { taskId: 'TSK-B1', firstDueDate: '2026-12-14', dueTime: '17:00' });
  ctx.insertTestTask_(ss, { taskId: 'TSK-B2', firstDueDate: '2026-12-14', dueTime: '17:00' });

  // 16:59:59 -> Pending, 0 alerts
  ctx.AlloClock.set('2026-12-14 16:59:59');
  ctx.runAutomation(ss, ctx.AlloClock.now());
  let ws = ctx.getWorkspaceIndex_(ss.getSheetByName('Employee Workspace'));
  assert.equal(ws.byCycleId['TSK-B1-C001'].status, 'Pending');
  assert.equal(ctx.readSheetRows_(ss.getSheetByName('Escalation Log'), 14).length, 0);

  // 17:00:00 (inclusive deadline) -> Pending, 0 alerts
  ctx.AlloClock.set('2026-12-14 17:00:00');
  ctx.runAutomation(ss, ctx.AlloClock.now());
  ws = ctx.getWorkspaceIndex_(ss.getSheetByName('Employee Workspace'));
  assert.equal(ws.byCycleId['TSK-B1-C001'].status, 'Pending');
  assert.equal(ctx.readSheetRows_(ss.getSheetByName('Escalation Log'), 14).length, 0);

  // 17:00:01 -> Overdue + 2 Manager Alerts
  ctx.AlloClock.set('2026-12-14 17:00:01');
  ctx.runAutomation(ss, ctx.AlloClock.now());
  ws = ctx.getWorkspaceIndex_(ss.getSheetByName('Employee Workspace'));
  assert.equal(ws.byCycleId['TSK-B1-C001'].status, 'Overdue');
  assert.equal(ws.byCycleId['TSK-B2-C001'].status, 'Overdue');
  assert.equal(ctx.readSheetRows_(ss.getSheetByName('Escalation Log'), 14).length, 2);

  // Acknowledge TSK-B2 at 17:30:00
  ctx.AlloClock.set('2026-12-14 17:30:00');
  ctx.acknowledgeManagerIssue('TSK-B2-C001', 'Acked', ss, ctx.AlloClock.now());

  // 17:59:59 & 18:00:00 -> still NOT escalated (inclusive 18:00 SLA)
  for (const ts of ['2026-12-14 17:59:59', '2026-12-14 18:00:00']) {
    ctx.AlloClock.set(ts);
    ctx.runAutomation(ss, ctx.AlloClock.now());
    const esc = ctx.getEscalationLogIndex_(ss.getSheetByName('Escalation Log'));
    assert.equal(esc.rows.filter(r => r.eventType === 'LEADERSHIP_ESCALATION').length, 0);
  }

  // 18:00:01 -> TSK-B1 escalates; TSK-B2 stays Overdue
  ctx.AlloClock.set('2026-12-14 18:00:01');
  ctx.runAutomation(ss, ctx.AlloClock.now());
  ws = ctx.getWorkspaceIndex_(ss.getSheetByName('Employee Workspace'));
  assert.equal(ws.byCycleId['TSK-B1-C001'].status, 'Escalated');
  assert.equal(ws.byCycleId['TSK-B2-C001'].status, 'Overdue');

  // NWD 09:59:59 & 10:00:00 -> TSK-B2 still Overdue
  for (const ts of ['2026-12-15 09:59:59', '2026-12-15 10:00:00']) {
    ctx.AlloClock.set(ts);
    ctx.runAutomation(ss, ctx.AlloClock.now());
    ws = ctx.getWorkspaceIndex_(ss.getSheetByName('Employee Workspace'));
    assert.equal(ws.byCycleId['TSK-B2-C001'].status, 'Overdue');
  }

  // NWD 10:00:01 -> TSK-B2 escalates
  ctx.AlloClock.set('2026-12-15 10:00:01');
  ctx.runAutomation(ss, ctx.AlloClock.now());
  ws = ctx.getWorkspaceIndex_(ss.getSheetByName('Employee Workspace'));
  assert.equal(ws.byCycleId['TSK-B2-C001'].status, 'Escalated');
});

test('E2E-08: 10x repeated automation runs + delayed/missed run resilience + timezone conversion', () => {
  const { ctx, ss } = loadAlloOpsContext();
  ctx.setupAlloOps(ss);
  ctx.insertTestTask_(ss, { taskId: 'TSK-10X', firstDueDate: '2026-12-14' });

  // Simulate missed earlier triggers and first delayed run at 18:45 IST
  ctx.AlloClock.set('2026-12-14 18:45:00');
  for (let i = 0; i < 10; i++) {
    ctx.runAutomation(ss, ctx.AlloClock.now());
  }

  const ws = ctx.getWorkspaceIndex_(ss.getSheetByName('Employee Workspace'));
  const esc = ctx.getEscalationLogIndex_(ss.getSheetByName('Escalation Log'));
  assert.equal(ws.byTaskId['TSK-10X'].length, 1);
  assert.equal(esc.rows.filter(r => r.eventType === 'MANAGER_ALERT').length, 1);
  assert.equal(esc.rows.filter(r => r.eventType === 'LEADERSHIP_ESCALATION').length, 1);

  // Verify ISO UTC timestamp converts cleanly to IST (+05:30): 11:30Z == 17:00 IST
  const utcDate = ctx.parseIstDateTime('2026-12-14T11:30:00Z');
  assert.equal(ctx.formatIstDateTime(utcDate), '2026-12-14 17:00');
});

test('Phase 4 Edge Cases: Proof lengths, clearing completed proof, system edits, unknown actor, lock failure, empty sheet', () => {
  const { ctx, ss, mockMailApp } = loadAlloOpsContext();

  // #24 & #25: Empty spreadsheet / missing sheets must not crash runAutomation()
  const emptySs = ctx.createInMemorySpreadsheet_('https://docs.google.com/spreadsheets/d/empty');
  const emptyRun = ctx.runAutomation(emptySs, new Date());
  assert.equal(emptyRun.ok, false);
  assert.match(emptyRun.error, /Missing required sheet/);

  ctx.setupAlloOps(ss);
  ctx.AlloClock.set('2026-12-14 14:00');
  ctx.insertTestTask_(ss, {
    taskId: 'TSK-WA500',
    frequencyType: 'DAILY_WORKING_DAYS',
    recurrenceDays: 1,
    proofType: 'WHATSAPP_CONFIRMATION',
    firstDueDate: '2026-12-14'
  });
  ctx.insertTestTask_(ss, { taskId: 'TSK-PORTAL', firstDueDate: '2026-12-14' });
  ctx.runAutomation(ss, ctx.AlloClock.now());

  // #4: Excessively long proof (>500 chars) rejected
  const longWa = 'POSTED | ' + 'x'.repeat(510) + ' | 14:00';
  const rLong = ctx.completeTaskCycle('TSK-WA500-20261214', longWa, ss, ctx.AlloClock.now());
  assert.equal(rLong.ok, false);
  assert.match(rLong.message, /500 characters/);

  // #29: Unknown editor identity falls back explicitly to Self-reported / Unverified
  ctx.AlloRuntime.actorOverride = (emp) => ({
    display: emp + ' (Self-reported / Unverified)',
    email: '',
    verified: false
  });
  const okComp = ctx.completeTaskCycle('TSK-PORTAL-C001', 'ALLO-7001', ss, ctx.AlloClock.now());
  assert.equal(okComp.ok, true);
  ctx.AlloRuntime.actorOverride = null;

  const wsSheet = ss.getSheetByName('Employee Workspace');
  const wsIdx = ctx.getWorkspaceIndex_(wsSheet);
  const completedRow = wsIdx.byCycleId['TSK-PORTAL-C001'];
  assert.match(completedRow.completedBy, /Self-reported \/ Unverified/);

  // #7: Clearing proof from a completed task restores original proof & blocks modification
  wsSheet.getRange(completedRow.rowIndex, 11).setValue('');
  const clearRes = ctx.handleEmployeeEdit({ range: wsSheet.getRange(completedRow.rowIndex, 11) });
  assert.equal(clearRes[0].duplicatePrevented, true);
  assert.equal(wsSheet.getRange(completedRow.rowIndex, 11).getValue(), 'ALLO-7001');

  // #10: Editing system-generated columns (e.g. col 1 or col 9) is ignored by handleEmployeeEdit
  const sysRes = ctx.handleEmployeeEdit({ range: wsSheet.getRange(completedRow.rowIndex, 9) });
  assert.equal(sysRes.length, 0);

  // #11 & #13-16: Invalid recurrence period and invalid Task Master emails caught by validateConfiguration()
  ctx.insertTestTask_(ss, {
    taskId: 'TSK-BADCFG',
    recurrenceDays: -5,
    employeeEmail: 'bad-emp',
    managerEmail: 'bad-mgr',
    leadershipEmail: 'bad-lead'
  });
  const cfgCheck = ctx.validateConfiguration(ss);
  assert.equal(cfgCheck.valid, false);
  assert.ok(cfgCheck.errors.some(e => e.includes('Invalid Recurrence Days')));
  assert.ok(cfgCheck.errors.some(e => e.includes('Invalid Employee Email')));
  assert.ok(cfgCheck.errors.some(e => e.includes('Invalid Manager Email')));
  assert.ok(cfgCheck.errors.some(e => e.includes('Invalid Leadership Email')));

  // #18: Email quota exhaustion in LIVE mode logs FAILED without crashing
  ctx.setConfigurationValue('OPERATING_MODE', 'LIVE', ss);
  ctx.setConfigurationValue('ENABLE_LIVE_EMAILS', 'TRUE', ss);
  mockMailApp.remainingQuota = 0;
  ctx.AlloClock.set('2026-12-14 17:10');
  const quotaRun = ctx.runAutomation(ss, ctx.AlloClock.now());
  assert.equal(quotaRun.ok, true);
  assert.ok(quotaRun.managerAlerts.failedCount >= 1);
  mockMailApp.remainingQuota = 100;

  // #21: Lock acquisition failure surfaces clear error
  ctx.AlloRuntime.lockOverride = () => {
    throw new Error('AlloOps concurrency lock busy; please retry in a few seconds.');
  };
  assert.throws(() => ctx.runAutomation(ss, ctx.AlloClock.now()), /concurrency lock busy/);
  ctx.AlloRuntime.lockOverride = null;
});

test('Phase 4 Edge Case #28: Manager acknowledgement after leadership escalation preserves Escalated status & logs Ack', () => {
  const { ctx, ss } = loadAlloOpsContext();
  ctx.setupAlloOps(ss);
  ctx.insertTestTask_(ss, { taskId: 'TSK-LATEACK', firstDueDate: '2026-12-14' });

  ctx.AlloClock.set('2026-12-14 18:10');
  ctx.runAutomation(ss, ctx.AlloClock.now());

  ctx.AlloClock.set('2026-12-14 18:30');
  const ack = ctx.acknowledgeManagerIssue('TSK-LATEACK-C001', 'Acknowledged post-escalation', ss, ctx.AlloClock.now());
  assert.equal(ack.ok, true);

  const ws = ctx.getWorkspaceIndex_(ss.getSheetByName('Employee Workspace'));
  const mgr = ctx.getManagerDashboardIndex_(ss.getSheetByName('Manager Dashboard'));
  assert.equal(ws.byCycleId['TSK-LATEACK-C001'].status, 'Escalated');
  assert.equal(mgr.byCycleId['TSK-LATEACK-C001'].ackStatus, 'Acknowledged');
  assert.equal(mgr.byCycleId['TSK-LATEACK-C001'].resolutionStatus, 'In Progress');
});

test('Phase 8 & 11: Control Center menu helpers (refreshEmployeeWorkspace, refreshManagerDashboard, runSafeDemo, retryFailedNotifications)', () => {
  const { ctx, ss, sentEmails, mockMailApp } = loadAlloOpsContext();
  ctx.setupAlloOps(ss);

  // runSafeDemo forces DEMO mode & seeds cleanly without sending real emails
  ctx.setConfigurationValue('OPERATING_MODE', 'LIVE', ss);
  const demoRes = ctx.runSafeDemo(ss, ctx.parseIstDateTime('2026-12-14 11:00'));
  assert.equal(demoRes.mode, 'DEMO');
  assert.equal(ctx.getConfigurationMap(ss).OPERATING_MODE, 'DEMO');
  assert.equal(sentEmails.length, 0);

  // refreshEmployeeWorkspace & refreshManagerDashboard work without errors
  const wsRefresh = ctx.refreshEmployeeWorkspace(ss, ctx.parseIstDateTime('2026-12-14 11:05'));
  assert.equal(typeof wsRefresh.createdCount, 'number');
  const mgrRefresh = ctx.refreshManagerDashboard(ss, ctx.parseIstDateTime('2026-12-14 17:15'));
  assert.ok(mgrRefresh.overdueCount >= 1);

  // retryFailedNotifications retries FAILED rows in LIVE mode without creating duplicates
  ctx.setConfigurationValue('OPERATING_MODE', 'LIVE', ss);
  ctx.setConfigurationValue('ENABLE_LIVE_EMAILS', 'TRUE', ss);
  mockMailApp.shouldThrow = true;
  ctx.insertTestTask_(ss, { taskId: 'TSK-RTY2', firstDueDate: '2026-12-14' });
  ctx.runAutomation(ss, ctx.parseIstDateTime('2026-12-14 17:20'));
  assert.equal(sentEmails.length, 0);

  mockMailApp.shouldThrow = false;
  const retryRes = ctx.retryFailedNotifications(ss, ctx.parseIstDateTime('2026-12-14 17:25'));
  assert.equal(retryRes.sentCount, 4);
  assert.equal(sentEmails.length, 4);
});
