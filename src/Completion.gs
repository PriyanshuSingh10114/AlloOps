/**
 * @fileoverview Single-point employee completion handler, proof validation,
 * WhatsApp attestation parsing, formula-injection defense, and append-only audit logging.
 * Project: AlloOps — Intelligent Recurring Task & Escalation System
 * Author: Priyanshu Singh (VIT Bhopal University)
 */

/**
 * Validates employee completion proof against the task's required proof type.
 * Rejects blank inputs, weak placeholders, and formula-injection prefixes.
 * @param {string} proofType
 * @param {*} rawInput
 * @return {{valid:boolean,normalized:string,error:string,meta:Object}}
 */
function validateCompletionProof(proofType, rawInput) {
  const str = rawInput === null || rawInput === undefined ? '' : String(rawInput).trim();
  if (!str) {
    return { valid: false, normalized: '', error: 'Proof cannot be blank.', meta: {} };
  }
  if (str.length > 500) {
    return {
      valid: false,
      normalized: str.slice(0, 500),
      error: 'Proof exceeds maximum allowed length (500 characters).',
      meta: {}
    };
  }
  if (isFormulaLike_(str)) {
    return {
      valid: false,
      normalized: sanitizeTextForSheet(str),
      error: 'Formula-like input rejected for security. Enter plain text proof only.',
      meta: {}
    };
  }

  if (proofType === ALLO_CONSTANTS.PROOF_TYPES.TICKET_ID) {
    // Accepts enterprise ticket formats like ALLO-1042, TKT-101, PORTAL-8821, #4521, INC001234
    const ticketPattern = /^(?:[A-Z][A-Z0-9]{1,11}-\d{1,10}|#\d{3,10}|[A-Z]{2,6}\d{4,10})$/i;
    if (str.length < 4 || str.length > 40 || !ticketPattern.test(str)) {
      return {
        valid: false,
        normalized: str,
        error: 'Invalid Ticket ID. Use format like ALLO-1042, TKT-101, or #4521.',
        meta: {}
      };
    }
    return {
      valid: true,
      normalized: str.toUpperCase(),
      error: '',
      meta: { ticketId: str.toUpperCase() }
    };
  }

  if (proofType === ALLO_CONSTANTS.PROOF_TYPES.WHATSAPP_CONFIRMATION) {
    // Expected: POSTED | Operations update | 16:35 [| optional ref/link]
    const parts = str.split('|').map(function (p) { return p.trim(); });
    if (parts.length < 3 || parts[0].toUpperCase() !== 'POSTED') {
      return {
        valid: false,
        normalized: str,
        error: 'Invalid WhatsApp confirmation. Use: POSTED | Operations update | HH:MM',
        meta: {}
      };
    }
    const summary = parts[1];
    const timePart = parts[2];
    const refPart = parts.slice(3).join(' | ');
    if (summary.length < 3) {
      return {
        valid: false,
        normalized: str,
        error: 'WhatsApp confirmation summary must be at least 3 characters.',
        meta: {}
      };
    }
    if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(timePart)) {
      return {
        valid: false,
        normalized: str,
        error: 'WhatsApp confirmation requires valid 24h time (HH:MM), e.g. 16:35.',
        meta: {}
      };
    }
    const normalized = ['POSTED', summary, normalizeTimeString_(timePart)].concat(refPart ? [refPart] : []).join(' | ');
    return {
      valid: true,
      normalized: normalized,
      error: '',
      meta: {
        attestationType: 'Employee Self-Attestation (External WhatsApp delivery not independently verified)',
        summary: summary,
        postedTime: normalizeTimeString_(timePart),
        reference: refPart
      }
    };
  }

  // TEXT_OR_LINK fallback
  if (str.length < 5) {
    return {
      valid: false,
      normalized: str,
      error: 'Completion proof must be at least 5 characters.',
      meta: {}
    };
  }
  return { valid: true, normalized: str, error: '', meta: {} };
}

/**
 * Installable onEdit trigger entry point for Employee Workspace and Manager Dashboard.
 * Safely handles single-cell edits and multi-cell pastes.
 * @param {GoogleAppsScript.Events.SheetsOnEdit} e
 */
function handleWorkspaceAndManagerEdit(e) {
  if (!e || !e.range) return;
  const sheet = e.range.getSheet();
  const sheetName = sheet.getName();

  if (sheetName === ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE) {
    handleEmployeeEdit(e);
  } else if (sheetName === ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD) {
    handleManagerAcknowledgement(e);
  }
}

/**
 * Installable edit handler for single-point employee proof entry in Employee Workspace (Column K).
 * Safely handles blank proof, invalid proof, repeated edits, and multi-cell paste operations.
 * @param {GoogleAppsScript.Events.SheetsOnEdit} e
 * @return {Array<Object>} Processing results per affected row
 */
function handleEmployeeEdit(e) {
  if (!e || !e.range) return [];
  const range = e.range;
  const sheet = range.getSheet();
  if (sheet.getName() !== ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE) return [];

  const startRow = range.getRow();
  const numRows = range.getNumRows();
  const startCol = range.getColumn();
  const endCol = startCol + range.getNumColumns() - 1;

  // Ignore edits that do not touch PROOF_INPUT column or only touch header row
  if (startCol > WS_COL.PROOF_INPUT || endCol < WS_COL.PROOF_INPUT) return [];

  const ss = sheet.getParent();
  const results = [];

  for (let offset = 0; offset < numRows; offset++) {
    const rowIdx = startRow + offset;
    if (rowIdx < 2) continue;

    const cycleId = String(sheet.getRange(rowIdx, WS_COL.CYCLE_ID).getValue() || '').trim();
    if (!cycleId) continue;

    const rawProof = sheet.getRange(rowIdx, WS_COL.PROOF_INPUT).getValue();
    const res = completeTaskCycle(cycleId, rawProof, ss);
    results.push(res);
  }

  return results;
}

/**
 * Completes a task cycle identified deterministically by its Cycle ID.
 * Validates status & proof, updates workspace, appends audit history once,
 * prepares next cycle, and resolves any open escalation.
 * @param {string} cycleId
 * @param {*} rawProof
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @param {Date=} optNow
 * @return {{ok:boolean,duplicatePrevented:boolean,cycleId:string,completionId:string,nextCycleId:string,nextDueDate:string,message:string}}
 */
function completeTaskCycle(cycleId, rawProof, optSs, optNow) {
  return withScriptLock(function () {
    const ss = getSpreadsheet_(optSs);
    const now = optNow || AlloClock.now();
    const wsSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE);
    const histSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.COMPLETION_HISTORY);

    const index = getWorkspaceIndex_(wsSheet);
    const cycle = index.byCycleId[String(cycleId || '').trim()];
    if (!cycle) {
      return {
        ok: false, duplicatePrevented: false, cycleId: cycleId,
        completionId: '', nextCycleId: '', nextDueDate: '',
        message: 'Cycle ID not found: ' + cycleId
      };
    }

    // Prevent reopening, clearing, or duplicating already completed cycles
    if (cycle.status === ALLO_CONSTANTS.STATUS.COMPLETED) {
      const histRowIdx = findRowByCol_(histSheet, HIST_COL.CYCLE_ID, cycle.cycleId);
      if (histRowIdx !== -1) {
        const originalProof = String(histSheet.getRange(histRowIdx, HIST_COL.PROOF).getValue() || '').trim();
        if (originalProof && String(rawProof || '').trim() !== originalProof) {
          writeLiteralCell_(wsSheet, cycle.rowIndex, WS_COL.PROOF_INPUT, originalProof);
        }
      }
      wsSheet.getRange(cycle.rowIndex, WS_COL.VALIDATION_MSG)
        .setValue('Already completed on ' + cycle.completedAt + ' (duplicate/clear edit reverted)');
      return {
        ok: false, duplicatePrevented: true, cycleId: cycle.cycleId,
        completionId: 'CMP-' + cycle.cycleId, nextCycleId: '', nextDueDate: cycle.nextDueDate,
        message: 'Cycle already completed; duplicate completion prevented.'
      };
    }

    // Prevent completing cycles whose availability time has not arrived yet
    if (cycle.status === ALLO_CONSTANTS.STATUS.FUTURE) {
      const msg = 'Not yet actionable until ' + cycle.availableFrom;
      wsSheet.getRange(cycle.rowIndex, WS_COL.VALIDATION_MSG).setValue(msg);
      return {
        ok: false, duplicatePrevented: false, cycleId: cycle.cycleId,
        completionId: '', nextCycleId: '', nextDueDate: '',
        message: msg
      };
    }

    // Validate proof
    const validation = validateCompletionProof(cycle.requiredProof, rawProof);
    if (!validation.valid) {
      const safeRaw = sanitizeTextForSheet(rawProof);
      if (isFormulaLike_(rawProof)) {
        writeLiteralCell_(wsSheet, cycle.rowIndex, WS_COL.PROOF_INPUT, safeRaw);
      }
      wsSheet.getRange(cycle.rowIndex, WS_COL.VALIDATION_MSG).setValue('INVALID: ' + validation.error);
      return {
        ok: false, duplicatePrevented: false, cycleId: cycle.cycleId,
        completionId: '', nextCycleId: '', nextDueDate: '',
        message: validation.error
      };
    }

    // Duplicate check in append-only Completion History
    const existingHistRow = findRowByCol_(histSheet, HIST_COL.CYCLE_ID, cycle.cycleId);
    if (existingHistRow !== -1) {
      wsSheet.getRange(cycle.rowIndex, WS_COL.STATUS).setValue(ALLO_CONSTANTS.STATUS.COMPLETED);
      wsSheet.getRange(cycle.rowIndex, WS_COL.VALIDATION_MSG).setValue('Duplicate completion prevented (history exists)');
      return {
        ok: false, duplicatePrevented: true, cycleId: cycle.cycleId,
        completionId: 'CMP-' + cycle.cycleId, nextCycleId: '', nextDueDate: cycle.nextDueDate,
        message: 'Duplicate completion history prevented for ' + cycle.cycleId
      };
    }

    const task = getTaskById_(cycle.taskId, ss);
    const actor = getActorIdentity(cycle.employee);
    const completedAtStr = formatIstDateTime(now);
    const dueDateObj = parseIstDateTime(cycle.dueAt);
    const onTimeLate = (dueDateObj && now.getTime() <= dueDateObj.getTime()) ? 'On-Time' : 'Late';
    const sanitizedProof = sanitizeTextForSheet(validation.normalized);

    // Compute next cycle metadata before mutating so closure & history stay atomic-safe
    let nextPreview = { cycleId: '', nextDueDate: '' };
    if (task && task.activeStatus === 'Active') {
      nextPreview = previewNextCycle_(task, cycle, now, ss);
    }

    // 1. Update Employee Workspace row as Completed first
    writeLiteralCell_(wsSheet, cycle.rowIndex, WS_COL.PROOF_INPUT, sanitizedProof);
    wsSheet.getRange(cycle.rowIndex, WS_COL.STATUS).setValue(ALLO_CONSTANTS.STATUS.COMPLETED);
    wsSheet.getRange(cycle.rowIndex, WS_COL.COMPLETED_BY).setValue(actor.display);
    writeLiteralCell_(wsSheet, cycle.rowIndex, WS_COL.COMPLETED_AT, completedAtStr);
    writeLiteralCell_(wsSheet, cycle.rowIndex, WS_COL.NEXT_DUE_DATE, nextPreview.nextDueDate);

    const proofNote = validation.meta && validation.meta.attestationType
      ? 'Completed (' + onTimeLate + ') — Employee self-attestation logged'
      : 'Verified & Completed (' + onTimeLate + ')';
    wsSheet.getRange(cycle.rowIndex, WS_COL.VALIDATION_MSG).setValue(proofNote);

    // 2. Append single Completion History record
    const completionId = 'CMP-' + cycle.cycleId;
    const histRow = [
      completionId,
      cycle.cycleId,
      cycle.taskId,
      cycle.taskName,
      cycle.employee,
      actor.display,
      cycle.dueAt,
      completedAtStr,
      sanitizedProof,
      ALLO_CONSTANTS.STATUS.COMPLETED,
      onTimeLate,
      nextPreview.cycleId || 'N/A (Task Inactive)',
      nextPreview.nextDueDate || 'N/A'
    ];
    const nextHistRow = Math.max(2, histSheet.getLastRow() + 1);
    histSheet.getRange(nextHistRow, 1, 1, HISTORY_HEADERS.length).setValues([histRow]);
    writeLiteralCell_(histSheet, nextHistRow, HIST_COL.SCHEDULED_DUE_AT, cycle.dueAt);
    writeLiteralCell_(histSheet, nextHistRow, HIST_COL.COMPLETED_AT, completedAtStr);
    writeLiteralCell_(histSheet, nextHistRow, HIST_COL.PROOF, sanitizedProof);
    writeLiteralCell_(histSheet, nextHistRow, HIST_COL.NEXT_DUE_DATE, nextPreview.nextDueDate || 'N/A');

    // 3. Create next recurring cycle in Employee Workspace
    let nextInfo = { cycleId: nextPreview.cycleId, nextDueDate: nextPreview.nextDueDate, created: false };
    if (task && task.activeStatus === 'Active') {
      nextInfo = generateNextCycle(task, cycle, now, ss, now);
    }

    // 4. Resolve any open escalation & sync Manager Dashboard
    resolveEscalationsForCycle_(cycle.cycleId, now, ss);
    refreshDashboard(ss);

    return {
      ok: true,
      duplicatePrevented: false,
      cycleId: cycle.cycleId,
      completionId: completionId,
      nextCycleId: nextInfo.cycleId,
      nextDueDate: nextInfo.nextDueDate,
      onTimeLate: onTimeLate,
      message: proofNote
    };
  });
}
