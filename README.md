<div align="center">

# AlloOps — Intelligent Recurring Task & Escalation System

**Zero-Infrastructure Google Sheets & Apps Script Operations Automation**  
*Built for the Allo Innoware AI Operations / Founder's Office Assignment*

<p>
  <img src="https://img.shields.io/badge/Google%20Sheets-Native%20Interface-34A853?style=for-the-badge&logo=googlesheets&logoColor=white" alt="Google Sheets" />
  <img src="https://img.shields.io/badge/Google%20Apps%20Script-V8%20Runtime-4285F4?style=for-the-badge&logo=google&logoColor=white" alt="Google Apps Script" />
  <img src="https://img.shields.io/badge/JavaScript-ES2020%20%2F%20V8-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript" />
  <img src="https://img.shields.io/badge/Workflow%20Automation-5--Stage%20SLA-1B365D?style=for-the-badge" alt="Workflow Automation" />
  <img src="https://img.shields.io/badge/Recurring%20Tasks-Daily%20%7C%207d%20%7C%2015d%20%7C%2030d-0D9488?style=for-the-badge" alt="Recurring Tasks" />
  <img src="https://img.shields.io/badge/Email%20Escalation-Idempotent%20MailApp-6B21A8?style=for-the-badge" alt="Email Escalation" />
  <img src="https://img.shields.io/badge/Automated%20Testing-30%2F30%20VM%20Cases%20Passed-166534?style=for-the-badge" alt="Automated Testing" />
  <a href="https://github.com/PriyanshuSingh10114/AlloOps">
    <img src="https://img.shields.io/badge/GitHub-AlloOps%20Repo-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Repository" />
  </a>
</p>

<p>
  <a href="#setup-and-installation">
    <img src="https://img.shields.io/badge/Live%20Google%20Sheet-Pending%20Deployment-D97706?style=flat-square&logo=googlesheets&logoColor=white" alt="Live Google Sheet Pending" />
  </a>
  <a href="./src">
    <img src="https://img.shields.io/badge/Source%20Code-src%2F*.gs-1B365D?style=flat-square&logo=javascript&logoColor=white" alt="Source Code" />
  </a>
  <a href="./docs/Architecture.md">
    <img src="https://img.shields.io/badge/Architecture-Mermaid%20Design-0D9488?style=flat-square" alt="Architecture" />
  </a>
  <a href="./docs/TESTING_GUIDE.md">
    <img src="https://img.shields.io/badge/Testing%20Guide-Step--by--Step-1E40AF?style=flat-square" alt="Testing Guide" />
  </a>
  <a href="./docs/TEST_REPORT.md">
    <img src="https://img.shields.io/badge/Test%20Report-30%2F30%20VM%20Verified-166534?style=flat-square" alt="Test Report" />
  </a>
  <a href="./docs/DEMO_SCRIPT.md">
    <img src="https://img.shields.io/badge/Demo%20Video-Pending%20(See%20Script)-64748B?style=flat-square" alt="Demo Video Pending" />
  </a>
  <a href="https://www.linkedin.com/in/priyanshusingh10114/">
    <img src="https://img.shields.io/badge/LinkedIn-Priyanshu%20Singh-0A66C2?style=flat-square&logo=linkedin&logoColor=white" alt="LinkedIn" />
  </a>
</p>

</div>

---

## 1. Project Overview

**AlloOps** is a production-minded recurring operations tracking, pending-task reporting, and multi-stage SLA escalation system built natively on **Google Sheets** and **Google Apps Script (V8)**—with zero paid APIs, zero external databases, and zero external hosting.

---

## 2. Business Problem

Small operations teams (3–4 employees) running recurring daily WhatsApp updates and multi-day portal workflows in spreadsheets frequently face:
- **Duplicate entry** across task trackers, completion logs, and status emails.
- **Row-shift data corruption** when employees edit `FILTER()` / `QUERY()` tables or sort rows without stable cycle identifiers.
- **Alert fatigue** when naive scheduled scripts fire repeated escalation emails every 5 minutes.
- **False task closure** when manager acknowledgements accidentally mark underlying overdue tasks as resolved.

---

## 3. Proposed Solution

AlloOps separates configuration, task definitions, persistent cycle execution, manager oversight, append-only history, and escalation auditing into **8 structured sheets**:
- **Single-point employee entry:** Employees update **one highlighted cell** (`Employee Workspace` Column K) keyed by deterministic `Cycle ID`.
- **Automated recurrence:** Closes completed cycles, writes append-only audit logs, resolves open escalations, and schedules the next recurring cycle.
- **Idempotent 5-stage SLA:** Dispatches same-day Manager Alerts (`>17:00 IST`), supports Manager Acknowledgement without resolving the task, escalates to Leadership (`>18:00 IST` unacknowledged or `>10:00 IST` next working day if acknowledged-but-unresolved), and suppresses duplicates via deterministic `Idempotency Key`s.

---

## 4. Architecture Diagram

```mermaid
flowchart TD
    UI["Google Sheets UI (8 Tabs + AlloOps Control Center Menu)"] --> EditTrig["Installable onEdit Trigger (handleWorkspaceAndManagerEdit)"]
    Clock["Time-Driven Trigger (5-Min Interval IST)"] --> Auto["runAutomation() + LockService"]

    EditTrig -->|"Employee Workspace Col K"| Comp["Completion Engine (Completion.gs)"]
    EditTrig -->|"Manager Dashboard Col H"| Ack["Manager Acknowledgement (Escalation.gs)"]

    Auto --> Rec["Recurrence Engine (Recurrence.gs)"]
    Auto --> Esc["Escalation SLA Engine (Escalation.gs)"]
    Auto --> Dash["Dashboard Refresh (Dashboard.gs)"]

    Rec --> WS["Employee Workspace (Persistent Cycle Rows)"]
    Comp --> Hist["Completion History (Append-Only Audit)"]
    Comp --> Rec
    Comp --> Esc

    Esc -->|"Stage 2 & Stage 4"| Log["Escalation Log (Reserve-Before-Send)"]
    Esc -->|"DEMO: SIMULATED | LIVE: MailApp"| Mail["MailApp HTML Emails"]
    Esc --> Mgr["Manager Dashboard"]
    Dash --> CC["Control Center (Live KPIs + Chart)"]
```

---

## 5. Technology Stack

| Layer | Technology | Usage |
| :--- | :--- | :--- |
| **Operating UI** | Google Sheets | 8 structured tabs, native formulas, conditional formatting, dropdowns, protections, charts |
| **Automation Engine** | Google Apps Script (V8 JavaScript) | Single-file deployable bundle (`dist/AlloOps.gs`) from `src/*.gs` |
| **Triggers** | `ScriptApp` | 5-minute time-driven scheduler + installable `onEdit` trigger (deduplicated) |
| **Concurrency** | `LockService` | `withScriptLock()` guarding all mutating operations |
| **Email Transport** | `MailApp` | HTML escalation alerts with `DEMO`/`LIVE` dual-gate safety & quota checks |
| **Local QA Runtime** | Node.js `v22.13.1` (`node --test`) | VM GAS runtime (`tests/gas_mock.js`) executing `dist/AlloOps.gs` |

---

## 6. Google Sheets Structure (8 Tabs)

| # | Sheet Name | Logical Role | Key Controls |
| :---: | :--- | :--- | :--- |
| 1 | **`Control Center`** | Executive KPI Dashboard | Live formulas, employee workload & performance, escalation summary, donut chart |
| 2 | **`Task Master`** | Recurring Task Configuration | Validated dropdowns for frequency, proof type, priority, active status, recurrence policy |
| 3 | **`Employee Workspace`** | Employee Pending-Task & Proof Input | Persistent `Cycle ID` rows; **only Column K editable**; automated columns protected |
| 4 | **`Manager Dashboard`** | Manager Console & Acknowledgement | Validated `Acknowledgement Status` dropdown (Col H), `Manager Notes` (Col K), SLA deadlines |
| 5 | **`Completion History`** | Append-Only Cycle History | Immutable `CMP-<CycleID>` records with duplicate `Cycle ID` guard |
| 6 | **`Escalation Log`** | Notification & SLA Audit Log | Deterministic `Idempotency Key`, `RESERVED`/`SIMULATED`/`SENT`/`FAILED`/`RESOLVED` |
| 7 | **`Configuration`** | System & SLA Settings | `Asia/Kolkata`, working days, holidays, SLA times, emails, `OPERATING_MODE=DEMO` |
| 8 | **`Test Lab`** | Automated Test Results | Populated cleanly by `runAllTests()` (`T01`–`T30`) without polluting operational tabs |

---

## 7. Employee Workflow

1. Employee opens **`Employee Workspace`** (filtering by their name if desired).
2. Locates a `Pending` or `Overdue` row and enters proof **only in Column K (`Ticket ID / Completion Proof`)**.
3. Presses **Enter**—no duplicate entry in any other tab is required.
4. AlloOps validates the proof, prevents formula injection, captures timestamp & identity, closes the cycle, logs `Completion History`, resolves any open escalation, and schedules the next cycle.

---

## 8. Recurring Cycle Logic

- **Daily Tasks (`DAILY_WORKING_DAYS`):** Schedule one deterministic cycle per working day (`<TaskID>-<YYYYMMDD>`) respecting `WORKING_DAYS` (`MON–FRI`) and `HOLIDAY_DATES`. Missed prior daily cycles remain visible (`Overdue` / `Escalated`) without blocking today's new cycle.
- **Portal Tasks (`EVERY_N_DAYS` — 7, 15, 30 days):** Default policy is **`COMPLETION_BASED`** (`Next Due Date = Completion Date + Recurrence Days` at `17:00 IST`), with optional `FIXED_SCHEDULE` and `WORKING_DAY_SCHEDULE` policies.
- **Future Activation:** Newly scheduled future cycles remain `Future` until `09:00 IST` on their availability date so future cycles never falsely appear overdue.

---

## 9. Daily WhatsApp Task Completion

Employees share the required operations update in WhatsApp and enter a structured self-attestation in **`Employee Workspace` Column K**:
```text
POSTED | Operations update | 16:35
```
An optional fourth segment (`| https://...` or message reference) may also be appended.  
> **Transparency Note:** AlloOps explicitly records this as **employee self-attestation with an audit trail**. Independent WhatsApp server verification would require an authorized WhatsApp Business API webhook and is outside prototype scope.

---

## 10. Manager Acknowledgement Workflow

1. Overdue tasks past `17:00 IST` appear in **`Manager Dashboard`** with `Acknowledgement Status = Pending`.
2. Manager optionally records follow-up context in **Column K (`Manager Notes`)** and sets **Column H (`Acknowledgement Status`)** to **`Acknowledged`**.
3. AlloOps records `Acknowledged By` and `Acknowledged At`, sets `Resolution Status = In Progress`, and shifts the Leadership Escalation deadline to **`10:00 IST` on the next working day**.
4. **Manager acknowledgement never marks the employee task completed.**

---

## 11. Leadership Escalation SLA

| Stage | Timing (`Asia/Kolkata`) | Action |
| :--- | :--- | :--- |
| **Actionable Window** | `09:00` – `17:00` | Cycle transitions `Future` → `Pending` |
| **Manager Alert** | First run strictly after `17:00` | Marks `Overdue`, sends/simulates single `MANAGER_ALERT` HTML email |
| **Ack Deadline** | `18:00` same working day | Manager must acknowledge in `Manager Dashboard` Col H |
| **Escalation Path A** | First run strictly after `18:00` | Unacknowledged overdue task fires single `LEADERSHIP_ESCALATION` |
| **Escalation Path B** | Next working day after `10:00` | Acknowledged-but-unresolved task fires single `LEADERSHIP_ESCALATION` |
| **Stage 5 Resolution** | Immediately on valid employee proof | Marks `Resolved`, preserves alert log, suppresses future alerts |

*Note: Google Apps Script time-driven triggers run on a polling cadence (default 5 minutes) and do not guarantee exact-second firing; threshold comparisons (`now > deadline`) ensure safe evaluation across polling intervals.*

---

## 12. Implementation Status Matrix

| ID | Functionality | Implemented | Verified | Evidence / Notes |
| :---: | :--- | :---: | :---: | :--- |
| **F01** | Daily working-day recurrence + holidays | ✅ | ✅ | `Utils.gs` (`isWorkingDay`, `getNextWorkingDay`), `T05`–`T08` |
| **F02** | 7-day completion-based recurrence | ✅ | ✅ | `Recurrence.gs` (`calculateNextDueDate`), `T02` |
| **F03** | 15-day completion-based recurrence | ✅ | ✅ | `Recurrence.gs` (`calculateNextDueDate`), `T03` |
| **F04** | 30-day completion-based recurrence | ✅ | ✅ | `Recurrence.gs` (`calculateNextDueDate`), `T04` |
| **F05** | Persistent Employee Workspace (no `FILTER` input) | ✅ | ✅ | `Setup.gs`, `Recurrence.gs`, `T09`, `T27` |
| **F06** | Single-point Ticket ID completion & validation | ✅ | ✅ | `Completion.gs` (`handleEmployeeEdit`, `validateCompletionProof`), `T09`, `T13` |
| **F07** | Daily WhatsApp completion (self-attestation) | ✅ | ✅ | `Completion.gs` (`WHATSAPP_CONFIRMATION`), `T10` |
| **F08** | Actor identity capture + unverified fallback | ✅ | ✅ | `Utils.gs` (`getActorIdentity`), `T12` |
| **F09** | Manager Dashboard & independent acknowledgement | ✅ | ✅ | `Escalation.gs` (`handleManagerAcknowledgement`), `T16` |
| **F10** | Same-day Manager Alert (`>17:00 IST`) | ✅ | ✅ | `Escalation.gs` (`sendManagerAlerts`), `T15` |
| **F11** | Dual-path Leadership Escalation & suppression | ✅ | ✅ | `Escalation.gs` (`processLeadershipEscalations`), `T17`–`T19` |
| **F12** | Idempotency & duplicate prevention (cycles/logs/alerts) | ✅ | ✅ | Deterministic IDs & keys (`T20`–`T23`, `T28`) |
| **F13** | Email failure handling, retry & reconciliation | ✅ | ✅ | `Escalation.gs` (`retryFailedNotifications`, `reconcileAmbiguousNotification`), `T24`–`T25` |
| **F14** | `LockService` concurrency protection | ✅ | ✅ | `Utils.gs` (`withScriptLock`), `T26` |
| **F15** | Formula injection neutralization & completed-proof lock | ✅ | ✅ | `Utils.gs` (`sanitizeTextForSheet`), `Completion.gs` (`DEF-001`–`002`), `T13`, `T21` |
| **F16** | Safe `DEMO` mode default & idempotent setup | ✅ | ✅ | `Utils.gs`, `Setup.gs`, `Code.gs` (`runSafeDemo`), `T29` |
| **F17** | `AlloOps Control Center` custom menu | ✅ | ⚠️ | Implemented in `Code.gs`; helper functions verified in Node, live Sheet menu pending browser deployment |
| **F18** | Live Google Sheet UI, formulas, chart & protections | ✅ | ⏳ | Provisioned in `Setup.gs` & `dist/AlloOps.gs`; live visual verification pending deployment |
| **F19** | Real `MailApp` Gmail delivery & inbox receipt | ✅ | ⏳ | Mock `MailApp` & outage tests passed (`T24`–`T25`); live Gmail smoke test pending deployment |
| **F20** | Live Apps Script time & edit triggers | ✅ | ⏳ | Deduplicated `installAutomationTriggers()` verified in mock `ScriptApp`; live triggers pending deployment |

---

## 13. Completion Summary

Calculated directly from the 20 audited functionalities above and [docs/test-results.json](./docs/test-results.json):

| Metric | Count / Value |
| :--- | :---: |
| **Total Audited Functionalities** | **20** |
| **Fully Implemented Functionalities** | **20** (**100.0%**) |
| **Partially Implemented Functionalities** | **0** (**0.0%**) |
| **Missing Functionalities** | **0** (**0.0%**) |
| **Successfully Verified Functionalities (VM / Automated)** | **16** (**80.0%**) *(+ 1 UI partial ⚠️, + 3 pending live deployment ⏳)* |
| **Automated Tests Passed (VM `Tests.gs` + Node Suites)** | **30 / 30** `Tests.gs` cases + **14 / 14** Node test suites |
| **Automated Tests Failed** | **0** |
| **Live Google Sheet / Email / Trigger Tests Not Executed** | **11** *(8 tabs UI, 1 live Gmail receipt, 2 live Apps Script triggers)* |

---

## 14. Assignment Requirement Coverage

All core requirements—Daily WhatsApp Update (`Employee A`), 7-Day Portal Task A (`Employee B`), 15-Day Portal Task B (`Employee C`), 30-Day Portal Task C (`Employee D`), single-point completion, manager acknowledgement without false completion, dual-path leadership escalation, duplicate prevention, and `DEMO` safety—are implemented and verified in the VM suite. See [docs/IMPLEMENTATION_AUDIT.md](./docs/IMPLEMENTATION_AUDIT.md).

---

## 15. Automated Test Results

```bash
npm run verify
```
- **Node Unit & E2E Audit Suites (`tests/*.test.js`):** `14 / 14` **PASS**
- **GAS 30-Test Suite (`src/Tests.gs` via `tests/gas_mock.js`):** `30 / 30` **PASS**
- **Machine-Readable Evidence:** [docs/test-results.json](./docs/test-results.json)
- **Full Reports:** [docs/TEST_REPORT.md](./docs/TEST_REPORT.md) · [docs/TEST_CASES.md](./docs/TEST_CASES.md)

---

## 16. Setup and Installation

1. Create a blank Google Sheet: **`AlloOps | Allo Innoware Assignment | Priyanshu Singh`**.
2. Open **Extensions → Apps Script**, replace `Code.gs` with the full contents of [`dist/AlloOps.gs`](./dist/AlloOps.gs), and apply [`appsscript.json`](./appsscript.json) (`Asia/Kolkata`).
3. Save, select **`setupAlloOps`**, click **Run**, and complete Google OAuth authorization.
4. Reload the spreadsheet, then use **`AlloOps Control Center`**:
   - **Load Demo Data** → **Run All Tests** → **Install Automation Triggers** → **Run Safe Demo**.

---

## 17. Manual Testing Instructions

Complete step-by-step setup, functional tests (`Test 1`–`Test 8`), automation checks, and troubleshooting are documented in [docs/TESTING_GUIDE.md](./docs/TESTING_GUIDE.md). For live walkthroughs, see [docs/DEMO_SCRIPT.md](./docs/DEMO_SCRIPT.md).

---

## 18. Repository Structure

```text
AlloOps/
├── src/
│   ├── Utils.gs          # Constants, IST calendar math, config validation, LockService, sanitization
│   ├── Setup.gs          # Idempotent 8-sheet builder, styling, validations, protections, demo seed
│   ├── Recurrence.gs     # Deterministic Cycle IDs, daily & N-day recurrence, future activation
│   ├── Completion.gs     # Single-point onEdit handler, proof validation, append-only history
│   ├── Escalation.gs     # 5-stage SLA engine, HTML emails, retry/reconciliation, idempotency
│   ├── Dashboard.gs      # Control Center refresh & automation health diagnostics
│   ├── Tests.gs          # Isolated 30-test suite (T01–T30) using AlloClock
│   └── Code.gs           # AlloOps Control Center menu, trigger deduplication, runAutomation()
├── dist/
│   └── AlloOps.gs        # Single-file copy-paste deployable Google Apps Script bundle
├── tests/
│   ├── gas_mock.js       # Node.js VM harness emulating Google Apps Script services
│   ├── recurrence.test.js
│   ├── completion.test.js
│   ├── escalation.test.js
│   └── e2e_audit.test.js
├── scripts/
│   ├── build.js          # Concatenates src/*.gs -> dist/AlloOps.gs
│   └── export-test-results.js
├── docs/
│   ├── IMPLEMENTATION_AUDIT.md
│   ├── Architecture.md
│   ├── SLA-Policy.md
│   ├── TESTING_GUIDE.md
│   ├── TEST_CASES.md
│   ├── TEST_REPORT.md
│   ├── test-results.json
│   └── DEMO_SCRIPT.md
├── appsscript.json
└── package.json
```

---

## 19. Security and Reliability

- **Concurrency:** `LockService.getScriptLock()` prevents overlapping edits and scheduled executions.
- **Formula Injection Defense:** Leading `=`, `+`, `-`, `@` payloads are rejected and stored strictly as plain text (`@`).
- **Completed-Cycle Tamper Protection:** Clearing or overwriting Column K on a `Completed` row automatically restores the original proof from `Completion History`.
- **Safe Email Gate:** Defaults to `OPERATING_MODE = DEMO` and `ENABLE_LIVE_EMAILS = FALSE`; outbound `LIVE` emails require both flags to be enabled explicitly.

---

## 20. Known Limitations

- **Shared Sheet Trust Boundary:** Google Sheets protections deter accidental edits, and filter views aid ergonomics, **but Google Sheets does not enforce true row-level viewing isolation** across collaborators.
- **Identity Retrieval:** `Session.getActiveUser().getEmail()` may return empty in consumer `@gmail.com` or restricted trigger contexts; AlloOps explicitly labels those as `(Self-reported / Unverified)`.
- **MailApp Atomicity:** `MailApp` and `SpreadsheetApp` do not share distributed two-phase transactions; AlloOps uses reserve-before-send + manual reconciliation for `RESERVED`/`UNKNOWN` edge cases.
- **Polling Granularity:** Apps Script time triggers run on a ~5-minute cadence rather than exact second precision.

---

## 21. Future Improvements

- Authorized WhatsApp Business Cloud API webhook for server-verified daily completion.
- Optional Google Chat / Slack escalation webhooks alongside `MailApp`.
- Dedicated AppSheet or Workspace Add-on front end for strict per-employee row-level access control.

---

## 22. Author Details

<div align="left">

**Priyanshu Singh**  
B.Tech — Computer Science and Engineering (Cyber Security & Digital Forensics)  
VIT Bhopal University | Batch of 2027

<p>
  <a href="https://github.com/PriyanshuSingh10114">
    <img src="https://img.shields.io/badge/GitHub-PriyanshuSingh10114-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Profile" />
  </a>
  <a href="https://www.linkedin.com/in/priyanshusingh10114/">
    <img src="https://img.shields.io/badge/LinkedIn-priyanshusingh10114-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white" alt="LinkedIn Profile" />
  </a>
  <a href="https://github.com/PriyanshuSingh10114/AlloOps">
    <img src="https://img.shields.io/badge/Project%20Repo-AlloOps-0D9488?style=for-the-badge&logo=git&logoColor=white" alt="Project Repository" />
  </a>
</p>

</div>
