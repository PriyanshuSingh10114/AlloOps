/**
 * @fileoverview Idempotent Google Sheets architecture provisioning, visual design system,
 * data validations, conditional formatting, protections, filter setup, and demo seeding.
 * Project: AlloOps — Intelligent Recurring Task & Escalation System
 * Author: Priyanshu Singh (VIT Bhopal University)
 */

/**
 * Initializes or repairs the entire AlloOps workbook idempotently.
 * Re-running never destroys existing operational data.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @return {{sheetsCreated:Array<string>,sheetsVerified:Array<string>}}
 */
function setupAlloOps(optSs) {
  return withScriptLock(function () {
    const ss = getSpreadsheet_(optSs);
    if (!ss) throw new Error('No active spreadsheet available for setupAlloOps.');

    try {
      if (ss.getSpreadsheetTimeZone() !== ALLO_CONSTANTS.TIMEZONE) {
        ss.setSpreadsheetTimeZone(ALLO_CONSTANTS.TIMEZONE);
      }
    } catch (e) {
      // Ignore if host environment restricts timezone mutation
    }

    const orderedNames = [
      ALLO_CONSTANTS.SHEETS.CONTROL_CENTER,
      ALLO_CONSTANTS.SHEETS.TASK_MASTER,
      ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE,
      ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD,
      ALLO_CONSTANTS.SHEETS.COMPLETION_HISTORY,
      ALLO_CONSTANTS.SHEETS.ESCALATION_LOG,
      ALLO_CONSTANTS.SHEETS.CONFIGURATION,
      ALLO_CONSTANTS.SHEETS.TEST_LAB
    ];

    const created = [];
    const verified = [];

    for (let i = 0; i < orderedNames.length; i++) {
      const name = orderedNames[i];
      let sheet = ss.getSheetByName(name);
      if (!sheet) {
        sheet = ss.insertSheet(name);
        created.push(name);
      } else {
        verified.push(name);
      }
    }

    // Remove default "Sheet1" if empty and AlloOps sheets exist
    const defaultSheet = ss.getSheetByName('Sheet1');
    if (defaultSheet && ss.getSheets().length > orderedNames.length && defaultSheet.getLastRow() === 0) {
      try {
        ss.deleteSheet(defaultSheet);
      } catch (e) {
        // Ignore if cannot delete
      }
    }

    // Reorder sheets cleanly
    for (let idx = 0; idx < orderedNames.length; idx++) {
      const sh = ss.getSheetByName(orderedNames[idx]);
      if (sh && ss.setActiveSheet && ss.moveActiveSheet) {
        try {
          if (typeof sh.getIndex === 'function' && sh.getIndex() !== idx + 1) {
            ss.setActiveSheet(sh);
            ss.moveActiveSheet(idx + 1);
          }
        } catch (e) {
          // Ignore ordering errors in constrained contexts
        }
      }
    }

    // Provision each sheet idempotently
    setupConfigurationSheet_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.CONFIGURATION));
    setupTaskMasterSheet_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.TASK_MASTER));
    setupEmployeeWorkspaceSheet_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE));
    setupManagerDashboardSheet_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD));
    setupCompletionHistorySheet_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.COMPLETION_HISTORY));
    setupEscalationLogSheet_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.ESCALATION_LOG));
    setupTestLabSheet_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.TEST_LAB));
    setupControlCenterSheet_(ss.getSheetByName(ALLO_CONSTANTS.SHEETS.CONTROL_CENTER), ss);

    refreshDashboard(ss);

    return { sheetsCreated: created, sheetsVerified: verified };
  });
}

/**
 * Ensures header row exists and applies consistent enterprise navy styling.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 * @param {Array<string>} headers
 * @param {Array<number>} widths
 */
function applyStandardTableHeader_(sheet, headers, widths) {
  if (!sheet) return;
  const headerRange = sheet.getRange(1, 1, 1, headers.length);
  const existing = headerRange.getValues()[0];
  let needsHeaders = false;
  for (let i = 0; i < headers.length; i++) {
    if (String(existing[i] || '').trim() !== headers[i]) {
      needsHeaders = true;
      break;
    }
  }
  if (needsHeaders && sheet.getLastRow() <= 1) {
    headerRange.setValues([headers]);
  } else if (sheet.getLastRow() === 0) {
    headerRange.setValues([headers]);
  }

  headerRange.setBackground(ALLO_CONSTANTS.COLORS.NAVY);
  headerRange.setFontColor(ALLO_CONSTANTS.COLORS.WHITE);
  headerRange.setFontWeight('bold');
  headerRange.setFontSize(10);
  headerRange.setHorizontalAlignment('left');
  headerRange.setVerticalAlignment('middle');
  headerRange.setWrap(true);
  sheet.setRowHeight(1, 34);
  sheet.setFrozenRows(1);

  if (widths && widths.length === headers.length) {
    for (let c = 0; c < widths.length; c++) {
      sheet.setColumnWidth(c + 1, widths[c]);
    }
  }
}

/**
 * Helper to create a list data validation rule safely.
 * @param {Array<string>} values
 * @param {boolean=} allowInvalid
 * @return {GoogleAppsScript.Spreadsheet.DataValidation|null}
 */
function buildListValidation_(values, allowInvalid) {
  try {
    if (typeof SpreadsheetApp === 'undefined' || !SpreadsheetApp.newDataValidation) return null;
    return SpreadsheetApp.newDataValidation()
      .requireValueInList(values, true)
      .setAllowInvalid(Boolean(allowInvalid))
      .build();
  } catch (e) {
    return null;
  }
}

/**
 * Helper to build conditional formatting rule for exact text match.
 * @param {GoogleAppsScript.Spreadsheet.Range} range
 * @param {string} text
 * @param {string} bgColor
 * @param {string} fgColor
 * @param {boolean=} bold
 * @return {GoogleAppsScript.Spreadsheet.ConditionalFormatRule|null}
 */
function buildTextCondRule_(range, text, bgColor, fgColor, bold) {
  try {
    if (typeof SpreadsheetApp === 'undefined' || !SpreadsheetApp.newConditionalFormatRule) return null;
    const builder = SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo(text)
      .setBackground(bgColor)
      .setFontColor(fgColor)
      .setRanges([range]);
    if (bold) builder.setBold(true);
    return builder.build();
  } catch (e) {
    return null;
  }
}

/**
 * Sets up Sheet 7: Configuration without overwriting user-edited values.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 */
function setupConfigurationSheet_(sheet) {
  if (!sheet) return;
  applyStandardTableHeader_(sheet, CONFIG_HEADERS, [260, 290, 420, 90]);

  const defaults = getDefaultConfigRows_();
  const existingKeys = {};
  if (sheet.getLastRow() >= 2) {
    const existing = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
    for (let i = 0; i < existing.length; i++) {
      const k = String(existing[i][0] || '').trim();
      if (k) existingKeys[k] = i + 2;
    }
  }

  for (let d = 0; d < defaults.length; d++) {
    const key = defaults[d][0];
    if (!existingKeys[key]) {
      const nextRow = Math.max(2, sheet.getLastRow() + 1);
      sheet.getRange(nextRow, 1, 1, 4).setValues([defaults[d]]);
      sheet.getRange(nextRow, 2).setNumberFormat('@');
    }
  }

  // Highlight editable settings vs system settings
  const lastRow = Math.max(2, sheet.getLastRow());
  for (let r = 2; r <= lastRow; r++) {
    const editableFlag = String(sheet.getRange(r, 4).getValue() || '').trim();
    const valCell = sheet.getRange(r, 2);
    valCell.setNumberFormat('@');
    if (editableFlag === 'Yes') {
      valCell.setBackground(ALLO_CONSTANTS.COLORS.EDITABLE_BG);
    } else {
      valCell.setBackground(ALLO_CONSTANTS.COLORS.GRAY_BG);
    }
    const keyName = String(sheet.getRange(r, 1).getValue() || '').trim();
    if (keyName === 'OPERATING_MODE') {
      const vMode = buildListValidation_(['DEMO', 'LIVE'], false);
      if (vMode) valCell.setDataValidation(vMode);
    } else if (keyName === 'ENABLE_LIVE_EMAILS') {
      const vBool = buildListValidation_(['FALSE', 'TRUE'], false);
      if (vBool) valCell.setDataValidation(vBool);
    }
  }
}

/**
 * Sets up Sheet 2: Task Master with validated dropdowns.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 */
function setupTaskMasterSheet_(sheet) {
  if (!sheet) return;
  applyStandardTableHeader_(sheet, TASK_MASTER_HEADERS, [
    95, 200, 260, 150, 210, 210, 210, 160, 115, 175, 115, 90, 95, 105, 145, 165
  ]);

  const maxRows = 200;
  const freqVal = buildListValidation_(['DAILY_WORKING_DAYS', 'EVERY_N_DAYS'], false);
  const proofVal = buildListValidation_(['WHATSAPP_CONFIRMATION', 'TICKET_ID', 'TEXT_OR_LINK'], false);
  const prioVal = buildListValidation_(['High', 'Medium', 'Low'], false);
  const activeVal = buildListValidation_(['Active', 'Inactive'], false);
  const policyVal = buildListValidation_(['COMPLETION_BASED', 'WORKING_DAY_SCHEDULE', 'FIXED_SCHEDULE'], false);

  if (freqVal) sheet.getRange(2, TASK_COL.FREQUENCY_TYPE, maxRows, 1).setDataValidation(freqVal);
  if (proofVal) sheet.getRange(2, TASK_COL.PROOF_TYPE, maxRows, 1).setDataValidation(proofVal);
  if (prioVal) sheet.getRange(2, TASK_COL.PRIORITY, maxRows, 1).setDataValidation(prioVal);
  if (activeVal) sheet.getRange(2, TASK_COL.ACTIVE_STATUS, maxRows, 1).setDataValidation(activeVal);
  if (policyVal) sheet.getRange(2, TASK_COL.RECURRENCE_POLICY, maxRows, 1).setDataValidation(policyVal);

  sheet.getRange(2, TASK_COL.FIRST_DUE_DATE, maxRows, 1).setNumberFormat('@');
  sheet.getRange(2, TASK_COL.DUE_TIME, maxRows, 1).setNumberFormat('@');

  const rules = [];
  const activeRange = sheet.getRange(2, TASK_COL.ACTIVE_STATUS, maxRows, 1);
  const rActive = buildTextCondRule_(activeRange, 'Active', ALLO_CONSTANTS.COLORS.GREEN_BG, ALLO_CONSTANTS.COLORS.GREEN_FG, true);
  const rInactive = buildTextCondRule_(activeRange, 'Inactive', ALLO_CONSTANTS.COLORS.GRAY_BG, ALLO_CONSTANTS.COLORS.GRAY_FG, false);
  if (rActive) rules.push(rActive);
  if (rInactive) rules.push(rInactive);
  if (rules.length > 0) sheet.setConditionalFormatRules(rules);
}

/**
 * Sets up Sheet 3: Employee Workspace with single editable input column & protection.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 */
function setupEmployeeWorkspaceSheet_(sheet) {
  if (!sheet) return;
  applyStandardTableHeader_(sheet, WORKSPACE_HEADERS, [
    155, 90, 150, 195, 95, 145, 145, 85, 105, 175, 250, 210, 145, 125, 250
  ]);

  const maxRows = 500;
  // Clearly distinguish the single editable completion proof column
  const proofRange = sheet.getRange(2, WS_COL.PROOF_INPUT, maxRows, 1);
  proofRange.setBackground(ALLO_CONSTANTS.COLORS.EDITABLE_BG);
  proofRange.setNumberFormat('@');

  // Text formatting for timestamp/date columns to prevent locale drift
  sheet.getRange(2, WS_COL.AVAILABLE_FROM, maxRows, 1).setNumberFormat('@');
  sheet.getRange(2, WS_COL.DUE_AT, maxRows, 1).setNumberFormat('@');
  sheet.getRange(2, WS_COL.COMPLETED_AT, maxRows, 1).setNumberFormat('@');
  sheet.getRange(2, WS_COL.NEXT_DUE_DATE, maxRows, 1).setNumberFormat('@');

  // Conditional formatting for Status column
  const statusRange = sheet.getRange(2, WS_COL.STATUS, maxRows, 1);
  const rules = [
    buildTextCondRule_(statusRange, ALLO_CONSTANTS.STATUS.COMPLETED, ALLO_CONSTANTS.COLORS.GREEN_BG, ALLO_CONSTANTS.COLORS.GREEN_FG, true),
    buildTextCondRule_(statusRange, ALLO_CONSTANTS.STATUS.PENDING, ALLO_CONSTANTS.COLORS.AMBER_BG, ALLO_CONSTANTS.COLORS.AMBER_FG, true),
    buildTextCondRule_(statusRange, ALLO_CONSTANTS.STATUS.OVERDUE, ALLO_CONSTANTS.COLORS.RED_BG, ALLO_CONSTANTS.COLORS.RED_FG, true),
    buildTextCondRule_(statusRange, ALLO_CONSTANTS.STATUS.ESCALATED, ALLO_CONSTANTS.COLORS.PURPLE_BG, ALLO_CONSTANTS.COLORS.PURPLE_FG, true),
    buildTextCondRule_(statusRange, ALLO_CONSTANTS.STATUS.FUTURE, ALLO_CONSTANTS.COLORS.GRAY_BG, ALLO_CONSTANTS.COLORS.GRAY_FG, false)
  ].filter(Boolean);
  if (rules.length > 0) sheet.setConditionalFormatRules(rules);

  // Protect automated columns, leaving column K (PROOF_INPUT) unprotected
  applyWorkspaceProtection_(sheet, maxRows);
  ensureSheetFilter_(sheet, WORKSPACE_HEADERS.length);
  tryCreateEmployeeFilterViews_(sheet);
}

/**
 * Applies sheet protection on Employee Workspace leaving only PROOF_INPUT editable.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 * @param {number} maxRows
 */
function applyWorkspaceProtection_(sheet, maxRows) {
  try {
    if (!sheet.protect) return;
    const protections = sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET);
    let protection = null;
    for (let i = 0; i < protections.length; i++) {
      if (protections[i].getDescription() === 'AlloOps Workspace Automated Columns') {
        protection = protections[i];
        break;
      }
    }
    if (!protection) {
      protection = sheet.protect().setDescription('AlloOps Workspace Automated Columns');
    }
    protection.setUnprotectedRanges([sheet.getRange(2, WS_COL.PROOF_INPUT, maxRows, 1)]);
    protection.setWarningOnly(false);
  } catch (e) {
    // Protection requires editor permission in live GAS; non-fatal in mock/restricted runs
  }
}

/**
 * Sets up Sheet 4: Manager Dashboard with acknowledgement dropdown & notes protection.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 */
function setupManagerDashboardSheet_(sheet) {
  if (!sheet) return;
  applyStandardTableHeader_(sheet, MANAGER_HEADERS, [
    155, 150, 195, 145, 110, 120, 145, 155, 195, 145, 220, 125, 165, 175
  ]);

  const maxRows = 500;
  const ackRange = sheet.getRange(2, MGR_COL.ACK_STATUS, maxRows, 1);
  const notesRange = sheet.getRange(2, MGR_COL.MANAGER_NOTES, maxRows, 1);
  ackRange.setBackground(ALLO_CONSTANTS.COLORS.EDITABLE_BG);
  notesRange.setBackground(ALLO_CONSTANTS.COLORS.EDITABLE_BG);

  const ackVal = buildListValidation_([
    ALLO_CONSTANTS.ACK_STATUS.NOT_REQUIRED,
    ALLO_CONSTANTS.ACK_STATUS.PENDING,
    ALLO_CONSTANTS.ACK_STATUS.ACKNOWLEDGED
  ], false);
  if (ackVal) ackRange.setDataValidation(ackVal);

  const statusRange = sheet.getRange(2, MGR_COL.CURRENT_STATUS, maxRows, 1);
  const resRange = sheet.getRange(2, MGR_COL.RESOLUTION_STATUS, maxRows, 1);
  const escRange = sheet.getRange(2, MGR_COL.LEADERSHIP_STATUS, maxRows, 1);

  const rules = [
    buildTextCondRule_(statusRange, ALLO_CONSTANTS.STATUS.COMPLETED, ALLO_CONSTANTS.COLORS.GREEN_BG, ALLO_CONSTANTS.COLORS.GREEN_FG, true),
    buildTextCondRule_(statusRange, ALLO_CONSTANTS.STATUS.PENDING, ALLO_CONSTANTS.COLORS.AMBER_BG, ALLO_CONSTANTS.COLORS.AMBER_FG, true),
    buildTextCondRule_(statusRange, ALLO_CONSTANTS.STATUS.OVERDUE, ALLO_CONSTANTS.COLORS.RED_BG, ALLO_CONSTANTS.COLORS.RED_FG, true),
    buildTextCondRule_(statusRange, ALLO_CONSTANTS.STATUS.ESCALATED, ALLO_CONSTANTS.COLORS.PURPLE_BG, ALLO_CONSTANTS.COLORS.PURPLE_FG, true),
    buildTextCondRule_(ackRange, ALLO_CONSTANTS.ACK_STATUS.PENDING, ALLO_CONSTANTS.COLORS.AMBER_BG, ALLO_CONSTANTS.COLORS.AMBER_FG, true),
    buildTextCondRule_(ackRange, ALLO_CONSTANTS.ACK_STATUS.ACKNOWLEDGED, ALLO_CONSTANTS.COLORS.BLUE_BG, ALLO_CONSTANTS.COLORS.BLUE_FG, true),
    buildTextCondRule_(resRange, ALLO_CONSTANTS.RES_STATUS.RESOLVED, ALLO_CONSTANTS.COLORS.GREEN_BG, ALLO_CONSTANTS.COLORS.GREEN_FG, true),
    buildTextCondRule_(escRange, ALLO_CONSTANTS.ESC_STATUS.ESCALATED, ALLO_CONSTANTS.COLORS.PURPLE_BG, ALLO_CONSTANTS.COLORS.PURPLE_FG, true)
  ].filter(Boolean);
  if (rules.length > 0) sheet.setConditionalFormatRules(rules);

  try {
    if (sheet.protect) {
      const protections = sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET);
      let prot = null;
      for (let i = 0; i < protections.length; i++) {
        if (protections[i].getDescription() === 'AlloOps Manager Dashboard Automated Columns') {
          prot = protections[i];
          break;
        }
      }
      if (!prot) prot = sheet.protect().setDescription('AlloOps Manager Dashboard Automated Columns');
      prot.setUnprotectedRanges([ackRange, notesRange]);
      prot.setWarningOnly(false);
    }
  } catch (e) {
    // Non-fatal
  }
  ensureSheetFilter_(sheet, MANAGER_HEADERS.length);
}

/**
 * Sets up Sheet 5: Completion History (append-only audit log).
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 */
function setupCompletionHistorySheet_(sheet) {
  if (!sheet) return;
  applyStandardTableHeader_(sheet, HISTORY_HEADERS, [
    175, 155, 90, 190, 150, 210, 145, 145, 240, 120, 110, 155, 125
  ]);

  const maxRows = 500;
  const otRange = sheet.getRange(2, HIST_COL.ON_TIME_LATE, maxRows, 1);
  const rules = [
    buildTextCondRule_(otRange, 'On-Time', ALLO_CONSTANTS.COLORS.GREEN_BG, ALLO_CONSTANTS.COLORS.GREEN_FG, true),
    buildTextCondRule_(otRange, 'Late', ALLO_CONSTANTS.COLORS.RED_BG, ALLO_CONSTANTS.COLORS.RED_FG, true)
  ].filter(Boolean);
  if (rules.length > 0) sheet.setConditionalFormatRules(rules);
  ensureSheetFilter_(sheet, HISTORY_HEADERS.length);
}

/**
 * Sets up Sheet 6: Escalation Log.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 */
function setupEscalationLogSheet_(sheet) {
  if (!sheet) return;
  applyStandardTableHeader_(sheet, ESCALATION_HEADERS, [
    190, 155, 90, 150, 175, 165, 220, 260, 150, 120, 140, 120, 230, 220
  ]);

  const maxRows = 500;
  const delRange = sheet.getRange(2, ESC_COL.DELIVERY_STATUS, maxRows, 1);
  const rules = [
    buildTextCondRule_(delRange, ALLO_CONSTANTS.DELIVERY_STATUS.SENT, ALLO_CONSTANTS.COLORS.GREEN_BG, ALLO_CONSTANTS.COLORS.GREEN_FG, true),
    buildTextCondRule_(delRange, ALLO_CONSTANTS.DELIVERY_STATUS.SIMULATED, ALLO_CONSTANTS.COLORS.BLUE_BG, ALLO_CONSTANTS.COLORS.BLUE_FG, true),
    buildTextCondRule_(delRange, ALLO_CONSTANTS.DELIVERY_STATUS.FAILED, ALLO_CONSTANTS.COLORS.RED_BG, ALLO_CONSTANTS.COLORS.RED_FG, true),
    buildTextCondRule_(delRange, ALLO_CONSTANTS.DELIVERY_STATUS.RESERVED, ALLO_CONSTANTS.COLORS.AMBER_BG, ALLO_CONSTANTS.COLORS.AMBER_FG, true),
    buildTextCondRule_(delRange, ALLO_CONSTANTS.DELIVERY_STATUS.UNKNOWN, ALLO_CONSTANTS.COLORS.PURPLE_BG, ALLO_CONSTANTS.COLORS.PURPLE_FG, true)
  ].filter(Boolean);
  if (rules.length > 0) sheet.setConditionalFormatRules(rules);
  ensureSheetFilter_(sheet, ESCALATION_HEADERS.length);
}

/**
 * Sets up Sheet 8: Test Lab.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 */
function setupTestLabSheet_(sheet) {
  if (!sheet) return;
  applyStandardTableHeader_(sheet, TEST_LAB_HEADERS, [
    75, 220, 260, 260, 260, 150, 85, 280, 220
  ]);

  const maxRows = 100;
  const stRange = sheet.getRange(2, TEST_COL.STATUS, maxRows, 1);
  const rules = [
    buildTextCondRule_(stRange, 'PASS', ALLO_CONSTANTS.COLORS.GREEN_BG, ALLO_CONSTANTS.COLORS.GREEN_FG, true),
    buildTextCondRule_(stRange, 'FAIL', ALLO_CONSTANTS.COLORS.RED_BG, ALLO_CONSTANTS.COLORS.RED_FG, true)
  ].filter(Boolean);
  if (rules.length > 0) sheet.setConditionalFormatRules(rules);
}

/**
 * Sets up Sheet 1: Control Center executive dashboard layout, live formulas, and chart.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 */
function setupControlCenterSheet_(sheet, ss) {
  if (!sheet) return;
  sheet.setHiddenGridlines && sheet.setHiddenGridlines(false);

  const widths = [190, 145, 190, 145, 190, 145, 190, 145];
  for (let c = 0; c < widths.length; c++) {
    sheet.setColumnWidth(c + 1, widths[c]);
  }

  // Banner
  sheet.getRange('A1:H1').merge();
  sheet.getRange('A1').setValue('ALLOOPS — INTELLIGENT RECURRING TASK & ESCALATION CONTROL CENTER')
    .setBackground(ALLO_CONSTANTS.COLORS.NAVY)
    .setFontColor(ALLO_CONSTANTS.COLORS.WHITE)
    .setFontWeight('bold')
    .setFontSize(14)
    .setVerticalAlignment('middle');
  sheet.setRowHeight(1, 42);

  sheet.getRange('A2:H2').merge();
  sheet.getRange('A2').setValue('Allo Innoware Operations Prototype  |  Developed by Priyanshu Singh (VIT Bhopal University)  |  Timezone: Asia/Kolkata (IST)')
    .setBackground(ALLO_CONSTANTS.COLORS.TEAL)
    .setFontColor(ALLO_CONSTANTS.COLORS.WHITE)
    .setFontWeight('bold')
    .setFontSize(10)
    .setVerticalAlignment('middle');
  sheet.setRowHeight(2, 26);

  // Operational Status Strip (Row 4)
  sheet.getRange('A4').setValue('Operating Mode').setFontWeight('bold').setBackground(ALLO_CONSTANTS.COLORS.GRAY_BG);
  sheet.getRange('B4').setFormula("=IFERROR(VLOOKUP(\"OPERATING_MODE\",Configuration!A:B,2,FALSE),\"DEMO\")").setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRange('C4').setValue('Automation Health').setFontWeight('bold').setBackground(ALLO_CONSTANTS.COLORS.GRAY_BG);
  sheet.getRange('D4').setFormula("=IFERROR(VLOOKUP(\"AUTOMATION_HEALTH\",Configuration!A:B,2,FALSE),\"HEALTHY\")").setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRange('E4').setValue('Last Automation Run').setFontWeight('bold').setBackground(ALLO_CONSTANTS.COLORS.GRAY_BG);
  sheet.getRange('F4:H4').merge();
  sheet.getRange('F4').setFormula("=IFERROR(VLOOKUP(\"LAST_SUCCESSFUL_RUN\",Configuration!A:B,2,FALSE),\"Never\")").setHorizontalAlignment('left');
  sheet.setRowHeight(4, 26);

  // KPI Section Header
  sheet.getRange('A6:H6').merge();
  sheet.getRange('A6').setValue('EXECUTIVE KPI SUMMARY (LIVE FORMULAS)')
    .setBackground(ALLO_CONSTANTS.COLORS.NAVY_DARK)
    .setFontColor(ALLO_CONSTANTS.COLORS.WHITE)
    .setFontWeight('bold');
  sheet.setRowHeight(6, 26);

  const kpiCards = [
    ['A7', 'Total Active Tasks', 'B7', "=COUNTIF('Task Master'!N2:N,\"Active\")", ALLO_CONSTANTS.COLORS.BLUE_BG],
    ['C7', 'Tasks Due Today', 'D7', "=COUNTIFS('Employee Workspace'!I2:I,\"<>Completed\",'Employee Workspace'!I2:I,\"<>Future\",'Employee Workspace'!G2:G,TEXT(NOW(),\"yyyy-mm-dd\")&\"*\")", ALLO_CONSTANTS.COLORS.TEAL_LIGHT],
    ['E7', 'Pending Tasks', 'F7', "=COUNTIF('Employee Workspace'!I2:I,\"Pending\")", ALLO_CONSTANTS.COLORS.AMBER_BG],
    ['G7', 'Overdue Tasks', 'H7', "=COUNTIF('Employee Workspace'!I2:I,\"Overdue\")+COUNTIF('Employee Workspace'!I2:I,\"Escalated\")", ALLO_CONSTANTS.COLORS.RED_BG],
    ['A8', 'Completed Cycles', 'B8', "=COUNTIF('Employee Workspace'!I2:I,\"Completed\")", ALLO_CONSTANTS.COLORS.GREEN_BG],
    ['C8', 'On-Time Completion %', 'D8', "=IFERROR(COUNTIF('Completion History'!K2:K,\"On-Time\")/COUNTA('Completion History'!A2:A),0)", ALLO_CONSTANTS.COLORS.GREEN_BG],
    ['E8', 'Manager Ack Pending', 'F8', "=COUNTIFS('Manager Dashboard'!H2:H,\"Pending\",'Manager Dashboard'!L2:L,\"<>Resolved\")", ALLO_CONSTANTS.COLORS.AMBER_BG],
    ['G8', 'Leadership Escalations', 'H8', "=COUNTIF('Manager Dashboard'!N2:N,\"Escalated\")", ALLO_CONSTANTS.COLORS.PURPLE_BG]
  ];

  for (let k = 0; k < kpiCards.length; k++) {
    const labelCell = sheet.getRange(kpiCards[k][0]);
    const valCell = sheet.getRange(kpiCards[k][2]);
    labelCell.setValue(kpiCards[k][1]).setFontWeight('bold').setBackground(ALLO_CONSTANTS.COLORS.ALT_ROW).setVerticalAlignment('middle');
    valCell.setFormula(kpiCards[k][3]).setFontWeight('bold').setFontSize(12).setBackground(kpiCards[k][4]).setHorizontalAlignment('center').setVerticalAlignment('middle');
  }
  sheet.getRange('D8').setNumberFormat('0.0%');
  sheet.setRowHeight(7, 30);
  sheet.setRowHeight(8, 30);

  // Employee-wise Pending Workload & Completion Performance (Rows 10-16)
  sheet.getRange('A10:D10').merge();
  sheet.getRange('A10').setValue('EMPLOYEE WORKLOAD & PERFORMANCE')
    .setBackground(ALLO_CONSTANTS.COLORS.NAVY).setFontColor(ALLO_CONSTANTS.COLORS.WHITE).setFontWeight('bold');
  sheet.getRange('E10:H10').merge();
  sheet.getRange('E10').setValue('ESCALATION & STATUS DISTRIBUTION')
    .setBackground(ALLO_CONSTANTS.COLORS.NAVY).setFontColor(ALLO_CONSTANTS.COLORS.WHITE).setFontWeight('bold');

  sheet.getRange('A11:D11').setValues([['Employee', 'Pending / Open', 'Overdue / Esc', 'Completed (On-Time %)']])
    .setBackground(ALLO_CONSTANTS.COLORS.GRAY_BG).setFontWeight('bold');
  sheet.getRange('E11:H11').setValues([['Metric / Status', 'Count', 'Escalation Category', 'Count']])
    .setBackground(ALLO_CONSTANTS.COLORS.GRAY_BG).setFontWeight('bold');

  // Status distribution summary table (E12:F16) used by native chart + Escalation Summary (G12:H16)
  const distRows = [
    ['Pending', "=COUNTIF('Employee Workspace'!I2:I,\"Pending\")", 'Manager Alerts Sent', "=COUNTIF('Escalation Log'!F2:F,\"MANAGER_ALERT\")"],
    ['Overdue', "=COUNTIF('Employee Workspace'!I2:I,\"Overdue\")", 'Pending Manager Ack', "=COUNTIFS('Manager Dashboard'!H2:H,\"Pending\",'Manager Dashboard'!L2:L,\"<>Resolved\")"],
    ['Escalated', "=COUNTIF('Employee Workspace'!I2:I,\"Escalated\")", 'Acked / Unresolved', "=COUNTIFS('Manager Dashboard'!H2:H,\"Acknowledged\",'Manager Dashboard'!L2:L,\"<>Resolved\")"],
    ['Completed', "=COUNTIF('Employee Workspace'!I2:I,\"Completed\")", 'Leadership Escalated', "=COUNTIF('Escalation Log'!F2:F,\"LEADERSHIP_ESCALATION\")"],
    ['Future', "=COUNTIF('Employee Workspace'!I2:I,\"Future\")", 'Resolved Issues', "=COUNTIF('Manager Dashboard'!L2:L,\"Resolved\")"]
  ];
  for (let d = 0; d < distRows.length; d++) {
    const rowNum = 12 + d;
    sheet.getRange(rowNum, 5).setValue(distRows[d][0]);
    sheet.getRange(rowNum, 6).setFormula(distRows[d][1]).setHorizontalAlignment('center');
    sheet.getRange(rowNum, 7).setValue(distRows[d][2]);
    sheet.getRange(rowNum, 8).setFormula(distRows[d][3]).setHorizontalAlignment('center');
  }

  // Concise Getting-Started Guide (Rows 18-24)
  sheet.getRange('A18:D18').merge();
  sheet.getRange('A18').setValue('QUICK GETTING-STARTED GUIDE')
    .setBackground(ALLO_CONSTANTS.COLORS.TEAL).setFontColor(ALLO_CONSTANTS.COLORS.WHITE).setFontWeight('bold');
  const guideLines = [
    ['1. Review Tasks:', 'Inspect recurring tasks & policies in "Task Master" (4 required + synthetic demo scenarios).'],
    ['2. Employee Action:', 'Employees enter proof ONLY in Column K of "Employee Workspace" (Ticket ID or WhatsApp confirmation).'],
    ['3. Manager SLA:', 'Overdue tasks trigger Manager Alerts after 17:00 IST. Acknowledge in "Manager Dashboard" Col H before 18:00 IST.'],
    ['4. Leadership SLA:', 'Unacknowledged >18:00 IST or acknowledged-unresolved >10:00 next working day escalates to Leadership.'],
    ['5. Automation:', 'Run AlloOps > "Install Automation Triggers" for 5-min execution, or use "Run Automation Now" manually.'],
    ['6. Safe Testing:', 'DEMO mode never emails external recipients. Run AlloOps > "Run All Eight Assignment Tests" to verify in "Test Lab".']
  ];
  for (let g = 0; g < guideLines.length; g++) {
    const r = 19 + g;
    sheet.getRange(r, 1).setValue(guideLines[g][0]).setFontWeight('bold').setBackground(ALLO_CONSTANTS.COLORS.TEAL_SOFT);
    sheet.getRange(r, 2, 1, 3).merge().setValue(guideLines[g][1]).setWrap(true);
    sheet.setRowHeight(r, 24);
  }

  // Native Chart (Status Distribution) placed cleanly at E18:H31 if supported and not already present
  try {
    if (sheet.getCharts && sheet.newChart && sheet.getCharts().length === 0) {
      const chart = sheet.newChart()
        .setChartType(Charts.ChartType.PIE)
        .addRange(sheet.getRange('E11:F16'))
        .setPosition(18, 5, 0, 0)
        .setOption('title', 'Cycle Status Distribution')
        .setOption('pieHole', 0.4)
        .setOption('colors', ['#F59E0B', '#EF4444', '#8B5CF6', '#10B981', '#94A3B8'])
        .setOption('width', 460)
        .setOption('height', 260)
        .build();
      sheet.insertChart(chart);
    }
  } catch (e) {
    // Charts API optional in headless/mock contexts
  }
}

/**
 * Ensures a standard filter exists on the header/data range of a sheet.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 * @param {number} numCols
 */
function ensureSheetFilter_(sheet, numCols) {
  try {
    if (!sheet.getFilter || !sheet.getRange) return;
    if (!sheet.getFilter()) {
      const rows = Math.max(2, sheet.getLastRow());
      sheet.getRange(1, 1, rows, numCols).createFilter();
    }
  } catch (e) {
    // Ignore filter creation errors
  }
}

/**
 * Attempts to create per-employee Filter Views when Google Sheets Advanced Service is enabled.
 * Falls back gracefully when running without Advanced Service.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 */
function tryCreateEmployeeFilterViews_(sheet) {
  try {
    if (typeof Sheets === 'undefined' || !Sheets.Spreadsheets || !Sheets.Spreadsheets.batchUpdate) {
      return;
    }
    const ss = sheet.getParent();
    const ssId = ss.getId();
    const sheetId = sheet.getSheetId();
    const existing = Sheets.Spreadsheets.get(ssId, { fields: 'sheets(properties(sheetId),filterViews(title))' });
    const existingTitles = {};
    if (existing && existing.sheets) {
      for (let i = 0; i < existing.sheets.length; i++) {
        if (existing.sheets[i].properties.sheetId === sheetId && existing.sheets[i].filterViews) {
          for (let f = 0; f < existing.sheets[i].filterViews.length; f++) {
            existingTitles[existing.sheets[i].filterViews[f].title] = true;
          }
        }
      }
    }
    const employees = ['Employee A (Demo)', 'Employee B (Demo)', 'Employee C (Demo)', 'Employee D (Demo)'];
    const requests = [];
    for (let e = 0; e < employees.length; e++) {
      const title = 'Workspace - ' + employees[e];
      if (existingTitles[title]) continue;
      requests.push({
        addFilterView: {
          filter: {
            title: title,
            range: { sheetId: sheetId, startRowIndex: 0, startColumnIndex: 0, endColumnIndex: WORKSPACE_HEADERS.length },
            criteria: {
              2: { visibleValues: [employees[e]] }
            }
          }
        }
      });
    }
    if (requests.length > 0) {
      Sheets.Spreadsheets.batchUpdate({ requests: requests }, ssId);
    }
  } catch (e) {
    // Optional enhancement when Advanced Sheets Service is enabled
  }
}

/**
 * Seeds the demonstration dataset (4 required tasks + synthetic SLA edge cases).
 * Safe to run on an initialized sheet; avoids duplicating existing Task IDs.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @param {Date=} optNow
 * @return {{tasksSeeded:number,cyclesCreated:number}}
 */
function seedDemoData(optSs, optNow) {
  return withScriptLock(function () {
    const ss = getSpreadsheet_(optSs);
    setupAlloOps(ss);
    const now = optNow || AlloClock.now();
    const cfg = getConfigurationMap(ss);
    const todayIst = getIstParts(now);
    const todayDate = makeIstDate(todayIst.year, todayIst.month, todayIst.day, 0, 0, 0);

    // Find a valid working day on/before today for daily demo baseline
    const prevWorkDay = getPreviousWorkingDay_(todayDate, cfg);
    const todayStr = todayIst.dateStr;
    const prevWorkDayStr = formatIstDate(prevWorkDay);
    const futureWorkDayStr = formatIstDate(addCalendarDaysIst(todayDate, 10));

    const taskSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.TASK_MASTER);
    const existingTasks = readSheetRows_(taskSheet, TASK_MASTER_HEADERS.length);
    const existingIds = {};
    for (let i = 0; i < existingTasks.length; i++) {
      existingIds[String(existingTasks[i].values[TASK_COL.TASK_ID - 1]).trim()] = true;
    }

    const createdAt = formatIstDateTime(now);
    const demoTasks = [
      [
        'TSK-001', 'Daily Operations Update',
        'Post daily operations summary on team WhatsApp group and enter confirmation attestation.',
        'Employee A (Demo)', 'employee.a.demo@allo-ops.example',
        cfg.MANAGER_EMAIL, cfg.LEADERSHIP_EMAIL,
        ALLO_CONSTANTS.FREQ_TYPES.DAILY_WORKING_DAYS, 1,
        ALLO_CONSTANTS.PROOF_TYPES.WHATSAPP_CONFIRMATION,
        todayStr, '17:00', 'High', 'Active', createdAt,
        ALLO_CONSTANTS.POLICIES.WORKING_DAY_SCHEDULE
      ],
      [
        'TSK-002', 'Portal Task A',
        'Complete weekly Portal Task A reconciliation and record valid Ticket ID.',
        'Employee B (Demo)', 'employee.b.demo@allo-ops.example',
        cfg.MANAGER_EMAIL, cfg.LEADERSHIP_EMAIL,
        ALLO_CONSTANTS.FREQ_TYPES.EVERY_N_DAYS, 7,
        ALLO_CONSTANTS.PROOF_TYPES.TICKET_ID,
        todayStr, '17:00', 'High', 'Active', createdAt,
        ALLO_CONSTANTS.POLICIES.COMPLETION_BASED
      ],
      [
        'TSK-003', 'Portal Task B',
        'Complete bi-weekly Portal Task B vendor audit and enter Ticket ID.',
        'Employee C (Demo)', 'employee.c.demo@allo-ops.example',
        cfg.MANAGER_EMAIL, cfg.LEADERSHIP_EMAIL,
        ALLO_CONSTANTS.FREQ_TYPES.EVERY_N_DAYS, 15,
        ALLO_CONSTANTS.PROOF_TYPES.TICKET_ID,
        todayStr, '17:00', 'Medium', 'Active', createdAt,
        ALLO_CONSTANTS.POLICIES.COMPLETION_BASED
      ],
      [
        'TSK-004', 'Portal Task C',
        'Complete monthly Portal Task C compliance filing and enter Ticket ID.',
        'Employee D (Demo)', 'employee.d.demo@allo-ops.example',
        cfg.MANAGER_EMAIL, cfg.LEADERSHIP_EMAIL,
        ALLO_CONSTANTS.FREQ_TYPES.EVERY_N_DAYS, 30,
        ALLO_CONSTANTS.PROOF_TYPES.TICKET_ID,
        futureWorkDayStr, '17:00', 'Medium', 'Active', createdAt,
        ALLO_CONSTANTS.POLICIES.COMPLETION_BASED
      ],
      [
        'TSK-005', 'Vendor Ticket Audit (Demo Overdue)',
        'Synthetic demo task showcasing same-day overdue alert and manager acknowledgement.',
        'Employee B (Demo)', 'employee.b.demo@allo-ops.example',
        cfg.MANAGER_EMAIL, cfg.LEADERSHIP_EMAIL,
        ALLO_CONSTANTS.FREQ_TYPES.EVERY_N_DAYS, 7,
        ALLO_CONSTANTS.PROOF_TYPES.TICKET_ID,
        prevWorkDayStr, '17:00', 'High', 'Active', createdAt,
        ALLO_CONSTANTS.POLICIES.COMPLETION_BASED
      ],
      [
        'TSK-006', 'Inventory Sync Check (Demo Escalated)',
        'Synthetic demo task showcasing leadership escalation past 18:00 SLA.',
        'Employee C (Demo)', 'employee.c.demo@allo-ops.example',
        cfg.MANAGER_EMAIL, cfg.LEADERSHIP_EMAIL,
        ALLO_CONSTANTS.FREQ_TYPES.EVERY_N_DAYS, 15,
        ALLO_CONSTANTS.PROOF_TYPES.TICKET_ID,
        prevWorkDayStr, '17:00', 'High', 'Active', createdAt,
        ALLO_CONSTANTS.POLICIES.COMPLETION_BASED
      ],
      [
        'TSK-007', 'Legacy Archive Sync (Inactive Demo)',
        'Inactive task demonstrating exclusion from cycle generation and alerts.',
        'Employee D (Demo)', 'employee.d.demo@allo-ops.example',
        cfg.MANAGER_EMAIL, cfg.LEADERSHIP_EMAIL,
        ALLO_CONSTANTS.FREQ_TYPES.EVERY_N_DAYS, 30,
        ALLO_CONSTANTS.PROOF_TYPES.TICKET_ID,
        todayStr, '17:00', 'Low', 'Inactive', createdAt,
        ALLO_CONSTANTS.POLICIES.COMPLETION_BASED
      ]
    ];

    let seeded = 0;
    for (let t = 0; t < demoTasks.length; t++) {
      if (!existingIds[demoTasks[t][0]]) {
        const nextRow = Math.max(2, taskSheet.getLastRow() + 1);
        taskSheet.getRange(nextRow, 1, 1, TASK_MASTER_HEADERS.length).setValues([demoTasks[t]]);
        writeLiteralCell_(taskSheet, nextRow, TASK_COL.FIRST_DUE_DATE, demoTasks[t][TASK_COL.FIRST_DUE_DATE - 1]);
        writeLiteralCell_(taskSheet, nextRow, TASK_COL.DUE_TIME, demoTasks[t][TASK_COL.DUE_TIME - 1]);
        seeded++;
      }
    }

    const genRes = generateInitialCycles(ss, now);

    // Seed one historical completed cycle for TSK-001 (yesterday) if Completion History is empty
    const histSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.COMPLETION_HISTORY);
    if (histSheet && histSheet.getLastRow() < 2) {
      const prevCycleId = 'TSK-001-' + prevWorkDayStr.replace(/-/g, '');
      const prevDue = prevWorkDayStr + ' 17:00';
      const prevCompleted = prevWorkDayStr + ' 16:35';
      histSheet.appendRow([
        'CMP-' + prevCycleId, prevCycleId, 'TSK-001', 'Daily Operations Update',
        'Employee A (Demo)', 'employee.a.demo@allo-ops.example',
        prevDue, prevCompleted, 'POSTED | Operations update | 16:35',
        ALLO_CONSTANTS.STATUS.COMPLETED, 'On-Time',
        'TSK-001-' + todayStr.replace(/-/g, ''), todayStr
      ]);
    }

    // Run automation once to classify overdue/alert/escalation states cleanly on demo tasks
    runAutomationInternal_(ss, now);
    refreshDashboard(ss);

    return { tasksSeeded: seeded, cyclesCreated: genRes.createdCount };
  });
}

/**
 * Resets operational demo sheets (preserving Configuration and Test Lab) and reloads fresh demo data.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @param {boolean=} optSkipConfirm
 * @return {boolean}
 */
function resetDemoData(optSs, optSkipConfirm) {
  if (!optSkipConfirm) {
    try {
      const ui = SpreadsheetApp.getUi();
      const resp = ui.alert(
        'Reset Demo Data',
        'This will clear Task Master, Employee Workspace, Manager Dashboard, Completion History, and Escalation Log, then reload fresh synthetic demo data. Continue?',
        ui.ButtonSet.YES_NO
      );
      if (resp !== ui.Button.YES) return false;
    } catch (e) {
      // Non-UI execution allowed when no UI exists
    }
  }

  return withScriptLock(function () {
    const ss = getSpreadsheet_(optSs);
    const sheetsToClear = [
      ALLO_CONSTANTS.SHEETS.TASK_MASTER,
      ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE,
      ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD,
      ALLO_CONSTANTS.SHEETS.COMPLETION_HISTORY,
      ALLO_CONSTANTS.SHEETS.ESCALATION_LOG
    ];
    for (let i = 0; i < sheetsToClear.length; i++) {
      const sh = ss.getSheetByName(sheetsToClear[i]);
      if (sh && sh.getLastRow() >= 2) {
        sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
      }
    }
    seedDemoData(ss);
    return true;
  });
}

/**
 * Helper to get previous working day strictly before `date`.
 * @param {Date} date
 * @param {Object<string, string>} cfg
 * @return {Date}
 */
function getPreviousWorkingDay_(date, cfg) {
  const p = getIstParts(date);
  for (let offset = 1; offset <= 30; offset++) {
    const candidate = makeIstDate(p.year, p.month, p.day - offset, p.hour, p.minute, 0);
    if (isWorkingDay(candidate, cfg)) return candidate;
  }
  return addCalendarDaysIst(date, -1);
}
