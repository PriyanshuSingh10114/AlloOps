# AlloOps — Installation & User Guide

## 1. Quick Deployment (Single-File Paste)

1. Open Google Sheets and create a blank spreadsheet named:  
   **`AlloOps | Allo Innoware Assignment | Priyanshu Singh`**
2. Open **Extensions → Apps Script**.
3. Replace the default `Code.gs` contents with the entire contents of [`dist/AlloOps.gs`](../dist/AlloOps.gs).
4. Click **Save** (Ctrl+S).
5. In the Apps Script function dropdown, select **`setupAlloOps`** and click **Run**.
6. Complete the Google OAuth permission prompt (**Review Permissions → Advanced → Go to project → Allow**).
7. Reload the Google Sheet tab in your browser. The custom **`AlloOps`** menu will appear in the toolbar.
8. Click **AlloOps → Load Demo Data** to populate the 4 required recurring tasks + synthetic SLA demonstrations.
9. Click **AlloOps → Run All Eight Assignment Tests** and inspect the **`Test Lab`** tab.
10. Click **AlloOps → Install Automation Triggers** to activate the 5-minute time-driven trigger and installable edit trigger.

---

## 2. Employee Workflow (`Employee Workspace`)

1. Open the **`Employee Workspace`** tab (optionally use Data → Filter views / column filter on Column C `Employee`).
2. Locate your **`Pending`** or **`Overdue`** row.
3. Enter your proof **only in Column K (`Ticket ID / Completion Proof`, highlighted yellow)**:
   - **Portal Tasks (`TICKET_ID`):** e.g., `ALLO-1042`, `PORTAL-8821`, `TKT-101`, `#4521`
   - **Daily Operations Update (`WHATSAPP_CONFIRMATION`):** e.g., `POSTED | Operations update | 16:35`
4. Press **Enter**. AlloOps automatically validates the proof, stamps `Completed By` and `Completed At`, closes the cycle, appends `Completion History`, resolves any open escalation, and schedules the next cycle.

---

## 3. Manager Workflow (`Manager Dashboard`)

1. Open **`Manager Dashboard`** (or click the link inside a Manager Alert email).
2. Review rows marked `Overdue` with `Acknowledgement Status = Pending`.
3. Optionally enter follow-up context in **Column K (`Manager Notes`)**.
4. Change **Column H (`Acknowledgement Status`)** from `Pending` to **`Acknowledged`**.
5. AlloOps records `Acknowledged By` + `Acknowledged At` and shifts the Leadership Escalation Deadline to `10:00 IST` on the next working day.
6. The task remains `Overdue` / `In Progress` until the employee submits valid proof.

---

## 4. Custom Menu Reference (`AlloOps`)

| Menu Item | Action |
| :--- | :--- |
| **Initialize / Repair System** | Runs idempotent `setupAlloOps()` without deleting data |
| **Load Demo Data** | Seeds the 4 core recurring tasks + synthetic SLA scenarios |
| **Run Automation Now** | Executes one full cycle/overdue/alert/escalation/resolution pass |
| **Run All Eight Assignment Tests** | Runs all 18 isolated tests and writes results to `Test Lab` |
| **Refresh Dashboard** | Recalculates `Control Center` employee metrics & health |
| **Install Automation Triggers** | Installs deduplicated 5-minute & `onEdit` triggers |
| **View Automation Health** | Displays mode, trigger count, last run, and `MailApp` quota |
| **Send Authorized Test Email** | Sends a smoke test email to `DEMO_RECIPIENT_EMAIL` |
| **Reset Demo Data** | Prompts confirmation, clears operational tabs, reloads demo seed |
