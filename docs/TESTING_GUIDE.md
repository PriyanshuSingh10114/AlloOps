# AlloOps — Complete Setup & Manual Testing Guide

This guide walks a first-time reviewer or operator through deploying **AlloOps** to Google Sheets, running all eight mandatory assignment workflows, testing SLA escalations safely, and verifying submission readiness.

---

## Part 1 — Initial Setup (First-Time Deployment)

1. **Clone the Repository:**
   ```bash
   git clone https://github.com/PriyanshuSingh10114/AlloOps.git
   cd AlloOps
   ```
2. **Locate Deployment Files:**
   - Single-file deployable bundle: `dist/AlloOps.gs` (concatenated from `src/*.gs` via `npm run build`).
   - Apps Script manifest: `appsscript.json` (`timeZone: "Asia/Kolkata"`, `runtimeVersion: "V8"`, minimal OAuth scopes).
3. **Create / Open the Google Sheet:**
   - Open [https://sheets.new](https://sheets.new) in Chrome and rename it:  
     **`AlloOps | Allo Innoware Assignment | Priyanshu Singh`**
4. **Open Apps Script:**
   - Click **Extensions → Apps Script**.
5. **Deploy Apps Script Source:**
   - Delete any placeholder code in `Code.gs` and paste the entire contents of `dist/AlloOps.gs`.
   - *(Optional `clasp` workflow — only if your local `.clasp.json` is linked to a new/approved Script ID; never overwrite an existing project without checking its contents first via `clasp pull`):*
     ```bash
     clasp login
     clasp create --type sheets --title "AlloOps | Allo Innoware Assignment | Priyanshu Singh"
     clasp push
     ```
6. **Configure `appsscript.json` Manifest:**
   - Click **Project Settings** (gear icon) → enable **"Show 'appsscript.json' manifest file in editor"**.
   - Return to **Editor → `appsscript.json`** and ensure it matches the repository `appsscript.json`.
7. **Verify Timezone:**
   - Confirm `appsscript.json` has `"timeZone": "Asia/Kolkata"` and Spreadsheet **File → Settings → Time zone** is `(GMT+05:30) India Standard Time - Kolkata`.
8. **Save & Run Initialization:**
   - Click **Save** (`Ctrl+S`).
   - Select **`setupAlloOps`** in the toolbar dropdown and click **Run**.
9. **Complete Google OAuth Authorization:**
   - Click **Review Permissions → choose your Google account → Advanced → Go to AlloOps (unsafe) → Allow**.
10. **Reload the Google Sheet:**
    - Refresh the browser tab (`F5`). Wait ~5 seconds for **`AlloOps Control Center`** to appear in the top menu bar.
11. **Verify All 8 Tabs:**
    - `Control Center`, `Task Master`, `Employee Workspace`, `Manager Dashboard`, `Completion History`, `Escalation Log`, `Configuration`, `Test Lab`.
12. **Configure Emails Safely:**
    - Open **`Configuration`**. Confirm `OPERATING_MODE = DEMO` and `ENABLE_LIVE_EMAILS = FALSE`.
    - Optionally set `DEMO_RECIPIENT_EMAIL` to your own authorized email address for smoke testing.
13. **Load Synthetic Demo Data:**
    - Click **AlloOps Control Center → Load Demo Data**.
14. **Install Automation Triggers:**
    - Click **AlloOps Control Center → Install Automation Triggers** (verify via **Extensions → Apps Script → Triggers** that exactly 2 triggers exist: `runAutomation` every 5 min and `handleWorkspaceAndManagerEdit` onEdit).

---

## Part 2 — Functional Testing (All 8 Mandatory Scenarios)

### Test 1 — Recurring Cycle (7-Day, 15-Day, 30-Day)
- **Sheet:** `Employee Workspace`
- **Row:** `TSK-002-C001` (*Portal Task A*, 7-day, `Pending`)
- **Action:** Enter `ALLO-1042` in **Column K (`Ticket ID / Completion Proof`)** and press **Enter**.
- **Expected Visible Result:** Status turns `Completed` (Green); `Completed By` & `Completed At` populate; `Validation Message` reads `Verified & Completed (On-Time)`; `Next Due Date` shows `+7 days`; a new `TSK-002-C002` row appears as `Future`.
- **Expected History Record:** `Completion History` appends `CMP-TSK-002-C001` with `Next Cycle ID = TSK-002-C002`.
- **Verify 15/30-Day:** Repeat on `TSK-003-C001` (15-day) or run **AlloOps Control Center → Run All Tests** (`T02`, `T03`, `T04` in `Test Lab`).
- **Troubleshooting:** If Column K does not trigger, verify `handleWorkspaceAndManagerEdit` installable `onEdit` trigger is installed under Apps Script → Triggers.

### Test 2 — Single-Point Employee Completion
- **Sheet:** `Employee Workspace`
- **Row:** Any `Pending` Portal row (`TSK-003-C001`)
- **Action:** Enter `PORTAL-8821` in **Column K** only (touch no other sheet).
- **Expected Visible Result:** `Employee Workspace`, `Completion History`, `Manager Dashboard` (`Resolution Status = Resolved`), and `Control Center` KPIs update automatically.

### Test 3 — Daily WhatsApp Task Completion
- **Sheet:** `Employee Workspace`
- **Row:** `TSK-001-<YYYYMMDD>` (*Daily Operations Update*, `WHATSAPP_CONFIRMATION`)
- **Action:** Enter `POSTED | Operations update | 16:35` in **Column K**.
- **Expected Visible Result:** Status turns `Completed`; `Validation Message` states `Employee self-attestation logged`; next working-day cycle (`<TaskID>-<NextWorkingYYYYMMDD>`) is staged skipping weekends & holidays in `Configuration`.
- **Troubleshooting:** Ensure pipe-delimited format `POSTED | <summary ≥ 3 chars> | <HH:MM>`.

### Test 4 — Same-Day Manager Alert
- **Sheet:** `Manager Dashboard` & `Escalation Log`
- **Row:** `TSK-005-C001` (*Vendor Ticket Audit (Demo Overdue)*, seeded past deadline)
- **Menu Action:** **AlloOps Control Center → Run Escalation Engine**
- **Expected Visible Result:** `Manager Dashboard` shows `Current Status = Overdue`, `Overdue Duration`, `Manager Alert Sent At`, and `Acknowledgement Status = Pending`.
- **Expected Notification:** `Escalation Log` logs `EVT-MAN-TSK-005-C001` (`MANAGER_ALERT`, `Delivery Status = SIMULATED` in `DEMO` mode).

### Test 5 — Manager Acknowledgement
- **Sheet:** `Manager Dashboard`
- **Row:** `TSK-005-C001`
- **Action:** Enter `"Following up with Employee B"` in **Column K (`Manager Notes`)**, then change **Column H (`Acknowledgement Status`)** from `Pending` to **`Acknowledged`**.
- **Expected Visible Result:** `Acknowledged By` and `Acknowledged At` populate; `Resolution Status` becomes `In Progress`; `Leadership Escalation Deadline` shifts to `10:00` next working day; **Employee Workspace status stays `Overdue`** and `Completion History` gains **0** rows.

### Test 6 — Leadership Escalation (Both SLA Paths)
- **Sheet:** `Manager Dashboard` & `Escalation Log`
- **Row:** `TSK-006-C001` (*Inventory Sync Check (Demo Escalated)*, seeded past `18:00 IST`)
- **Verify:** `Employee Workspace` & `Manager Dashboard` show `Escalated` (Purple). `Escalation Log` contains `LEADERSHIP_ESCALATION` with unacknowledged reason.
- **Verify Path B (Acknowledged but Unresolved >10:00 NWD):** Inspect `T18` in `Test Lab` after running **AlloOps Control Center → Run All Tests**.

### Test 7 — Escalation Timing & Suppression
- **Menu Action:** **AlloOps Control Center → Run All Tests**
- **Verify in `Test Lab`:** Inspect `T15` (`17:00:00` vs `17:00:01`), `T17` (`18:00:01`), `T18` (`18:05` suppressed, NWD `10:00:01` escalated), and `T19` (completion before `18:00` suppresses leadership escalation).

### Test 8 — Duplicate Prevention & Invalid Input
- **Action 1:** Enter `"done"` or `"=SUM(1,2)"` in Column K of a `Pending` row -> verify Column O displays `INVALID: ...` and status stays `Pending`.
- **Action 2:** Click **AlloOps Control Center → Run Escalation Engine** 3 times in a row -> verify row counts in `Employee Workspace`, `Completion History`, and `Escalation Log` do not increase.
- **Action 3:** Attempt clearing Column K on a `Completed` row -> verify original proof is automatically restored from `Completion History`.

---

## Part 3 — Automation & Safe Email Testing

1. **Authorized Email Smoke Test:**
   - Open `Configuration`, set `DEMO_RECIPIENT_EMAIL` to your own email address.
   - Click **AlloOps Control Center → Send Authorized Test Email**.
   - Confirm `Escalation Log` adds `SMOKE_TEST` with `Delivery Status = SENT` and check your inbox.
2. **Verify Installed Triggers:**
   - Click **AlloOps Control Center → Install Automation Triggers** twice -> **View System Status** should still list exactly **2** managed triggers (`runAutomation`, `handleWorkspaceAndManagerEdit`).
3. **Run Safe Demo:**
   - Click **AlloOps Control Center → Run Safe Demo** to guarantee `OPERATING_MODE = DEMO` and `ENABLE_LIVE_EMAILS = FALSE`.

---

## Part 4 — Submission Testing (Evaluator with Editor Access)

When sharing the deployed Google Sheet with an evaluator (`hr.ops.allo@gmail.com` as **Editor**):
- **Works immediately for Editor:** Entering proofs in `Employee Workspace` Col K, acknowledging in `Manager Dashboard` Col H, viewing `Control Center` KPIs/charts, running `AlloOps Control Center` menu actions (note: first time a separate user invokes a menu script, Google may prompt that user for OAuth consent, or installable triggers created by the owner run under the owner's authorization).
- **Owner-Bound:** Time-driven triggers (`runAutomation`) and `MailApp` quota belong to the spreadsheet/trigger owner account.
