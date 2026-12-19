/**
 * @fileoverview 5-Stage SLA escalation engine: overdue detection, same-day manager alerts,
 * manager acknowledgement, dual-path leadership escalation, idempotent HTML email delivery,
 * and automatic resolution upon task completion.
 * Project: AlloOps — Intelligent Recurring Task & Escalation System
 * Author: Priyanshu Singh (VIT Bhopal University)
 */

/**
 * Computes the same-day manager acknowledgement deadline (default 18:00 IST on due date)
 * and the next-working-day leadership deadline if acknowledged (default 10:00 IST next working day).
 * @param {Date} dueAt
 * @param {Object<string, string>} cfg
 * @return {{sameDayDeadline:Date,nextWorkDayDeadline:Date}}
 */
function computeEscalationDeadlines_(dueAt, cfg) {
  const dueParts = getIstParts(dueAt);
  const ackTm = parseTimeParts_(cfg.MANAGER_ACK_DEADLINE || '18:00');
  let sameDayDeadline = makeIstDate(dueParts.year, dueParts.month, dueParts.day, ackTm.hour, ackTm.minute, 0);
  if (sameDayDeadline.getTime() < dueAt.getTime()) {
    sameDayDeadline = new Date(dueAt.getTime());
  }
  const nextWorkTime = cfg.ACK_UNRESOLVED_ESCALATION_TIME || '10:00';
  const nextWorkDayDeadline = getNextWorkingDay(dueAt, cfg, nextWorkTime, false);
  return {
    sameDayDeadline: sameDayDeadline,
    nextWorkDayDeadline: nextWorkDayDeadline
  };
}

/**
 * Reads Manager Dashboard rows indexed by Cycle ID.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} mgrSheet
 * @return {{rows:Array<Object>,byCycleId:Object<string,Object>}}
 */
function getManagerDashboardIndex_(mgrSheet) {
  const rows = readSheetRows_(mgrSheet, MANAGER_HEADERS.length);
  const byCycleId = {};
  const parsed = [];

  for (let i = 0; i < rows.length; i++) {
    const v = rows[i].values;
    const cycleId = String(v[MGR_COL.CYCLE_ID - 1] || '').trim();
    if (!cycleId) continue;
    const obj = {
      rowIndex: rows[i].rowIndex,
      cycleId: cycleId,
      employee: String(v[MGR_COL.EMPLOYEE - 1] || '').trim(),
      task: String(v[MGR_COL.TASK - 1] || '').trim(),
      dueAt: formatIstDateTime(v[MGR_COL.DUE_AT - 1]) || String(v[MGR_COL.DUE_AT - 1] || '').trim(),
      currentStatus: String(v[MGR_COL.CURRENT_STATUS - 1] || '').trim(),
      overdueDuration: String(v[MGR_COL.OVERDUE_DURATION - 1] || '').trim(),
      alertSentAt: formatIstDateTime(v[MGR_COL.ALERT_SENT_AT - 1]) || String(v[MGR_COL.ALERT_SENT_AT - 1] || '').trim(),
      ackStatus: String(v[MGR_COL.ACK_STATUS - 1] || '').trim(),
      ackBy: String(v[MGR_COL.ACK_BY - 1] || '').trim(),
      ackAt: formatIstDateTime(v[MGR_COL.ACK_AT - 1]) || String(v[MGR_COL.ACK_AT - 1] || '').trim(),
      managerNotes: String(v[MGR_COL.MANAGER_NOTES - 1] || '').trim(),
      resolutionStatus: String(v[MGR_COL.RESOLUTION_STATUS - 1] || '').trim(),
      leadershipDeadline: formatIstDateTime(v[MGR_COL.LEADERSHIP_DEADLINE - 1]) || String(v[MGR_COL.LEADERSHIP_DEADLINE - 1] || '').trim(),
      leadershipStatus: String(v[MGR_COL.LEADERSHIP_STATUS - 1] || '').trim()
    };
    parsed.push(obj);
    byCycleId[cycleId] = obj;
  }
  return { rows: parsed, byCycleId: byCycleId };
}

/**
 * Reads Escalation Log rows indexed by Idempotency Key and Cycle ID.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} escSheet
 * @return {{rows:Array<Object>,byIdempotencyKey:Object<string,Object>}}
 */
function getEscalationLogIndex_(escSheet) {
  const rows = readSheetRows_(escSheet, ESCALATION_HEADERS.length);
  const byKey = {};
  const parsed = [];
  for (let i = 0; i < rows.length; i++) {
    const v = rows[i].values;
    const key = String(v[ESC_COL.IDEMPOTENCY_KEY - 1] || '').trim();
    const obj = {
      rowIndex: rows[i].rowIndex,
      eventId: String(v[ESC_COL.EVENT_ID - 1] || '').trim(),
      cycleId: String(v[ESC_COL.CYCLE_ID - 1] || '').trim(),
      taskId: String(v[ESC_COL.TASK_ID - 1] || '').trim(),
      employee: String(v[ESC_COL.EMPLOYEE - 1] || '').trim(),
      escalationLevel: String(v[ESC_COL.ESCALATION_LEVEL - 1] || '').trim(),
      eventType: String(v[ESC_COL.EVENT_TYPE - 1] || '').trim(),
      recipient: String(v[ESC_COL.RECIPIENT - 1] || '').trim(),
      subject: String(v[ESC_COL.SUBJECT - 1] || '').trim(),
      eventTimestamp: String(v[ESC_COL.EVENT_TIMESTAMP - 1] || '').trim(),
      deliveryStatus: String(v[ESC_COL.DELIVERY_STATUS - 1] || '').trim(),
      ackStatus: String(v[ESC_COL.ACK_STATUS - 1] || '').trim(),
      resolutionStatus: String(v[ESC_COL.RESOLUTION_STATUS - 1] || '').trim(),
      idempotencyKey: key,
      errorDetails: String(v[ESC_COL.ERROR_DETAILS - 1] || '').trim()
    };
    parsed.push(obj);
    if (key) byKey[key] = obj;
  }
  return { rows: parsed, byIdempotencyKey: byKey };
}

/**
 * Detects overdue active cycles (strictly past due time) and updates Employee Workspace
 * and Manager Dashboard visibility. Never modifies Completed or Future cycles.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @param {Date=} optNow
 * @return {{overdueCycles:Array<Object>,newlyOverdueCount:number}}
 */
function detectOverdueTasks(optSs, optNow) {
  const ss = getSpreadsheet_(optSs);
  const now = optNow || AlloClock.now();
  const cfg = getConfigurationMap(ss);
  const wsSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE);
  const mgrSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD);

  const wsIndex = getWorkspaceIndex_(wsSheet);
  const mgrIndex = getManagerDashboardIndex_(mgrSheet);
  const tasks = getAllTasks_(ss);
  const taskMap = {};
  for (let t = 0; t < tasks.length; t++) taskMap[tasks[t].taskId] = tasks[t];

  const overdueCycles = [];
  let newlyOverdueCount = 0;

  for (let i = 0; i < wsIndex.rows.length; i++) {
    const cycle = wsIndex.rows[i];
    const task = taskMap[cycle.taskId];
    if (cycle.status === ALLO_CONSTANTS.STATUS.COMPLETED || cycle.status === ALLO_CONSTANTS.STATUS.FUTURE) {
      continue;
    }
    if (task && task.activeStatus !== 'Active' && cycle.status === ALLO_CONSTANTS.STATUS.PENDING) {
      continue;
    }

    const dueAt = parseIstDateTime(cycle.dueAt);
    if (!dueAt) continue;

    const isOverdueNow = now.getTime() > dueAt.getTime();
    const deadlines = computeEscalationDeadlines_(dueAt, cfg);
    const existingMgr = mgrIndex.byCycleId[cycle.cycleId];

    if (isOverdueNow) {
      const targetStatus = (cycle.status === ALLO_CONSTANTS.STATUS.ESCALATED)
        ? ALLO_CONSTANTS.STATUS.ESCALATED
        : ALLO_CONSTANTS.STATUS.OVERDUE;
      if (cycle.status === ALLO_CONSTANTS.STATUS.PENDING) {
        wsSheet.getRange(cycle.rowIndex, WS_COL.STATUS).setValue(ALLO_CONSTANTS.STATUS.OVERDUE);
        cycle.status = ALLO_CONSTANTS.STATUS.OVERDUE;
        newlyOverdueCount++;
      }

      const durationStr = formatOverdueDuration(now.getTime() - dueAt.getTime());
      const ackStatus = existingMgr && existingMgr.ackStatus === ALLO_CONSTANTS.ACK_STATUS.ACKNOWLEDGED
        ? ALLO_CONSTANTS.ACK_STATUS.ACKNOWLEDGED
        : ALLO_CONSTANTS.ACK_STATUS.PENDING;
      const activeDeadline = ackStatus === ALLO_CONSTANTS.ACK_STATUS.ACKNOWLEDGED
        ? deadlines.nextWorkDayDeadline
        : deadlines.sameDayDeadline;

      upsertManagerDashboardRow_(mgrSheet, existingMgr, {
        cycleId: cycle.cycleId,
        employee: cycle.employee,
        task: cycle.taskName,
        dueAt: cycle.dueAt,
        currentStatus: targetStatus,
        overdueDuration: durationStr,
        alertSentAt: existingMgr ? existingMgr.alertSentAt : '',
        ackStatus: ackStatus,
        ackBy: existingMgr ? existingMgr.ackBy : '',
        ackAt: existingMgr ? existingMgr.ackAt : '',
        managerNotes: existingMgr ? existingMgr.managerNotes : '',
        resolutionStatus: ackStatus === ALLO_CONSTANTS.ACK_STATUS.ACKNOWLEDGED
          ? ALLO_CONSTANTS.RES_STATUS.IN_PROGRESS
          : ALLO_CONSTANTS.RES_STATUS.OPEN,
        leadershipDeadline: formatIstDateTime(activeDeadline),
        leadershipStatus: existingMgr && existingMgr.leadershipStatus
          ? existingMgr.leadershipStatus
          : ALLO_CONSTANTS.ESC_STATUS.PENDING
      });

      cycle.overdueDuration = durationStr;
      cycle.deadlines = deadlines;
      overdueCycles.push(cycle);
    } else {
      // Pending (before or at deadline): keep Manager Dashboard synchronized with actionable tasks
      upsertManagerDashboardRow_(mgrSheet, existingMgr, {
        cycleId: cycle.cycleId,
        employee: cycle.employee,
        task: cycle.taskName,
        dueAt: cycle.dueAt,
        currentStatus: ALLO_CONSTANTS.STATUS.PENDING,
        overdueDuration: 'On Track',
        alertSentAt: existingMgr ? existingMgr.alertSentAt : '',
        ackStatus: ALLO_CONSTANTS.ACK_STATUS.NOT_REQUIRED,
        ackBy: existingMgr ? existingMgr.ackBy : '',
        ackAt: existingMgr ? existingMgr.ackAt : '',
        managerNotes: existingMgr ? existingMgr.managerNotes : '',
        resolutionStatus: ALLO_CONSTANTS.RES_STATUS.OPEN,
        leadershipDeadline: formatIstDateTime(deadlines.sameDayDeadline),
        leadershipStatus: ALLO_CONSTANTS.ESC_STATUS.NONE
      });
    }
  }

  return { overdueCycles: overdueCycles, newlyOverdueCount: newlyOverdueCount };
}

/**
 * Inserts or updates a row in Manager Dashboard cleanly preserving manual notes & ack fields.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} mgrSheet
 * @param {Object|null} existing
 * @param {Object} data
 */
function upsertManagerDashboardRow_(mgrSheet, existing, data) {
  const rowVals = [
    data.cycleId,
    data.employee,
    data.task,
    data.dueAt,
    data.currentStatus,
    data.overdueDuration,
    data.alertSentAt,
    data.ackStatus,
    data.ackBy,
    data.ackAt,
    data.managerNotes,
    data.resolutionStatus,
    data.leadershipDeadline,
    data.leadershipStatus
  ];

  const rowIdx = existing ? existing.rowIndex : Math.max(2, mgrSheet.getLastRow() + 1);
  mgrSheet.getRange(rowIdx, 1, 1, MANAGER_HEADERS.length).setValues([rowVals]);
  writeLiteralCell_(mgrSheet, rowIdx, MGR_COL.DUE_AT, data.dueAt);
  writeLiteralCell_(mgrSheet, rowIdx, MGR_COL.LEADERSHIP_DEADLINE, data.leadershipDeadline);
  if (data.alertSentAt) writeLiteralCell_(mgrSheet, rowIdx, MGR_COL.ALERT_SENT_AT, data.alertSentAt);
  if (data.ackAt) writeLiteralCell_(mgrSheet, rowIdx, MGR_COL.ACK_AT, data.ackAt);
  mgrSheet.getRange(rowIdx, MGR_COL.ACK_STATUS).setBackground(ALLO_CONSTANTS.COLORS.EDITABLE_BG);
  mgrSheet.getRange(rowIdx, MGR_COL.MANAGER_NOTES).setBackground(ALLO_CONSTANTS.COLORS.EDITABLE_BG);
}

/**
 * Stage 2: Sends same-day manager alerts for overdue incomplete tasks.
 * Uses deterministic idempotency keys (MANAGER_ALERT|<CycleID>) and reserve-before-send.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @param {Date=} optNow
 * @return {{sentCount:number,simulatedCount:number,skippedDuplicate:number,failedCount:number}}
 */
function sendManagerAlerts(optSs, optNow) {
  const ss = getSpreadsheet_(optSs);
  const now = optNow || AlloClock.now();
  const cfg = getConfigurationMap(ss);
  const wsSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE);
  const mgrSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD);
  const escSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG);

  const wsIndex = getWorkspaceIndex_(wsSheet);
  const mgrIndex = getManagerDashboardIndex_(mgrSheet);
  const escIndex = getEscalationLogIndex_(escSheet);
  const tasks = getAllTasks_(ss);
  const taskMap = {};
  for (let t = 0; t < tasks.length; t++) taskMap[tasks[t].taskId] = tasks[t];

  let sentCount = 0;
  let simulatedCount = 0;
  let skippedDuplicate = 0;
  let failedCount = 0;

  for (let i = 0; i < wsIndex.rows.length; i++) {
    const cycle = wsIndex.rows[i];
    if (cycle.status !== ALLO_CONSTANTS.STATUS.OVERDUE && cycle.status !== ALLO_CONSTANTS.STATUS.ESCALATED) {
      continue;
    }
    const task = taskMap[cycle.taskId];
    const idempotencyKey = ALLO_CONSTANTS.EVENT_TYPES.MANAGER_ALERT + '|' + cycle.cycleId;

    // Duplicate & ambiguous state guard: never re-send RESERVED, SENT, SIMULATED, or UNKNOWN
    if (escIndex.byIdempotencyKey[idempotencyKey]) {
      const prevStatus = escIndex.byIdempotencyKey[idempotencyKey].deliveryStatus;
      if (prevStatus !== ALLO_CONSTANTS.DELIVERY_STATUS.FAILED) {
        skippedDuplicate++;
        continue;
      }
      // Do not automatically retry without manual reconciliation
      skippedDuplicate++;
      continue;
    }

    const recipient = (task && task.managerEmail) ? task.managerEmail : cfg.MANAGER_EMAIL;
    const dueAt = parseIstDateTime(cycle.dueAt);
    const overdueDuration = dueAt ? formatOverdueDuration(now.getTime() - dueAt.getTime()) : 'Overdue';
    const sheetUrl = getSpreadsheetUrl_(ss);
    const subject = '[AlloOps Alert] Overdue Task: ' + cycle.taskName + ' (' + cycle.cycleId + ')';
    const htmlBody = buildManagerAlertHtml_(cycle, overdueDuration, sheetUrl, cfg);

    const outcome = dispatchIdempotentNotification_(escSheet, escIndex, {
      cycleId: cycle.cycleId,
      taskId: cycle.taskId,
      employee: cycle.employee,
      escalationLevel: 'Stage 2 - Manager Alert',
      eventType: ALLO_CONSTANTS.EVENT_TYPES.MANAGER_ALERT,
      recipient: recipient,
      subject: subject,
      htmlBody: htmlBody,
      idempotencyKey: idempotencyKey,
      ackStatus: ALLO_CONSTANTS.ACK_STATUS.PENDING,
      resolutionStatus: ALLO_CONSTANTS.RES_STATUS.OPEN
    }, cfg, now);

    if (outcome.deliveryStatus === ALLO_CONSTANTS.DELIVERY_STATUS.SENT) sentCount++;
    else if (outcome.deliveryStatus === ALLO_CONSTANTS.DELIVERY_STATUS.SIMULATED) simulatedCount++;
    else if (outcome.deliveryStatus === ALLO_CONSTANTS.DELIVERY_STATUS.FAILED) failedCount++;

    const mgrRow = mgrIndex.byCycleId[cycle.cycleId];
    if (mgrRow && !mgrRow.alertSentAt) {
      writeLiteralCell_(mgrSheet, mgrRow.rowIndex, MGR_COL.ALERT_SENT_AT, formatIstDateTime(now));
    }
  }

  return {
    sentCount: sentCount,
    simulatedCount: simulatedCount,
    skippedDuplicate: skippedDuplicate,
    failedCount: failedCount
  };
}

/**
 * Installable edit handler for Manager Dashboard acknowledgement dropdown (Column H).
 * Captures acknowledgement timestamp and identity without resolving the employee task.
 * @param {GoogleAppsScript.Events.SheetsOnEdit} e
 */
function handleManagerAcknowledgement(e) {
  if (!e || !e.range) return;
  const range = e.range;
  const sheet = range.getSheet();
  if (sheet.getName() !== ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD) return;

  const startRow = range.getRow();
  const numRows = range.getNumRows();
  const startCol = range.getColumn();
  const endCol = startCol + range.getNumColumns() - 1;
  if (startCol > MGR_COL.ACK_STATUS || endCol < MGR_COL.ACK_STATUS) return;

  const ss = sheet.getParent();
  for (let offset = 0; offset < numRows; offset++) {
    const rowIdx = startRow + offset;
    if (rowIdx < 2) continue;
    const ackVal = String(sheet.getRange(rowIdx, MGR_COL.ACK_STATUS).getValue() || '').trim();
    const cycleId = String(sheet.getRange(rowIdx, MGR_COL.CYCLE_ID).getValue() || '').trim();
    if (!cycleId) continue;
    if (ackVal === ALLO_CONSTANTS.ACK_STATUS.ACKNOWLEDGED) {
      const notes = String(sheet.getRange(rowIdx, MGR_COL.MANAGER_NOTES).getValue() || '').trim();
      acknowledgeManagerIssue(cycleId, notes, ss);
    }
  }
}

/**
 * Programmatically acknowledges an overdue task in Manager Dashboard.
 * Preserves underlying task status as Overdue/Escalated (does NOT complete employee task).
 * Shifts leadership escalation deadline to 10:00 IST on the next working day.
 * @param {string} cycleId
 * @param {string=} notes
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @param {Date=} optNow
 * @return {{ok:boolean,cycleId:string,acknowledgedAt:string,nextLeadershipDeadline:string}}
 */
function acknowledgeManagerIssue(cycleId, notes, optSs, optNow) {
  return withScriptLock(function () {
    const ss = getSpreadsheet_(optSs);
    const now = optNow || AlloClock.now();
    const cfg = getConfigurationMap(ss);
    const mgrSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD);
    const escSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG);
    const mgrIndex = getManagerDashboardIndex_(mgrSheet);
    const row = mgrIndex.byCycleId[String(cycleId || '').trim()];

    if (!row) {
      return { ok: false, cycleId: cycleId, acknowledgedAt: '', nextLeadershipDeadline: '' };
    }

    const actor = getActorIdentity('Manager (Demo)');
    const ackAtStr = formatIstDateTime(now);
    const dueAt = parseIstDateTime(row.dueAt) || now;
    const deadlines = computeEscalationDeadlines_(dueAt, cfg);
    const nextDeadlineStr = formatIstDateTime(deadlines.nextWorkDayDeadline);

    mgrSheet.getRange(row.rowIndex, MGR_COL.ACK_STATUS).setValue(ALLO_CONSTANTS.ACK_STATUS.ACKNOWLEDGED);
    mgrSheet.getRange(row.rowIndex, MGR_COL.ACK_BY).setValue(actor.display);
    writeLiteralCell_(mgrSheet, row.rowIndex, MGR_COL.ACK_AT, ackAtStr);
    if (notes !== undefined && notes !== null && String(notes).trim() !== '') {
      writeLiteralCell_(mgrSheet, row.rowIndex, MGR_COL.MANAGER_NOTES, sanitizeTextForSheet(notes));
    }
    if (row.resolutionStatus !== ALLO_CONSTANTS.RES_STATUS.RESOLVED) {
      mgrSheet.getRange(row.rowIndex, MGR_COL.RESOLUTION_STATUS).setValue(ALLO_CONSTANTS.RES_STATUS.IN_PROGRESS);
    }
    writeLiteralCell_(mgrSheet, row.rowIndex, MGR_COL.LEADERSHIP_DEADLINE, nextDeadlineStr);

    // Reflect acknowledgement in Escalation Log
    if (escSheet && escSheet.getLastRow() >= 2) {
      const escRows = readSheetRows_(escSheet, ESCALATION_HEADERS.length);
      for (let i = 0; i < escRows.length; i++) {
        if (String(escRows[i].values[ESC_COL.CYCLE_ID - 1]).trim() === row.cycleId) {
          escSheet.getRange(escRows[i].rowIndex, ESC_COL.ACK_STATUS).setValue(ALLO_CONSTANTS.ACK_STATUS.ACKNOWLEDGED);
        }
      }
    }

    refreshDashboard(ss);
    return {
      ok: true,
      cycleId: row.cycleId,
      acknowledgedAt: ackAtStr,
      nextLeadershipDeadline: nextDeadlineStr
    };
  });
}

/**
 * Stage 4: Escalates incomplete overdue tasks to Leadership if either:
 * (A) Unacknowledged past 18:00 IST on the due date, OR
 * (B) Acknowledged but still unresolved past 10:00 IST on the next working day.
 * Suppresses escalation if already completed; sends at most once per cycle.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @param {Date=} optNow
 * @return {{escalatedCount:number,simulatedCount:number,skippedDuplicate:number,suppressedCount:number,failedCount:number}}
 */
function processLeadershipEscalations(optSs, optNow) {
  const ss = getSpreadsheet_(optSs);
  const now = optNow || AlloClock.now();
  const cfg = getConfigurationMap(ss);
  const wsSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE);
  const mgrSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD);
  const escSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG);

  const wsIndex = getWorkspaceIndex_(wsSheet);
  const mgrIndex = getManagerDashboardIndex_(mgrSheet);
  const escIndex = getEscalationLogIndex_(escSheet);
  const tasks = getAllTasks_(ss);
  const taskMap = {};
  for (let t = 0; t < tasks.length; t++) taskMap[tasks[t].taskId] = tasks[t];

  let escalatedCount = 0;
  let simulatedCount = 0;
  let skippedDuplicate = 0;
  let suppressedCount = 0;
  let failedCount = 0;

  for (let i = 0; i < wsIndex.rows.length; i++) {
    const cycle = wsIndex.rows[i];
    const mgrRow = mgrIndex.byCycleId[cycle.cycleId];

    // Suppress escalation if cycle is already Completed
    if (cycle.status === ALLO_CONSTANTS.STATUS.COMPLETED) {
      if (mgrRow && mgrRow.leadershipStatus === ALLO_CONSTANTS.ESC_STATUS.PENDING) {
        mgrSheet.getRange(mgrRow.rowIndex, MGR_COL.LEADERSHIP_STATUS).setValue(ALLO_CONSTANTS.ESC_STATUS.SUPPRESSED);
        suppressedCount++;
      }
      continue;
    }

    if (cycle.status !== ALLO_CONSTANTS.STATUS.OVERDUE && cycle.status !== ALLO_CONSTANTS.STATUS.ESCALATED) {
      continue;
    }

    const dueAt = parseIstDateTime(cycle.dueAt);
    if (!dueAt) continue;
    const deadlines = computeEscalationDeadlines_(dueAt, cfg);
    const isAcked = mgrRow && mgrRow.ackStatus === ALLO_CONSTANTS.ACK_STATUS.ACKNOWLEDGED;

    let escalationReason = '';
    if (!isAcked && now.getTime() > deadlines.sameDayDeadline.getTime()) {
      escalationReason = 'Manager failed to acknowledge overdue task by ' + formatIstDateTime(deadlines.sameDayDeadline) + ' IST.';
    } else if (isAcked && now.getTime() > deadlines.nextWorkDayDeadline.getTime()) {
      escalationReason = 'Task acknowledged by manager but remained unresolved past ' + formatIstDateTime(deadlines.nextWorkDayDeadline) + ' IST.';
    }

    if (!escalationReason) continue;

    const idempotencyKey = ALLO_CONSTANTS.EVENT_TYPES.LEADERSHIP_ESCALATION + '|' + cycle.cycleId;
    if (escIndex.byIdempotencyKey[idempotencyKey]) {
      skippedDuplicate++;
      continue;
    }

    const task = taskMap[cycle.taskId];
    const recipient = (task && task.leadershipEmail) ? task.leadershipEmail : cfg.LEADERSHIP_EMAIL;
    const overdueDuration = formatOverdueDuration(now.getTime() - dueAt.getTime());
    const sheetUrl = getSpreadsheetUrl_(ss);
    const subject = '[AlloOps ESCALATION] Unresolved SLA Breach: ' + cycle.taskName + ' (' + cycle.cycleId + ')';
    const htmlBody = buildLeadershipEscalationHtml_(cycle, mgrRow, overdueDuration, escalationReason, sheetUrl, cfg);

    const outcome = dispatchIdempotentNotification_(escSheet, escIndex, {
      cycleId: cycle.cycleId,
      taskId: cycle.taskId,
      employee: cycle.employee,
      escalationLevel: 'Stage 4 - Leadership Escalation',
      eventType: ALLO_CONSTANTS.EVENT_TYPES.LEADERSHIP_ESCALATION,
      recipient: recipient,
      subject: subject,
      htmlBody: htmlBody,
      idempotencyKey: idempotencyKey,
      ackStatus: isAcked ? ALLO_CONSTANTS.ACK_STATUS.ACKNOWLEDGED : ALLO_CONSTANTS.ACK_STATUS.PENDING,
      resolutionStatus: ALLO_CONSTANTS.RES_STATUS.OPEN,
      errorNote: escalationReason
    }, cfg, now);

    if (outcome.deliveryStatus === ALLO_CONSTANTS.DELIVERY_STATUS.SENT) escalatedCount++;
    else if (outcome.deliveryStatus === ALLO_CONSTANTS.DELIVERY_STATUS.SIMULATED) {
      escalatedCount++;
      simulatedCount++;
    } else if (outcome.deliveryStatus === ALLO_CONSTANTS.DELIVERY_STATUS.FAILED) {
      failedCount++;
    }

    // Update cycle and Manager Dashboard status to Escalated
    wsSheet.getRange(cycle.rowIndex, WS_COL.STATUS).setValue(ALLO_CONSTANTS.STATUS.ESCALATED);
    if (mgrRow) {
      mgrSheet.getRange(mgrRow.rowIndex, MGR_COL.CURRENT_STATUS).setValue(ALLO_CONSTANTS.STATUS.ESCALATED);
      mgrSheet.getRange(mgrRow.rowIndex, MGR_COL.LEADERSHIP_STATUS).setValue(ALLO_CONSTANTS.ESC_STATUS.ESCALATED);
    }
  }

  return {
    escalatedCount: escalatedCount,
    simulatedCount: simulatedCount,
    skippedDuplicate: skippedDuplicate,
    suppressedCount: suppressedCount,
    failedCount: failedCount
  };
}

/**
 * Stage 5: Resolves any open escalations & Manager Dashboard items for completed cycles.
 * Preserves all historical alert rows and logs a resolution audit event.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @param {Date=} optNow
 * @return {number} Count of newly resolved cycles
 */
function resolveEscalations(optSs, optNow) {
  const ss = getSpreadsheet_(optSs);
  const now = optNow || AlloClock.now();
  const wsSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE);
  const mgrSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD);
  const wsIndex = getWorkspaceIndex_(wsSheet);
  const mgrIndex = getManagerDashboardIndex_(mgrSheet);
  let resolved = 0;

  for (let i = 0; i < wsIndex.rows.length; i++) {
    const cycle = wsIndex.rows[i];
    if (cycle.status !== ALLO_CONSTANTS.STATUS.COMPLETED) continue;
    const mgrRow = mgrIndex.byCycleId[cycle.cycleId];
    if (mgrRow && mgrRow.resolutionStatus !== ALLO_CONSTANTS.RES_STATUS.RESOLVED) {
      resolveEscalationsForCycle_(cycle.cycleId, now, ss);
      resolved++;
    }
  }
  return resolved;
}

/**
 * Resolves Manager Dashboard and Escalation Log state for a single completed Cycle ID.
 * @param {string} cycleId
 * @param {Date} resolvedAt
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 */
function resolveEscalationsForCycle_(cycleId, resolvedAt, ss) {
  const mgrSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD);
  const escSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG);
  const wsSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE);

  const mgrIndex = getManagerDashboardIndex_(mgrSheet);
  const mgrRow = mgrIndex.byCycleId[cycleId];
  const resolvedStr = formatIstDateTime(resolvedAt);

  if (mgrRow) {
    mgrSheet.getRange(mgrRow.rowIndex, MGR_COL.CURRENT_STATUS).setValue(ALLO_CONSTANTS.STATUS.COMPLETED);
    mgrSheet.getRange(mgrRow.rowIndex, MGR_COL.OVERDUE_DURATION).setValue('Resolved (' + resolvedStr + ')');
    mgrSheet.getRange(mgrRow.rowIndex, MGR_COL.RESOLUTION_STATUS).setValue(ALLO_CONSTANTS.RES_STATUS.RESOLVED);
    const nextEscStatus = mgrRow.leadershipStatus === ALLO_CONSTANTS.ESC_STATUS.ESCALATED
      ? ALLO_CONSTANTS.ESC_STATUS.RESOLVED
      : ALLO_CONSTANTS.ESC_STATUS.SUPPRESSED;
    mgrSheet.getRange(mgrRow.rowIndex, MGR_COL.LEADERSHIP_STATUS).setValue(nextEscStatus);
  } else {
    // Ensure completed cycle is visible in Manager Dashboard if not yet listed
    const wsIndex = getWorkspaceIndex_(wsSheet);
    const cycle = wsIndex.byCycleId[cycleId];
    if (cycle) {
      upsertManagerDashboardRow_(mgrSheet, null, {
        cycleId: cycle.cycleId,
        employee: cycle.employee,
        task: cycle.taskName,
        dueAt: cycle.dueAt,
        currentStatus: ALLO_CONSTANTS.STATUS.COMPLETED,
        overdueDuration: 'Resolved (' + resolvedStr + ')',
        alertSentAt: '',
        ackStatus: ALLO_CONSTANTS.ACK_STATUS.NOT_REQUIRED,
        ackBy: '',
        ackAt: '',
        managerNotes: '',
        resolutionStatus: ALLO_CONSTANTS.RES_STATUS.RESOLVED,
        leadershipDeadline: 'N/A',
        leadershipStatus: ALLO_CONSTANTS.ESC_STATUS.NONE
      });
    }
  }

  // Update existing Escalation Log rows for this cycle & append RESOLUTION event if alerts existed
  const escIndex = getEscalationLogIndex_(escSheet);
  let hadAlerts = false;
  let sampleAlert = null;
  for (let i = 0; i < escIndex.rows.length; i++) {
    const r = escIndex.rows[i];
    if (r.cycleId === cycleId) {
      hadAlerts = true;
      sampleAlert = r;
      escSheet.getRange(r.rowIndex, ESC_COL.RESOLUTION_STATUS).setValue(ALLO_CONSTANTS.RES_STATUS.RESOLVED);
    }
  }

  const resKey = ALLO_CONSTANTS.EVENT_TYPES.RESOLUTION + '|' + cycleId;
  if (hadAlerts && !escIndex.byIdempotencyKey[resKey]) {
    const eventId = 'EVT-RES-' + cycleId;
    const rowVals = [
      eventId,
      cycleId,
      sampleAlert.taskId,
      sampleAlert.employee,
      'Stage 5 - Resolution',
      ALLO_CONSTANTS.EVENT_TYPES.RESOLUTION,
      sampleAlert.recipient,
      '[AlloOps Resolved] Cycle ' + cycleId + ' completed at ' + resolvedStr,
      resolvedStr,
      ALLO_CONSTANTS.DELIVERY_STATUS.RESOLVED,
      mgrRow ? mgrRow.ackStatus : ALLO_CONSTANTS.ACK_STATUS.NOT_REQUIRED,
      ALLO_CONSTANTS.RES_STATUS.RESOLVED,
      resKey,
      'Escalation resolved automatically upon valid employee proof completion.'
    ];
    const nextRow = Math.max(2, escSheet.getLastRow() + 1);
    escSheet.getRange(nextRow, 1, 1, ESCALATION_HEADERS.length).setValues([rowVals]);
    writeLiteralCell_(escSheet, nextRow, ESC_COL.EVENT_TIMESTAMP, resolvedStr);
  }
}

/**
 * Reserves an Escalation Log entry before sending, dispatches email only in authorized LIVE mode
 * (or explicit smoke test), and transitions status to SIMULATED / SENT / FAILED without crashing.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} escSheet
 * @param {Object} escIndex
 * @param {Object} payload
 * @param {Object<string, string>} cfg
 * @param {Date} now
 * @param {boolean=} forceLiveRecipient
 * @return {{eventId:string,deliveryStatus:string,error:string}}
 */
function dispatchIdempotentNotification_(escSheet, escIndex, payload, cfg, now, forceLiveRecipient) {
  const tsStr = formatIstDateTimeSec(now);
  const eventId = 'EVT-' + payload.eventType.slice(0, 3) + '-' + payload.cycleId;
  const isLiveAuthorized = forceLiveRecipient || (
    cfg.OPERATING_MODE === ALLO_CONSTANTS.MODES.LIVE &&
    String(cfg.ENABLE_LIVE_EMAILS).toUpperCase() === 'TRUE'
  );

  const subject = isLiveAuthorized ? payload.subject : '[SIMULATED - DEMO MODE] ' + payload.subject;

  // Step 1: Reserve event BEFORE external side effect
  const rowVals = [
    eventId,
    payload.cycleId,
    payload.taskId,
    payload.employee,
    payload.escalationLevel,
    payload.eventType,
    payload.recipient,
    subject,
    tsStr,
    ALLO_CONSTANTS.DELIVERY_STATUS.RESERVED,
    payload.ackStatus || ALLO_CONSTANTS.ACK_STATUS.PENDING,
    payload.resolutionStatus || ALLO_CONSTANTS.RES_STATUS.OPEN,
    payload.idempotencyKey,
    payload.errorNote || ''
  ];
  const rowIdx = Math.max(2, escSheet.getLastRow() + 1);
  escSheet.getRange(rowIdx, 1, 1, ESCALATION_HEADERS.length).setValues([rowVals]);
  writeLiteralCell_(escSheet, rowIdx, ESC_COL.EVENT_TIMESTAMP, tsStr);

  const newEntry = {
    rowIndex: rowIdx,
    eventId: eventId,
    cycleId: payload.cycleId,
    idempotencyKey: payload.idempotencyKey,
    deliveryStatus: ALLO_CONSTANTS.DELIVERY_STATUS.RESERVED
  };
  escIndex.byIdempotencyKey[payload.idempotencyKey] = newEntry;
  escIndex.rows.push(newEntry);

  if (!isLiveAuthorized) {
    escSheet.getRange(rowIdx, ESC_COL.DELIVERY_STATUS).setValue(ALLO_CONSTANTS.DELIVERY_STATUS.SIMULATED);
    escSheet.getRange(rowIdx, ESC_COL.ERROR_DETAILS)
      .setValue((payload.errorNote ? payload.errorNote + ' | ' : '') + 'DEMO mode: email simulated & logged safely.');
    newEntry.deliveryStatus = ALLO_CONSTANTS.DELIVERY_STATUS.SIMULATED;
    return { eventId: eventId, deliveryStatus: ALLO_CONSTANTS.DELIVERY_STATUS.SIMULATED, error: '' };
  }

  // LIVE delivery validation & quota guard
  if (!isValidEmail(payload.recipient)) {
    const errMsg = 'Invalid recipient email: ' + payload.recipient;
    escSheet.getRange(rowIdx, ESC_COL.DELIVERY_STATUS).setValue(ALLO_CONSTANTS.DELIVERY_STATUS.FAILED);
    escSheet.getRange(rowIdx, ESC_COL.ERROR_DETAILS).setValue(errMsg);
    newEntry.deliveryStatus = ALLO_CONSTANTS.DELIVERY_STATUS.FAILED;
    return { eventId: eventId, deliveryStatus: ALLO_CONSTANTS.DELIVERY_STATUS.FAILED, error: errMsg };
  }

  try {
    const mailer = AlloRuntime.mailerOverride || MailApp;
    if (mailer.getRemainingDailyQuota && mailer.getRemainingDailyQuota() <= 0) {
      const quotaErr = 'MailApp daily email quota exhausted.';
      escSheet.getRange(rowIdx, ESC_COL.DELIVERY_STATUS).setValue(ALLO_CONSTANTS.DELIVERY_STATUS.FAILED);
      escSheet.getRange(rowIdx, ESC_COL.ERROR_DETAILS).setValue(quotaErr);
      newEntry.deliveryStatus = ALLO_CONSTANTS.DELIVERY_STATUS.FAILED;
      return { eventId: eventId, deliveryStatus: ALLO_CONSTANTS.DELIVERY_STATUS.FAILED, error: quotaErr };
    }

    mailer.sendEmail({
      to: payload.recipient,
      subject: subject,
      htmlBody: payload.htmlBody
    });

    escSheet.getRange(rowIdx, ESC_COL.DELIVERY_STATUS).setValue(ALLO_CONSTANTS.DELIVERY_STATUS.SENT);
    escSheet.getRange(rowIdx, ESC_COL.ERROR_DETAILS)
      .setValue(payload.errorNote || 'Email sent via MailApp.');
    newEntry.deliveryStatus = ALLO_CONSTANTS.DELIVERY_STATUS.SENT;
    return { eventId: eventId, deliveryStatus: ALLO_CONSTANTS.DELIVERY_STATUS.SENT, error: '' };
  } catch (err) {
    const msg = 'MailApp error: ' + (err && err.message ? err.message : String(err));
    escSheet.getRange(rowIdx, ESC_COL.DELIVERY_STATUS).setValue(ALLO_CONSTANTS.DELIVERY_STATUS.FAILED);
    escSheet.getRange(rowIdx, ESC_COL.ERROR_DETAILS).setValue(msg);
    newEntry.deliveryStatus = ALLO_CONSTANTS.DELIVERY_STATUS.FAILED;
    return { eventId: eventId, deliveryStatus: ALLO_CONSTANTS.DELIVERY_STATUS.FAILED, error: msg };
  }
}

/**
 * Escapes HTML special characters for safe email rendering.
 * @param {*} str
 * @return {string}
 */
function escapeHtml_(str) {
  return String(str === null || str === undefined ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Builds professional HTML email body for Stage 2 Manager Alert.
 * @param {Object} cycle
 * @param {string} overdueDuration
 * @param {string} sheetUrl
 * @param {Object<string, string>} cfg
 * @return {string}
 */
function buildManagerAlertHtml_(cycle, overdueDuration, sheetUrl, cfg) {
  const ackDeadline = cfg.MANAGER_ACK_DEADLINE || '18:00';
  return [
    '<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;border:1px solid #cbd5e1;border-radius:6px;overflow:hidden;">',
    '<div style="background:#1B365D;color:#ffffff;padding:16px 20px;">',
    '<h2 style="margin:0;font-size:18px;">AlloOps — Same-Day Overdue Task Alert</h2>',
    '<p style="margin:4px 0 0;font-size:12px;color:#ccf3f1;">Mode: ' + escapeHtml_(cfg.OPERATING_MODE) + ' | Timezone: Asia/Kolkata</p>',
    '</div>',
    '<div style="padding:20px;color:#0f172a;font-size:14px;line-height:1.5;">',
    '<p>The following recurring operational task has passed its scheduled deadline and requires your review:</p>',
    '<table style="width:100%;border-collapse:collapse;margin:12px 0;">',
    '<tr><td style="padding:8px;border:1px solid #e2e8f0;font-weight:bold;background:#f8fafc;">Employee</td><td style="padding:8px;border:1px solid #e2e8f0;">' + escapeHtml_(cycle.employee) + '</td></tr>',
    '<tr><td style="padding:8px;border:1px solid #e2e8f0;font-weight:bold;background:#f8fafc;">Task Name</td><td style="padding:8px;border:1px solid #e2e8f0;">' + escapeHtml_(cycle.taskName) + '</td></tr>',
    '<tr><td style="padding:8px;border:1px solid #e2e8f0;font-weight:bold;background:#f8fafc;">Cycle ID</td><td style="padding:8px;border:1px solid #e2e8f0;"><code>' + escapeHtml_(cycle.cycleId) + '</code></td></tr>',
    '<tr><td style="padding:8px;border:1px solid #e2e8f0;font-weight:bold;background:#f8fafc;">Due Time (IST)</td><td style="padding:8px;border:1px solid #e2e8f0;">' + escapeHtml_(cycle.dueAt) + '</td></tr>',
    '<tr><td style="padding:8px;border:1px solid #e2e8f0;font-weight:bold;background:#f8fafc;">Overdue Duration</td><td style="padding:8px;border:1px solid #e2e8f0;color:#991b1b;font-weight:bold;">' + escapeHtml_(overdueDuration) + '</td></tr>',
    '</table>',
    '<div style="background:#fef3c7;border-left:4px solid #d97706;padding:12px;margin:14px 0;">',
    '<strong>Acknowledgement Instructions:</strong> Open the <em>Manager Dashboard</em> tab, locate Cycle ID <strong>' + escapeHtml_(cycle.cycleId) + '</strong>, and set Column H (<em>Acknowledgement Status</em>) to <strong>Acknowledged</strong> before <strong>' + escapeHtml_(ackDeadline) + ' IST</strong> to avoid automatic Leadership Escalation. Note: Acknowledgement does not complete the employee task.',
    '</div>',
    '<p><a href="' + escapeHtml_(sheetUrl) + '" style="display:inline-block;background:#0D9488;color:#ffffff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Open AlloOps Manager Dashboard</a></p>',
    '</div></div>'
  ].join('');
}

/**
 * Builds professional HTML email body for Stage 4 Leadership Escalation.
 * @param {Object} cycle
 * @param {Object|null} mgrRow
 * @param {string} overdueDuration
 * @param {string} escalationReason
 * @param {string} sheetUrl
 * @param {Object<string, string>} cfg
 * @return {string}
 */
function buildLeadershipEscalationHtml_(cycle, mgrRow, overdueDuration, escalationReason, sheetUrl, cfg) {
  const alertTime = mgrRow && mgrRow.alertSentAt ? mgrRow.alertSentAt : 'Logged on overdue detection';
  const ackStatus = mgrRow && mgrRow.ackStatus ? mgrRow.ackStatus : ALLO_CONSTANTS.ACK_STATUS.PENDING;
  return [
    '<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;border:1px solid #cbd5e1;border-radius:6px;overflow:hidden;">',
    '<div style="background:#6B21A8;color:#ffffff;padding:16px 20px;">',
    '<h2 style="margin:0;font-size:18px;">AlloOps — Leadership SLA Escalation</h2>',
    '<p style="margin:4px 0 0;font-size:12px;color:#f3e8ff;">Mode: ' + escapeHtml_(cfg.OPERATING_MODE) + ' | Timezone: Asia/Kolkata</p>',
    '</div>',
    '<div style="padding:20px;color:#0f172a;font-size:14px;line-height:1.5;">',
    '<p style="background:#fee2e2;border-left:4px solid #991b1b;padding:10px 12px;"><strong>Escalation Reason:</strong> ' + escapeHtml_(escalationReason) + '</p>',
    '<table style="width:100%;border-collapse:collapse;margin:12px 0;">',
    '<tr><td style="padding:8px;border:1px solid #e2e8f0;font-weight:bold;background:#f8fafc;">Employee</td><td style="padding:8px;border:1px solid #e2e8f0;">' + escapeHtml_(cycle.employee) + '</td></tr>',
    '<tr><td style="padding:8px;border:1px solid #e2e8f0;font-weight:bold;background:#f8fafc;">Task</td><td style="padding:8px;border:1px solid #e2e8f0;">' + escapeHtml_(cycle.taskName) + ' (' + escapeHtml_(cycle.cycleId) + ')</td></tr>',
    '<tr><td style="padding:8px;border:1px solid #e2e8f0;font-weight:bold;background:#f8fafc;">Original Due Date</td><td style="padding:8px;border:1px solid #e2e8f0;">' + escapeHtml_(cycle.dueAt) + ' IST</td></tr>',
    '<tr><td style="padding:8px;border:1px solid #e2e8f0;font-weight:bold;background:#f8fafc;">Manager Alert Sent At</td><td style="padding:8px;border:1px solid #e2e8f0;">' + escapeHtml_(alertTime) + '</td></tr>',
    '<tr><td style="padding:8px;border:1px solid #e2e8f0;font-weight:bold;background:#f8fafc;">Acknowledgement Status</td><td style="padding:8px;border:1px solid #e2e8f0;">' + escapeHtml_(ackStatus) + '</td></tr>',
    '<tr><td style="padding:8px;border:1px solid #e2e8f0;font-weight:bold;background:#f8fafc;">Overdue Duration</td><td style="padding:8px;border:1px solid #e2e8f0;color:#991b1b;font-weight:bold;">' + escapeHtml_(overdueDuration) + '</td></tr>',
    '</table>',
    '<p><a href="' + escapeHtml_(sheetUrl) + '" style="display:inline-block;background:#1B365D;color:#ffffff;padding:10px 18px;text-decoration:none;border-radius:4px;font-weight:bold;">Review in Manager Dashboard</a></p>',
    '</div></div>'
  ].join('');
}

/**
 * Sends a single authorized test email ONLY to DEMO_RECIPIENT_EMAIL (explicitly configured).
 * Never sends to production/demo placeholder addresses automatically.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @return {{ok:boolean,deliveryStatus:string,recipient:string,message:string}}
 */
function runLiveEmailSmokeTest(optSs) {
  return withScriptLock(function () {
    const ss = getSpreadsheet_(optSs);
    const now = AlloClock.now();
    const cfg = getConfigurationMap(ss);
    const recipient = String(cfg.DEMO_RECIPIENT_EMAIL || '').trim();

    if (!recipient || !isValidEmail(recipient)) {
      return {
        ok: false,
        deliveryStatus: 'SKIPPED',
        recipient: recipient,
        message: 'Set a valid authorized email in Configuration > DEMO_RECIPIENT_EMAIL before running smoke test.'
      };
    }

    const escSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG);
    const escIndex = getEscalationLogIndex_(escSheet);
    const smokeId = 'SMOKE-' + getIstParts(now).compactDate + '-' + padZero_(getIstParts(now).hour, 2) + padZero_(getIstParts(now).minute, 2);

    const outcome = dispatchIdempotentNotification_(escSheet, escIndex, {
      cycleId: smokeId,
      taskId: 'SYSTEM',
      employee: 'Authorized Test Recipient',
      escalationLevel: 'Test Email',
      eventType: ALLO_CONSTANTS.EVENT_TYPES.SMOKE_TEST,
      recipient: recipient,
      subject: '[AlloOps Smoke Test] Authorized Email Delivery Verification',
      htmlBody: '<p>This is an authorized AlloOps MailApp delivery verification test sent at <strong>' + escapeHtml_(formatIstDateTimeSec(now)) + ' IST</strong>.</p><p>Sheet: <a href="' + escapeHtml_(getSpreadsheetUrl_(ss)) + '">Open AlloOps</a></p>',
      idempotencyKey: 'SMOKE_TEST|' + smokeId,
      ackStatus: ALLO_CONSTANTS.ACK_STATUS.NOT_REQUIRED,
      resolutionStatus: ALLO_CONSTANTS.RES_STATUS.RESOLVED,
      errorNote: 'Authorized manual smoke test.'
    }, cfg, now, true);

    return {
      ok: outcome.deliveryStatus === ALLO_CONSTANTS.DELIVERY_STATUS.SENT,
      deliveryStatus: outcome.deliveryStatus,
      recipient: recipient,
      message: outcome.error || 'Authorized test email dispatched to ' + recipient
    };
  });
}

/**
 * Retries notifications in Escalation Log whose Delivery Status is FAILED.
 * Updates the existing log row in place (preserving its deterministic Idempotency Key)
 * so no duplicate audit rows are created. Ambiguous RESERVED/UNKNOWN rows are skipped
 * and require explicit reconciliation via reconcileAmbiguousNotification().
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @param {Date=} optNow
 * @return {{retriedCount:number,sentCount:number,stillFailedCount:number,skippedDemoCount:number}}
 */
function retryFailedNotifications(optSs, optNow) {
  return withScriptLock(function () {
    const ss = getSpreadsheet_(optSs);
    const now = optNow || AlloClock.now();
    const cfg = getConfigurationMap(ss);
    const escSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG);
    const escIndex = getEscalationLogIndex_(escSheet);
    const wsIndex = getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE));
    const mgrIndex = getManagerDashboardIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD));

    const isLiveAuthorized = cfg.OPERATING_MODE === ALLO_CONSTANTS.MODES.LIVE &&
      String(cfg.ENABLE_LIVE_EMAILS).toUpperCase() === 'TRUE';
    const sheetUrl = getSpreadsheetUrl_(ss);

    let retriedCount = 0;
    let sentCount = 0;
    let stillFailedCount = 0;
    let skippedDemoCount = 0;

    for (let i = 0; i < escIndex.rows.length; i++) {
      const entry = escIndex.rows[i];
      if (entry.deliveryStatus !== ALLO_CONSTANTS.DELIVERY_STATUS.FAILED) continue;

      if (!isLiveAuthorized) {
        skippedDemoCount++;
        continue;
      }

      retriedCount++;
      const tsStr = formatIstDateTimeSec(now);
      if (!isValidEmail(entry.recipient)) {
        stillFailedCount++;
        escSheet.getRange(entry.rowIndex, ESC_COL.ERROR_DETAILS)
          .setValue('Retry failed (' + tsStr + '): Invalid recipient email ' + entry.recipient);
        continue;
      }

      const mailer = AlloRuntime.mailerOverride || MailApp;
      try {
        if (mailer.getRemainingDailyQuota && mailer.getRemainingDailyQuota() <= 0) {
          stillFailedCount++;
          escSheet.getRange(entry.rowIndex, ESC_COL.ERROR_DETAILS)
            .setValue('Retry failed (' + tsStr + '): MailApp daily quota exhausted.');
          continue;
        }

        const cycle = wsIndex.byCycleId[entry.cycleId] || {
          cycleId: entry.cycleId,
          employee: entry.employee,
          taskName: entry.taskId,
          dueAt: 'See Sheet'
        };
        const dueAt = parseIstDateTime(cycle.dueAt);
        const overdueDur = dueAt ? formatOverdueDuration(now.getTime() - dueAt.getTime()) : 'Overdue';
        const htmlBody = entry.eventType === ALLO_CONSTANTS.EVENT_TYPES.LEADERSHIP_ESCALATION
          ? buildLeadershipEscalationHtml_(cycle, mgrIndex.byCycleId[entry.cycleId], overdueDur, entry.errorDetails || 'Retry of prior escalation failure.', sheetUrl, cfg)
          : buildManagerAlertHtml_(cycle, overdueDur, sheetUrl, cfg);

        mailer.sendEmail({
          to: entry.recipient,
          subject: entry.subject,
          htmlBody: htmlBody
        });

        escSheet.getRange(entry.rowIndex, ESC_COL.DELIVERY_STATUS).setValue(ALLO_CONSTANTS.DELIVERY_STATUS.SENT);
        writeLiteralCell_(escSheet, entry.rowIndex, ESC_COL.EVENT_TIMESTAMP, tsStr);
        escSheet.getRange(entry.rowIndex, ESC_COL.ERROR_DETAILS)
          .setValue('Retry succeeded at ' + tsStr + ' IST.');
        sentCount++;
      } catch (err) {
        stillFailedCount++;
        const msg = err && err.message ? err.message : String(err);
        escSheet.getRange(entry.rowIndex, ESC_COL.ERROR_DETAILS)
          .setValue('Retry failed (' + tsStr + '): ' + msg);
      }
    }

    return {
      retriedCount: retriedCount,
      sentCount: sentCount,
      stillFailedCount: stillFailedCount,
      skippedDemoCount: skippedDemoCount
    };
  });
}

/**
 * Reconciles an ambiguous RESERVED or UNKNOWN notification row after operator verification.
 * @param {string} eventId
 * @param {string} resolvedStatus Must be SENT, FAILED, or SIMULATED
 * @param {string=} note
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @return {{ok:boolean,eventId:string,status:string}}
 */
function reconcileAmbiguousNotification(eventId, resolvedStatus, note, optSs) {
  return withScriptLock(function () {
    const ss = getSpreadsheet_(optSs);
    const escSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG);
    const escIndex = getEscalationLogIndex_(escSheet);
    const allowed = [
      ALLO_CONSTANTS.DELIVERY_STATUS.SENT,
      ALLO_CONSTANTS.DELIVERY_STATUS.FAILED,
      ALLO_CONSTANTS.DELIVERY_STATUS.SIMULATED
    ];
    if (allowed.indexOf(resolvedStatus) === -1) {
      return { ok: false, eventId: eventId, status: 'INVALID_STATUS' };
    }

    for (let i = 0; i < escIndex.rows.length; i++) {
      const row = escIndex.rows[i];
      if (row.eventId === String(eventId || '').trim()) {
        escSheet.getRange(row.rowIndex, ESC_COL.DELIVERY_STATUS).setValue(resolvedStatus);
        escSheet.getRange(row.rowIndex, ESC_COL.ERROR_DETAILS)
          .setValue('Reconciled to ' + resolvedStatus + (note ? ': ' + sanitizeTextForSheet(note) : ''));
        return { ok: true, eventId: row.eventId, status: resolvedStatus };
      }
    }
    return { ok: false, eventId: eventId, status: 'NOT_FOUND' };
  });
}
