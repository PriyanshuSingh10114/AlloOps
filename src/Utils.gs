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
