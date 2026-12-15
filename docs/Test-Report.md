# AlloOps — Verification & Test Evidence Report

**Executed Runtime:** Node.js `v22.13.1` (`npm run verify` -> `scripts/build.js` + `node --test tests/*.test.js`)  
**Target Artifact Under Test:** `dist/AlloOps.gs` (exact single-file Apps Script bundle)  
**Clock Isolation:** Deterministic `AlloClock` (`Asia/Kolkata`, UTC+05:30)

---

## 1. Test Scope Distinction

| Verification Layer | Execution Status | Notes |
| :--- | :--- | :--- |
| **Local Unit Tests (`tests/*.test.js`)** | **PASSED (9/9 subtests)** | Verified recurrence math, proof validation, formula-injection blocking, multi-cell paste, trigger deduplication, DEMO/LIVE email gating |
| **GAS Integration Suite (`runAllTests()`)** | **PASSED (18/18 cases)** | Executed via `tests/gas_mock.js` VM runtime against `dist/AlloOps.gs` using isolated `createInMemorySpreadsheet_()` |
| **Simulated Email Tests (`DEMO` mode)** | **PASSED** | Confirmed `Escalation Log` logs `[SIMULATED - DEMO MODE]` with `SIMULATED` status and dispatches 0 real emails |
| **Mocked `MailApp` Delivery & Outage Tests** | **PASSED** | Confirmed `LIVE` mode calls `MailApp.sendEmail()` with HTML body and gracefully logs `FAILED` when `MailApp` throws |
| **Live Google Sheet & Real Gmail Delivery** | **Pending Manual Deployment** | Requires pasting `dist/AlloOps.gs` into Google Sheets, authorizing OAuth, and clicking **AlloOps → Run All Eight Assignment Tests** |

---

## 2. Mandatory Assignment Tests (T01–T08) + Additional Edge Cases (T09–T18)

| ID | Test Name | Assertion Summary | Result |
| :--- | :--- | :--- | :--- |
| **T01** | Recurring Cycle (7/15/30 Days) | Completion on `2026-12-14` yields `2026-12-21`, `2026-12-29`, `2027-01-13` and closes prior cycles | **PASS** |
| **T02** | Single-Point Employee Completion | `handleEmployeeEdit` on Column K updates Workspace, `Completion History`, `Manager Dashboard`, and next cycle | **PASS** |
| **T03** | Daily WhatsApp Task Completion | `POSTED \| Operations update \| 16:35` logs On-Time self-attestation & creates next working day `TSK-WA-20261215` | **PASS** |
| **T04** | Same-Day Manager Alert | Incomplete task at `17:05 IST` marked `Overdue` with exactly 1 `MANAGER_ALERT` (`MANAGER_ALERT\|TSK-ALR-C001`) | **PASS** |
| **T05** | Manager Acknowledgement | Acknowledgement at `17:30 IST` captures `Ack At`/`Ack By`, keeps task `Overdue`, shifts deadline to next working day `10:00` | **PASS** |
| **T06** | Leadership Escalation (Both SLA Paths) | Path A unacked >`18:00` escalates; Path B acked-unresolved >`10:00` next working day escalates with accurate reasons | **PASS** |
| **T07** | Escalation Timing & Suppression | `Pending` at `16:30` & `17:00`, `Overdue` at `17:10`, completed at `17:50` suppresses `18:10` leadership escalation | **PASS** |
| **T08** | Duplicate Prevention & Trigger Idempotency | 5x `runAutomation()` + 2x completion yields 1 cycle, 1 history row, 1 manager alert, 1 leadership alert | **PASS** |
| **T09** | Invalid Proof & Formula Injection Defense | Blank, `"done"`, bad WhatsApp string, and `=CMD\|calc` rejected; cycle remains `Pending` | **PASS** |
| **T10** | Weekend & Holiday Handling | Friday `2026-12-18` skips Sat/Sun + holiday `2026-12-21` -> `2026-12-22` | **PASS** |
| **T11** | Daily Backlog With Multiple Unresolved Cycles | Unresolved Day 1 remains `Escalated` & visible while Day 2 activates as `Pending` at `09:30` | **PASS** |
| **T12** | Completion After Escalation (Stage 5) | Marks `Manager Dashboard` `Resolved`, preserves alert rows, appends `RESOLUTION` event | **PASS** |
| **T13** | Inactive Task Exclusion | `Inactive` tasks generate 0 cycles and 0 alerts | **PASS** |
| **T14** | Missing / Invalid Configuration Validation | `validateConfiguration()` detects invalid email & non-IST timezone | **PASS** |
| **T15** | Email Delivery Failure Resilience | `MailApp` error logged as `FAILED` in `Escalation Log` without crashing automation loop | **PASS** |
| **T16** | Multi-Cell Paste & Repeated Edit Safety | Multi-row paste completes both rows; re-editing completed row is ignored as duplicate | **PASS** |
| **T17** | Concurrency Lock Protection | Verified `withScriptLock()` wraps critical mutation paths | **PASS** |
| **T18** | Setup Idempotency | Re-running `setupAlloOps()` preserves all 8 sheets, Task Master rows, and Configuration values | **PASS** |
