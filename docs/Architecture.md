# AlloOps — System Architecture & Technical Design

**Project:** AlloOps — Intelligent Recurring Task & Escalation System  
**Developed By:** Priyanshu Singh (VIT Bhopal University)  
**Target Platform:** Google Sheets + Google Apps Script (V8 Runtime, `Asia/Kolkata`)

---

## 1. Executive Summary

AlloOps is a zero-cost, zero-external-infrastructure recurring operations tracking and SLA escalation engine built natively on Google Workspace (`SpreadsheetApp`, `MailApp`, `LockService`, `ScriptApp`, and `Session`). It eliminates manual follow-up overhead across daily WhatsApp operational updates and 7/15/30-day portal tasks while enforcing strict auditability, single-point employee data entry, and idempotent multi-stage escalations.

---

## 2. Business Problem & Proposed Solution

### Problem
Operations teams tracking recurring compliance and portal tasks in spreadsheets routinely suffer from:
1. **Duplicate data entry** across trackers, emails, and audit logs.
2. **Row-shift corruption** when employees edit `FILTER()`/`QUERY()` views or sort tables without stable cycle identifiers.
3. **Alert fatigue** when naive cron scripts send repeated escalation emails every 5 minutes.
4. **Conflated acknowledgement and resolution** when managers acknowledge an alert without the underlying task actually being completed.

### Solution
AlloOps separates configuration, task definitions, persistent cycle execution, manager oversight, append-only history, and escalation auditing into **8 structured sheets** driven by a deterministic cycle & SLA state machine:
- **Single-point employee entry:** Employees enter completion proof in **one column (`Employee Workspace` Column K)** keyed by deterministic `Cycle ID`.
- **Completion-based & working-day recurrence:** Automatically closes completed cycles, logs append-only history, resolves open escalations, and schedules the next cycle.
- **Idempotent 5-stage escalation:** Prevents duplicate alerts via `Idempotency Key` (`MANAGER_ALERT|<CycleID>`, `LEADERSHIP_ESCALATION|<CycleID>`) and reserve-before-send logging.

---

## 3. System Architecture

```mermaid
flowchart TD
    UI["Google Sheets UI (8 Tabs + AlloOps Menu)"] --> EditTrig["Installable onEdit Trigger (handleWorkspaceAndManagerEdit)"]
    Clock["Time-Driven Trigger (Every 5 mins IST)"] --> Auto["runAutomation() + LockService"]

    EditTrig -->|"Employee Workspace Col K"| Comp["Completion Engine (Completion.gs)"]
    EditTrig -->|"Manager Dashboard Col H"| Ack["Manager Acknowledgement (Escalation.gs)"]

    Auto --> Rec["Recurrence Engine (Recurrence.gs)"]
    Auto --> Esc["Escalation SLA Engine (Escalation.gs)"]
    Auto --> Dash["Dashboard Refresh (Dashboard.gs)"]

    Rec --> WS["Employee Workspace (Persistent Cycle Rows)"]
    Comp --> Hist["Completion History (Append-Only)"]
    Comp --> Rec
    Comp --> Esc

    Esc -->|"Stage 2 & Stage 4"| Log["Escalation Log (Idempotency Reserve-Before-Send)"]
    Esc -->|"DEMO: SIMULATED | LIVE: MailApp"| Mail["MailApp HTML Notifications"]
    Esc --> Mgr["Manager Dashboard"]
    Dash --> CC["Control Center (Live KPIs + Chart)"]
```

---

## 4. End-to-End Sequence Diagram

```mermaid
sequenceDiagram
    participant Emp as Employee
    participant WS as Employee Workspace
    participant Eng as AlloOps Apps Script
    participant Hist as Completion History
    participant Mgr as Manager Dashboard
    participant Mail as MailApp (DEMO/LIVE)

    Note over Eng,WS: 09:00 IST — runAutomation() activates Future -> Pending
    Note over Eng,Mgr: 17:05 IST — Task incomplete past 17:00 deadline
    Eng->>WS: Mark Cycle Overdue
    Eng->>Mgr: Upsert Overdue row (Ack = Pending)
    Eng->>Mail: Reserve MANAGER_ALERT|CycleID & send/simulate HTML alert

    alt Manager acknowledges before 18:00 IST
        Mgr->>Eng: handleManagerAcknowledgement(e)
        Eng->>Mgr: Capture Ack By, Ack At, shift deadline -> Next Working Day 10:00
        Note over WS: Underlying task stays Overdue (not resolved)
    else Unacknowledged past 18:00 IST (or Acked & unresolved past 10:00 NWD)
        Eng->>Mail: Reserve LEADERSHIP_ESCALATION|CycleID & send/simulate HTML alert
        Eng->>WS: Mark Cycle Escalated
    end

    Emp->>WS: Enter valid Ticket ID or WhatsApp attestation in Col K
    Eng->>Eng: Acquire ScriptLock + validate proof + sanitize literal text
    Eng->>WS: Mark Completed + generate Next Cycle
    Eng->>Hist: Append single Completion History record
    Eng->>Mgr: Mark Resolution Status = Resolved & log Stage 5 RESOLUTION
```

---

## 5. Google Sheet Architecture (8 Tabs)

| Sheet | Purpose | Key Controls |
| :--- | :--- | :--- |
| `Control Center` | Executive KPI dashboard, employee workload, escalation summary, status donut chart, getting-started guide | Live Google Sheets formulas + `refreshDashboard()` |
| `Task Master` | Recurring task catalog (`Task ID` anchored) | Data-validated dropdowns for Frequency, Proof Type, Priority, Active Status, Policy |
| `Employee Workspace` | Persistent operational cycle queue | **Only Column K is editable**; automated columns protected; conditional status colors |
| `Manager Dashboard` | Centralized SLA & overdue oversight | Validated `Acknowledgement Status` dropdown (Col H) & `Manager Notes` (Col K) |
| `Completion History` | Append-only completion audit trail | Duplicate `Cycle ID` guard (`CMP-<CycleID>`) |
| `Escalation Log` | Audit trail for Stage 2, 4, 5 & delivery states | Deterministic `Idempotency Key` + `RESERVED`/`SENT`/`SIMULATED`/`FAILED` |
| `Configuration` | Runtime parameters (`Asia/Kolkata`, deadlines, emails, `DEMO`/`LIVE`) | Defaults safely to `DEMO` with `ENABLE_LIVE_EMAILS=FALSE` |
| `Test Lab` | Isolated deterministic test execution report | Populated by `runAllTests()` without touching operational sheets |

---

## 6. Recurrence & Daily Completion Design

### Recurrence Policies
1. **Completion-Based (`COMPLETION_BASED`, default for 7/15/30-day tasks):**  
   `Next Due Date = Completion Date + Recurrence Days` at configured `Due Time` (`17:00` IST).  
   *Design rationale:* Prevents premature task bunching when an operational portal cycle slips by a day or two; the next 7/15/30-day interval begins cleanly after actual completion.
2. **Working-Day Schedule (`WORKING_DAY_SCHEDULE`, default for daily tasks):**  
   Uses `isWorkingDay()` and `getNextWorkingDay()` respecting `WORKING_DAYS` (`MON..FRI`) and `HOLIDAY_DATES`. An unresolved Day 1 daily cycle remains visible (`Overdue` / `Escalated`) while Day 2 still activates independently at `09:00` IST.
3. **Fixed Schedule (`FIXED_SCHEDULE`, optional):**  
   Computes `Next Due Date = Scheduled Due Date + Recurrence Days` regardless of late completion.

### Daily WhatsApp Task Completion
Employees post their update in WhatsApp and enter a structured attestation in `Employee Workspace` Column K:
```text
POSTED | Operations update | 16:35
```
AlloOps records completion timestamp, actor identity, confirmation text, cycle ID, and On-Time/Late status. **Important:** AlloOps explicitly labels this as *employee self-attestation* and does not claim independent WhatsApp server verification (which would require an authorized WhatsApp Business API integration outside prototype scope).

---

## 7. Reliability, Concurrency & Duplicate Prevention

- **Deterministic Identifiers:**
  - Daily tasks: `<TaskID>-<YYYYMMDD>` (prevents duplicate daily cycles across repeated runs).
  - N-day tasks: `<TaskID>-C<001>` (prevents cycle collisions).
  - Completion History: `CMP-<CycleID>`.
  - Escalation Idempotency Keys: `MANAGER_ALERT|<CycleID>`, `LEADERSHIP_ESCALATION|<CycleID>`, `RESOLUTION|<CycleID>`.
- **Concurrency Protection:** Every mutating entry point (`setupAlloOps`, `runAutomation`, `completeTaskCycle`, `acknowledgeManagerIssue`, `seedDemoData`, `resetDemoData`) acquires `LockService.getScriptLock()` via `withScriptLock()`.
- **Reserve-Before-Send Email Pattern:** `Escalation Log` writes a `RESERVED` row before calling `MailApp.sendEmail()`, then transitions it to `SENT`, `SIMULATED`, or `FAILED`. Ambiguous `RESERVED`/`UNKNOWN` entries are never auto-retried without manual reconciliation. *(Note: `MailApp` cannot guarantee strict distributed exactly-once delivery if a hard crash occurs between external SMTP handoff and sheet writeback.)*

---

## 8. Security & Identity Limitations

1. **Shared Sheet Trust Boundary:** Google Sheets is a collaborative operational interface, not a strict multi-tenant security boundary. Standard sheet protections prevent accidental collaborator edits to automated columns, and **Filter Views do not provide row-level access control**.
2. **Editor Identity Availability:** `Session.getActiveUser().getEmail()` returns the authenticated email inside Google Workspace domain boundaries when authorized, but may return empty in certain consumer `@gmail.com` or restricted trigger contexts. When unavailable, AlloOps logs `<Assigned Employee> (Self-reported / Unverified)`.
3. **Formula Injection Defense:** User-entered proof strings starting with `=`, `+`, `-`, or `@` are rejected during validation and neutralized with a leading literal apostrophe + `@` plain-text cell format.

---

## 9. Known Limitations & Future Improvements

- **Independent WhatsApp Verification:** Integrate an authorized WhatsApp Business webhook or Cloud API bot to eliminate self-attestation.
- **Role-Based Frontend / AppSheet Portal:** Add a lightweight Google Workspace Add-on or AppSheet view if strict per-employee row isolation is required.
- **Slack / Google Chat Webhook Adapter:** Mirror `Escalation Log` events to Chat channels alongside `MailApp`.
