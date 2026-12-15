/**
 * @fileoverview Deterministic recurring cycle engine supporting daily working-day tasks
 * and completion-based or fixed-schedule N-day recurring tasks.
 * Project: AlloOps — Intelligent Recurring Task & Escalation System
 * Author: Priyanshu Singh (VIT Bhopal University)
 */

/**
 * Reads all task definitions from Task Master into structured objects.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @return {Array<Object>}
 */
function getAllTasks_(optSs) {
  const ss = getSpreadsheet_(optSs);
  const sheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.TASK_MASTER);
  const rows = readSheetRows_(sheet, TASK_MASTER_HEADERS.length);
  const tasks = [];
  for (let i = 0; i < rows.length; i++) {
    const v = rows[i].values;
    const taskId = String(v[TASK_COL.TASK_ID - 1] || '').trim();
    if (!taskId) continue;
    tasks.push({
      rowIndex: rows[i].rowIndex,
      taskId: taskId,
      taskName: String(v[TASK_COL.TASK_NAME - 1] || '').trim(),
      description: String(v[TASK_COL.DESCRIPTION - 1] || '').trim(),
      employeeName: String(v[TASK_COL.EMPLOYEE_NAME - 1] || '').trim(),
      employeeEmail: String(v[TASK_COL.EMPLOYEE_EMAIL - 1] || '').trim(),
      managerEmail: String(v[TASK_COL.MANAGER_EMAIL - 1] || '').trim(),
      leadershipEmail: String(v[TASK_COL.LEADERSHIP_EMAIL - 1] || '').trim(),
      frequencyType: String(v[TASK_COL.FREQUENCY_TYPE - 1] || '').trim(),
      recurrenceDays: parseInt(v[TASK_COL.RECURRENCE_DAYS - 1], 10) || 1,
      proofType: String(v[TASK_COL.PROOF_TYPE - 1] || '').trim(),
      firstDueDate: normalizeDateString_(v[TASK_COL.FIRST_DUE_DATE - 1]),
      dueTime: normalizeTimeString_(v[TASK_COL.DUE_TIME - 1], '17:00'),
      priority: String(v[TASK_COL.PRIORITY - 1] || 'Medium').trim(),
      activeStatus: String(v[TASK_COL.ACTIVE_STATUS - 1] || 'Active').trim(),
      createdAt: String(v[TASK_COL.CREATED_AT - 1] || '').trim(),
      recurrencePolicy: String(v[TASK_COL.RECURRENCE_POLICY - 1] || ALLO_CONSTANTS.POLICIES.COMPLETION_BASED).trim()
    });
  }
  return tasks;
}

/**
 * Finds a single task by Task ID.
 * @param {string} taskId
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @return {Object|null}
 */
function getTaskById_(taskId, optSs) {
  const tasks = getAllTasks_(optSs);
  const target = String(taskId || '').trim();
  for (let i = 0; i < tasks.length; i++) {
    if (tasks[i].taskId === target) return tasks[i];
  }
  return null;
}

/**
 * Generates a deterministic Cycle ID from Task ID, cycle number, and scheduled date.
 * - Daily tasks: <TaskID>-<YYYYMMDD> (guarantees 1 deterministic cycle per working day)
 * - N-day tasks: <TaskID>-C<001> (guarantees unique sequential cycles)
 * @param {Object} task
 * @param {number} cycleNumber
 * @param {Date} scheduledDueDate
 * @return {string}
 */
function buildDeterministicCycleId_(task, cycleNumber, scheduledDueDate) {
  if (task.frequencyType === ALLO_CONSTANTS.FREQ_TYPES.DAILY_WORKING_DAYS) {
    return task.taskId + '-' + getIstParts(scheduledDueDate).compactDate;
  }
  return task.taskId + '-C' + padZero_(cycleNumber, 3);
}

/**
 * Calculates the next due Date (in IST) for a task given a reference date.
 * For 7/15/30-day tasks under COMPLETION_BASED policy, adds Recurrence Days to completion date.
 * For DAILY_WORKING_DAYS, advances to the next configured working day skipping weekends/holidays.
 * @param {Object} task
 * @param {Date|string} referenceDate Completion timestamp (for completion-based) or scheduled due date
 * @param {Object<string, string>=} optConfig
 * @return {Date}
 */
function calculateNextDueDate(task, referenceDate, optConfig) {
  const cfg = optConfig || getConfigurationMap();
  const base = parseIstDateTime(referenceDate) || AlloClock.now();
  const dueTime = task.dueTime || cfg.DEFAULT_DUE_TIME || '17:00';
  const tm = parseTimeParts_(dueTime);
  const baseParts = getIstParts(base);
  const baseAtDueTime = makeIstDate(baseParts.year, baseParts.month, baseParts.day, tm.hour, tm.minute, 0);

  if (task.frequencyType === ALLO_CONSTANTS.FREQ_TYPES.DAILY_WORKING_DAYS) {
    return getNextWorkingDay(baseAtDueTime, cfg, dueTime, false);
  }

  const parsedDays = parseInt(task.recurrenceDays, 10);
  const days = (!isNaN(parsedDays) && parsedDays >= 1) ? parsedDays : 7;
  const nextRaw = addCalendarDaysIst(baseAtDueTime, days);

  if (task.recurrencePolicy === ALLO_CONSTANTS.POLICIES.WORKING_DAY_SCHEDULE) {
    return getNextWorkingDay(nextRaw, cfg, dueTime, true);
  }
  return nextRaw;
}

/**
 * Computes initial status ('Future' or 'Pending') based on availability time and current clock.
 * Overdue classification is handled explicitly by detectOverdueTasks().
 * @param {Date} availableFrom
 * @param {Date} now
 * @return {string}
 */
function computeInitialCycleStatus_(availableFrom, now) {
  return now.getTime() >= availableFrom.getTime()
    ? ALLO_CONSTANTS.STATUS.PENDING
    : ALLO_CONSTANTS.STATUS.FUTURE;
}

/**
 * Builds an Employee Workspace row array for a cycle.
 * @param {Object} task
 * @param {string} cycleId
 * @param {number} cycleNumber
 * @param {Date} availableFrom
 * @param {Date} dueAt
 * @param {string} status
 * @return {Array<*>}
 */
function buildWorkspaceRow_(task, cycleId, cycleNumber, availableFrom, dueAt, status) {
  return [
    cycleId,
    task.taskId,
    task.employeeName,
    task.taskName,
    cycleNumber,
    formatIstDateTime(availableFrom),
    formatIstDateTime(dueAt),
    task.priority,
    status,
    task.proofType,
    '',
    '',
    '',
    '',
    'Awaiting proof in Column K'
  ];
}

/**
 * Reads all existing cycles from Employee Workspace indexed by Cycle ID and Task ID.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} wsSheet
 * @return {{rows:Array<Object>,byCycleId:Object<string,Object>,byTaskId:Object<string,Array<Object>>}}
 */
function getWorkspaceIndex_(wsSheet) {
  const rows = readSheetRows_(wsSheet, WORKSPACE_HEADERS.length);
  const byCycleId = {};
  const byTaskId = {};
  const parsedRows = [];

  for (let i = 0; i < rows.length; i++) {
    const v = rows[i].values;
    const cycleId = String(v[WS_COL.CYCLE_ID - 1] || '').trim();
    if (!cycleId) continue;
    const obj = {
      rowIndex: rows[i].rowIndex,
      cycleId: cycleId,
      taskId: String(v[WS_COL.TASK_ID - 1] || '').trim(),
      employee: String(v[WS_COL.EMPLOYEE - 1] || '').trim(),
      taskName: String(v[WS_COL.TASK_NAME - 1] || '').trim(),
      cycleNumber: parseInt(v[WS_COL.CYCLE_NUMBER - 1], 10) || 1,
      availableFrom: formatIstDateTime(v[WS_COL.AVAILABLE_FROM - 1]) || String(v[WS_COL.AVAILABLE_FROM - 1] || '').trim(),
      dueAt: formatIstDateTime(v[WS_COL.DUE_AT - 1]) || String(v[WS_COL.DUE_AT - 1] || '').trim(),
      priority: String(v[WS_COL.PRIORITY - 1] || '').trim(),
      status: String(v[WS_COL.STATUS - 1] || '').trim(),
      requiredProof: String(v[WS_COL.REQUIRED_PROOF - 1] || '').trim(),
      proofInput: String(v[WS_COL.PROOF_INPUT - 1] || '').trim(),
      completedBy: String(v[WS_COL.COMPLETED_BY - 1] || '').trim(),
      completedAt: formatIstDateTime(v[WS_COL.COMPLETED_AT - 1]) || String(v[WS_COL.COMPLETED_AT - 1] || '').trim(),
      nextDueDate: normalizeDateString_(v[WS_COL.NEXT_DUE_DATE - 1]) || String(v[WS_COL.NEXT_DUE_DATE - 1] || '').trim(),
      validationMsg: String(v[WS_COL.VALIDATION_MSG - 1] || '').trim()
    };
    parsedRows.push(obj);
    byCycleId[cycleId] = obj;
    if (!byTaskId[obj.taskId]) byTaskId[obj.taskId] = [];
    byTaskId[obj.taskId].push(obj);
  }
  return { rows: parsedRows, byCycleId: byCycleId, byTaskId: byTaskId };
}

/**
 * Generates initial cycles for active tasks that do not yet have any cycle,
 * and ensures today's working-day cycle exists for active daily tasks (even if backlog exists).
 * Idempotent: never creates duplicate Cycle IDs.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @param {Date=} optNow
 * @return {{createdCount:number,createdCycleIds:Array<string>}}
 */
function generateInitialCycles(optSs, optNow) {
  const ss = getSpreadsheet_(optSs);
  const now = optNow || AlloClock.now();
  const cfg = getConfigurationMap(ss);
  const tasks = getAllTasks_(ss);
  const wsSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE);
  const index = getWorkspaceIndex_(wsSheet);
  const availTime = cfg.TASK_AVAILABILITY_TIME || '09:00';
  const availTm = parseTimeParts_(availTime);
  const todayIst = getIstParts(now);

  const createdCycleIds = [];

  for (let i = 0; i < tasks.length; i++) {
    const task = tasks[i];
    if (task.activeStatus !== 'Active') continue;

    const existingForTask = index.byTaskId[task.taskId] || [];
    const dueTime = task.dueTime || cfg.DEFAULT_DUE_TIME || '17:00';

    if (task.frequencyType === ALLO_CONSTANTS.FREQ_TYPES.DAILY_WORKING_DAYS) {
      // 1) Ensure First Due Date cycle exists if no cycle exists yet
      if (existingForTask.length === 0 && task.firstDueDate) {
        let firstDue = parseIstDateTime(task.firstDueDate, dueTime);
        if (!isWorkingDay(firstDue, cfg)) {
          firstDue = getNextWorkingDay(firstDue, cfg, dueTime, true);
        }
        const fp = getIstParts(firstDue);
        const firstAvail = makeIstDate(fp.year, fp.month, fp.day, availTm.hour, availTm.minute, 0);
        const firstCycleId = buildDeterministicCycleId_(task, 1, firstDue);
        if (!index.byCycleId[firstCycleId]) {
          const st = computeInitialCycleStatus_(firstAvail, now);
          appendWorkspaceCycle_(wsSheet, buildWorkspaceRow_(task, firstCycleId, 1, firstAvail, firstDue, st));
          createdCycleIds.push(firstCycleId);
          index.byCycleId[firstCycleId] = { cycleId: firstCycleId, cycleNumber: 1, taskId: task.taskId };
          existingForTask.push(index.byCycleId[firstCycleId]);
        }
      }

      // 2) Ensure today's working-day cycle exists even if previous daily cycles remain unresolved
      const todayDue = parseIstDateTime(todayIst.dateStr, dueTime);
      const firstDueCheck = task.firstDueDate ? parseIstDateTime(task.firstDueDate, dueTime) : todayDue;
      if (isWorkingDay(todayDue, cfg) && todayDue.getTime() >= firstDueCheck.getTime()) {
        const todayCycleId = buildDeterministicCycleId_(task, existingForTask.length + 1, todayDue);
        if (!index.byCycleId[todayCycleId]) {
          let maxCycleNum = 0;
          for (let c = 0; c < existingForTask.length; c++) {
            if (existingForTask[c].cycleNumber > maxCycleNum) maxCycleNum = existingForTask[c].cycleNumber;
          }
          const nextNum = maxCycleNum + 1;
          const todayAvail = makeIstDate(todayIst.year, todayIst.month, todayIst.day, availTm.hour, availTm.minute, 0);
          const todayStatus = computeInitialCycleStatus_(todayAvail, now);
          appendWorkspaceCycle_(wsSheet, buildWorkspaceRow_(task, todayCycleId, nextNum, todayAvail, todayDue, todayStatus));
          createdCycleIds.push(todayCycleId);
          index.byCycleId[todayCycleId] = { cycleId: todayCycleId, cycleNumber: nextNum, taskId: task.taskId };
        }
      }
    } else {
      // EVERY_N_DAYS: generate cycle 1 only if task has no cycles yet
      if (existingForTask.length === 0) {
        const firstDateStr = task.firstDueDate || todayIst.dateStr;
        const firstDue = parseIstDateTime(firstDateStr, dueTime);
        const fp = getIstParts(firstDue);
        const firstAvail = makeIstDate(fp.year, fp.month, fp.day, availTm.hour, availTm.minute, 0);
        const cycleId = buildDeterministicCycleId_(task, 1, firstDue);
        if (!index.byCycleId[cycleId]) {
          const st = computeInitialCycleStatus_(firstAvail, now);
          appendWorkspaceCycle_(wsSheet, buildWorkspaceRow_(task, cycleId, 1, firstAvail, firstDue, st));
          createdCycleIds.push(cycleId);
          index.byCycleId[cycleId] = { cycleId: cycleId, cycleNumber: 1, taskId: task.taskId };
        }
      }
    }
  }

  return { createdCount: createdCycleIds.length, createdCycleIds: createdCycleIds };
}

/**
 * Previews the deterministic Cycle ID and due date for the next recurring cycle without mutating sheets.
 * @param {Object} task
 * @param {Object} completedCycle
 * @param {Date} completedAt
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @return {{cycleId:string,nextDueDate:string}}
 */
function previewNextCycle_(task, completedCycle, completedAt, optSs) {
  const ss = getSpreadsheet_(optSs);
  const cfg = getConfigurationMap(ss);
  const refDate = (task.recurrencePolicy === ALLO_CONSTANTS.POLICIES.FIXED_SCHEDULE)
    ? parseIstDateTime(completedCycle.dueAt)
    : completedAt;
  const nextDue = calculateNextDueDate(task, refDate, cfg);
  const nextParts = getIstParts(nextDue);
  const wsSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE);
  const index = getWorkspaceIndex_(wsSheet);
  const existingForTask = index.byTaskId[task.taskId] || [];
  let maxNum = completedCycle.cycleNumber || 1;
  for (let i = 0; i < existingForTask.length; i++) {
    if (existingForTask[i].cycleNumber > maxNum) maxNum = existingForTask[i].cycleNumber;
  }
  const nextCycleId = buildDeterministicCycleId_(task, maxNum + 1, nextDue);
  return { cycleId: nextCycleId, nextDueDate: nextParts.dateStr };
}

/**
 * Generates the next recurring cycle after a cycle is completed.
 * Idempotent: returns existing next cycle if already present.
 * @param {Object} task
 * @param {Object} completedCycle
 * @param {Date} completedAt
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @param {Date=} optNow
 * @return {{cycleId:string,nextDueDate:string,created:boolean}}
 */
function generateNextCycle(task, completedCycle, completedAt, optSs, optNow) {
  const ss = getSpreadsheet_(optSs);
  const now = optNow || AlloClock.now();
  const cfg = getConfigurationMap(ss);

  if (!task || task.activeStatus !== 'Active') {
    return { cycleId: '', nextDueDate: '', created: false };
  }

  const refDate = (task.recurrencePolicy === ALLO_CONSTANTS.POLICIES.FIXED_SCHEDULE)
    ? parseIstDateTime(completedCycle.dueAt)
    : completedAt;

  const nextDue = calculateNextDueDate(task, refDate, cfg);
  const nextParts = getIstParts(nextDue);
  const availTm = parseTimeParts_(cfg.TASK_AVAILABILITY_TIME || '09:00');
  const nextAvail = makeIstDate(nextParts.year, nextParts.month, nextParts.day, availTm.hour, availTm.minute, 0);

  const wsSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE);
  const index = getWorkspaceIndex_(wsSheet);
  const existingForTask = index.byTaskId[task.taskId] || [];

  let maxNum = completedCycle.cycleNumber || 1;
  for (let i = 0; i < existingForTask.length; i++) {
    if (existingForTask[i].cycleNumber > maxNum) maxNum = existingForTask[i].cycleNumber;
  }
  const nextCycleNum = maxNum + 1;
  const nextCycleId = buildDeterministicCycleId_(task, nextCycleNum, nextDue);

  if (index.byCycleId[nextCycleId]) {
    return {
      cycleId: nextCycleId,
      nextDueDate: nextParts.dateStr,
      created: false
    };
  }

  const status = computeInitialCycleStatus_(nextAvail, now);
  appendWorkspaceCycle_(wsSheet, buildWorkspaceRow_(task, nextCycleId, nextCycleNum, nextAvail, nextDue, status));

  return {
    cycleId: nextCycleId,
    nextDueDate: nextParts.dateStr,
    created: true
  };
}

/**
 * Activates 'Future' cycles whose Available From timestamp has arrived.
 * Never reopens 'Completed' cycles.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @param {Date=} optNow
 * @return {number} Count of newly activated cycles
 */
function activateAvailableCycles_(optSs, optNow) {
  const ss = getSpreadsheet_(optSs);
  const now = optNow || AlloClock.now();
  const wsSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE);
  const index = getWorkspaceIndex_(wsSheet);
  let activated = 0;

  for (let i = 0; i < index.rows.length; i++) {
    const cycle = index.rows[i];
    if (cycle.status !== ALLO_CONSTANTS.STATUS.FUTURE) continue;
    const availDate = parseIstDateTime(cycle.availableFrom);
    if (availDate && now.getTime() >= availDate.getTime()) {
      wsSheet.getRange(cycle.rowIndex, WS_COL.STATUS).setValue(ALLO_CONSTANTS.STATUS.PENDING);
      activated++;
    }
  }
  return activated;
}

/**
 * Appends a cycle row to Employee Workspace with consistent formatting and literal text protection.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} wsSheet
 * @param {Array<*>} rowValues
 */
function appendWorkspaceCycle_(wsSheet, rowValues) {
  const nextRow = Math.max(2, wsSheet.getLastRow() + 1);
  wsSheet.getRange(nextRow, 1, 1, WORKSPACE_HEADERS.length).setValues([rowValues]);
  writeLiteralCell_(wsSheet, nextRow, WS_COL.AVAILABLE_FROM, rowValues[WS_COL.AVAILABLE_FROM - 1]);
  writeLiteralCell_(wsSheet, nextRow, WS_COL.DUE_AT, rowValues[WS_COL.DUE_AT - 1]);
  const proofCell = wsSheet.getRange(nextRow, WS_COL.PROOF_INPUT);
  proofCell.setBackground(ALLO_CONSTANTS.COLORS.EDITABLE_BG);
  proofCell.setNumberFormat('@');
}
