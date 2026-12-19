# AlloOps — Automated & Integration Test Report

**Execution Timestamp:** `2026-12-19 14:28:42 IST` (`Asia/Kolkata`)  
**Tested Bundle:** `dist/AlloOps.gs` (4,899 lines, 205,929 bytes)  
**Machine-Readable Evidence:** [docs/test-results.json](./test-results.json)  
**Command Executed:** `npm run verify` (`npm run build && npm test && npm run report`)

---

## 1. Test Execution Summary by Environment Layer

| Layer | Suite / Target | Total | Passed | Failed | Not Run | Status |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **1. Local Business-Logic & Edge Tests** | `node --test tests/*.test.js` (`recurrence`, `completion`, `escalation`, `e2e_audit`) | 14 | 14 | 0 | 0 | **PASS (Node VM)** |
| **2. GAS Test Suite (`Tests.gs`) in VM Harness** | `runAllTests()` (`T01`–`T30`) via `tests/gas_mock.js` | 30 | 30 | 0 | 0 | **PASS (Simulated GAS VM)** |
| **3. Live Google Sheets Integration** | Real Google Sheet UI, formulas, chart, protections, filter views | 8 tabs | 0 | 0 | 8 | **NOT RUN** (Manual deployment pending) |
| **4. Real Email Delivery (`MailApp` -> Gmail)** | `runLiveEmailSmokeTest()` to authorized inbox | 1 | 0 | 0 | 1 | **NOT RUN** (`DEMO` & mock `MailApp` passed locally) |
| **5. Live Installed Triggers (`ScriptApp`)** | Real 5-minute time trigger + installable `onEdit` trigger | 2 | 0 | 0 | 2 | **NOT RUN** (Deduplication verified in mock `ScriptApp`) |

---

## 2. Detailed Results (`T01`–`T30` Executed Against `dist/AlloOps.gs` in GAS VM)

| ID | Test Case | Actual Result (Observed) | Status | Executed At (IST) |
| :--- | :--- | :--- | :---: | :---: |
| **T01** | Initial task cycle generation | Created 1 active cycle `TSK-INIT1-C001`; excluded Inactive task | **PASS** | `2026-12-19 14:28:42` |
| **T02** | 7-day recurrence | Next due `2026-12-21` (`TSK-7-C002=Future`) | **PASS** | `2026-12-19 14:28:42` |
| **T03** | 15-day recurrence | Next due `2026-12-29` | **PASS** | `2026-12-19 14:28:42` |
| **T04** | 30-day recurrence | Next due `2027-01-13` | **PASS** | `2026-12-19 14:28:42` |
| **T05** | Daily working-day recurrence | Day 1 preserved unresolved while Day 2 activated `Pending` | **PASS** | `2026-12-19 14:28:42` |
| **T06** | Weekend handling | Fri `2026-12-18` -> Mon `2026-12-21` | **PASS** | `2026-12-19 14:28:42` |
| **T07** | Holiday handling | Fri `2026-12-18` -> Tue `2026-12-22` | **PASS** | `2026-12-19 14:28:42` |
| **T08** | Month and year boundary handling | Year rollover -> `2027-01-04`; Month rollover -> `2027-02-14` | **PASS** | `2026-12-19 14:28:42` |
| **T09** | Single-point Ticket ID completion | Single Column K edit updated Workspace, History, Manager Dashboard & Next Cycle | **PASS** | `2026-12-19 14:28:42` |
| **T10** | Daily confirmation completion | Completed On-Time with self-attestation | **PASS** | `2026-12-19 14:28:42` |
| **T11** | Completion timestamp recording | Recorded `2026-12-14 16:55` IST in Workspace & History | **PASS** | `2026-12-19 14:28:42` |
| **T12** | Employee identity recording or fallback | Verified & Self-reported/Unverified identities accurately distinguished | **PASS** | `2026-12-19 14:28:42` |
| **T13** | Invalid Ticket ID rejection | Rejected `"done"`, `"123"`, and formula injection; status stayed `Pending` | **PASS** | `2026-12-19 14:28:42` |
| **T14** | Missing proof rejection | Empty & whitespace proofs rejected; 0 history rows | **PASS** | `2026-12-19 14:28:42` |
| **T15** | Same-day manager alert | 0 alerts@`17:00:00`; 1 `MANAGER_ALERT`@`17:00:01` | **PASS** | `2026-12-19 14:28:42` |
| **T16** | Manager acknowledgement recording | Ack recorded; task stayed `Overdue`; 0 history rows | **PASS** | `2026-12-19 14:28:42` |
| **T17** | Leadership escalation without ack | Escalated after `18:00:01` IST | **PASS** | `2026-12-19 14:28:42` |
| **T18** | Leadership escalation after ack (unresolved) | Suppressed@`18:05`; Escalated@NWD `10:00:01` | **PASS** | `2026-12-19 14:28:42` |
| **T19** | No escalation after completion | 0 leadership escalations after prior completion | **PASS** | `2026-12-19 14:28:42` |
| **T20** | Duplicate cycle prevention | 10 runs produced exactly 1 cycle | **PASS** | `2026-12-19 14:28:42` |
| **T21** | Duplicate completion prevention | Blocked duplicate & restored cleared proof; 1 history row | **PASS** | `2026-12-19 14:28:42` |
| **T22** | Duplicate manager alert prevention | 10 runs -> 1 `MANAGER_ALERT` | **PASS** | `2026-12-19 14:28:42` |
| **T23** | Duplicate leadership escalation prevention | 10 runs -> 1 `LEADERSHIP_ESCALATION` | **PASS** | `2026-12-19 14:28:42` |
| **T24** | Notification failure handling | Caught `MailApp` error and logged `FAILED` safely | **PASS** | `2026-12-19 14:28:42` |
| **T25** | Notification retry & reconciliation | Retried `FAILED` -> `SENT` in-place; 0 duplicate rows | **PASS** | `2026-12-19 14:28:42` |
| **T26** | Concurrent update protection | Lock guard enforced (2 acquisitions) & busy error caught | **PASS** | `2026-12-19 14:28:42` |
| **T27** | Multiple employee pending-task isolation | Employee A=`Completed`, Employee B=`Pending` | **PASS** | `2026-12-19 14:28:42` |
| **T28** | Historical record preservation | 2 historical completion rows preserved cleanly | **PASS** | `2026-12-19 14:28:42` |
| **T29** | Repeated setup without data destruction | Re-running `setupAlloOps()` verified 8 sheets with 0 data loss | **PASS** | `2026-12-19 14:28:42` |
| **T30** | Task completion after alert / escalation | Late completion resolved escalation & preserved 3 log events | **PASS** | `2026-12-19 14:28:42` |
