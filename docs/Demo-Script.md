# AlloOps — 3–5 Minute Recruiter Demonstration Script

## Setup Before Demo
1. Open the deployed Google Sheet (`AlloOps | Allo Innoware Assignment | Priyanshu Singh`).
2. Confirm `Control Center` shows `OPERATING_MODE = DEMO` and `AUTOMATION_HEALTH = HEALTHY`.

---

## Walkthrough Beats (3–5 Minutes)

### 1. Executive Control Center (0:00 – 0:45)
- Open **`Control Center`**: point out live KPI cards (Active Tasks, Due Today, Pending, Overdue, On-Time %, Manager Ack Pending, Leadership Escalations), Employee Workload table, Status Distribution chart, and `DEMO` safety badge.

### 2. Task Master & Four Required Recurring Tasks (0:45 – 1:15)
- Open **`Task Master`**: highlight the 4 core recurring tasks (`TSK-001` Daily WhatsApp, `TSK-002` 7-day Portal A, `TSK-003` 15-day Portal B, `TSK-004` 30-day Portal C) plus synthetic overdue/escalated/inactive demo tasks (`TSK-005..TSK-007`) and validated dropdowns.

### 3. Single-Point Employee Completion & Next Cycle Generation (1:15 – 2:10)
- Open **`Employee Workspace`**: show that automated columns are protected and only **Column K (`Ticket ID / Completion Proof`)** is highlighted yellow for employee input.
- In `TSK-002` (`Portal Task A`), first enter `"done"` -> show instant rejection in Column O (`Validation Message`).
- Next enter **`ALLO-1042`** -> show automatic closure (`Completed`), `Completed By` + `Completed At`, append-only entry in **`Completion History`**, and automatic creation of `TSK-002-C002` (`Future`, `+7 days`).

### 4. Daily WhatsApp Task Attestation (2:10 – 2:45)
- In `TSK-001` (`Daily Operations Update`), enter:  
  `POSTED | Operations update | 16:35`
- Show `On-Time` self-attestation audit log in `Completion History` and next working-day cycle creation (skipping weekends & holidays). Explain transparently why this is employee attestation rather than unverified WhatsApp API claims.

### 5. Manager Alert, Acknowledgement & Leadership Escalation (2:45 – 3:45)
- Open **`Manager Dashboard`**: show `TSK-005` (`Overdue`, `Manager Alert Sent At`) and `TSK-006` (`Escalated`).
- Change `TSK-005` Column H (`Acknowledgement Status`) to **`Acknowledged`** with a note in Column K -> show `Acknowledged At` captured and `Leadership Escalation Deadline` shifted to `10:00` next working day, while the underlying employee task remains **`Overdue`** (not falsely marked completed).
- Open **`Escalation Log`**: show deterministic `Idempotency Key` (`MANAGER_ALERT|...`, `LEADERSHIP_ESCALATION|...`) and `[SIMULATED - DEMO MODE]` audit entries.

### 6. Duplicate Prevention & Isolated Test Lab (3:45 – 4:30)
- Click **AlloOps → Run Automation Now** twice -> verify zero duplicate cycles or duplicate escalation rows are added.
- Click **AlloOps → Run All Eight Assignment Tests** -> open **`Test Lab`** and show all **18/18 PASS** results executed via `AlloClock` in an isolated test context without polluting live operational tabs.
