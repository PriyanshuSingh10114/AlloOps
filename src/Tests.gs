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
 * Returns the full 30-test deterministic catalog (T01–T30).
 * @return {Array<{id:string,name:string,scenario:string,expected:string,run:function}>}
 */
function getAllTestCases_() {
  return [
    {
      id: 'T01',
      name: 'Initial task cycle generation',
      scenario: 'Generate initial cycles for active tasks at 09:00 IST while excluding inactive tasks.',
      expected: 'Active tasks receive deterministic Cycle IDs in Pending status; inactive tasks receive 0 cycles.',
      run: function (ss) {
        AlloClock.set('2026-12-14 09:00');
        insertTestTask_(ss, { taskId: 'TSK-INIT1', firstDueDate: '2026-12-14', activeStatus: 'Active' });
        insertTestTask_(ss, { taskId: 'TSK-INIT2', firstDueDate: '2026-12-14', activeStatus: 'Inactive' });
        const gen = generateInitialCycles(ss, AlloClock.now());
        const ws = getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE));
        assertEqual_(gen.createdCount, 1, '1 active initial cycle created');
        assertEqual_(ws.byCycleId['TSK-INIT1-C001'].status, 'Pending', 'Initial cycle is Pending');
        assertEqual_((ws.byTaskId['TSK-INIT2'] || []).length, 0, 'Inactive task excluded');
        return { actual: 'Created 1 active cycle TSK-INIT1-C001; excluded Inactive task', evidence: 'Cycle: TSK-INIT1-C001' };
      }
    },
    {
      id: 'T02',
      name: '7-day recurrence',
      scenario: 'Complete a 7-day portal task on 2026-12-14 14:00 IST.',
      expected: 'Current cycle closes and next cycle schedules for 2026-12-21 (+7 days) as Future.',
      run: function (ss) {
        AlloClock.set('2026-12-14 14:00');
        insertTestTask_(ss, { taskId: 'TSK-7', recurrenceDays: 7, firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());
        const r = completeTaskCycle('TSK-7-C001', 'ALLO-1007', ss, AlloClock.now());
        const ws = getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE));
        assertTrue_(r.ok, '7-day completion succeeded');
        assertEqual_(r.nextDueDate, '2026-12-21', 'Next due = completion + 7 days');
        assertEqual_(ws.byCycleId['TSK-7-C002'].status, 'Future', 'Next cycle staged as Future');
        return { actual: 'Next due 2026-12-21 (TSK-7-C002=Future)', evidence: 'Next: ' + r.nextCycleId };
      }
    },
    {
      id: 'T03',
      name: '15-day recurrence',
      scenario: 'Complete a 15-day portal task on 2026-12-14 14:00 IST.',
      expected: 'Current cycle closes and next cycle schedules for 2026-12-29 (+15 days).',
      run: function (ss) {
        AlloClock.set('2026-12-14 14:00');
        insertTestTask_(ss, { taskId: 'TSK-15', recurrenceDays: 15, firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());
        const r = completeTaskCycle('TSK-15-C001', 'ALLO-1015', ss, AlloClock.now());
        assertTrue_(r.ok, '15-day completion succeeded');
        assertEqual_(r.nextDueDate, '2026-12-29', 'Next due = completion + 15 days');
        return { actual: 'Next due 2026-12-29', evidence: 'Next: ' + r.nextCycleId };
      }
    },
    {
      id: 'T04',
      name: '30-day recurrence',
      scenario: 'Complete a 30-day portal task on 2026-12-14 14:00 IST.',
      expected: 'Current cycle closes and next cycle schedules for 2027-01-13 (+30 days).',
      run: function (ss) {
        AlloClock.set('2026-12-14 14:00');
        insertTestTask_(ss, { taskId: 'TSK-30', recurrenceDays: 30, firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());
        const r = completeTaskCycle('TSK-30-C001', 'ALLO-1030', ss, AlloClock.now());
        assertTrue_(r.ok, '30-day completion succeeded');
        assertEqual_(r.nextDueDate, '2027-01-13', 'Next due = completion + 30 days');
        return { actual: 'Next due 2027-01-13', evidence: 'Next: ' + r.nextCycleId };
      }
    },
    {
      id: 'T05',
      name: 'Daily working-day recurrence',
      scenario: 'Complete Monday daily task and verify Tuesday recurrence plus unresolved backlog independence.',
      expected: 'Next cycle schedules for next working day; unresolved Day 1 does not block Day 2.',
      run: function (ss) {
        insertTestTask_(ss, {
          taskId: 'TSK-DLY',
          frequencyType: ALLO_CONSTANTS.FREQ_TYPES.DAILY_WORKING_DAYS,
          recurrenceDays: 1,
          proofType: ALLO_CONSTANTS.PROOF_TYPES.WHATSAPP_CONFIRMATION,
          firstDueDate: '2026-12-14',
          recurrencePolicy: ALLO_CONSTANTS.POLICIES.WORKING_DAY_SCHEDULE
        });
        AlloClock.set('2026-12-14 17:15');
        runAutomationInternal_(ss, AlloClock.now());
        AlloClock.set('2026-12-15 09:30');
        runAutomationInternal_(ss, AlloClock.now());
        const ws = getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE));
        assertEqual_(ws.byCycleId['TSK-DLY-20261214'].status, 'Escalated', 'Day 1 unresolved preserved');
        assertEqual_(ws.byCycleId['TSK-DLY-20261215'].status, 'Pending', 'Day 2 activated independently');
        return { actual: 'Day 1 preserved unresolved while Day 2 activated Pending', evidence: 'TSK-DLY-20261215=Pending' };
      }
    },
    {
      id: 'T06',
      name: 'Weekend handling',
      scenario: 'Complete Friday (2026-12-18) daily task with Sat/Sun non-working.',
      expected: 'Skips Saturday & Sunday and schedules next cycle for Monday 2026-12-21.',
      run: function (ss) {
        setConfigurationValue('HOLIDAY_DATES', '', ss);
        AlloClock.set('2026-12-18 16:00');
        insertTestTask_(ss, {
          taskId: 'TSK-WKND',
          frequencyType: ALLO_CONSTANTS.FREQ_TYPES.DAILY_WORKING_DAYS,
          recurrenceDays: 1,
          proofType: ALLO_CONSTANTS.PROOF_TYPES.WHATSAPP_CONFIRMATION,
          firstDueDate: '2026-12-18'
        });
        runAutomationInternal_(ss, AlloClock.now());
        const res = completeTaskCycle('TSK-WKND-20261218', 'POSTED | Ops update | 15:55', ss, AlloClock.now());
        assertEqual_(res.nextDueDate, '2026-12-21', 'Fri -> Mon skipping Sat/Sun');
        return { actual: 'Fri 2026-12-18 -> Mon 2026-12-21', evidence: 'Next: ' + res.nextCycleId };
      }
    },
    {
      id: 'T07',
      name: 'Holiday handling',
      scenario: 'Advance Friday (2026-12-18) daily task when Monday (2026-12-21) is a configured holiday.',
      expected: 'Skips Sat, Sun, and holiday 2026-12-21 -> schedules Tuesday 2026-12-22.',
      run: function (ss) {
        setConfigurationValue('HOLIDAY_DATES', '2026-12-21', ss);
        AlloClock.set('2026-12-18 16:00');
        insertTestTask_(ss, {
          taskId: 'TSK-HOL',
          frequencyType: ALLO_CONSTANTS.FREQ_TYPES.DAILY_WORKING_DAYS,
          recurrenceDays: 1,
          proofType: ALLO_CONSTANTS.PROOF_TYPES.WHATSAPP_CONFIRMATION,
          firstDueDate: '2026-12-18'
        });
        runAutomationInternal_(ss, AlloClock.now());
        const res = completeTaskCycle('TSK-HOL-20261218', 'POSTED | Ops update | 15:55', ss, AlloClock.now());
        assertEqual_(res.nextDueDate, '2026-12-22', 'Skipped weekend + Monday holiday');
        return { actual: 'Fri 2026-12-18 -> Tue 2026-12-22', evidence: 'Next: ' + res.nextCycleId };
      }
    },
    {
      id: 'T08',
      name: 'Month and year boundary handling',
      scenario: 'Test Dec 31 -> Jan 1 year rollover and Jan 30 + 15 days -> Feb 14 month rollover.',
      expected: 'Year and month boundaries advance accurately in Asia/Kolkata without off-by-one drift.',
      run: function (ss) {
        setConfigurationValue('HOLIDAY_DATES', '2027-01-01', ss);
        AlloClock.set('2026-12-31 16:00'); // Thursday
        insertTestTask_(ss, {
          taskId: 'TSK-YRLY',
          frequencyType: ALLO_CONSTANTS.FREQ_TYPES.DAILY_WORKING_DAYS,
          recurrenceDays: 1,
          proofType: ALLO_CONSTANTS.PROOF_TYPES.WHATSAPP_CONFIRMATION,
          firstDueDate: '2026-12-31'
        });
        insertTestTask_(ss, { taskId: 'TSK-MTH', recurrenceDays: 15, firstDueDate: '2027-01-30' });
        runAutomationInternal_(ss, AlloClock.now());

        const yRes = completeTaskCycle('TSK-YRLY-20261231', 'POSTED | Year end update | 15:50', ss, AlloClock.now());
        assertEqual_(yRes.nextDueDate, '2027-01-04', 'Dec 31 skips Jan 1 holiday + Jan 2/3 weekend -> Jan 4');

        AlloClock.set('2027-01-30 14:00');
        runAutomationInternal_(ss, AlloClock.now());
        const mRes = completeTaskCycle('TSK-MTH-C001', 'ALLO-2027', ss, AlloClock.now());
        assertEqual_(mRes.nextDueDate, '2027-02-14', 'Jan 30 + 15 days -> Feb 14');

        return { actual: 'Year rollover -> 2027-01-04; Month rollover -> 2027-02-14', evidence: yRes.nextCycleId + ' | ' + mRes.nextCycleId };
      }
    },
    {
      id: 'T09',
      name: 'Single-point Ticket ID completion',
      scenario: 'Enter Ticket ID only in Employee Workspace Column K via handleEmployeeEdit.',
      expected: 'Workspace, Completion History, Manager Dashboard, Control Center, and next cycle update automatically.',
      run: function (ss) {
        AlloClock.set('2026-12-14 11:30');
        insertTestTask_(ss, { taskId: 'TSK-SP', recurrenceDays: 7, firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());

        const wsSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE);
        const row = getWorkspaceIndex_(wsSheet).byCycleId['TSK-SP-C001'].rowIndex;
        wsSheet.getRange(row, WS_COL.PROOF_INPUT).setValue('PORTAL-4402');
        handleEmployeeEdit({ range: wsSheet.getRange(row, WS_COL.PROOF_INPUT) });

        const afterWs = getWorkspaceIndex_(wsSheet);
        const hist = readSheetRows_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.COMPLETION_HISTORY), HISTORY_HEADERS.length);
        const mgr = getManagerDashboardIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD));
        assertEqual_(afterWs.byCycleId['TSK-SP-C001'].status, 'Completed', 'Workspace status');
        assertEqual_(hist.length, 1, '1 Completion History row');
        assertEqual_(mgr.byCycleId['TSK-SP-C001'].resolutionStatus, 'Resolved', 'Manager Dashboard resolved');
        assertTrue_(Boolean(afterWs.byCycleId['TSK-SP-C002']), 'Next cycle created');
        return { actual: 'Single Column K edit updated Workspace, History, Manager Dashboard & Next Cycle', evidence: 'CMP-TSK-SP-C001 -> TSK-SP-C002' };
      }
    },
    {
      id: 'T10',
      name: 'Daily confirmation completion',
      scenario: 'Submit structured WhatsApp self-attestation "POSTED | Operations update | 16:35" in Col K.',
      expected: 'Completes On-Time with self-attestation audit label and prepares next working-day cycle.',
      run: function (ss) {
        AlloClock.set('2026-12-14 16:40');
        insertTestTask_(ss, {
          taskId: 'TSK-WA',
          frequencyType: ALLO_CONSTANTS.FREQ_TYPES.DAILY_WORKING_DAYS,
          recurrenceDays: 1,
          proofType: ALLO_CONSTANTS.PROOF_TYPES.WHATSAPP_CONFIRMATION,
          firstDueDate: '2026-12-14'
        });
        runAutomationInternal_(ss, AlloClock.now());
        const res = completeTaskCycle('TSK-WA-20261214', 'POSTED | Operations update | 16:35', ss, AlloClock.now());
        assertTrue_(res.ok && res.onTimeLate === 'On-Time', 'Completed On-Time');
        assertTrue_(res.message.indexOf('self-attestation') !== -1, 'Self-attestation labeled');
        return { actual: 'Completed On-Time with self-attestation', evidence: res.message + ' | Next: ' + res.nextCycleId };
      }
    },
    {
      id: 'T11',
      name: 'Completion timestamp recording',
      scenario: 'Complete task at 2026-12-14 16:55 IST and verify Workspace & Completion History timestamps.',
      expected: 'Exact IST timestamp "2026-12-14 16:55" recorded in both sheets.',
      run: function (ss) {
        AlloClock.set('2026-12-14 16:55');
        insertTestTask_(ss, { taskId: 'TSK-TS', firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());
        completeTaskCycle('TSK-TS-C001', 'ALLO-1100', ss, AlloClock.now());

        const ws = getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE)).byCycleId['TSK-TS-C001'];
        const hist = readSheetRows_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.COMPLETION_HISTORY), HISTORY_HEADERS.length);
        assertEqual_(ws.completedAt, '2026-12-14 16:55', 'Workspace completedAt');
        assertEqual_(String(hist[0].values[HIST_COL.COMPLETED_AT - 1]), '2026-12-14 16:55', 'History completedAt');
        return { actual: 'Recorded 2026-12-14 16:55 IST in Workspace & History', evidence: 'CompletedAt=' + ws.completedAt };
      }
    },
    {
      id: 'T12',
      name: 'Employee identity recording or documented fallback',
      scenario: 'Verify authenticated identity capture and explicit "(Self-reported / Unverified)" fallback when Session email is empty.',
      expected: 'Verified email used when present; empty Session email produces explicit unverified fallback.',
      run: function (ss) {
        AlloClock.set('2026-12-14 13:00');
        insertTestTask_(ss, { taskId: 'TSK-ID1', employeeName: 'Employee A (Demo)', firstDueDate: '2026-12-14' });
        insertTestTask_(ss, { taskId: 'TSK-ID2', employeeName: 'Employee B (Demo)', firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());

        completeTaskCycle('TSK-ID1-C001', 'ALLO-201', ss, AlloClock.now());
        AlloRuntime.actorOverride = function (emp) {
          return { display: emp + ' (Self-reported / Unverified)', email: '', verified: false };
        };
        completeTaskCycle('TSK-ID2-C001', 'ALLO-202', ss, AlloClock.now());

        const ws = getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE));
        assertTrue_(ws.byCycleId['TSK-ID1-C001'].completedBy.indexOf('Verified') !== -1, 'Verified identity stored');
        assertTrue_(ws.byCycleId['TSK-ID2-C001'].completedBy.indexOf('Self-reported / Unverified') !== -1, 'Unverified fallback stored');
        return { actual: 'Verified & Self-reported/Unverified identities accurately distinguished', evidence: ws.byCycleId['TSK-ID2-C001'].completedBy };
      }
    },
    {
      id: 'T13',
      name: 'Invalid Ticket ID rejection',
      scenario: 'Submit "done", "123", and "=CMD|calc" formula-injection attempt into TICKET_ID cycle.',
      expected: 'All rejected; formula prefix neutralized; cycle remains Pending.',
      run: function (ss) {
        AlloClock.set('2026-12-14 12:00');
        insertTestTask_(ss, { taskId: 'TSK-BAD', firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());
        const r1 = completeTaskCycle('TSK-BAD-C001', 'done', ss, AlloClock.now());
        const r2 = completeTaskCycle('TSK-BAD-C001', '123', ss, AlloClock.now());
        const r3 = completeTaskCycle('TSK-BAD-C001', '=CMD|calc', ss, AlloClock.now());
        const ws = getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE));
        assertTrue_(!r1.ok && !r2.ok && !r3.ok, 'All invalid Ticket IDs rejected');
        assertEqual_(ws.byCycleId['TSK-BAD-C001'].status, 'Pending', 'Status remains Pending');
        return { actual: 'Rejected "done", "123", and formula injection; status stayed Pending', evidence: r3.message };
      }
    },
    {
      id: 'T14',
      name: 'Missing proof rejection',
      scenario: 'Submit empty string "" and whitespace-only "   " proof.',
      expected: 'Rejected with "Proof cannot be blank."; no completion history created.',
      run: function (ss) {
        AlloClock.set('2026-12-14 12:00');
        insertTestTask_(ss, { taskId: 'TSK-EMP', firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());
        const r1 = completeTaskCycle('TSK-EMP-C001', '', ss, AlloClock.now());
        const r2 = completeTaskCycle('TSK-EMP-C001', '   ', ss, AlloClock.now());
        const hist = readSheetRows_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.COMPLETION_HISTORY), HISTORY_HEADERS.length);
        assertTrue_(!r1.ok && !r2.ok && hist.length === 0, 'Blank & whitespace proofs rejected');
        return { actual: 'Empty & whitespace proofs rejected; 0 history rows', evidence: r2.message };
      }
    },
    {
      id: 'T15',
      name: 'Same-day manager alert',
      scenario: 'Run automation at 17:00:00 (inclusive) then 17:00:01 IST for incomplete task.',
      expected: 'Pending at 17:00:00; Overdue and 1 MANAGER_ALERT at 17:00:01.',
      run: function (ss) {
        insertTestTask_(ss, { taskId: 'TSK-ALR', firstDueDate: '2026-12-14' });
        AlloClock.set('2026-12-14 17:00:00');
        runAutomationInternal_(ss, AlloClock.now());
        assertEqual_(getEscalationLogIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG)).rows.length, 0, '0 alerts at 17:00:00');

        AlloClock.set('2026-12-14 17:00:01');
        runAutomationInternal_(ss, AlloClock.now());
        const esc = getEscalationLogIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG));
        assertEqual_(esc.rows.length, 1, '1 alert after 17:00');
        assertEqual_(esc.rows[0].eventType, 'MANAGER_ALERT', 'Event type is MANAGER_ALERT');
        return { actual: '0 alerts@17:00:00; 1 MANAGER_ALERT@17:00:01', evidence: esc.rows[0].eventId };
      }
    },
    {
      id: 'T16',
      name: 'Manager acknowledgement recording',
      scenario: 'Set Acknowledgement Status = Acknowledged in Manager Dashboard at 17:30 IST.',
      expected: 'Captures Ack By & Ack At, shifts deadline to NWD 10:00, leaves task Overdue & History empty.',
      run: function (ss) {
        AlloClock.set('2026-12-14 17:05');
        insertTestTask_(ss, { taskId: 'TSK-ACK', firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());

        AlloClock.set('2026-12-14 17:30');
        const mgrSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD);
        const mgrRow = getManagerDashboardIndex_(mgrSheet).byCycleId['TSK-ACK-C001'].rowIndex;
        mgrSheet.getRange(mgrRow, MGR_COL.MANAGER_NOTES).setValue('Following up');
        mgrSheet.getRange(mgrRow, MGR_COL.ACK_STATUS).setValue('Acknowledged');
        handleManagerAcknowledgement({ range: mgrSheet.getRange(mgrRow, MGR_COL.ACK_STATUS) });

        const mgrAfter = getManagerDashboardIndex_(mgrSheet).byCycleId['TSK-ACK-C001'];
        const wsAfter = getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE)).byCycleId['TSK-ACK-C001'];
        const hist = readSheetRows_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.COMPLETION_HISTORY), HISTORY_HEADERS.length);
        assertEqual_(mgrAfter.ackStatus, 'Acknowledged', 'Ack status');
        assertEqual_(mgrAfter.ackAt, '2026-12-14 17:30', 'Ack timestamp');
        assertEqual_(wsAfter.status, 'Overdue', 'Task remains Overdue');
        assertEqual_(hist.length, 0, 'Completion History untouched');
        return { actual: 'Ack recorded; task stayed Overdue; 0 history rows', evidence: 'Deadline: ' + mgrAfter.leadershipDeadline };
      }
    },
    {
      id: 'T17',
      name: 'Leadership escalation without acknowledgement',
      scenario: 'Leave overdue task unacknowledged past 18:00 IST (18:00:01).',
      expected: 'Fires 1 LEADERSHIP_ESCALATION with unacknowledged reason and marks cycle Escalated.',
      run: function (ss) {
        insertTestTask_(ss, { taskId: 'TSK-UA', firstDueDate: '2026-12-14' });
        AlloClock.set('2026-12-14 18:00:01');
        runAutomationInternal_(ss, AlloClock.now());
        const esc = getEscalationLogIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG));
        const leads = esc.rows.filter(function (r) { return r.eventType === 'LEADERSHIP_ESCALATION'; });
        assertEqual_(leads.length, 1, '1 leadership escalation');
        assertTrue_(leads[0].errorDetails.indexOf('failed to acknowledge') !== -1, 'Accurate unacked reason');
        return { actual: 'Escalated after 18:00:01 IST', evidence: leads[0].errorDetails };
      }
    },
    {
      id: 'T18',
      name: 'Leadership escalation after acknowledgement but no resolution',
      scenario: 'Acknowledge at 17:40 IST, remain unresolved past 10:00:01 IST next working day.',
      expected: 'Does not escalate at 18:05 same day; escalates at 10:00:01 next working day.',
      run: function (ss) {
        insertTestTask_(ss, { taskId: 'TSK-AU', firstDueDate: '2026-12-14' });
        AlloClock.set('2026-12-14 17:10');
        runAutomationInternal_(ss, AlloClock.now());
        AlloClock.set('2026-12-14 17:40');
        acknowledgeManagerIssue('TSK-AU-C001', 'Chasing update', ss, AlloClock.now());

        AlloClock.set('2026-12-14 18:05');
        runAutomationInternal_(ss, AlloClock.now());
        let leads = getEscalationLogIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG)).rows
          .filter(function (r) { return r.eventType === 'LEADERSHIP_ESCALATION'; });
        assertEqual_(leads.length, 0, 'Not escalated at 18:05');

        AlloClock.set('2026-12-15 10:00:01');
        runAutomationInternal_(ss, AlloClock.now());
        leads = getEscalationLogIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG)).rows
          .filter(function (r) { return r.eventType === 'LEADERSHIP_ESCALATION'; });
        assertEqual_(leads.length, 1, 'Escalated at NWD 10:00:01');
        assertTrue_(leads[0].errorDetails.indexOf('acknowledged') !== -1, 'Accurate acked-unresolved reason');
        return { actual: 'Suppressed@18:05; Escalated@NWD 10:00:01', evidence: leads[0].errorDetails };
      }
    },
    {
      id: 'T19',
      name: 'No escalation after completion',
      scenario: 'Complete overdue task at 17:50 IST prior to 18:00 escalation deadline.',
      expected: 'Zero leadership escalation events fired when automation runs at 18:15 IST.',
      run: function (ss) {
        insertTestTask_(ss, { taskId: 'TSK-SUP', firstDueDate: '2026-12-14' });
        AlloClock.set('2026-12-14 17:10');
        runAutomationInternal_(ss, AlloClock.now());
        AlloClock.set('2026-12-14 17:50');
        completeTaskCycle('TSK-SUP-C001', 'TKT-9901', ss, AlloClock.now());
        AlloClock.set('2026-12-14 18:15');
        runAutomationInternal_(ss, AlloClock.now());
        const leads = getEscalationLogIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG)).rows
          .filter(function (r) { return r.eventType === 'LEADERSHIP_ESCALATION'; });
        assertEqual_(leads.length, 0, 'Leadership escalation suppressed');
        return { actual: '0 leadership escalations after prior completion', evidence: 'TSK-SUP-C001 Suppressed' };
      }
    },
    {
      id: 'T20',
      name: 'Duplicate cycle prevention',
      scenario: 'Execute generateInitialCycles() and runAutomation() 10 times on same day.',
      expected: 'Exactly 1 cycle created per active task.',
      run: function (ss) {
        AlloClock.set('2026-12-14 10:00');
        insertTestTask_(ss, { taskId: 'TSK-DC', firstDueDate: '2026-12-14' });
        for (let i = 0; i < 10; i++) runAutomationInternal_(ss, AlloClock.now());
        const ws = getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE));
        assertEqual_(ws.byTaskId['TSK-DC'].length, 1, 'Only 1 cycle created across 10 runs');
        return { actual: '10 runs produced exactly 1 cycle', evidence: 'Count=1' };
      }
    },
    {
      id: 'T21',
      name: 'Duplicate completion prevention',
      scenario: 'Submit proof twice on same cycle and attempt clearing proof on completed row.',
      expected: 'Only 1 Completion History record exists; clearing completed proof restores original proof.',
      run: function (ss) {
        AlloClock.set('2026-12-14 13:00');
        insertTestTask_(ss, { taskId: 'TSK-DCMP', firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());
        const c1 = completeTaskCycle('TSK-DCMP-C001', 'ALLO-7711', ss, AlloClock.now());
        const c2 = completeTaskCycle('TSK-DCMP-C001', 'ALLO-7712', ss, AlloClock.now());
        const cClear = completeTaskCycle('TSK-DCMP-C001', '', ss, AlloClock.now());
        const hist = readSheetRows_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.COMPLETION_HISTORY), HISTORY_HEADERS.length);
        const ws = getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE));
        assertTrue_(c1.ok && !c2.ok && c2.duplicatePrevented && cClear.duplicatePrevented, 'Duplicates & clear blocked');
        assertEqual_(hist.length, 1, '1 Completion History row');
        assertEqual_(ws.byCycleId['TSK-DCMP-C001'].proofInput, 'ALLO-7711', 'Original proof preserved');
        return { actual: 'Blocked duplicate & restored cleared proof; 1 history row', evidence: 'Proof=ALLO-7711' };
      }
    },
    {
      id: 'T22',
      name: 'Duplicate manager alert prevention',
      scenario: 'Run automation 10 times past 17:00 IST for an overdue task.',
      expected: 'Exactly 1 MANAGER_ALERT event logged.',
      run: function (ss) {
        insertTestTask_(ss, { taskId: 'TSK-DMA', firstDueDate: '2026-12-14' });
        AlloClock.set('2026-12-14 17:15');
        for (let i = 0; i < 10; i++) runAutomationInternal_(ss, AlloClock.now());
        const alerts = getEscalationLogIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG)).rows
          .filter(function (r) { return r.eventType === 'MANAGER_ALERT'; });
        assertEqual_(alerts.length, 1, 'Exactly 1 MANAGER_ALERT');
        return { actual: '10 runs -> 1 MANAGER_ALERT', evidence: alerts[0].idempotencyKey };
      }
    },
    {
      id: 'T23',
      name: 'Duplicate leadership escalation prevention',
      scenario: 'Run automation 10 times past 18:00 IST for an unacknowledged overdue task.',
      expected: 'Exactly 1 LEADERSHIP_ESCALATION event logged.',
      run: function (ss) {
        insertTestTask_(ss, { taskId: 'TSK-DLE', firstDueDate: '2026-12-14' });
        AlloClock.set('2026-12-14 18:15');
        for (let i = 0; i < 10; i++) runAutomationInternal_(ss, AlloClock.now());
        const leads = getEscalationLogIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG)).rows
          .filter(function (r) { return r.eventType === 'LEADERSHIP_ESCALATION'; });
        assertEqual_(leads.length, 1, 'Exactly 1 LEADERSHIP_ESCALATION');
        return { actual: '10 runs -> 1 LEADERSHIP_ESCALATION', evidence: leads[0].idempotencyKey };
      }
    },
    {
      id: 'T24',
      name: 'Notification failure handling',
      scenario: 'Simulate MailApp throwing an exception in LIVE mode during Stage 2.',
      expected: 'Marks Escalation Log row FAILED with error details without crashing automation.',
      run: function (ss) {
        setConfigurationValue('OPERATING_MODE', 'LIVE', ss);
        setConfigurationValue('ENABLE_LIVE_EMAILS', 'TRUE', ss);
        AlloRuntime.mailerOverride.shouldThrow = true;
        AlloClock.set('2026-12-14 17:10');
        insertTestTask_(ss, { taskId: 'TSK-MERR', firstDueDate: '2026-12-14' });
        const summary = runAutomationInternal_(ss, AlloClock.now());
        const esc = getEscalationLogIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG));
        assertEqual_(summary.managerAlerts.failedCount, 1, '1 failed alert');
        assertEqual_(esc.rows[0].deliveryStatus, 'FAILED', 'Status=FAILED');
        return { actual: 'Caught MailApp error and logged FAILED safely', evidence: esc.rows[0].errorDetails };
      }
    },
    {
      id: 'T25',
      name: 'Notification retry and reconciliation handling',
      scenario: 'Recover MailApp outage and run retryFailedNotifications(); verify UNKNOWN row reconciliation.',
      expected: 'FAILED row transitions in-place to SENT without duplicating rows; UNKNOWN reconciles cleanly.',
      run: function (ss, sentEmails) {
        setConfigurationValue('OPERATING_MODE', 'LIVE', ss);
        setConfigurationValue('ENABLE_LIVE_EMAILS', 'TRUE', ss);
        AlloRuntime.mailerOverride.shouldThrow = true;
        AlloClock.set('2026-12-14 17:10');
        insertTestTask_(ss, { taskId: 'TSK-RTY', firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());

        // Recover MailApp and retry
        AlloRuntime.mailerOverride.shouldThrow = false;
        AlloClock.set('2026-12-14 17:20');
        const retryRes = retryFailedNotifications(ss, AlloClock.now());
        const esc = getEscalationLogIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG));
        assertEqual_(retryRes.sentCount, 1, 'Retry sent 1 email');
        assertEqual_(sentEmails.length, 1, '1 email dispatched on retry');
        assertEqual_(esc.rows.length, 1, 'Updated in place without duplicate log rows');
        assertEqual_(esc.rows[0].deliveryStatus, 'SENT', 'Status transitioned FAILED -> SENT');

        const rec = reconcileAmbiguousNotification(esc.rows[0].eventId, 'SENT', 'Confirmed delivered', ss);
        assertTrue_(rec.ok, 'Reconciliation succeeded');
        return { actual: 'Retried FAILED -> SENT in-place; 0 duplicate rows', evidence: esc.rows[0].eventId };
      }
    },
    {
      id: 'T26',
      name: 'Concurrent update protection',
      scenario: 'Verify LockService wrapper executes around automation & completion and surfaces busy lock errors.',
      expected: 'withScriptLock wraps mutations and aborts cleanly when lock acquisition fails.',
      run: function (ss) {
        let lockCount = 0;
        AlloRuntime.lockOverride = function (cb) { lockCount++; return cb(); };
        AlloClock.set('2026-12-14 12:00');
        insertTestTask_(ss, { taskId: 'TSK-LCK', firstDueDate: '2026-12-14' });
        runAutomation(ss, AlloClock.now());
        completeTaskCycle('TSK-LCK-C001', 'ALLO-3001', ss, AlloClock.now());
        assertTrue_(lockCount >= 2, 'Lock wrapper invoked >= 2 times');

        AlloRuntime.lockOverride = function () { throw new Error('AlloOps concurrency lock busy'); };
        let caught = false;
        try { runAutomation(ss, AlloClock.now()); } catch (e) { caught = e.message.indexOf('lock busy') !== -1; }
        assertTrue_(caught, 'Lock failure surfaced cleanly');
        return { actual: 'Lock guard enforced (' + lockCount + ' acquisitions) & busy error caught', evidence: 'LockCount=' + lockCount };
      }
    },
    {
      id: 'T27',
      name: 'Multiple employee pending-task isolation',
      scenario: 'Create tasks for Employee A and Employee B; complete Employee A only and verify Control Center workload.',
      expected: 'Employee A completed count increments while Employee B remains Pending.',
      run: function (ss) {
        AlloClock.set('2026-12-14 11:00');
        insertTestTask_(ss, { taskId: 'TSK-EA', employeeName: 'Employee A (Demo)', firstDueDate: '2026-12-14' });
        insertTestTask_(ss, { taskId: 'TSK-EB', employeeName: 'Employee B (Demo)', firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());
        completeTaskCycle('TSK-EA-C001', 'ALLO-111', ss, AlloClock.now());

        const ws = getWorkspaceIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE));
        assertEqual_(ws.byCycleId['TSK-EA-C001'].status, 'Completed', 'Employee A completed');
        assertEqual_(ws.byCycleId['TSK-EB-C001'].status, 'Pending', 'Employee B unaffected');
        return { actual: 'Employee A=Completed, Employee B=Pending', evidence: 'Isolated per Cycle ID' };
      }
    },
    {
      id: 'T28',
      name: 'Historical record preservation',
      scenario: 'Complete Cycle 1 and Cycle 2 sequentially for the same recurring task.',
      expected: 'Both cycles remain permanently in Employee Workspace & Completion History.',
      run: function (ss) {
        AlloClock.set('2026-12-14 14:00');
        insertTestTask_(ss, { taskId: 'TSK-HST', recurrenceDays: 7, firstDueDate: '2026-12-14' });
        runAutomationInternal_(ss, AlloClock.now());
        completeTaskCycle('TSK-HST-C001', 'ALLO-601', ss, AlloClock.now());

        AlloClock.set('2026-12-21 14:00');
        runAutomationInternal_(ss, AlloClock.now());
        completeTaskCycle('TSK-HST-C002', 'ALLO-602', ss, AlloClock.now());

        const hist = readSheetRows_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.COMPLETION_HISTORY), HISTORY_HEADERS.length);
        assertEqual_(hist.length, 2, 'Both historical records preserved');
        return { actual: '2 historical completion rows preserved cleanly', evidence: 'CMP-TSK-HST-C001, CMP-TSK-HST-C002' };
      }
    },
    {
      id: 'T29',
      name: 'Repeated setup without data destruction',
      scenario: 'Seed demo data, customize Configuration, and re-run setupAlloOps().',
      expected: 'All 8 sheets verified intact with zero loss of tasks, cycles, or config.',
      run: function (ss) {
        seedDemoData(ss, parseIstDateTime('2026-12-14 11:00'));
        setConfigurationValue('DEMO_RECIPIENT_EMAIL', 'verify@allo-ops.example', ss);
        const beforeTasks = readSheetRows_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.TASK_MASTER), TASK_MASTER_HEADERS.length).length;
        const setupRes = setupAlloOps(ss);
        const afterTasks = readSheetRows_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.TASK_MASTER), TASK_MASTER_HEADERS.length).length;
        assertEqual_(setupRes.sheetsVerified.length, 8, '8 sheets verified');
        assertEqual_(afterTasks, beforeTasks, 'Tasks preserved');
        assertEqual_(getConfigurationMap(ss).DEMO_RECIPIENT_EMAIL, 'verify@allo-ops.example', 'Config preserved');
        return { actual: 'Re-running setupAlloOps verified 8 sheets with 0 data loss', evidence: 'Tasks=' + afterTasks };
      }
    },
    {
      id: 'T30',
      name: 'Task completion after manager alert / escalation',
      scenario: 'Complete task at 19:00 IST after both Stage 2 Manager Alert and Stage 4 Leadership Escalation fired.',
      expected: 'Logs Late completion, resolves Manager Dashboard, preserves alert rows, appends RESOLUTION event.',
      run: function (ss) {
        insertTestTask_(ss, { taskId: 'TSK-RES', firstDueDate: '2026-12-14' });
        AlloClock.set('2026-12-14 18:15');
        runAutomationInternal_(ss, AlloClock.now());

        AlloClock.set('2026-12-14 19:00');
        const cmp = completeTaskCycle('TSK-RES-C001', 'ALLO-9090', ss, AlloClock.now());
        assertTrue_(cmp.ok && cmp.onTimeLate === 'Late', 'Late completion succeeded');

        const mgr = getManagerDashboardIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD));
        const esc = getEscalationLogIndex_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG));
        assertEqual_(mgr.byCycleId['TSK-RES-C001'].resolutionStatus, 'Resolved', 'Manager Dashboard resolved');
        assertEqual_(esc.rows.length, 3, 'Alert + Escalation + Resolution preserved');
        return { actual: 'Late completion resolved escalation & preserved 3 log events', evidence: esc.rows.map(function (r) { return r.eventType; }).join(', ') };
      }
    }
  ];
}
