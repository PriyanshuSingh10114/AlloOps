const test = require('node:test');
const assert = require('node:assert/strict');
const { loadAlloOpsContext } = require('./gas_mock');

test('Completion: Ticket ID and WhatsApp proof validation & formula-injection protection', () => {
  const { ctx } = loadAlloOpsContext();

  assert.equal(ctx.validateCompletionProof('TICKET_ID', 'ALLO-1042').valid, true);
  assert.equal(ctx.validateCompletionProof('TICKET_ID', '#4521').valid, true);
  assert.equal(ctx.validateCompletionProof('TICKET_ID', 'done').valid, false);
  assert.equal(ctx.validateCompletionProof('TICKET_ID', '').valid, false);
  assert.equal(ctx.validateCompletionProof('TICKET_ID', '=SUM(1,2)').valid, false);

  const waOk = ctx.validateCompletionProof('WHATSAPP_CONFIRMATION', 'POSTED | Operations update | 16:35');
  assert.equal(waOk.valid, true);
  assert.match(waOk.meta.attestationType, /Self-Attestation/i);

  assert.equal(ctx.validateCompletionProof('WHATSAPP_CONFIRMATION', 'sent').valid, false);
  assert.equal(ctx.validateCompletionProof('WHATSAPP_CONFIRMATION', 'POSTED | ok | 25:99').valid, false);
});

test('Completion: Single-point handleEmployeeEdit updates history, manager visibility, and blocks duplicates', () => {
  const { ctx, ss, getLockCount } = loadAlloOpsContext();
  ctx.setupAlloOps(ss);
  ctx.AlloClock.set('2026-12-14 15:00');
  ctx.insertTestTask_(ss, { taskId: 'TSK-201', recurrenceDays: 7, firstDueDate: '2026-12-14' });
  ctx.runAutomation(ss, ctx.AlloClock.now());

  const wsSheet = ss.getSheetByName('Employee Workspace');
  wsSheet.getRange(2, 11).setValue('PORTAL-8801');
  const results = ctx.handleEmployeeEdit({ range: wsSheet.getRange(2, 11) });

  assert.equal(results.length, 1);
  assert.equal(results[0].ok, true);
  assert.equal(results[0].onTimeLate, 'On-Time');
  assert.equal(results[0].nextCycleId, 'TSK-201-C002');
  assert.ok(getLockCount() >= 2);

  // Attempt duplicate edit on already completed row
  wsSheet.getRange(2, 11).setValue('PORTAL-8802');
  const dupRes = ctx.handleEmployeeEdit({ range: wsSheet.getRange(2, 11) });
  assert.equal(dupRes[0].ok, false);
  assert.equal(dupRes[0].duplicatePrevented, true);

  const histRows = ctx.readSheetRows_(ss.getSheetByName('Completion History'), 13);
  assert.equal(histRows.length, 1);
});

test('Completion: Multi-cell paste processes multiple rows safely', () => {
  const { ctx, ss } = loadAlloOpsContext();
  ctx.setupAlloOps(ss);
  ctx.AlloClock.set('2026-12-14 14:00');
  ctx.insertTestTask_(ss, { taskId: 'TSK-M1', firstDueDate: '2026-12-14' });
  ctx.insertTestTask_(ss, { taskId: 'TSK-M2', firstDueDate: '2026-12-14' });
  ctx.runAutomation(ss, ctx.AlloClock.now());

  const wsSheet = ss.getSheetByName('Employee Workspace');
  wsSheet.getRange(2, 11, 2, 1).setValues([['ALLO-111'], ['ALLO-222']]);
  const res = ctx.handleEmployeeEdit({ range: wsSheet.getRange(2, 11, 2, 1) });

  assert.equal(res.length, 2);
  assert.equal(res[0].ok, true);
  assert.equal(res[1].ok, true);
});
