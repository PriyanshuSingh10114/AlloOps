/**
 * @fileoverview Control Center dashboard synchronization, employee workload/performance
 * aggregation, and automation health diagnostics.
 * Project: AlloOps — Intelligent Recurring Task & Escalation System
 * Author: Priyanshu Singh (VIT Bhopal University)
 */

/**
 * Refreshes employee-wise workload & completion performance tables on Control Center
 * and updates Automation Health status.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @return {{employeeCount:number,healthy:boolean}}
 */
function refreshDashboard(optSs) {
  const ss = getSpreadsheet_(optSs);
  const ccSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.CONTROL_CENTER);
  const wsSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE);
  const histSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.COMPLETION_HISTORY);

  if (!ccSheet) return { employeeCount: 0, healthy: false };

  const wsIndex = getWorkspaceIndex_(wsSheet);
  const histRows = readSheetRows_(histSheet, HISTORY_HEADERS.length);
  const tasks = getAllTasks_(ss);

  const empStats = {};
  function ensureEmp_(name) {
    const key = String(name || '').trim();
    if (!key) return null;
    if (!empStats[key]) {
      empStats[key] = { name: key, pending: 0, overdue: 0, completed: 0, onTime: 0 };
    }
    return empStats[key];
  }

  for (let t = 0; t < tasks.length; t++) {
    if (tasks[t].activeStatus === 'Active') ensureEmp_(tasks[t].employeeName);
  }

  for (let i = 0; i < wsIndex.rows.length; i++) {
    const c = wsIndex.rows[i];
    const st = ensureEmp_(c.employee);
    if (!st) continue;
    if (c.status === ALLO_CONSTANTS.STATUS.PENDING) st.pending++;
    else if (c.status === ALLO_CONSTANTS.STATUS.OVERDUE || c.status === ALLO_CONSTANTS.STATUS.ESCALATED) st.overdue++;
  }

  for (let h = 0; h < histRows.length; h++) {
    const v = histRows[h].values;
    const emp = ensureEmp_(v[HIST_COL.EMPLOYEE - 1]);
    if (!emp) continue;
    emp.completed++;
    if (String(v[HIST_COL.ON_TIME_LATE - 1]).trim() === 'On-Time') {
      emp.onTime++;
    }
  }

  const empNames = Object.keys(empStats).sort();
  // Clear rows 12..16 cols A..D cleanly before rewriting
  ccSheet.getRange(12, 1, 5, 4).clearContent();

  const maxDisplay = Math.min(5, empNames.length);
  for (let idx = 0; idx < maxDisplay; idx++) {
    const e = empStats[empNames[idx]];
    const rowNum = 12 + idx;
    const pct = e.completed > 0 ? Math.round((e.onTime / e.completed) * 100) + '%' : 'N/A';
    ccSheet.getRange(rowNum, 1, 1, 4).setValues([[
      e.name,
      e.pending,
      e.overdue,
      e.completed + ' (' + pct + ')'
    ]]);
    ccSheet.getRange(rowNum, 2, 1, 3).setHorizontalAlignment('center');
  }

  const validation = validateConfiguration(ss);
  const healthLabel = validation.valid ? 'HEALTHY' : 'ATTENTION REQUIRED';
  setConfigurationValue('AUTOMATION_HEALTH', healthLabel, ss);

  return { employeeCount: empNames.length, healthy: validation.valid };
}

/**
 * Returns diagnostic health report covering configuration, triggers, last run, and MailApp quota.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @return {Object}
 */
function getAutomationHealth(optSs) {
  const ss = getSpreadsheet_(optSs);
  const validation = validateConfiguration(ss);
  const cfg = validation.config;

  let triggers = [];
  let triggerCount = 0;
  try {
    if (typeof ScriptApp !== 'undefined' && ScriptApp.getProjectTriggers) {
      const all = ScriptApp.getProjectTriggers();
      for (let i = 0; i < all.length; i++) {
        const fn = all[i].getHandlerFunction();
        if (fn === 'runAutomation' || fn === 'handleWorkspaceAndManagerEdit') {
          triggers.push(fn);
        }
      }
      triggerCount = triggers.length;
    }
  } catch (e) {
    triggers = [];
  }

  let remainingQuota = 'N/A';
  try {
    const mailer = AlloRuntime.mailerOverride || (typeof MailApp !== 'undefined' ? MailApp : null);
    if (mailer && mailer.getRemainingDailyQuota) {
      remainingQuota = mailer.getRemainingDailyQuota();
    }
  } catch (e) {
    remainingQuota = 'Unavailable';
  }

  return {
    healthy: validation.valid,
    operatingMode: cfg.OPERATING_MODE,
    liveEmailsEnabled: String(cfg.ENABLE_LIVE_EMAILS).toUpperCase() === 'TRUE',
    lastRun: cfg.LAST_SUCCESSFUL_RUN || 'Never',
    installedTriggers: triggers,
    triggerCount: triggerCount,
    remainingEmailQuota: remainingQuota,
    errors: validation.errors,
    warnings: validation.warnings,
    version: cfg.APPLICATION_VERSION || ALLO_CONSTANTS.APP_VERSION
  };
}
