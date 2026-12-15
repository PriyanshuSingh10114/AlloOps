/**
 * Loads dist/AlloOps.gs into a Node.js vm context with realistic Google Apps Script
 * globals (SpreadsheetApp, MailApp, LockService, ScriptApp, Session, Utilities, Logger).
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadAlloOpsContext() {
  const bundlePath = path.resolve(__dirname, '..', 'dist', 'AlloOps.gs');
  const code = fs.readFileSync(bundlePath, 'utf8');

  const triggers = [];
  const sentEmails = [];
  let lockAcquireCount = 0;

  const mockMailApp = {
    remainingQuota: 100,
    shouldThrow: false,
    getRemainingDailyQuota() {
      return this.remainingQuota;
    },
    sendEmail(opts) {
      if (this.shouldThrow) throw new Error('Mock MailApp outage');
      sentEmails.push(opts);
    }
  };

  const mockScriptApp = {
    getProjectTriggers() {
      return triggers.slice();
    },
    deleteTrigger(t) {
      const idx = triggers.indexOf(t);
      if (idx !== -1) triggers.splice(idx, 1);
    },
    newTrigger(fnName) {
      let mode = 'time';
      return {
        timeBased() {
          mode = 'time';
          return this;
        },
        everyMinutes(n) {
          this._interval = n;
          return this;
        },
        forSpreadsheet() {
          mode = 'edit';
          return this;
        },
        onEdit() {
          mode = 'edit';
          return this;
        },
        create() {
          const trg = {
            getHandlerFunction: () => fnName,
            getEventType: () => mode
          };
          triggers.push(trg);
          return trg;
        }
      };
    }
  };

  let activeSpreadsheet = null;

  const mockSpreadsheetApp = {
    ProtectionType: { SHEET: 'SHEET' },
    getActiveSpreadsheet() {
      return activeSpreadsheet;
    },
    newDataValidation() {
      const builder = {
        requireValueInList() { return builder; },
        setAllowInvalid() { return builder; },
        build() { return { _dv: true }; }
      };
      return builder;
    },
    newConditionalFormatRule() {
      const builder = {
        whenTextEqualTo() { return builder; },
        setBackground() { return builder; },
        setFontColor() { return builder; },
        setRanges() { return builder; },
        setBold() { return builder; },
        build() { return { _cf: true }; }
      };
      return builder;
    }
  };

  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    parseInt,
    parseFloat,
    isNaN,
    SpreadsheetApp: mockSpreadsheetApp,
    MailApp: mockMailApp,
    ScriptApp: mockScriptApp,
    LockService: {
      getScriptLock() {
        return {
          tryLock() {
            lockAcquireCount++;
            return true;
          },
          releaseLock() {}
        };
      }
    },
    Session: {
      getActiveUser() {
        return { getEmail: () => 'qa.tester@allo-ops.example' };
      }
    },
    Logger: {
      logs: [],
      log(msg) {
        this.logs.push(String(msg));
      }
    },
    Charts: { ChartType: { PIE: 'PIE' } }
  };

  const context = vm.createContext(sandbox);
  vm.runInContext(code, context, { filename: 'AlloOps.gs' });

  // Create a default active spreadsheet using the bundle's own createInMemorySpreadsheet_
  activeSpreadsheet = context.createInMemorySpreadsheet_('https://docs.google.com/spreadsheets/d/node-test-sheet');

  return {
    ctx: context,
    ss: activeSpreadsheet,
    triggers,
    sentEmails,
    mockMailApp,
    getLockCount: () => lockAcquireCount
  };
}

module.exports = { loadAlloOpsContext };
