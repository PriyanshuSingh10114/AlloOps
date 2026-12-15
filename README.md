# AlloOps — Intelligent Recurring Task & Escalation System

<div align="center">

**Production-Minded Google Sheets & Apps Script Operations Automation**  
*Built for the Allo Innoware AI Operations / Founder's Office Assignment*

[![Runtime](https://img.shields.io/badge/Google%20Apps%20Script-V8%20JavaScript-1B365D?style=flat-square&logo=google-sheets)](#)
[![Timezone](https://img.shields.io/badge/Timezone-Asia%2FKolkata%20(IST)-0D9488?style=flat-square)](#)
[![Tests](https://img.shields.io/badge/Verification-18%2F18%20Isolated%20Tests%20Passing-166534?style=flat-square)](#verification--testing)
[![Mode](https://img.shields.io/badge/Email%20Safety-DEMO%20Default-D97706?style=flat-square)](#5-stage-sla--email-safety)

**Developed By:** Priyanshu Singh · **Institution:** VIT Bhopal University

</div>

---

## Overview

**AlloOps** transforms a native Google Sheet into an automated, audit-grade recurring task management and SLA escalation system—with **zero external databases, zero paid APIs, and zero hosting overhead**.

Employees update **one single cell** (`Ticket ID / Completion Proof`) in `Employee Workspace`. AlloOps validates the proof, prevents formula injection, captures timestamps and actor identity, appends an immutable audit record, prepares the next recurring cycle, resolves open escalations, and updates executive KPIs automatically.

---

## Core Capabilities

- **Dual Recurrence Engine (`Recurrence.gs`):**
  - **Working-Day Daily Tasks:** Schedules one deterministic cycle (`<TaskID>-<YYYYMMDD>`) per working day (`MON–FRI`, configurable holidays). Unresolved prior cycles stay visible without blocking future working days.
  - **Completion-Based N-Day Tasks (7, 15, 30 days):** Calculates the next due date from actual completion date + configured recurrence interval (`<TaskID>-C001`), with optional `FIXED_SCHEDULE` and `WORKING_DAY_SCHEDULE` policies.
- **Single-Point Employee Entry (`Completion.gs`):**
  - Persistent cycle rows (never `FILTER()`/`QUERY()` input rows) prevent row-shift corruption.
  - Strict validation for `TICKET_ID` (e.g. `ALLO-1042`, `#4521`) and `WHATSAPP_CONFIRMATION` (`POSTED | Operations update | 16:35`).
  - Rejects blank/placeholder inputs, neutralizes leading `= + - @` formula payloads, and handles multi-cell pastes safely.
- **5-Stage SLA & Idempotent Escalations (`Escalation.gs`):**
  - `09:00 IST`: Cycle activates (`Future` → `Pending`).
  - `> 17:00 IST`: Marks `Overdue` + sends single same-day `MANAGER_ALERT` HTML email.
  - `Manager Acknowledgement`: Captures timestamp & manager identity in `Manager Dashboard` **without** marking the employee task completed; shifts leadership deadline to `10:00 IST` next working day.
  - `Leadership Escalation`: Fires once if unacknowledged past `18:00 IST` OR acknowledged-but-unresolved past `10:00 IST` next working day. Suppressed automatically if completed beforehand.
  - `Resolution`: Completion marks escalations `Resolved`, preserves alert history, and logs a Stage 5 `RESOLUTION` event.
- **Reliability & Concurrency (`Utils.gs`, `Code.gs`):**
  - `LockService.getScriptLock()` wraps all state transitions.
  - Deterministic `Idempotency Key` (`MANAGER_ALERT|<CycleID>`, `LEADERSHIP_ESCALATION|<CycleID>`) with reserve-before-send state tracking (`RESERVED` → `SIMULATED` / `SENT` / `FAILED`).
  - Defaults safely to **`DEMO` mode** (`ENABLE_LIVE_EMAILS = FALSE`).

---

## Architecture

```mermaid
flowchart LR
    T["Time Trigger (5m) + onEdit"] --> L["LockService Guard"]
    L --> R["Recurrence Engine"]
    L --> C["Completion & Proof Validator"]
    L --> E["5-Stage SLA Escalation Engine"]
    R --> WS["Employee Workspace"]
    C --> CH["Completion History"]
    E --> MD["Manager Dashboard"]
    E --> EL["Escalation Log"]
    E --> M["MailApp (DEMO Simulated / LIVE)"]
    WS & CH & MD & EL --> CC["Control Center KPIs & Chart"]
```

---

## Workbook Structure (8 Sheets)

| # | Sheet | Role |
| :---: | :--- | :--- |
| 1 | **`Control Center`** | Executive KPI cards, employee workload & performance, escalation summary, status chart, quick-start guide |
| 2 | **`Task Master`** | Recurring task definitions, owners, frequencies, proof rules, and validated dropdowns |
| 3 | **`Employee Workspace`** | Employee interface — **only Column K is editable**; automated fields protected |
| 4 | **`Manager Dashboard`** | Centralized overdue oversight, `Acknowledgement Status` dropdown (Col H), and `Manager Notes` (Col K) |
| 5 | **`Completion History`** | Append-only audit log with duplicate `Cycle ID` prevention |
| 6 | **`Escalation Log`** | Idempotent notification audit log (`RESERVED`, `SIMULATED`, `SENT`, `FAILED`, `RESOLVED`) |
| 7 | **`Configuration`** | Editable IST schedules, working days, holidays, emails, and `DEMO`/`LIVE` flags |
| 8 | **`Test Lab`** | Isolated deterministic test suite results (`T01`–`T18`) |

---

## Quick Start (Google Sheets Deployment)

1. Create a blank Google Sheet named: **`AlloOps | Allo Innoware Assignment | Priyanshu Singh`**
2. Open **Extensions → Apps Script** and paste the entire contents of [`dist/AlloOps.gs`](dist/AlloOps.gs).
3. Save (`Ctrl+S`), select **`setupAlloOps`** in the toolbar, and click **Run** to authorize permissions.
4. Reload the Google Sheet. A custom **`AlloOps`** menu will appear:
   - **AlloOps → Load Demo Data** (seeds the 4 required tasks + synthetic SLA edge cases)
   - **AlloOps → Run All Eight Assignment Tests** (executes all 18 tests in isolation → see `Test Lab`)
   - **AlloOps → Install Automation Triggers** (installs deduplicated 5-minute + `onEdit` triggers)

---

## Repository Structure

```text
AlloOps/
├── src/
│   ├── Utils.gs          # Constants, IST clock & calendar math, config, LockService, sanitization
│   ├── Setup.gs          # Idempotent 8-sheet builder, styling, validations, protections, demo seed
│   ├── Recurrence.gs     # Deterministic Cycle IDs, daily & N-day recurrence, future activation
│   ├── Completion.gs     # Single-point onEdit handler, proof validation, append-only history
│   ├── Escalation.gs     # 5-stage SLA engine, HTML emails, idempotent reserve-before-send
│   ├── Dashboard.gs      # Control Center refresh & automation health diagnostics
│   ├── Tests.gs          # Isolated 18-test deterministic suite (AlloClock + in-memory sheet)
│   └── Code.gs           # Custom "AlloOps" menu, trigger deduplication, runAutomation()
├── dist/
│   └── AlloOps.gs        # Single-file copy-paste deployable Google Apps Script bundle
├── tests/
│   ├── gas_mock.js       # Node.js VM harness emulating GAS SpreadsheetApp/MailApp/LockService
│   ├── recurrence.test.js
│   ├── completion.test.js
│   └── escalation.test.js
├── scripts/
│   └── build.js          # Deterministic bundler (src/*.gs -> dist/AlloOps.gs)
├── docs/
│   ├── Architecture.md
│   ├── SLA-Policy.md
│   ├── User-Guide.md
│   ├── Test-Report.md
│   ├── Demo-Script.md
│   └── Submission-Checklist.md
├── appsscript.json
└── package.json
```

---

## Verification & Testing

Run the local build and automated verification suite (executes both Node unit tests and all 18 `Tests.gs` cases against `dist/AlloOps.gs`):

```bash
npm run verify
```

Detailed test evidence is documented in [docs/Test-Report.md](docs/Test-Report.md).

---

## Security & Operational Transparency

- **Shared Sheet Boundary:** Google Sheets protections prevent accidental edits to automated columns, while Filter Views improve ergonomics—they are **not** row-level multi-tenant access controls.
- **Identity Attribution:** Uses `Session.getActiveUser().getEmail()` where Google Workspace exposes it, falling back explicitly to `<Employee> (Self-reported / Unverified)`.
- **WhatsApp Confirmation:** Treated strictly as an employee self-attestation audit trail (`POSTED | summary | HH:MM`); independent WhatsApp server verification is outside prototype scope.
- **MailApp Delivery Boundary:** `Escalation Log` reserves events prior to `MailApp.sendEmail()` and avoids auto-retrying ambiguous outcomes, acknowledging that `MailApp` cannot guarantee strict distributed exactly-once delivery across mid-execution host crashes.
