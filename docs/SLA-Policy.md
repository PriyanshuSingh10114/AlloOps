# AlloOps — Escalation SLA Policy & Email Safety

**Timezone:** `Asia/Kolkata` (IST, UTC+05:30)  
**Automation Cadence:** Every 5 minutes (configurable in `Configuration`)

---

## 1. Five-Stage Escalation SLA

| Stage | Trigger Condition (IST) | System Action |
| :--- | :--- | :--- |
| **Stage 1: Actionable Window** | `09:00` – `17:00` on due date | Cycle transitions `Future` -> `Pending`. Visible in `Employee Workspace` and `Manager Dashboard`. |
| **Stage 2: Same-Day Manager Alert** | First automation run strictly after `17:00` (`now > Due Date & Time`) while incomplete | Marks cycle `Overdue`; calculates `Overdue Duration`; dispatches single `MANAGER_ALERT` HTML email; sets `Acknowledgement Status = Pending` and `Leadership Escalation Deadline = 18:00` IST same day. |
| **Stage 3: Manager Acknowledgement** | Manager sets `Acknowledgement Status = Acknowledged` in `Manager Dashboard` Col H | Captures `Acknowledged By` and `Acknowledged At`; sets `Resolution Status = In Progress`; shifts `Leadership Escalation Deadline` to **10:00 IST on the next working day**. **Does NOT mark the employee task completed.** |
| **Stage 4: Leadership Escalation** | **Path A:** Unacknowledged after `18:00` IST on due date<br>**Path B:** Acknowledged, but unresolved after `10:00` IST on next working day | Dispatches single `LEADERSHIP_ESCALATION` HTML email with explicit escalation reason; marks cycle & dashboard `Escalated`. Suppressed if employee completes task before deadline. |
| **Stage 5: Automatic Resolution** | Employee enters valid proof in `Employee Workspace` Col K | Marks cycle `Completed`; updates `Manager Dashboard` `Resolution Status = Resolved`; preserves all historical alerts; logs `RESOLUTION` event; suppresses any future alerts for that cycle. |

---

## 2. Email Safety & Delivery State Machine

### Dual-Gate Protection (`DEMO` vs `LIVE`)
- **`DEMO` Mode (Default):** `OPERATING_MODE = DEMO`, `ENABLE_LIVE_EMAILS = FALSE`.
  - Automated runs **never** send real emails to employees, managers, leadership, or recruiters.
  - All alerts are logged in `Escalation Log` with `[SIMULATED - DEMO MODE]` subject prefix and `Delivery Status = SIMULATED`.
  - Authorized manual smoke testing is available via **AlloOps > Send Authorized Test Email** using `DEMO_RECIPIENT_EMAIL`.
- **`LIVE` Mode:** Requires **both** `OPERATING_MODE = LIVE` **and** `ENABLE_LIVE_EMAILS = TRUE`.
  - Validates recipient email syntax (`isValidEmail`).
  - Checks `MailApp.getRemainingDailyQuota() > 0`.
  - Catches `MailApp` exceptions per notification so a single bounce or quota error never crashes the remaining automation pipeline.

### Reserve-Before-Send States
1. `RESERVED`: Row written to `Escalation Log` before external `MailApp.sendEmail()` call.
2. `SIMULATED`: Logged safely in `DEMO` mode.
3. `SENT`: `MailApp.sendEmail()` succeeded.
4. `FAILED`: Validation, quota, or `MailApp` error occurred; `Error Details` recorded.
5. `UNKNOWN`: Reserved state awaiting manual reconciliation if a hard script crash occurs mid-dispatch.
6. `RESOLVED`: Stage 5 completion audit entry.
