/**
 * @fileoverview Main entry points, custom Google Sheets menu, installable trigger management,
 * and core automation orchestrator.
 * Project: AlloOps — Intelligent Recurring Task & Escalation System
 * Author: Priyanshu Singh (VIT Bhopal University)
 */

/**
 * Adds the AlloOps Control Center operational menu whenever the spreadsheet is opened.
 */
function onOpen() {
  try {
    const ui = SpreadsheetApp.getUi();
    ui.createMenu('AlloOps Control Center')
      .addItem('Initialize System', 'menuSetupAlloOps')
      .addItem('Load Demo Data', 'menuSeedDemoData')
      .addSeparator()
      .addItem('Generate Task Cycles', 'menuGenerateCycles')
      .addItem('Refresh Employee Workspace', 'menuRefreshWorkspace')
      .addItem('Refresh Manager Dashboard', 'menuRefreshManagerDashboard')
      .addItem('Run Escalation Engine', 'menuRunAutomation')
      .addItem('Retry Failed Notifications', 'menuRetryFailedNotifications')
      .addSeparator()
      .addItem('Run All Tests', 'menuRunAllTests')
      .addItem('Run Safe Demo', 'menuRunSafeDemo')
      .addSeparator()
      .addItem('Install Automation Triggers', 'menuInstallTriggers')
      .addItem('View System Status', 'menuViewHealth')
      .addItem('Send Authorized Test Email', 'menuSendSmokeTest')
      .addSeparator()
      .addItem('Reset Demo Data', 'menuResetDemoData')
      .addToUi();
  } catch (e) {
    // Non-UI execution context
  }
}

/**
 * Main time-driven and manual automation orchestrator protected by LockService.
 * Safe across repeated executions.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @param {Date=} optNow
 * @return {Object} Summary of automation cycle actions
 */
function runAutomation(optSs, optNow) {
  return withScriptLock(function () {
    const ss = getSpreadsheet_(optSs);
    const now = optNow || AlloClock.now();
    return runAutomationInternal_(ss, now);
  });
}

/**
 * Internal lock-free automation pipeline invoked inside withScriptLock.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 * @param {Date} now
 * @return {Object}
 */
function runAutomationInternal_(ss, now) {
  const required = [
    ALLO_CONSTANTS.SHEETS.TASK_MASTER,
    ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE,
    ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD,
    ALLO_CONSTANTS.SHEETS.COMPLETION_HISTORY,
    ALLO_CONSTANTS.SHEETS.ESCALATION_LOG,
    ALLO_CONSTANTS.SHEETS.CONFIGURATION
  ];
  for (let i = 0; i < required.length; i++) {
    if (!ss || !ss.getSheetByName(required[i])) {
      return {
        ok: false,
        executedAt: formatIstDateTimeSec(now),
        error: 'Missing required sheet: ' + required[i] + '. Run setupAlloOps() first.',
        cyclesCreated: 0,
        cyclesActivated: 0,
        newlyOverdue: 0,
        totalOverdue: 0,
        managerAlerts: { sentCount: 0, simulatedCount: 0, skippedDuplicate: 0, failedCount: 0 },
        leadershipEscalations: { escalatedCount: 0, simulatedCount: 0, skippedDuplicate: 0, suppressedCount: 0, failedCount: 0 },
        resolvedCount: 0
      };
    }
  }

  const initialRes = generateInitialCycles(ss, now);
  const activatedCount = activateAvailableCycles_(ss, now);
  const overdueRes = detectOverdueTasks(ss, now);
  const alertRes = sendManagerAlerts(ss, now);
  const escRes = processLeadershipEscalations(ss, now);
  const resolvedCount = resolveEscalations(ss, now);

  setConfigurationValue('LAST_SUCCESSFUL_RUN', formatIstDateTimeSec(now) + ' IST', ss);
  refreshDashboard(ss);

  return {
    ok: true,
    executedAt: formatIstDateTimeSec(now),
    cyclesCreated: initialRes.createdCount,
    cyclesActivated: activatedCount,
    newlyOverdue: overdueRes.newlyOverdueCount,
    totalOverdue: overdueRes.overdueCycles.length,
    managerAlerts: alertRes,
    leadershipEscalations: escRes,
    resolvedCount: resolvedCount
  };
}

/**
 * Installs AlloOps automation triggers idempotently (no duplicate triggers ever installed).
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @return {{installed:Array<string>,alreadyPresent:Array<string>,totalManaged:number}}
 */
function installAutomationTriggers(optSs) {
  const ss = getSpreadsheet_(optSs);
  const cfg = getConfigurationMap(ss);
  const rawMin = parseInt(cfg.AUTOMATION_INTERVAL_MINUTES, 10) || 5;
  const allowedIntervals = [1, 5, 10, 15, 30];
  const intervalMin = allowedIntervals.indexOf(rawMin) !== -1 ? rawMin : 5;

  const existing = ScriptApp.getProjectTriggers();
  const seenHandlers = {};
  const alreadyPresent = [];
  const installed = [];

  for (let i = 0; i < existing.length; i++) {
    const fn = existing[i].getHandlerFunction();
    if (fn === 'runAutomation' || fn === 'handleWorkspaceAndManagerEdit') {
      if (seenHandlers[fn]) {
        // Remove any accidental duplicate
        ScriptApp.deleteTrigger(existing[i]);
      } else {
        seenHandlers[fn] = true;
        alreadyPresent.push(fn);
      }
    }
  }

  if (!seenHandlers['runAutomation']) {
    ScriptApp.newTrigger('runAutomation')
      .timeBased()
      .everyMinutes(intervalMin)
      .create();
    installed.push('runAutomation');
  }

  if (!seenHandlers['handleWorkspaceAndManagerEdit']) {
    ScriptApp.newTrigger('handleWorkspaceAndManagerEdit')
      .forSpreadsheet(ss)
      .onEdit()
      .create();
    installed.push('handleWorkspaceAndManagerEdit');
  }

  return {
    installed: installed,
    alreadyPresent: alreadyPresent,
    totalManaged: installed.length + alreadyPresent.length
  };
}

/**
 * Removes all AlloOps-managed triggers cleanly.
 * @return {number} Count of removed triggers
 */
function removeAutomationTriggers() {
  const existing = ScriptApp.getProjectTriggers();
  let removed = 0;
  for (let i = 0; i < existing.length; i++) {
    const fn = existing[i].getHandlerFunction();
    if (fn === 'runAutomation' || fn === 'handleWorkspaceAndManagerEdit') {
      ScriptApp.deleteTrigger(existing[i]);
      removed++;
    }
  }
  return removed;
}

/**
 * Refreshes Employee Workspace by generating due initial/daily cycles and activating
 * any Future cycles whose 09:00 IST availability window has arrived.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @param {Date=} optNow
 * @return {{createdCount:number,activatedCount:number}}
 */
function refreshEmployeeWorkspace(optSs, optNow) {
  return withScriptLock(function () {
    const ss = getSpreadsheet_(optSs);
    const now = optNow || AlloClock.now();
    const initRes = generateInitialCycles(ss, now);
    const activatedCount = activateAvailableCycles_(ss, now);
    refreshDashboard(ss);
    return { createdCount: initRes.createdCount, activatedCount: activatedCount };
  });
}

/**
 * Refreshes Manager Dashboard overdue state and Control Center KPI summary without
 * sending email notifications.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @param {Date=} optNow
 * @return {{overdueCount:number,healthy:boolean}}
 */
function refreshManagerDashboard(optSs, optNow) {
  return withScriptLock(function () {
    const ss = getSpreadsheet_(optSs);
    const now = optNow || AlloClock.now();
    const overdueRes = detectOverdueTasks(ss, now);
    const dashRes = refreshDashboard(ss);
    return { overdueCount: overdueRes.overdueCycles.length, healthy: dashRes.healthy };
  });
}

/**
 * Executes a non-destructive safe demonstration in DEMO mode (guarantees zero external emails).
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @param {Date=} optNow
 * @return {Object}
 */
function runSafeDemo(optSs, optNow) {
  return withScriptLock(function () {
    const ss = getSpreadsheet_(optSs);
    const now = optNow || AlloClock.now();
    setConfigurationValue('OPERATING_MODE', ALLO_CONSTANTS.MODES.DEMO, ss);
    setConfigurationValue('ENABLE_LIVE_EMAILS', 'FALSE', ss);
    const seedRes = seedDemoData(ss, now);
    const autoRes = runAutomationInternal_(ss, now);
    return { mode: 'DEMO', seeded: seedRes, automation: autoRes };
  });
}

// ============================================================================
// UI MENU WRAPPERS
// ============================================================================

function menuSetupAlloOps() {
  const res = setupAlloOps();
  showUiToast_('AlloOps Initialized. Created: ' + res.sheetsCreated.length + ', Verified: ' + res.sheetsVerified.length);
}

function menuSeedDemoData() {
  const res = seedDemoData();
  showUiToast_('Demo Data Loaded. Tasks seeded: ' + res.tasksSeeded + ', Cycles created: ' + res.cyclesCreated);
}

function menuGenerateCycles() {
  const res = withScriptLock(function () { return generateInitialCycles(); });
  showUiToast_('Cycle generation complete. New cycles created: ' + res.createdCount);
}

function menuRefreshWorkspace() {
  const res = refreshEmployeeWorkspace();
  showUiToast_('Employee Workspace refreshed. Created: ' + res.createdCount + ', Activated: ' + res.activatedCount);
}

function menuRefreshManagerDashboard() {
  const res = refreshManagerDashboard();
  showUiToast_('Manager Dashboard & Control Center refreshed. Overdue cycles: ' + res.overdueCount);
}

function menuRunAutomation() {
  const res = runAutomation();
  showUiToast_('Escalation engine completed at ' + res.executedAt + ' IST. Overdue: ' + res.totalOverdue);
}

function menuRetryFailedNotifications() {
  const res = retryFailedNotifications();
  showUiToast_('Retry complete. Retried: ' + res.retriedCount + ', Sent: ' + res.sentCount + ', Still Failed: ' + res.stillFailedCount + (res.skippedDemoCount ? ' (Skipped in DEMO: ' + res.skippedDemoCount + ')' : ''));
}

function menuRunAllTests() {
  const res = runAllTests();
  showUiToast_('Tests Complete: ' + res.passed + '/' + res.total + ' PASSED. See "Test Lab" sheet.');
}

function menuRunSafeDemo() {
  const res = runSafeDemo();
  showUiToast_('Safe DEMO run complete. Overdue tracked: ' + res.automation.totalOverdue + ' (0 external emails sent).');
}

function menuRefreshDashboard() {
  refreshDashboard();
  showUiToast_('Control Center Dashboard refreshed.');
}

function menuInstallTriggers() {
  const res = installAutomationTriggers();
  showUiToast_('Triggers active (' + res.totalManaged + '). Newly installed: ' + (res.installed.join(', ') || 'None'));
}

function menuViewHealth() {
  const h = getAutomationHealth();
  const msg = [
    'Health: ' + (h.healthy ? 'HEALTHY' : 'ATTENTION REQUIRED'),
    'Operating Mode: ' + h.operatingMode + ' (Live Emails: ' + h.liveEmailsEnabled + ')',
    'Last Successful Run: ' + h.lastRun,
    'Installed Triggers (' + h.triggerCount + '): ' + (h.installedTriggers.join(', ') || 'None'),
    'Remaining MailApp Quota: ' + h.remainingEmailQuota,
    h.errors.length ? ('Errors: ' + h.errors.join('; ')) : 'Errors: None',
    h.warnings.length ? ('Warnings: ' + h.warnings.join('; ')) : 'Warnings: None'
  ].join('\n');
  try {
    SpreadsheetApp.getUi().alert('AlloOps Automation Health', msg, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (e) {
    Logger.log(msg);
  }
}

function menuSendSmokeTest() {
  const res = runLiveEmailSmokeTest();
  try {
    SpreadsheetApp.getUi().alert('AlloOps Smoke Test', res.message, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (e) {
    Logger.log(res.message);
  }
}

function menuResetDemoData() {
  const ok = resetDemoData();
  if (ok) showUiToast_('Demo data reset and reloaded.');
}

/**
 * Displays a non-blocking toast message when UI is available.
 * @param {string} message
 */
function showUiToast_(message) {
  try {
    SpreadsheetApp.getActiveSpreadsheet().toast(message, ALLO_CONSTANTS.APP_NAME, 5);
  } catch (e) {
    // Ignore in headless contexts
  }
}
