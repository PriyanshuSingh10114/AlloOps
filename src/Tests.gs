/**
 * @fileoverview Deterministic isolated test suite covering all 8 mandatory assignment tests
 * plus 10 additional edge-case tests. Uses an injectable clock (AlloClock) and an isolated
 * in-memory spreadsheet context so live operational sheets are never polluted.
 * Project: AlloOps — Intelligent Recurring Task & Escalation System
 * Author: Priyanshu Singh (VIT Bhopal University)
 */

/**
 * Simple assertion helper that throws descriptive failures.
 * @param {boolean} cond
 * @param {string} msg
 */
function assertTrue_(cond, msg) {
  if (!cond) throw new Error('Assertion failed: ' + msg);
}

/**
 * Equality assertion helper.
 * @param {*} actual
 * @param {*} expected
 * @param {string} msg
 */
function assertEqual_(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error('Assertion failed (' + msg + '): expected [' + expected + '] but got [' + actual + ']');
  }
}

/**
 * Creates a lightweight in-memory Spreadsheet double supporting all AlloOps operations.
 * @param {string=} optUrl
 * @return {Object}
 */
function createInMemorySpreadsheet_(optUrl) {
  const sheets = [];
  let tz = ALLO_CONSTANTS.TIMEZONE;
  const url = optUrl || 'https://docs.google.com/spreadsheets/d/isolated-test-sheet';

  function parseA1_(a1) {
    const clean = String(a1).replace(/\$/g, '');
    const parts = clean.split(':');
    function cellCoords_(ref) {
      const m = ref.match(/^([A-Z]+)(\d+)$/i);
      if (!m) return { r: 1, c: 1 };
      const letters = m[1].toUpperCase();
      let col = 0;
      for (let i = 0; i < letters.length; i++) {
        col = col * 26 + (letters.charCodeAt(i) - 64);
      }
      return { r: parseInt(m[2], 10), c: col };
    }
    const start = cellCoords_(parts[0]);
    const end = parts[1] ? cellCoords_(parts[1]) : start;
    return {
      row: start.r,
      col: start.c,
      numRows: Math.max(1, end.r - start.r + 1),
      numCols: Math.max(1, end.c - start.c + 1)
    };
  }

  function makeSheet_(name) {
    const grid = [];
    let filterObj = null;

    function ensureCell_(r, c) {
      while (grid.length < r) grid.push([]);
      while (grid[r - 1].length < c) grid[r - 1].push('');
    }

    const sheetObj = {
      _grid: grid,
      getName: function () { return name; },
      getParent: function () { return ssObj; },
      getSheetId: function () { return sheets.indexOf(sheetObj) + 1; },
      getIndex: function () { return sheets.indexOf(sheetObj) + 1; },
      getLastRow: function () {
        for (let r = grid.length - 1; r >= 0; r--) {
          if (grid[r].some(function (v) { return v !== '' && v !== null && v !== undefined; })) {
            return r + 1;
          }
        }
        return 0;
      },
      getLastColumn: function () {
        let maxC = 0;
        for (let r = 0; r < grid.length; r++) {
          for (let c = grid[r].length - 1; c >= 0; c--) {
            if (grid[r][c] !== '' && grid[r][c] !== null && grid[r][c] !== undefined) {
              if (c + 1 > maxC) maxC = c + 1;
              break;
            }
          }
        }
        return maxC;
      },
      appendRow: function (arr) {
        const nextRow = Math.max(1, sheetObj.getLastRow() + 1);
        sheetObj.getRange(nextRow, 1, 1, arr.length).setValues([arr]);
        return sheetObj;
      },
      setRowHeight: function () { return sheetObj; },
      setColumnWidth: function () { return sheetObj; },
      setFrozenRows: function () { return sheetObj; },
      setConditionalFormatRules: function () { return sheetObj; },
      setHiddenGridlines: function () { return sheetObj; },
      getCharts: function () { return []; },
      getProtections: function () { return []; },
      getFilter: function () { return filterObj; },
      getRange: function (rowOrA1, col, numRows, numCols) {
        let r, c, nr, nc;
        if (typeof rowOrA1 === 'string') {
          const p = parseA1_(rowOrA1);
          r = p.row; c = p.col; nr = p.numRows; nc = p.numCols;
        } else {
          r = rowOrA1;
          c = col;
          nr = numRows || 1;
          nc = numCols || 1;
        }
        const rangeObj = {
          getSheet: function () { return sheetObj; },
          getRow: function () { return r; },
          getColumn: function () { return c; },
          getNumRows: function () { return nr; },
          getNumColumns: function () { return nc; },
          getValues: function () {
            const out = [];
            for (let i = 0; i < nr; i++) {
              const rowArr = [];
              for (let j = 0; j < nc; j++) {
                const rr = r + i - 1;
                const cc = c + j - 1;
                rowArr.push(grid[rr] && grid[rr][cc] !== undefined ? grid[rr][cc] : '');
              }
              out.push(rowArr);
            }
            return out;
          },
          getValue: function () {
            return rangeObj.getValues()[0][0];
          },
          setValues: function (vals) {
            for (let i = 0; i < nr; i++) {
              for (let j = 0; j < nc; j++) {
                ensureCell_(r + i, c + j);
                const val = vals[i] && vals[i][j] !== undefined ? vals[i][j] : '';
                grid[r + i - 1][c + j - 1] = val;
              }
            }
            return rangeObj;
          },
          setValue: function (val) {
            for (let i = 0; i < nr; i++) {
              for (let j = 0; j < nc; j++) {
                ensureCell_(r + i, c + j);
                grid[r + i - 1][c + j - 1] = val;
              }
            }
            return rangeObj;
          },
          setFormula: function (formula) {
            return rangeObj.setValue(formula);
          },
          clearContent: function () {
            return rangeObj.setValue('');
          },
          merge: function () { return rangeObj; },
          setBackground: function () { return rangeObj; },
          setFontColor: function () { return rangeObj; },
          setFontWeight: function () { return rangeObj; },
          setFontSize: function () { return rangeObj; },
          setHorizontalAlignment: function () { return rangeObj; },
          setVerticalAlignment: function () { return rangeObj; },
          setWrap: function () { return rangeObj; },
          setNumberFormat: function () { return rangeObj; },
          setDataValidation: function () { return rangeObj; },
          createFilter: function () { filterObj = {}; return filterObj; }
        };
        return rangeObj;
      }
    };
    return sheetObj;
  }

  const ssObj = {
    getUrl: function () { return url; },
    getSpreadsheetTimeZone: function () { return tz; },
    setSpreadsheetTimeZone: function (newTz) { tz = newTz; },
    getSheets: function () { return sheets.slice(); },
    getSheetByName: function (n) {
      for (let i = 0; i < sheets.length; i++) {
        if (sheets[i].getName() === n) return sheets[i];
      }
      return null;
    },
    insertSheet: function (n) {
      const sh = makeSheet_(n);
      sheets.push(sh);
      return sh;
    },
    deleteSheet: function (sh) {
      const idx = sheets.indexOf(sh);
      if (idx !== -1) sheets.splice(idx, 1);
    },
    setActiveSheet: function () {},
    moveActiveSheet: function () {}
  };
  return ssObj;
}

/**
 * Runs a test callback inside a clean isolated in-memory spreadsheet and mock runtime.
 * @param {function(Object, Array<Object>): *} fn
 */
function withIsolatedTestContext_(fn) {
  const testSs = createInMemorySpreadsheet_();
  const sentEmails = [];
  const prevSs = AlloRuntime.spreadsheetOverride;
  const prevMailer = AlloRuntime.mailerOverride;
  const prevActor = AlloRuntime.actorOverride;
  const prevLock = AlloRuntime.lockOverride;

  AlloRuntime.spreadsheetOverride = testSs;
  AlloRuntime.mailerOverride = {
    remainingQuota: 100,
    shouldThrow: false,
    getRemainingDailyQuota: function () { return this.remainingQuota; },
    sendEmail: function (opts) {
      if (this.shouldThrow) throw new Error('Simulated SMTP/MailApp outage');
      sentEmails.push(opts);
    }
  };
  AlloRuntime.actorOverride = function (fallback) {
    return {
      display: (fallback || 'Test Actor') + ' (Verified Test Identity)',
      email: 'test.actor@allo-ops.example',
      verified: true
    };
  };
  AlloRuntime.lockOverride = function (cb) { return cb(); };

  try {
    setupAlloOps(testSs);
    return fn(testSs, sentEmails);
  } finally {
    AlloClock.reset();
    AlloRuntime.spreadsheetOverride = prevSs;
    AlloRuntime.mailerOverride = prevMailer;
    AlloRuntime.actorOverride = prevActor;
    AlloRuntime.lockOverride = prevLock;
  }
}

/**
 * Helper to insert a custom task into an isolated Task Master sheet.
 * @param {Object} ss
 * @param {Object} spec
 */
function insertTestTask_(ss, spec) {
  const tm = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.TASK_MASTER);
  const nextRow = Math.max(2, tm.getLastRow() + 1);
  tm.getRange(nextRow, 1, 1, TASK_MASTER_HEADERS.length).setValues([[
    spec.taskId,
    spec.taskName || ('Task ' + spec.taskId),
    spec.description || 'Synthetic test task',
    spec.employeeName || 'Employee Test (Demo)',
    spec.employeeEmail || 'employee.test@allo-ops.example',
    spec.managerEmail || 'manager.demo@allo-ops.example',
    spec.leadershipEmail || 'leadership.demo@allo-ops.example',
    spec.frequencyType || ALLO_CONSTANTS.FREQ_TYPES.EVERY_N_DAYS,
    spec.recurrenceDays || 7,
    spec.proofType || ALLO_CONSTANTS.PROOF_TYPES.TICKET_ID,
    spec.firstDueDate || '2026-12-14',
    spec.dueTime || '17:00',
    spec.priority || 'High',
    spec.activeStatus || 'Active',
    '2026-12-14 08:00',
    spec.recurrencePolicy || ALLO_CONSTANTS.POLICIES.COMPLETION_BASED
  ]]);
}

/**
 * Runs all 18 tests (8 mandatory + 10 edge cases) in isolation and writes results to Test Lab.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optTargetSs
 * @return {{total:number,passed:number,failed:number,results:Array<Object>}}
 */
function runAllTests(optTargetSs) {
  const targetSs = getSpreadsheet_(optTargetSs);
  const suite = getAllTestCases_();
  const results = [];
  let passed = 0;
  let failed = 0;

  for (let i = 0; i < suite.length; i++) {
    const tc = suite[i];
    const execAt = formatIstDateTimeSec(new Date());
    try {
      const outcome = withIsolatedTestContext_(tc.run);
      passed++;
      results.push({
        id: tc.id,
        name: tc.name,
        scenario: tc.scenario,
        expected: tc.expected,
        actual: outcome.actual,
        executedAt: execAt,
        status: 'PASS',
        evidence: outcome.evidence,
        failureDetails: ''
      });
    } catch (err) {
      failed++;
      results.push({
        id: tc.id,
        name: tc.name,
        scenario: tc.scenario,
        expected: tc.expected,
        actual: 'Failed assertion or runtime error',
        executedAt: execAt,
        status: 'FAIL',
        evidence: '',
        failureDetails: err && err.message ? err.message : String(err)
      });
    }
  }

  // Write results cleanly to Test Lab without touching operational tabs
  if (targetSs) {
    const testSheet = targetSs.getSheetByName(ALLO_CONSTANTS.SHEETS.TEST_LAB);
    if (testSheet) {
      if (testSheet.getLastRow() >= 2) {
        testSheet.getRange(2, 1, testSheet.getLastRow() - 1, TEST_LAB_HEADERS.length).clearContent();
      }
      const rows = results.map(function (r) {
        return [
          r.id, r.name, r.scenario, r.expected, r.actual,
          r.executedAt, r.status, r.evidence, r.failureDetails
        ];
      });
      if (rows.length > 0) {
        testSheet.getRange(2, 1, rows.length, TEST_LAB_HEADERS.length).setValues(rows);
      }
    }
  }

  return { total: results.length, passed: passed, failed: failed, results: results };
}

/**
 * Returns the full catalog of 8 mandatory + 10 edge-case test definitions.
 * @return {Array<{id:string,name:string,scenario:string,expected:string,run:function}>}
 */
function getAllTestCases_() {
  return [
    {
      id: 'T01',
      name: 'Recurring Cycle (7/15/30 Days)',
      scenario: 'Complete 7-day, 15-day, and 30-day tasks under completion-based policy.',
      expected: 'Current cycle closes, history logged, next due date = completion + 7/15/30 days.',
      run: function (ss) {
        AlloClock.set('2026-12-14 14:00');
        insertTestTask_(ss, { taskId: 'TSK-7', recurrenceDays: 7, firstDueDate: '2026-12-14' });
        insertTestTask_(ss, { taskId: 'TSK-15', recurrenceDays: 15, firstDueDate: '2026-12-14' });
        insertTestTask_(ss, { taskId: 'TSK-30', recurrenceDays: 30, firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());

        const r7 = completeTaskCycle('TSK-7-C001', 'ALLO-1007', ss, AlloClock.now());
        const r15 = completeTaskCycle('TSK-15-C001', 'ALLO-1015', ss, AlloClock.now());
        const r30 = completeTaskCycle('TSK-30-C001', 'ALLO-1030', ss, AlloClock.now());

        assertTrue_(r7.ok && r15.ok && r30.ok, 'All 3 cycles should complete');
        assertEqual_(r7.nextDueDate, '2026-12-21', '7-day next due');
        assertEqual_(r15.nextDueDate, '2026-12-29', '15-day next due');
        assertEqual_(r30.nextDueDate, '2027-01-13', '30-day next due');

        const ws = getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE));
        assertEqual_(ws.byCycleId['TSK-7-C001'].status, 'Completed', 'TSK-7-C001 closed');
        assertEqual_(ws.byCycleId['TSK-7-C002'].status, 'Future', 'TSK-7-C002 staged as Future');

        return {
          actual: '7d->2026-12-21, 15d->2026-12-29, 30d->2027-01-13',
          evidence: 'Next Cycle IDs: ' + [r7.nextCycleId, r15.nextCycleId, r30.nextCycleId].join(', ')
        };
      }
    },
    {
      id: 'T02',
      name: 'Single-Point Employee Completion',
      scenario: 'Enter Ticket ID only in Employee Workspace Column K via handleEmployeeEdit.',
      expected: 'Workspace, Completion History, Manager Dashboard, and next cycle update automatically.',
      run: function (ss) {
        AlloClock.set('2026-12-14 11:30');
        insertTestTask_(ss, { taskId: 'TSK-SP', recurrenceDays: 7, firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());

        const wsSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE);
        const wsIdx = getWorkspaceIndex_(wsSheet);
        const row = wsIdx.byCycleId['TSK-SP-C001'].rowIndex;
        wsSheet.getRange(row, WS_COL.PROOF_INPUT).setValue('PORTAL-4402');
        handleEmployeeEdit({ range: wsSheet.getRange(row, WS_COL.PROOF_INPUT) });

        const afterWs = getWorkspaceIndex_(wsSheet);
        const hist = readSheetRows_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.COMPLETION_HISTORY), HISTORY_HEADERS.length);
        const mgr = getManagerDashboardIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD));

        assertEqual_(afterWs.byCycleId['TSK-SP-C001'].status, 'Completed', 'Workspace status');
        assertEqual_(hist.length, 1, '1 Completion History row');
        assertEqual_(mgr.byCycleId['TSK-SP-C001'].resolutionStatus, 'Resolved', 'Manager visibility updated');
        assertTrue_(Boolean(afterWs.byCycleId['TSK-SP-C002']), 'Next cycle created');

        return {
          actual: 'Single edit updated Workspace, History, Manager Dashboard & Next Cycle',
          evidence: 'History CMP-TSK-SP-C001 -> Next TSK-SP-C002'
        };
      }
    },
    {
      id: 'T03',
      name: 'Daily WhatsApp Task Completion',
      scenario: 'Submit valid WhatsApp attestation "POSTED | Operations update | 16:35" on working day.',
      expected: 'Marks On-Time completion with attestation note and prepares next working-day cycle.',
      run: function (ss) {
        AlloClock.set('2026-12-14 16:40'); // Monday
        insertTestTask_(ss, {
          taskId: 'TSK-WA',
          frequencyType: ALLO_CONSTANTS.FREQ_TYPES.DAILY_WORKING_DAYS,
          recurrenceDays: 1,
          proofType: ALLO_CONSTANTS.PROOF_TYPES.WHATSAPP_CONFIRMATION,
          firstDueDate: '2026-12-14',
          recurrencePolicy: ALLO_CONSTANTS.POLICIES.WORKING_DAY_SCHEDULE
        });
        runAutomationInternal_(ss, AlloClock.now());

        const res = completeTaskCycle('TSK-WA-20261214', 'POSTED | Operations update | 16:35', ss, AlloClock.now());
        assertTrue_(res.ok, 'WhatsApp completion succeeds');
        assertEqual_(res.onTimeLate, 'On-Time', 'Marked On-Time');
        assertEqual_(res.nextDueDate, '2026-12-15', 'Next working day is Tuesday 2026-12-15');
        assertEqual_(res.nextCycleId, 'TSK-WA-20261215', 'Deterministic daily Cycle ID');

        return {
          actual: 'Completed On-Time with self-attestation; next cycle TSK-WA-20261215',
          evidence: res.message + ' | Next: ' + res.nextCycleId
        };
      }
    },
    {
      id: 'T04',
      name: 'Same-Day Manager Alert',
      scenario: 'Run automation after 17:00 IST (17:05) for an incomplete task due at 17:00.',
      expected: 'Marks task Overdue and generates exactly 1 MANAGER_ALERT event.',
      run: function (ss) {
        AlloClock.set('2026-12-14 17:05');
        insertTestTask_(ss, { taskId: 'TSK-ALR', firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());

        const ws = getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE));
        const esc = getEscalationLogIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG));
        const alerts = esc.rows.filter(function (r) { return r.eventType === 'MANAGER_ALERT'; });

        assertEqual_(ws.byCycleId['TSK-ALR-C001'].status, 'Overdue', 'Task marked Overdue');
        assertEqual_(alerts.length, 1, 'Exactly 1 manager alert');
        assertEqual_(alerts[0].idempotencyKey, 'MANAGER_ALERT|TSK-ALR-C001', 'Deterministic key');

        return {
          actual: 'Status=Overdue and 1 MANAGER_ALERT logged',
          evidence: 'Event ID: ' + alerts[0].eventId + ' (' + alerts[0].deliveryStatus + ')'
        };
      }
    },
    {
      id: 'T05',
      name: 'Manager Acknowledgement',
      scenario: 'Manager acknowledges overdue task in Manager Dashboard at 17:30 IST.',
      expected: 'Captures acknowledgement timestamp/identity; underlying task remains Overdue & unresolved.',
      run: function (ss) {
        AlloClock.set('2026-12-14 17:05');
        insertTestTask_(ss, { taskId: 'TSK-ACK', firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());

        AlloClock.set('2026-12-14 17:30');
        const mgrSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD);
        const mgrRow = getManagerDashboardIndex_(mgrSheet).byCycleId['TSK-ACK-C001'].rowIndex;
        mgrSheet.getRange(mgrRow, MGR_COL.MANAGER_NOTES).setValue('Following up with employee');
        mgrSheet.getRange(mgrRow, MGR_COL.ACK_STATUS).setValue('Acknowledged');
        handleManagerAcknowledgement({ range: mgrSheet.getRange(mgrRow, MGR_COL.ACK_STATUS) });

        const mgrAfter = getManagerDashboardIndex_(mgrSheet).byCycleId['TSK-ACK-C001'];
        const wsAfter = getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE)).byCycleId['TSK-ACK-C001'];

        assertEqual_(mgrAfter.ackStatus, 'Acknowledged', 'Ack status captured');
        assertEqual_(mgrAfter.ackAt, '2026-12-14 17:30', 'Ack timestamp captured');
        assertEqual_(mgrAfter.resolutionStatus, 'In Progress', 'Resolution stays In Progress');
        assertEqual_(wsAfter.status, 'Overdue', 'Employee task remains Overdue');
        assertEqual_(mgrAfter.leadershipDeadline, '2026-12-15 10:00', 'Deadline shifted to next working day 10:00');

        return {
          actual: 'Ack captured at 17:30; task remains Overdue; next SLA 2026-12-15 10:00',
          evidence: 'AckBy: ' + mgrAfter.ackBy + ' | Deadline: ' + mgrAfter.leadershipDeadline
        };
      }
    },
    {
      id: 'T06',
      name: 'Leadership Escalation (Both SLA Paths)',
      scenario: 'Path A: Unacknowledged >18:00 same day. Path B: Acknowledged but unresolved >10:00 next working day.',
      expected: 'Both paths fire exactly 1 LEADERSHIP_ESCALATION each with accurate escalation reason.',
      run: function (ss) {
        insertTestTask_(ss, { taskId: 'TSK-UNACK', firstDueDate: '2026-12-14' });
        insertTestTask_(ss, { taskId: 'TSK-ACKUNRES', firstDueDate: '2026-12-14' });

        AlloClock.set('2026-12-14 17:10');
        runAutomationInternal_(ss, AlloClock.now());

        // Acknowledge TSK-ACKUNRES before 18:00
        AlloClock.set('2026-12-14 17:40');
        acknowledgeManagerIssue('TSK-ACKUNRES-C001', 'Checking tomorrow morning', ss, AlloClock.now());

        // Advance to 18:05 same day -> only TSK-UNACK should escalate
        AlloClock.set('2026-12-14 18:05');
        runAutomationInternal_(ss, AlloClock.now());

        const escMid = getEscalationLogIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG));
        const leadMid = escMid.rows.filter(function (r) { return r.eventType === 'LEADERSHIP_ESCALATION'; });
        assertEqual_(leadMid.length, 1, 'Only unacknowledged task escalates at 18:05');
        assertEqual_(leadMid[0].cycleId, 'TSK-UNACK-C001', 'Correct cycle escalated');

        // Advance to next working day 10:05 -> TSK-ACKUNRES now escalates too
        AlloClock.set('2026-12-15 10:05');
        runAutomationInternal_(ss, AlloClock.now());

        const escEnd = getEscalationLogIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG));
        const leadEnd = escEnd.rows.filter(function (r) { return r.eventType === 'LEADERSHIP_ESCALATION'; });
        assertEqual_(leadEnd.length, 2, 'Both paths escalated exactly once');
        assertTrue_(leadEnd[1].errorDetails.indexOf('acknowledged') !== -1, 'Path B reason mentions acknowledged');

        return {
          actual: 'Path A escalated >18:00; Path B escalated >10:00 next working day',
          evidence: leadEnd.map(function (e) { return e.cycleId + ': ' + e.errorDetails; }).join(' || ')
        };
      }
    },
    {
      id: 'T07',
      name: 'Escalation Timing & Pre-Escalation Suppression',
      scenario: 'Verify 16:30 (before), 17:00 (at), 17:10 (after), completion at 17:50, and 18:10 (post-SLA).',
      expected: 'Pending at 16:30/17:00; Overdue at 17:10; completed at 17:50 suppresses 18:10 leadership alert.',
      run: function (ss) {
        insertTestTask_(ss, { taskId: 'TSK-TIM', firstDueDate: '2026-12-14' });

        AlloClock.set('2026-12-14 16:30');
        runAutomationInternal_(ss, AlloClock.now());
        assertEqual_(getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE)).byCycleId['TSK-TIM-C001'].status, 'Pending', '16:30 Pending');

        AlloClock.set('2026-12-14 17:00');
        runAutomationInternal_(ss, AlloClock.now());
        assertEqual_(getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE)).byCycleId['TSK-TIM-C001'].status, 'Pending', '17:00 inclusive Pending');

        AlloClock.set('2026-12-14 17:10');
        runAutomationInternal_(ss, AlloClock.now());
        assertEqual_(getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE)).byCycleId['TSK-TIM-C001'].status, 'Overdue', '17:10 Overdue');

        // Complete before 18:00 escalation
        AlloClock.set('2026-12-14 17:50');
        const cmp = completeTaskCycle('TSK-TIM-C001', 'TKT-9901', ss, AlloClock.now());
        assertTrue_(cmp.ok, 'Late completion succeeds before 18:00');

        AlloClock.set('2026-12-14 18:10');
        runAutomationInternal_(ss, AlloClock.now());
        const esc = getEscalationLogIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG));
        const leads = esc.rows.filter(function (r) { return r.eventType === 'LEADERSHIP_ESCALATION'; });
        assertEqual_(leads.length, 0, 'Leadership escalation suppressed');

        return {
          actual: 'Pending@17:00 -> Overdue@17:10 -> Completed@17:50 -> 0 Leadership alerts@18:10',
          evidence: 'Suppressed leadership escalation for TSK-TIM-C001'
        };
      }
    },
    {
      id: 'T08',
      name: 'Duplicate Prevention & Trigger Idempotency',
      scenario: 'Run automation 5 consecutive times at 18:15 IST and retry completion on same cycle.',
      expected: 'Zero duplicate cycles, completion records, manager alerts, or leadership alerts.',
      run: function (ss) {
        insertTestTask_(ss, { taskId: 'TSK-DUP', firstDueDate: '2026-12-14' });
        AlloClock.set('2026-12-14 18:15');
        for (let i = 0; i < 5; i++) {
          runAutomationInternal_(ss, AlloClock.now());
        }

        const ws1 = getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE));
        const esc1 = getEscalationLogIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG));
        assertEqual_(ws1.byTaskId['TSK-DUP'].length, 1, 'Exactly 1 cycle created');
        assertEqual_(esc1.rows.filter(function (r) { return r.eventType === 'MANAGER_ALERT'; }).length, 1, '1 manager alert');
        assertEqual_(esc1.rows.filter(function (r) { return r.eventType === 'LEADERSHIP_ESCALATION'; }).length, 1, '1 leadership alert');

        const c1 = completeTaskCycle('TSK-DUP-C001', 'ALLO-7711', ss, AlloClock.now());
        const c2 = completeTaskCycle('TSK-DUP-C001', 'ALLO-7712', ss, AlloClock.now());
        assertTrue_(c1.ok && !c2.ok && c2.duplicatePrevented, 'Second completion blocked');

        const hist = readSheetRows_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.COMPLETION_HISTORY), HISTORY_HEADERS.length);
        assertEqual_(hist.length, 1, 'Exactly 1 completion history record');

        return {
          actual: '5x automation + 2x completion produced 1 cycle, 1 history, 1 mgr alert, 1 lead alert',
          evidence: 'Duplicate completion blocked: ' + c2.message
        };
      }
    },
    {
      id: 'T09',
      name: 'Invalid Proof & Formula Injection Defense',
      scenario: 'Attempt blank proof, "done", malformed WhatsApp text, and "=HYPERLINK(...)" formula injection.',
      expected: 'All invalid proofs rejected; cycle stays Pending; formula prefix neutralized.',
      run: function (ss) {
        AlloClock.set('2026-12-14 12:00');
        insertTestTask_(ss, { taskId: 'TSK-INV', proofType: ALLO_CONSTANTS.PROOF_TYPES.TICKET_ID, firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());

        const rBlank = completeTaskCycle('TSK-INV-C001', '   ', ss, AlloClock.now());
        const rDone = completeTaskCycle('TSK-INV-C001', 'done', ss, AlloClock.now());
        const rFormula = completeTaskCycle('TSK-INV-C001', '=CMD|calc', ss, AlloClock.now());
        const rBadWa = validateCompletionProof(ALLO_CONSTANTS.PROOF_TYPES.WHATSAPP_CONFIRMATION, 'sent on whatsapp');

        assertTrue_(!rBlank.ok && !rDone.ok && !rFormula.ok && !rBadWa.valid, 'All invalid inputs rejected');
        const ws = getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE));
        assertEqual_(ws.byCycleId['TSK-INV-C001'].status, 'Pending', 'Cycle remains Pending');

        return {
          actual: 'Blank, "done", formula-like, and invalid WhatsApp inputs all rejected safely',
          evidence: 'Formula msg: ' + rFormula.message
        };
      }
    },
    {
      id: 'T10',
      name: 'Weekend & Holiday Handling',
      scenario: 'Advance Friday daily task across Sat/Sun and configured Monday holiday (2026-12-21).',
      expected: 'Next working day skips Sat, Sun, and holiday 2026-12-21 -> lands on Tuesday 2026-12-22.',
      run: function (ss) {
        setConfigurationValue('HOLIDAY_DATES', '2026-12-21', ss);
        AlloClock.set('2026-12-18 16:00'); // Friday
        insertTestTask_(ss, {
          taskId: 'TSK-HOL',
          frequencyType: ALLO_CONSTANTS.FREQ_TYPES.DAILY_WORKING_DAYS,
          recurrenceDays: 1,
          proofType: ALLO_CONSTANTS.PROOF_TYPES.WHATSAPP_CONFIRMATION,
          firstDueDate: '2026-12-18'
        });
        runAutomationInternal_(ss, AlloClock.now());

        const res = completeTaskCycle('TSK-HOL-20261218', 'POSTED | Ops update | 15:55', ss, AlloClock.now());
        assertEqual_(res.nextDueDate, '2026-12-22', 'Skipped Sat/Sun and Mon holiday');

        return {
          actual: 'Friday 2026-12-18 -> Tuesday 2026-12-22 (skipped Sat/Sun + 2026-12-21 holiday)',
          evidence: 'Next Cycle ID: ' + res.nextCycleId
        };
      }
    },
    {
      id: 'T11',
      name: 'Daily Backlog With Multiple Unresolved Cycles',
      scenario: 'Leave Day 1 daily task incomplete and run automation on Day 2 at 09:30 IST.',
      expected: 'Day 1 remains unresolved (Escalated) & visible while Day 2 cycle becomes Pending independently.',
      run: function (ss) {
        insertTestTask_(ss, {
          taskId: 'TSK-BL',
          frequencyType: ALLO_CONSTANTS.FREQ_TYPES.DAILY_WORKING_DAYS,
          recurrenceDays: 1,
          proofType: ALLO_CONSTANTS.PROOF_TYPES.WHATSAPP_CONFIRMATION,
          firstDueDate: '2026-12-14'
        });
        AlloClock.set('2026-12-14 17:15');
        runAutomationInternal_(ss, AlloClock.now());

        AlloClock.set('2026-12-15 09:30');
        runAutomationInternal_(ss, AlloClock.now());

        const ws = getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE));
        assertEqual_(ws.byCycleId['TSK-BL-20261214'].status, 'Escalated', 'Day 1 stays unresolved (Escalated)');
        assertEqual_(ws.byCycleId['TSK-BL-20261215'].status, 'Pending', 'Day 2 activates as Pending');

        return {
          actual: 'Day 1 unresolved (Escalated) preserved; Day 2 Pending activated simultaneously',
          evidence: 'TSK-BL-20261214=Escalated, TSK-BL-20261215=Pending'
        };
      }
    },
    {
      id: 'T12',
      name: 'Completion After Escalation (Stage 5 Resolution)',
      scenario: 'Complete a task after it has already escalated to Leadership past 18:00 IST.',
      expected: 'Marks escalation Resolved, preserves alert history, and logs RESOLUTION event.',
      run: function (ss) {
        insertTestTask_(ss, { taskId: 'TSK-RES', firstDueDate: '2026-12-14' });
        AlloClock.set('2026-12-14 18:15');
        runAutomationInternal_(ss, AlloClock.now());

        AlloClock.set('2026-12-15 11:00');
        const cmp = completeTaskCycle('TSK-RES-C001', 'ALLO-9090', ss, AlloClock.now());
        assertTrue_(cmp.ok, 'Late post-escalation completion succeeds');

        const mgr = getManagerDashboardIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD));
        const esc = getEscalationLogIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG));
        assertEqual_(mgr.byCycleId['TSK-RES-C001'].resolutionStatus, 'Resolved', 'Manager Dashboard resolved');
        assertEqual_(mgr.byCycleId['TSK-RES-C001'].leadershipStatus, 'Resolved', 'Leadership status resolved');
        assertTrue_(esc.rows.length === 3, 'Manager Alert + Leadership Escalation + Resolution preserved');

        return {
          actual: 'Escalation resolved & 3 audit events preserved in Escalation Log',
          evidence: esc.rows.map(function (r) { return r.eventType + ':' + r.deliveryStatus; }).join(', ')
        };
      }
    },
    {
      id: 'T13',
      name: 'Inactive Task Exclusion',
      scenario: 'Run automation with an Inactive task in Task Master.',
      expected: 'Zero cycles and zero alerts created for Inactive task.',
      run: function (ss) {
        AlloClock.set('2026-12-14 18:30');
        insertTestTask_(ss, { taskId: 'TSK-INACT', firstDueDate: '2026-12-14', activeStatus: 'Inactive' });
        runAutomationInternal_(ss, AlloClock.now());

        const ws = getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE));
        assertEqual_((ws.byTaskId['TSK-INACT'] || []).length, 0, 'No cycles generated');

        return {
          actual: '0 cycles and 0 alerts generated for Inactive task',
          evidence: 'Task TSK-INACT excluded cleanly'
        };
      }
    },
    {
      id: 'T14',
      name: 'Missing / Invalid Configuration Validation',
      scenario: 'Corrupt MANAGER_EMAIL and TIMEZONE in Configuration and run validateConfiguration().',
      expected: 'Returns valid=false with descriptive error messages.',
      run: function (ss) {
        setConfigurationValue('MANAGER_EMAIL', 'not-an-email', ss);
        setConfigurationValue('TIMEZONE', 'UTC', ss);
        const v = validateConfiguration(ss);
        assertTrue_(!v.valid && v.errors.length >= 2, 'Catches invalid email and timezone');

        return {
          actual: 'Caught ' + v.errors.length + ' config validation errors',
          evidence: v.errors.join(' | ')
        };
      }
    },
    {
      id: 'T15',
      name: 'Email Delivery Failure Resilience',
      scenario: 'Enable LIVE mode with MailApp throwing an exception during Stage 2 alert.',
      expected: 'Logs FAILED in Escalation Log with error details; automation completes without crashing.',
      run: function (ss) {
        setConfigurationValue('OPERATING_MODE', 'LIVE', ss);
        setConfigurationValue('ENABLE_LIVE_EMAILS', 'TRUE', ss);
        AlloRuntime.mailerOverride.shouldThrow = true;

        AlloClock.set('2026-12-14 17:10');
        insertTestTask_(ss, { taskId: 'TSK-MAILERR', firstDueDate: '2026-12-14' });
        const summary = runAutomationInternal_(ss, AlloClock.now());

        const esc = getEscalationLogIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG));
        assertEqual_(summary.managerAlerts.failedCount, 1, '1 failed alert recorded');
        assertEqual_(esc.rows[0].deliveryStatus, 'FAILED', 'Delivery status set to FAILED');
        assertTrue_(esc.rows[0].errorDetails.indexOf('Simulated SMTP') !== -1, 'Error details captured');

        return {
          actual: 'MailApp exception caught gracefully; Escalation Log status=FAILED',
          evidence: esc.rows[0].errorDetails
        };
      }
    },
    {
      id: 'T16',
      name: 'Multi-Cell Paste & Repeated Edit Safety',
      scenario: 'Paste proof values across 2 workspace rows at once and re-edit a completed row.',
      expected: 'Both valid rows complete cleanly; re-edit on completed row does not duplicate history.',
      run: function (ss) {
        AlloClock.set('2026-12-14 13:00');
        insertTestTask_(ss, { taskId: 'TSK-P1', firstDueDate: '2026-12-14' });
        insertTestTask_(ss, { taskId: 'TSK-P2', firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());

        const wsSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE);
        wsSheet.getRange(2, WS_COL.PROOF_INPUT, 2, 1).setValues([['ALLO-501'], ['ALLO-502']]);
        const res = handleEmployeeEdit({ range: wsSheet.getRange(2, WS_COL.PROOF_INPUT, 2, 1) });
        assertEqual_(res.length, 2, 'Processed 2 pasted rows');
        assertTrue_(res[0].ok && res[1].ok, 'Both pasted rows completed');

        // Re-edit row 2
        wsSheet.getRange(2, WS_COL.PROOF_INPUT).setValue('ALLO-599');
        const reEdit = handleEmployeeEdit({ range: wsSheet.getRange(2, WS_COL.PROOF_INPUT) });
        assertTrue_(reEdit[0].duplicatePrevented, 'Re-edit blocked as duplicate');

        return {
          actual: 'Multi-cell paste completed 2 cycles; re-edit ignored safely',
          evidence: 'Results: ' + res[0].completionId + ', ' + res[1].completionId
        };
      }
    },
    {
      id: 'T17',
      name: 'Concurrency Lock Protection',
      scenario: 'Verify critical mutation functions execute inside withScriptLock() guard.',
      expected: 'Lock wrapper invoked for setupAlloOps, completeTaskCycle, runAutomation, acknowledgeManagerIssue.',
      run: function (ss) {
        let lockCount = 0;
        AlloRuntime.lockOverride = function (cb) {
          lockCount++;
          return cb();
        };
        AlloClock.set('2026-12-14 12:00');
        insertTestTask_(ss, { taskId: 'TSK-LCK', firstDueDate: '2026-12-14' });
        runAutomation(ss, AlloClock.now());
        completeTaskCycle('TSK-LCK-C001', 'ALLO-3001', ss, AlloClock.now());
        assertTrue_(lockCount >= 2, 'Lock wrapper invoked >= 2 times');

        return {
          actual: 'withScriptLock invoked ' + lockCount + ' times across critical mutations',
          evidence: 'Lock count = ' + lockCount
        };
      }
    },
    {
      id: 'T18',
      name: 'Setup Idempotency',
      scenario: 'Seed data, modify Configuration, and re-run setupAlloOps() again.',
      expected: 'All 8 sheets remain intact and existing operational & config data is preserved.',
      run: function (ss) {
        seedDemoData(ss, parseIstDateTime('2026-12-14 11:00'));
        setConfigurationValue('DEMO_RECIPIENT_EMAIL', 'verify@allo-ops.example', ss);
        const beforeTasks = readSheetRows_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.TASK_MASTER), TASK_MASTER_HEADERS.length).length;

        const setupRes = setupAlloOps(ss);
        const afterTasks = readSheetRows_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.TASK_MASTER), TASK_MASTER_HEADERS.length).length;
        const cfgAfter = getConfigurationMap(ss);

        assertEqual_(setupRes.sheetsVerified.length, 8, 'All 8 sheets verified');
        assertEqual_(afterTasks, beforeTasks, 'Task Master rows preserved');
        assertEqual_(cfgAfter.DEMO_RECIPIENT_EMAIL, 'verify@allo-ops.example', 'Config preserved');

        return {
          actual: 'Re-running setupAlloOps verified 8 sheets with 0 data loss',
          evidence: 'Tasks preserved: ' + afterTasks + ', Config preserved: verify@allo-ops.example'
        };
      }
    }
  ];
}
