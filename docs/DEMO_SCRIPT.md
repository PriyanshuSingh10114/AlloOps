# AlloOps — 3–5 Minute Recruiter Demonstration Script

**Operating Mode:** `DEMO` (`ENABLE_LIVE_EMAILS = FALSE` — safe zero-external-email demonstration)  
**Target Workbook:** `AlloOps | Allo Innoware Assignment | Priyanshu Singh`

---

## Pre-Demo Prep (30 Seconds)
1. Ensure **AlloOps Control Center → Run Safe Demo** has been executed.
2. Keep tabs open in order: `Control Center`, `Task Master`, `Employee Workspace`, `Manager Dashboard`, `Completion History`, `Escalation Log`, `Test Lab`.

---

## Walkthrough Sequence (4 Minutes)

### 1. Business Problem & Executive Control Center (0:00 – 0:40)
- **Show:** `Control Center` tab.
- **Say:** *"Operations teams tracking daily WhatsApp updates and 7/15/30-day portal tasks in sheets normally deal with duplicate entry, broken `FILTER()` rows, and spammy 5-minute escalation emails. AlloOps solves this natively in Google Sheets with live KPIs, status distribution charts, and an `AUTOMATION_HEALTH = HEALTHY` monitor in safe `DEMO` mode."*

### 2. Task Master & Four Required Recurring Tasks (0:40 – 1:10)
- **Show:** `Task Master` tab.
- **Point Out:**
  - `TSK-001` — *Daily Operations Update* (`Employee A (Demo)`, `DAILY_WORKING_DAYS`, `WHATSAPP_CONFIRMATION`)
  - `TSK-002` — *Portal Task A* (`Employee B (Demo)`, `7` days, `TICKET_ID`)
  - `TSK-003` — *Portal Task B* (`Employee C (Demo)`, `15` days, `TICKET_ID`)
  - `TSK-004` — *Portal Task C* (`Employee D (Demo)`, `30` days, `TICKET_ID`)
  - `TSK-005`, `TSK-006`, `TSK-007` — Synthetic overdue, escalated, and inactive demo tasks.

### 3. Single-Point Ticket ID Completion & Next Cycle (1:10 – 1:55)
- **Show:** `Employee Workspace` tab.
- **Action 1 (Validation):** On `TSK-002-C001`, type `done` in **Column K** -> point out instant rejection in Column O (`INVALID: Invalid Ticket ID...`).
- **Action 2 (Valid Completion):** Type `ALLO-1042` in **Column K** and press Enter.
- **Show Result:** Status flips to `Completed`, `Completed By` & `Completed At` populate, `Completion History` logs `CMP-TSK-002-C001`, and `TSK-002-C002` appears automatically (`+7 days`, `Future`).

### 4. Daily WhatsApp Task Completion (1:55 – 2:30)
- **Show:** `TSK-001-<Today>` row in `Employee Workspace`.
- **Action:** Enter `POSTED | Operations update | 16:35` in **Column K**.
- **Say:** *"Employees only touch one yellow cell. AlloOps records this transparently as employee self-attestation with timestamp and next working-day scheduling—skipping weekends and configured holidays—without falsely claiming WhatsApp server API integration."*

### 5. Manager Alert, Acknowledgement & Leadership Escalation (2:30 – 3:25)
- **Show:** `Manager Dashboard` tab (`TSK-005-C001` Overdue, `TSK-006-C001` Escalated).
- **Action:** On `TSK-005-C001`, add note `"Chasing Employee B"` in Col K and set Col H (`Acknowledgement Status`) to **`Acknowledged`**.
- **Point Out:** `Acknowledged At` captures the timestamp, `Leadership Escalation Deadline` shifts to `10:00` next working day, **and the employee task stays `Overdue` (not resolved)**.
- **Show:** `Escalation Log` tab -> highlight deterministic `Idempotency Key` (`MANAGER_ALERT|...`, `LEADERSHIP_ESCALATION|...`) and `[SIMULATED - DEMO MODE]` audit entries.

### 6. Idempotency, 30-Test Suite & Assignment Coverage (3:25 – 4:00)
- **Action 1:** Click **AlloOps Control Center → Run Escalation Engine** twice -> confirm zero duplicate rows in `Employee Workspace`, `Completion History`, or `Escalation Log`.
- **Action 2:** Click **AlloOps Control Center → Run All Tests** -> open `Test Lab` and show **30/30 PASS** executed in an isolated test context with `AlloClock`, preserving live demo data.
