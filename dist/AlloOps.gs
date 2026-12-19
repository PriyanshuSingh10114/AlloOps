/**
 * ============================================================================
 * AlloOps — Intelligent Recurring Task & Escalation System
 * Single-File Deployable Google Apps Script Bundle
 * Developed By: Priyanshu Singh (VIT Bhopal University)
 * Assignment: Allo Innoware AI Operations / Founder's Office
 * ============================================================================
 * Deployment: Paste this entire file into Extensions -> Apps Script -> Code.gs,
 * save, run setupAlloOps(), authorize permissions, reload the sheet, and
 * use the "AlloOps" custom menu.
 * ============================================================================
 */

// >>> BEGIN MODULE: Utils.gs
/**
 * @fileoverview Core constants, IST date/time helpers, configuration management,
 * concurrency locking, formula-injection sanitization, and sheet data utilities.
 * Project: AlloOps — Intelligent Recurring Task & Escalation System
 * Author: Priyanshu Singh (VIT Bhopal University)
 */

var ALLO_CONSTANTS = {
  APP_NAME: 'AlloOps',
  APP_VERSION: '1.0.0',
  TIMEZONE: 'Asia/Kolkata',
  IST_OFFSET_MS: 330 * 60 * 1000,
  SHEETS: {
    CONTROL_CENTER: 'Control Center',
    TASK_MASTER: 'Task Master',
    EMPLOYEE_WORKSPACE: 'Employee Workspace',
    MANAGER_DASHBOARD: 'Manager Dashboard',
    COMPLETION_HISTORY: 'Completion History',
    ESCALATION_LOG: 'Escalation Log',
    CONFIGURATION: 'Configuration',
    TEST_LAB: 'Test Lab'
  },
  COLORS: {
    NAVY: '#1B365D',
    NAVY_DARK: '#0F2342',
    TEAL: '#0D9488',
    TEAL_LIGHT: '#CCFBF1',
    TEAL_SOFT: '#F0FDFA',
    WHITE: '#FFFFFF',
    ALT_ROW: '#F8FAFC',
    BORDER: '#CBD5E1',
    MUTED_TEXT: '#64748B',
    DARK_TEXT: '#0F172A',
    EDITABLE_BG: '#FEFCE8',
    EDITABLE_BORDER: '#D97706',
    GREEN_BG: '#DCFCE7',
    GREEN_FG: '#166534',
    AMBER_BG: '#FEF3C7',
    AMBER_FG: '#92400E',
    RED_BG: '#FEE2E2',
    RED_FG: '#991B1B',
    PURPLE_BG: '#F3E8FF',
    PURPLE_FG: '#6B21A8',
    GRAY_BG: '#F1F5F9',
    GRAY_FG: '#475569',
    BLUE_BG: '#DBEAFE',
    BLUE_FG: '#1E40AF'
  },
  STATUS: {
    FUTURE: 'Future',
    PENDING: 'Pending',
    OVERDUE: 'Overdue',
    ESCALATED: 'Escalated',
    COMPLETED: 'Completed'
  },
  ACK_STATUS: {
    NOT_REQUIRED: 'Not Required',
    PENDING: 'Pending',
    ACKNOWLEDGED: 'Acknowledged'
  },
  RES_STATUS: {
    OPEN: 'Open',
    IN_PROGRESS: 'In Progress',
    RESOLVED: 'Resolved'
  },
  ESC_STATUS: {
    NONE: 'None',
    PENDING: 'Pending Escalation',
    ESCALATED: 'Escalated',
    SUPPRESSED: 'Suppressed - Completed',
    RESOLVED: 'Resolved'
  },
  DELIVERY_STATUS: {
    RESERVED: 'RESERVED',
    SENT: 'SENT',
    SIMULATED: 'SIMULATED',
    FAILED: 'FAILED',
    UNKNOWN: 'UNKNOWN',
    RESOLVED: 'RESOLVED'
  },
  FREQ_TYPES: {
    DAILY_WORKING_DAYS: 'DAILY_WORKING_DAYS',
    EVERY_N_DAYS: 'EVERY_N_DAYS'
  },
  POLICIES: {
    COMPLETION_BASED: 'COMPLETION_BASED',
    WORKING_DAY_SCHEDULE: 'WORKING_DAY_SCHEDULE',
    FIXED_SCHEDULE: 'FIXED_SCHEDULE'
  },
  PROOF_TYPES: {
    WHATSAPP_CONFIRMATION: 'WHATSAPP_CONFIRMATION',
    TICKET_ID: 'TICKET_ID',
    TEXT_OR_LINK: 'TEXT_OR_LINK'
  },
  EVENT_TYPES: {
    MANAGER_ALERT: 'MANAGER_ALERT',
    LEADERSHIP_ESCALATION: 'LEADERSHIP_ESCALATION',
    RESOLUTION: 'RESOLUTION',
    SMOKE_TEST: 'SMOKE_TEST'
  },
  MODES: {
    DEMO: 'DEMO',
    LIVE: 'LIVE'
  },
  DAY_NAMES: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
};

const TASK_MASTER_HEADERS = [
  'Task ID', 'Task Name', 'Description', 'Employee Name', 'Employee Email',
  'Manager Email', 'Leadership Email', 'Frequency Type', 'Recurrence Days',
  'Proof Type', 'First Due Date', 'Due Time', 'Priority', 'Active Status',
  'Created At', 'Recurrence Policy'
];

const WORKSPACE_HEADERS = [
  'Cycle ID', 'Task ID', 'Employee', 'Task Name', 'Cycle Number',
  'Available From', 'Due Date and Time', 'Priority', 'Status', 'Required Proof',
  'Ticket ID / Completion Proof', 'Completed By', 'Completed At',
  'Next Due Date', 'Validation Message'
];

const MANAGER_HEADERS = [
  'Cycle ID', 'Employee', 'Task', 'Due Date and Time', 'Current Status',
  'Overdue Duration', 'Manager Alert Sent At', 'Acknowledgement Status',
  'Acknowledged By', 'Acknowledged At', 'Manager Notes', 'Resolution Status',
  'Leadership Escalation Deadline', 'Leadership Escalation Status'
];

const HISTORY_HEADERS = [
  'Completion ID', 'Cycle ID', 'Task ID', 'Task Name', 'Employee',
  'Completed By', 'Scheduled Due At', 'Completed At', 'Completion Proof',
  'Completion Status', 'On-Time / Late', 'Next Cycle ID', 'Next Due Date'
];

const ESCALATION_HEADERS = [
  'Event ID', 'Cycle ID', 'Task ID', 'Employee', 'Escalation Level',
  'Event Type', 'Recipient', 'Subject', 'Event Timestamp', 'Delivery Status',
  'Acknowledgement Status', 'Resolution Status', 'Idempotency Key', 'Error Details'
];

const CONFIG_HEADERS = ['Setting Key', 'Setting Value', 'Description', 'Editable'];

const TEST_LAB_HEADERS = [
  'Test ID', 'Test Name', 'Scenario', 'Expected Result', 'Actual Result',
  'Execution Timestamp', 'Status', 'Evidence', 'Failure Details'
];

/**
 * Column index maps (1-based for Sheets API, 0-based via -1 for row arrays).
 */
const TASK_COL = {
  TASK_ID: 1, TASK_NAME: 2, DESCRIPTION: 3, EMPLOYEE_NAME: 4, EMPLOYEE_EMAIL: 5,
  MANAGER_EMAIL: 6, LEADERSHIP_EMAIL: 7, FREQUENCY_TYPE: 8, RECURRENCE_DAYS: 9,
  PROOF_TYPE: 10, FIRST_DUE_DATE: 11, DUE_TIME: 12, PRIORITY: 13, ACTIVE_STATUS: 14,
  CREATED_AT: 15, RECURRENCE_POLICY: 16
};

const WS_COL = {
  CYCLE_ID: 1, TASK_ID: 2, EMPLOYEE: 3, TASK_NAME: 4, CYCLE_NUMBER: 5,
  AVAILABLE_FROM: 6, DUE_AT: 7, PRIORITY: 8, STATUS: 9, REQUIRED_PROOF: 10,
  PROOF_INPUT: 11, COMPLETED_BY: 12, COMPLETED_AT: 13, NEXT_DUE_DATE: 14,
  VALIDATION_MSG: 15
};

const MGR_COL = {
  CYCLE_ID: 1, EMPLOYEE: 2, TASK: 3, DUE_AT: 4, CURRENT_STATUS: 5,
  OVERDUE_DURATION: 6, ALERT_SENT_AT: 7, ACK_STATUS: 8, ACK_BY: 9,
  ACK_AT: 10, MANAGER_NOTES: 11, RESOLUTION_STATUS: 12,
  LEADERSHIP_DEADLINE: 13, LEADERSHIP_STATUS: 14
};

const HIST_COL = {
  COMPLETION_ID: 1, CYCLE_ID: 2, TASK_ID: 3, TASK_NAME: 4, EMPLOYEE: 5,
  COMPLETED_BY: 6, SCHEDULED_DUE_AT: 7, COMPLETED_AT: 8, PROOF: 9,
  COMPLETION_STATUS: 10, ON_TIME_LATE: 11, NEXT_CYCLE_ID: 12, NEXT_DUE_DATE: 13
};

const ESC_COL = {
  EVENT_ID: 1, CYCLE_ID: 2, TASK_ID: 3, EMPLOYEE: 4, ESCALATION_LEVEL: 5,
  EVENT_TYPE: 6, RECIPIENT: 7, SUBJECT: 8, EVENT_TIMESTAMP: 9,
  DELIVERY_STATUS: 10, ACK_STATUS: 11, RESOLUTION_STATUS: 12,
  IDEMPOTENCY_KEY: 13, ERROR_DETAILS: 14
};

const TEST_COL = {
  TEST_ID: 1, TEST_NAME: 2, SCENARIO: 3, EXPECTED: 4, ACTUAL: 5,
  EXECUTED_AT: 6, STATUS: 7, EVIDENCE: 8, FAILURE_DETAILS: 9
};

/**
 * Injectable deterministic clock for testing SLA timings without waiting.
 */
var AlloClock = {
  _fixedMs: null,
  /**
   * Returns current Date (or injected synthetic Date when set).
   * @return {Date}
   */
  now: function () {
    return this._fixedMs !== null ? new Date(this._fixedMs) : new Date();
  },
  /**
   * Sets synthetic clock to a Date or IST datetime string.
   * @param {Date|string|number} value
   */
  set: function (value) {
    if (value instanceof Date) {
      this._fixedMs = value.getTime();
    } else if (typeof value === 'number') {
      this._fixedMs = value;
    } else {
      const parsed = parseIstDateTime(value);
      if (!parsed) throw new Error('AlloClock.set invalid date: ' + value);
      this._fixedMs = parsed.getTime();
    }
  },
  /**
   * Resets clock back to real system time.
   */
  reset: function () {
    this._fixedMs = null;
  }
};

/**
 * Runtime overrides used exclusively by isolated unit/integration tests.
 */
var AlloRuntime = {
  spreadsheetOverride: null,
  mailerOverride: null,
  actorOverride: null,
  lockOverride: null
};

/**
 * Returns the active spreadsheet (or test-isolated override if active).
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @return {GoogleAppsScript.Spreadsheet.Spreadsheet}
 */
function getSpreadsheet_(optSs) {
  if (optSs) return optSs;
  if (AlloRuntime.spreadsheetOverride) return AlloRuntime.spreadsheetOverride;
  return SpreadsheetApp.getActiveSpreadsheet();
}

/**
 * Zero-pads an integer to specified width.
 * @param {number} num
 * @param {number} width
 * @return {string}
 */
function padZero_(num, width) {
  let s = String(Math.floor(Math.abs(num)));
  while (s.length < width) s = '0' + s;
  return s;
}

/**
 * Extracts calendar and clock components in Asia/Kolkata (+05:30).
 * @param {Date} date
 * @return {{year:number,month:number,day:number,hour:number,minute:number,second:number,dayOfWeek:number,dateStr:string,timeStr:string,dateTimeStr:string,compactDate:string}}
 */
function getIstParts(date) {
  const d = date instanceof Date ? date : parseIstDateTime(date);
  const shifted = new Date(d.getTime() + ALLO_CONSTANTS.IST_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();
  const dayOfWeek = shifted.getUTCDay();
  const dateStr = year + '-' + padZero_(month, 2) + '-' + padZero_(day, 2);
  const timeStr = padZero_(hour, 2) + ':' + padZero_(minute, 2);
  const dateTimeStr = dateStr + ' ' + timeStr;
  const compactDate = '' + year + padZero_(month, 2) + padZero_(day, 2);
  return {
    year: year, month: month, day: day,
    hour: hour, minute: minute, second: second,
    dayOfWeek: dayOfWeek,
    dateStr: dateStr, timeStr: timeStr,
    dateTimeStr: dateTimeStr, compactDate: compactDate
  };
}

/**
 * Constructs a UTC Date corresponding to the given IST wall-clock components.
 * @param {number} year
 * @param {number} month 1-12
 * @param {number} day 1-31
 * @param {number=} hour 0-23
 * @param {number=} minute 0-59
 * @param {number=} second 0-59
 * @return {Date}
 */
function makeIstDate(year, month, day, hour, minute, second) {
  const h = hour || 0;
  const m = minute || 0;
  const s = second || 0;
  const utcMs = Date.UTC(year, month - 1, day, h, m, s) - ALLO_CONSTANTS.IST_OFFSET_MS;
  return new Date(utcMs);
}

/**
 * Parses an IST date/time value ('YYYY-MM-DD', 'YYYY-MM-DD HH:mm', 'YYYY-MM-DD HH:mm:ss', or Date).
 * @param {Date|string} val
 * @param {string=} defaultTimeStr Optional HH:mm fallback when only date is provided
 * @return {Date|null}
 */
function parseIstDateTime(val, defaultTimeStr) {
  if (val === null || val === undefined || val === '') return null;
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? null : new Date(val.getTime());
  }
  const str = String(val).trim();
  if (!str) return null;

  // Handle ISO strings with timezone offset or Z
  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
    const iso = new Date(str);
    return isNaN(iso.getTime()) ? null : iso;
  }

  const m = str.match(/^(\d{4})-(\d{2})-(\d{2})(?:[\sT]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (!m) return null;

  const year = parseInt(m[1], 10);
  const month = parseInt(m[2], 10);
  const day = parseInt(m[3], 10);
  let hour = 0;
  let minute = 0;
  const second = m[6] ? parseInt(m[6], 10) : 0;

  if (m[4] !== undefined && m[5] !== undefined) {
    hour = parseInt(m[4], 10);
    minute = parseInt(m[5], 10);
  } else if (defaultTimeStr) {
    const tm = parseTimeParts_(defaultTimeStr);
    hour = tm.hour;
    minute = tm.minute;
  }
  return makeIstDate(year, month, day, hour, minute, second);
}

/**
 * Parses 'HH:mm' into {hour, minute}.
 * @param {string} timeStr
 * @return {{hour:number,minute:number}}
 */
function parseTimeParts_(timeStr) {
  const s = String(timeStr || '17:00').trim();
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return { hour: 17, minute: 0 };
  const h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  if (h < 0 || h > 23 || min < 0 || min > 59) return { hour: 17, minute: 0 };
  return { hour: h, minute: min };
}

/**
 * Formats a Date as 'YYYY-MM-DD' in Asia/Kolkata.
 * @param {Date|string} date
 * @return {string}
 */
function formatIstDate(date) {
  if (!date) return '';
  const d = parseIstDateTime(date);
  return d ? getIstParts(d).dateStr : '';
}

/**
 * Formats a Date as 'YYYY-MM-DD HH:mm' in Asia/Kolkata.
 * @param {Date|string} date
 * @return {string}
 */
function formatIstDateTime(date) {
  if (!date) return '';
  const d = parseIstDateTime(date);
  return d ? getIstParts(d).dateTimeStr : '';
}

/**
 * Formats a Date as 'YYYY-MM-DD HH:mm:ss' in Asia/Kolkata.
 * @param {Date|string} date
 * @return {string}
 */
function formatIstDateTimeSec(date) {
  if (!date) return '';
  const d = parseIstDateTime(date);
  if (!d) return '';
  const p = getIstParts(d);
  return p.dateStr + ' ' + p.timeStr + ':' + padZero_(p.second, 2);
}

/**
 * Adds N calendar days to an IST date while preserving IST wall-clock time.
 * @param {Date} date
 * @param {number} days
 * @return {Date}
 */
function addCalendarDaysIst(date, days) {
  const p = getIstParts(date);
  return makeIstDate(p.year, p.month, p.day + days, p.hour, p.minute, p.second);
}

/**
 * Formats overdue duration in human-readable form.
 * @param {number} diffMs Positive milliseconds overdue
 * @return {string}
 */
function formatOverdueDuration(diffMs) {
  if (!diffMs || diffMs <= 0) return 'On Track';
  const totalMinutes = Math.floor(diffMs / 60000);
  if (totalMinutes < 1) return '< 1m';
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  const parts = [];
  if (days > 0) parts.push(days + 'd');
  if (hours > 0 || days > 0) parts.push(hours + 'h');
  parts.push(mins + 'm');
  return parts.join(' ');
}

/**
 * Normalizes a spreadsheet cell time value ('17:00', Date, etc.) to 'HH:mm'.
 * @param {*} val
 * @param {string=} fallback
 * @return {string}
 */
function normalizeTimeString_(val, fallback) {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return getIstParts(val).timeStr;
  }
  const s = String(val || '').trim();
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (m) {
    return padZero_(parseInt(m[1], 10), 2) + ':' + padZero_(parseInt(m[2], 10), 2);
  }
  return fallback || '17:00';
}

/**
 * Normalizes a spreadsheet cell date value to 'YYYY-MM-DD'.
 * @param {*} val
 * @return {string}
 */
function normalizeDateString_(val) {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return getIstParts(val).dateStr;
  }
  const s = String(val || '').trim();
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : '';
}

/**
 * Sanitizes user-supplied text before writing into Google Sheets to neutralize formula injection.
 * @param {*} value
 * @return {string}
 */
function sanitizeTextForSheet(value) {
  if (value === null || value === undefined) return '';
  let str = String(value).trim();
  if (!str) return '';
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return str;
}

/**
 * Checks whether a string looks like a formula injection attempt.
 * @param {*} value
 * @return {boolean}
 */
function isFormulaLike_(value) {
  const s = String(value || '').trim();
  return /^[=+\-@]/.test(s);
}

/**
 * Validates basic email syntax.
 * @param {string} email
 * @return {boolean}
 */
function isValidEmail(email) {
  if (!email) return false;
  const s = String(email).trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
}

/**
 * Default configuration entries.
 * @return {Array<Array<string>>}
 */
function getDefaultConfigRows_() {
  return [
    ['TIMEZONE', 'Asia/Kolkata', 'System operating timezone (fixed IST)', 'No'],
    ['WORKING_DAYS', 'MON,TUE,WED,THU,FRI', 'Comma-separated working days (MON..SUN)', 'Yes'],
    ['HOLIDAY_DATES', '2026-01-26,2026-08-15,2026-10-02,2026-12-25', 'Comma-separated YYYY-MM-DD holiday dates', 'Yes'],
    ['TASK_AVAILABILITY_TIME', '09:00', 'Daily time when tasks become actionable (HH:mm IST)', 'Yes'],
    ['DEFAULT_DUE_TIME', '17:00', 'Default task completion deadline (HH:mm IST)', 'Yes'],
    ['MANAGER_ACK_DEADLINE', '18:00', 'Same-day manager acknowledgement SLA deadline (HH:mm IST)', 'Yes'],
    ['ACK_UNRESOLVED_ESCALATION_TIME', '10:00', 'Next working day escalation time if acknowledged but unresolved', 'Yes'],
    ['AUTOMATION_INTERVAL_MINUTES', '5', 'Time-driven trigger interval in minutes (1, 5, 10, 15, 30)', 'Yes'],
    ['MANAGER_EMAIL', 'manager.demo@allo-ops.example', 'Default manager email (synthetic demo identity)', 'Yes'],
    ['LEADERSHIP_EMAIL', 'leadership.demo@allo-ops.example', 'Default leadership email (synthetic demo identity)', 'Yes'],
    ['DEMO_RECIPIENT_EMAIL', '', 'Optional authorized email for DEMO smoke tests', 'Yes'],
    ['OPERATING_MODE', 'DEMO', 'DEMO (log/simulate only) or LIVE (send real emails)', 'Yes'],
    ['ENABLE_LIVE_EMAILS', 'FALSE', 'Must be TRUE AND OPERATING_MODE=LIVE to send real emails', 'Yes'],
    ['LAST_SUCCESSFUL_RUN', 'Never', 'Timestamp of last successful automation cycle', 'No'],
    ['AUTOMATION_HEALTH', 'HEALTHY', 'Current operational health status', 'No'],
    ['APPLICATION_VERSION', ALLO_CONSTANTS.APP_VERSION, 'Deployed AlloOps version', 'No']
  ];
}

/**
 * Reads Configuration sheet into a key-value map with defaults fallback.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @return {Object<string, string>}
 */
function getConfigurationMap(optSs) {
  const map = {};
  const defaults = getDefaultConfigRows_();
  for (let i = 0; i < defaults.length; i++) {
    map[defaults[i][0]] = defaults[i][1];
  }

  const ss = getSpreadsheet_(optSs);
  if (!ss) return map;
  const sheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.CONFIGURATION);
  if (!sheet || sheet.getLastRow() < 2) return map;

  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  for (let r = 0; r < values.length; r++) {
    const key = String(values[r][0] || '').trim();
    if (!key) continue;
    let val = values[r][1];
    if (val instanceof Date && !isNaN(val.getTime())) {
      val = normalizeTimeString_(val, map[key] || '');
    } else {
      val = String(val === null || val === undefined ? '' : val).trim();
    }
    map[key] = val;
  }
  return map;
}

/**
 * Updates or appends a configuration key in the Configuration sheet.
 * @param {string} key
 * @param {string} value
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 */
function setConfigurationValue(key, value, optSs) {
  const ss = getSpreadsheet_(optSs);
  if (!ss) return;
  const sheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.CONFIGURATION);
  if (!sheet) return;
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const keys = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < keys.length; i++) {
      if (String(keys[i][0] || '').trim() === key) {
        const cell = sheet.getRange(i + 2, 2);
        cell.setNumberFormat('@');
        cell.setValue(String(value));
        return;
      }
    }
  }
  sheet.appendRow([key, String(value), '', 'No']);
}

/**
 * Validates system configuration and returns structured diagnostic results.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @return {{valid:boolean,errors:Array<string>,warnings:Array<string>,config:Object}}
 */
function validateConfiguration(optSs) {
  const ss = getSpreadsheet_(optSs);
  const errors = [];
  const warnings = [];
  const cfg = getConfigurationMap(ss);

  if (!ss) {
    errors.push('Active spreadsheet not found.');
    return { valid: false, errors: errors, warnings: warnings, config: cfg };
  }

  const requiredSheets = [
    ALLO_CONSTANTS.SHEETS.CONTROL_CENTER,
    ALLO_CONSTANTS.SHEETS.TASK_MASTER,
    ALLO_CONSTANTS.SHEETS.EMPLOYEE_WORKSPACE,
    ALLO_CONSTANTS.SHEETS.MANAGER_DASHBOARD,
    ALLO_CONSTANTS.SHEETS.COMPLETION_HISTORY,
    ALLO_CONSTANTS.SHEETS.ESCALATION_LOG,
    ALLO_CONSTANTS.SHEETS.CONFIGURATION,
    ALLO_CONSTANTS.SHEETS.TEST_LAB
  ];
  for (let i = 0; i < requiredSheets.length; i++) {
    if (!ss.getSheetByName(requiredSheets[i])) {
      errors.push('Missing required sheet: ' + requiredSheets[i]);
    }
  }

  if (cfg.TIMEZONE !== ALLO_CONSTANTS.TIMEZONE) {
    errors.push('TIMEZONE must be Asia/Kolkata, found: ' + cfg.TIMEZONE);
  }
  const workDays = parseWorkingDays_(cfg.WORKING_DAYS);
  if (workDays.length === 0) {
    errors.push('WORKING_DAYS cannot be empty.');
  }
  const timeFields = [
    'TASK_AVAILABILITY_TIME',
    'DEFAULT_DUE_TIME',
    'MANAGER_ACK_DEADLINE',
    'ACK_UNRESOLVED_ESCALATION_TIME'
  ];
  for (let t = 0; t < timeFields.length; t++) {
    if (!/^\d{1,2}:\d{2}$/.test(String(cfg[timeFields[t]] || ''))) {
      errors.push('Invalid HH:mm time for ' + timeFields[t] + ': ' + cfg[timeFields[t]]);
    }
  }

  if (!isValidEmail(cfg.MANAGER_EMAIL)) {
    errors.push('Invalid MANAGER_EMAIL: ' + cfg.MANAGER_EMAIL);
  }
  if (!isValidEmail(cfg.LEADERSHIP_EMAIL)) {
    errors.push('Invalid LEADERSHIP_EMAIL: ' + cfg.LEADERSHIP_EMAIL);
  }
  if (cfg.OPERATING_MODE !== ALLO_CONSTANTS.MODES.DEMO && cfg.OPERATING_MODE !== ALLO_CONSTANTS.MODES.LIVE) {
    errors.push('OPERATING_MODE must be DEMO or LIVE.');
  }
  if (cfg.OPERATING_MODE === ALLO_CONSTANTS.MODES.LIVE && String(cfg.ENABLE_LIVE_EMAILS).toUpperCase() === 'TRUE') {
    if (/\.example$/i.test(cfg.MANAGER_EMAIL) || /\.example$/i.test(cfg.LEADERSHIP_EMAIL)) {
      warnings.push('LIVE mode enabled while synthetic .example email addresses are still configured.');
    }
  }
  if (cfg.DEMO_RECIPIENT_EMAIL && !isValidEmail(cfg.DEMO_RECIPIENT_EMAIL)) {
    errors.push('Invalid DEMO_RECIPIENT_EMAIL: ' + cfg.DEMO_RECIPIENT_EMAIL);
  }

  // Validate Task Master rows if sheet exists
  const tmSheet = ss.getSheetByName(ALLO_CONSTANTS.SHEETS.TASK_MASTER);
  if (tmSheet && tmSheet.getLastRow() >= 2) {
    const tmRows = readSheetRows_(tmSheet, TASK_MASTER_HEADERS.length);
    for (let r = 0; r < tmRows.length; r++) {
      const row = tmRows[r].values;
      const tId = String(row[TASK_COL.TASK_ID - 1] || '').trim();
      const active = String(row[TASK_COL.ACTIVE_STATUS - 1] || 'Active').trim();
      if (!tId || active !== 'Active') continue;
      const recDays = parseInt(row[TASK_COL.RECURRENCE_DAYS - 1], 10);
      if (isNaN(recDays) || recDays < 1) {
        errors.push('Invalid Recurrence Days (< 1) on Task ' + tId);
      }
      const empEmail = String(row[TASK_COL.EMPLOYEE_EMAIL - 1] || '').trim();
      const mgrEmail = String(row[TASK_COL.MANAGER_EMAIL - 1] || '').trim();
      const leadEmail = String(row[TASK_COL.LEADERSHIP_EMAIL - 1] || '').trim();
      if (!empEmail) warnings.push('Missing Employee Email on Task ' + tId);
      else if (!isValidEmail(empEmail)) errors.push('Invalid Employee Email on Task ' + tId + ': ' + empEmail);
      if (mgrEmail && !isValidEmail(mgrEmail)) errors.push('Invalid Manager Email on Task ' + tId + ': ' + mgrEmail);
      if (leadEmail && !isValidEmail(leadEmail)) errors.push('Invalid Leadership Email on Task ' + tId + ': ' + leadEmail);
    }
  }

  return {
    valid: errors.length === 0,
    errors: errors,
    warnings: warnings,
    config: cfg
  };
}

/**
 * Parses WORKING_DAYS string into uppercase day codes.
 * @param {string} raw
 * @return {Array<string>}
 */
function parseWorkingDays_(raw) {
  const parts = String(raw || 'MON,TUE,WED,THU,FRI').split(',');
  const valid = [];
  for (let i = 0; i < parts.length; i++) {
    const code = parts[i].trim().toUpperCase().slice(0, 3);
    if (ALLO_CONSTANTS.DAY_NAMES.indexOf(code) !== -1 && valid.indexOf(code) === -1) {
      valid.push(code);
    }
  }
  return valid;
}

/**
 * Parses HOLIDAY_DATES string into a lookup set keyed by 'YYYY-MM-DD'.
 * @param {string} raw
 * @return {Object<string, boolean>}
 */
function parseHolidaySet_(raw) {
  const set = {};
  const parts = String(raw || '').split(',');
  for (let i = 0; i < parts.length; i++) {
    const d = normalizeDateString_(parts[i]);
    if (d) set[d] = true;
  }
  return set;
}

/**
 * Determines whether the given date falls on a configured working day (non-weekend, non-holiday).
 * @param {Date|string} date
 * @param {Object<string, string>=} optConfig
 * @return {boolean}
 */
function isWorkingDay(date, optConfig) {
  const d = parseIstDateTime(date);
  if (!d) return false;
  const cfg = optConfig || getConfigurationMap();
  const parts = getIstParts(d);
  const dayCode = ALLO_CONSTANTS.DAY_NAMES[parts.dayOfWeek];
  const workingDays = parseWorkingDays_(cfg.WORKING_DAYS);
  if (workingDays.indexOf(dayCode) === -1) return false;
  const holidays = parseHolidaySet_(cfg.HOLIDAY_DATES);
  if (holidays[parts.dateStr]) return false;
  return true;
}

/**
 * Returns the next working day strictly after `date` (or on/after if includeSameDay is true),
 * preserving optional timeStr ('HH:mm').
 * @param {Date|string} date
 * @param {Object<string, string>=} optConfig
 * @param {string=} optTimeStr
 * @param {boolean=} includeSameDay
 * @return {Date}
 */
function getNextWorkingDay(date, optConfig, optTimeStr, includeSameDay) {
  const d = parseIstDateTime(date);
  const cfg = optConfig || getConfigurationMap();
  const p = getIstParts(d);
  const tm = optTimeStr ? parseTimeParts_(optTimeStr) : { hour: p.hour, minute: p.minute };

  let offset = includeSameDay ? 0 : 1;
  for (let guard = 0; guard < 366; guard++) {
    const candidate = makeIstDate(p.year, p.month, p.day + offset, tm.hour, tm.minute, 0);
    if (isWorkingDay(candidate, cfg)) {
      return candidate;
    }
    offset++;
  }
  throw new Error('Could not find a working day within 366 days from ' + p.dateStr);
}

/**
 * Executes a callback under a script lock to protect against concurrent edits/triggers.
 * @param {function(): *} fn
 * @param {number=} timeoutMs
 * @return {*}
 */
function withScriptLock(fn, timeoutMs) {
  if (AlloRuntime.lockOverride) {
    return AlloRuntime.lockOverride(fn);
  }
  const lock = LockService.getScriptLock();
  const acquired = lock.tryLock(timeoutMs || 15000);
  if (!acquired) {
    throw new Error('AlloOps concurrency lock busy; please retry in a few seconds.');
  }
  try {
    return fn();
  } finally {
    try {
      lock.releaseLock();
    } catch (e) {
      // Ignore release errors if lock already expired
    }
  }
}

/**
 * Captures authenticated editor identity when Google Workspace exposes it,
 * otherwise returns a clearly labeled self-reported unverified identity.
 * @param {string} assignedEmployee
 * @return {{display:string,email:string,verified:boolean}}
 */
function getActorIdentity(assignedEmployee) {
  if (AlloRuntime.actorOverride) {
    return AlloRuntime.actorOverride(assignedEmployee);
  }
  let email = '';
  try {
    if (typeof Session !== 'undefined' && Session.getActiveUser) {
      email = String(Session.getActiveUser().getEmail() || '').trim();
    }
  } catch (e) {
    email = '';
  }
  if (email) {
    return { display: email, email: email, verified: true };
  }
  const fallback = assignedEmployee ? String(assignedEmployee).trim() : 'Unknown User';
  return {
    display: fallback + ' (Self-reported / Unverified)',
    email: '',
    verified: false
  };
}

/**
 * Reads all non-empty data rows from a sheet starting at row 2.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 * @param {number} numCols
 * @return {Array<{rowIndex:number,values:Array<*>}>}
 */
function readSheetRows_(sheet, numCols) {
  if (!sheet) return [];
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();
  const rows = [];
  for (let i = 0; i < values.length; i++) {
    const row = values[i];
    const hasAny = row.some(function (cell) {
      return cell !== '' && cell !== null && cell !== undefined;
    });
    if (hasAny) {
      rows.push({ rowIndex: i + 2, values: row });
    }
  }
  return rows;
}

/**
 * Finds the first row index matching a value in a 1-based column.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 * @param {number} colIndex 1-based
 * @param {string} targetVal
 * @return {number} 1-based row index or -1
 */
function findRowByCol_(sheet, colIndex, targetVal) {
  if (!sheet || sheet.getLastRow() < 2) return -1;
  const colValues = sheet.getRange(2, colIndex, sheet.getLastRow() - 1, 1).getValues();
  const target = String(targetVal || '').trim();
  for (let i = 0; i < colValues.length; i++) {
    if (String(colValues[i][0] || '').trim() === target) {
      return i + 2;
    }
  }
  return -1;
}

/**
 * Formats cells as plain text '@' before writing to prevent automatic date/formula coercion.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 * @param {number} rowIndex 1-based
 * @param {number} colIndex 1-based
 * @param {*} value
 */
function writeLiteralCell_(sheet, rowIndex, colIndex, value) {
  const cell = sheet.getRange(rowIndex, colIndex);
  cell.setNumberFormat('@');
  cell.setValue(value === null || value === undefined ? '' : String(value));
}

/**
 * Safely returns spreadsheet URL or fallback label.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} optSs
 * @return {string}
 */
function getSpreadsheetUrl_(optSs) {
  const ss = getSpreadsheet_(optSs);
  try {
    return ss && ss.getUrl ? ss.getUrl() : '(Google Sheet URL unavailable in local context)';
  } catch (e) {
    return '(Google Sheet URL unavailable)';
  }
}
// <<< END MODULE: Utils.gs

// >>> BEGIN MODULE: Setup.gs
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
// <<< END MODULE: Setup.gs

// >>> BEGIN MODULE: Recurrence.gs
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
// <<< END MODULE: Recurrence.gs

// >>> BEGIN MODULE: Completion.gs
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
// <<< END MODULE: Completion.gs

// >>> BEGIN MODULE: Escalation.gs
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
// <<< END MODULE: Escalation.gs

// >>> BEGIN MODULE: Dashboard.gs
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
// <<< END MODULE: Dashboard.gs

// >>> BEGIN MODULE: Tests.gs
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
// <<< END MODULE: Tests.gs

// >>> BEGIN MODULE: Code.gs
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
// <<< END MODULE: Code.gs
