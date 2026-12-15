const test = require('node:test');
const assert = require('node:assert/strict');
const { loadAlloOpsContext } = require('./gas_mock');

test('Escalation: Full 5-stage SLA lifecycle and idempotency in DEMO and LIVE modes', () => {
  const { ctx, ss, sentEmails } = loadAlloOpsContext();
  ctx.setupAlloOps(ss);

  ctx.insertTestTask_(ss, { taskId: 'TSK-SLA1', firstDueDate: '2026-12-14' });
  ctx.insertTestTask_(ss, { taskId: 'TSK-SLA2', firstDueDate: '2026-12-14' });

  // 17:00 inclusive -> Pending, no alert
  ctx.AlloClock.set('2026-12-14 17:00');
  ctx.runAutomation(ss, ctx.AlloClock.now());
  assert.equal(ctx.readSheetRows_(ss.getSheetByName('Escalation Log'), 14).length, 0);

  // 17:05 -> Stage 2 Manager Alerts (DEMO mode simulated, 0 real emails)
  ctx.AlloClock.set('2026-12-14 17:05');
  ctx.runAutomation(ss, ctx.AlloClock.now());
  assert.equal(sentEmails.length, 0);
  assert.equal(ctx.readSheetRows_(ss.getSheetByName('Escalation Log'), 14).length, 2);

  // Manager acknowledges TSK-SLA2 at 17:30 -> task remains Overdue
  ctx.AlloClock.set('2026-12-14 17:30');
  const ackRes = ctx.acknowledgeManagerIssue('TSK-SLA2-C001', 'Reviewing', ss, ctx.AlloClock.now());
  assert.equal(ackRes.ok, true);
  assert.equal(ackRes.nextLeadershipDeadline, '2026-12-15 10:00');

  // 18:05 same day -> only TSK-SLA1 escalates
  ctx.AlloClock.set('2026-12-14 18:05');
  ctx.runAutomation(ss, ctx.AlloClock.now());
  // Repeat 3x -> still no duplicates
  ctx.runAutomation(ss, ctx.AlloClock.now());
  ctx.runAutomation(ss, ctx.AlloClock.now());

  let escIdx = ctx.getEscalationLogIndex_(ss.getSheetByName('Escalation Log'));
  let leads = escIdx.rows.filter(r => r.eventType === 'LEADERSHIP_ESCALATION');
  assert.equal(leads.length, 1);
  assert.equal(leads[0].cycleId, 'TSK-SLA1-C001');

  // Next working day 10:05 -> TSK-SLA2 escalates too
  ctx.AlloClock.set('2026-12-15 10:05');
  ctx.runAutomation(ss, ctx.AlloClock.now());
  escIdx = ctx.getEscalationLogIndex_(ss.getSheetByName('Escalation Log'));
  leads = escIdx.rows.filter(r => r.eventType === 'LEADERSHIP_ESCALATION');
  assert.equal(leads.length, 2);
});

test('Escalation: LIVE mode MailApp dispatch and trigger deduplication', () => {
  const { ctx, ss, sentEmails, triggers } = loadAlloOpsContext();
  ctx.setupAlloOps(ss);

  // Trigger deduplication
  const t1 = ctx.installAutomationTriggers(ss);
  const t2 = ctx.installAutomationTriggers(ss);
  assert.equal(t1.totalManaged, 2);
  assert.equal(t2.installed.length, 0);
  assert.equal(triggers.length, 2);

  // LIVE mode authorized email delivery
  ctx.setConfigurationValue('OPERATING_MODE', 'LIVE', ss);
  ctx.setConfigurationValue('ENABLE_LIVE_EMAILS', 'TRUE', ss);
  ctx.AlloClock.set('2026-12-14 17:10');
  ctx.insertTestTask_(ss, { taskId: 'TSK-LIVE', firstDueDate: '2026-12-14' });
  ctx.runAutomation(ss, ctx.AlloClock.now());

  assert.equal(sentEmails.length, 1);
  assert.equal(sentEmails[0].to, 'manager.demo@allo-ops.example');
  assert.match(sentEmails[0].htmlBody, /AlloOps — Same-Day Overdue Task Alert/);
});

test('Full 18-Test GAS Assignment Suite (runAllTests) passes 18/18 cleanly', () => {
  const { ctx, ss } = loadAlloOpsContext();
  ctx.setupAlloOps(ss);
  ctx.seedDemoData(ss, ctx.parseIstDateTime('2026-12-15 10:30'));

  const beforeTasks = ctx.readSheetRows_(ss.getSheetByName('Task Master'), 16).length;
  const report = ctx.runAllTests(ss);
  const afterTasks = ctx.readSheetRows_(ss.getSheetByName('Task Master'), 16).length;

  assert.equal(report.total, 18);
  assert.equal(report.failed, 0, JSON.stringify(report.results.filter(r => r.status === 'FAIL')));
  assert.equal(report.passed, 18);
  // Confirm Test Lab isolation preserved operational Task Master
  assert.equal(beforeTasks, afterTasks);
  assert.equal(ctx.readSheetRows_(ss.getSheetByName('Test Lab'), 9).length, 18);
});
