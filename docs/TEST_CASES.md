# AlloOps — Master Test Case Catalog (T01–T30)

All 30 test cases are implemented in [src/Tests.gs](../src/Tests.gs) (`getAllTestCases_()`) using the injectable deterministic clock `AlloClock` and isolated in-memory spreadsheet context `createInMemorySpreadsheet_()`. Machine-readable output is exported to [docs/test-results.json](./test-results.json).

| ID | Test Description | Input / Trigger | Expected Result |
| :--- | :--- | :--- | :--- |
| **T01** | Initial task cycle generation | `TSK-INIT1` (Active), `TSK-INIT2` (Inactive) at `09:00 IST` | 1 Pending cycle (`TSK-INIT1-C001`) created; Inactive task excluded |
| **T02** | 7-day recurrence | Complete `TSK-7-C001` (`ALLO-1007`) on `2026-12-14 14:00` | `TSK-7-C001` Closed; `TSK-7-C002` scheduled `2026-12-21` (`Future`) |
| **T03** | 15-day recurrence | Complete `TSK-15-C001` (`ALLO-1015`) on `2026-12-14 14:00` | `TSK-15-C002` scheduled `2026-12-29` |
| **T04** | 30-day recurrence | Complete `TSK-30-C001` (`ALLO-1030`) on `2026-12-14 14:00` | `TSK-30-C002` scheduled `2027-01-13` |
| **T05** | Daily working-day recurrence | Day 1 `17:15` incomplete -> Day 2 `09:30` | Day 1 remains `Escalated`; Day 2 (`TSK-DLY-20261215`) activates `Pending` |
| **T06** | Weekend handling | Complete Friday `2026-12-18` daily task (`HOLIDAY_DATES=""`) | Skips Sat/Sun -> schedules Monday `2026-12-21` |
| **T07** | Holiday handling | Complete Friday `2026-12-18` with `HOLIDAY_DATES="2026-12-21"` | Skips Sat/Sun + holiday `2026-12-21` -> Tuesday `2026-12-22` |
| **T08** | Month and year boundary handling | Dec 31 daily task (`HOLIDAY_DATES="2027-01-01"`) + Jan 30 `+15d` | Dec 31 -> `2027-01-04`; Jan 30 -> `2027-02-14` |
| **T09** | Single-point Ticket ID completion | `handleEmployeeEdit` on Col K with `PORTAL-4402` | Workspace, `Completion History`, `Manager Dashboard`, and next cycle updated |
| **T10** | Daily confirmation completion | `POSTED \| Operations update \| 16:35` at `16:40 IST` | Completes `On-Time` with self-attestation note; next working day created |
| **T11** | Completion timestamp recording | Complete `TSK-TS-C001` at `2026-12-14 16:55 IST` | Exact `2026-12-14 16:55` stored in Workspace & `Completion History` |
| **T12** | Employee identity recording or fallback | Verified `Session` user vs empty `Session` user | Verified email recorded; empty email logs `<Employee> (Self-reported / Unverified)` |
| **T13** | Invalid Ticket ID rejection | Submit `"done"`, `"123"`, and `"=CMD\|calc"` | All 3 rejected; formula prefix neutralized; cycle stays `Pending` |
| **T14** | Missing proof rejection | Submit `""` and `"   "` | Rejected with `"Proof cannot be blank."`; 0 history rows |
| **T15** | Same-day manager alert | Run at `17:00:00` then `17:00:01 IST` | 0 alerts at `17:00:00`; `Overdue` + 1 `MANAGER_ALERT` at `17:00:01` |
| **T16** | Manager acknowledgement recording | Set `Acknowledgement Status = Acknowledged` at `17:30` | Captures `Ack By` & `Ack At`, shifts deadline to NWD `10:00`, keeps task `Overdue` & history empty |
| **T17** | Leadership escalation without acknowledgement | Run at `18:00:01 IST` with `Ack Status = Pending` | 1 `LEADERSHIP_ESCALATION` with unacknowledged reason |
| **T18** | Leadership escalation after ack but unresolved | Ack at `17:40`, check `18:05`, check NWD `10:00:01` | Suppressed at `18:05`; escalates at NWD `10:00:01` with acked-unresolved reason |
| **T19** | No escalation after completion | Complete overdue task at `17:50`, run at `18:15` | 0 leadership escalations fired |
| **T20** | Duplicate cycle prevention | Run `runAutomation` 10 times on same day | Exactly 1 cycle exists for `TSK-DC` |
| **T21** | Duplicate completion prevention | Submit `ALLO-7711`, `ALLO-7712`, then `""` on completed cycle | Duplicate blocked, cleared proof restored (`ALLO-7711`), 1 history row |
| **T22** | Duplicate manager alert prevention | Run `runAutomation` 10 times at `17:15 IST` | Exactly 1 `MANAGER_ALERT` logged |
| **T23** | Duplicate leadership escalation prevention | Run `runAutomation` 10 times at `18:15 IST` | Exactly 1 `LEADERSHIP_ESCALATION` logged |
| **T24** | Notification failure handling | `LIVE` mode with `MailApp.sendEmail()` throwing | Logs `FAILED` in `Escalation Log` with error message; automation continues |
| **T25** | Notification retry & reconciliation | Recover `MailApp`, run `retryFailedNotifications()`, reconcile | Transitions `FAILED` -> `SENT` in place (0 duplicate rows); reconciles cleanly |
| **T26** | Concurrent update protection | Track `withScriptLock` acquisitions + simulate lock busy | Enforces lock across mutations; busy lock throws clear error |
| **T27** | Multiple employee pending-task isolation | Complete Employee A task; leave Employee B task | Employee A=`Completed`, Employee B=`Pending` |
| **T28** | Historical record preservation | Complete Cycle 1 and Cycle 2 sequentially | Both `CMP-TSK-HST-C001` & `CMP-TSK-HST-C002` preserved |
| **T29** | Repeated setup without data destruction | Seed demo data, edit `Configuration`, re-run `setupAlloOps()` | All 8 sheets verified intact with 0 data loss |
| **T30** | Task completion after manager alert / escalation | Complete at `19:00 IST` after Stage 2 & Stage 4 fired | Logs `Late` completion, marks `Resolved`, preserves 3 log events (`ALERT`, `ESCALATION`, `RESOLUTION`) |
