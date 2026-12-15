# AlloOps — Submission Checklist & Internal Quality Assessment

## Pre-Submission Checklist
- [x] Modular source files created in `src/*.gs` with JSDoc comments
- [x] Single-file deployable bundle generated at `dist/AlloOps.gs`
- [x] Deterministic Node + GAS VM mock test suite (`npm run verify`) passes 100% (9/9 suites, 18/18 `Test Lab` cases)
- [x] Architecture & sequence Mermaid diagrams included in `docs/Architecture.md`
- [x] SLA Policy, User Guide, Test Report, and 3–5 min Demo Script created in `docs/`
- [ ] Paste `dist/AlloOps.gs` into Google Sheet `AlloOps | Allo Innoware Assignment | Priyanshu Singh`
- [ ] Run `setupAlloOps()`, authorize permissions, reload sheet
- [ ] Click **AlloOps → Load Demo Data**, **AlloOps → Run All Eight Assignment Tests**, **AlloOps → Install Automation Triggers**
- [ ] Verify `Control Center`, `Test Lab`, and trigger list visually
- [ ] Grant **Editor** access to `hr.ops.allo@gmail.com`

---

## Internal Self-Assessment (Proposed 100-Point Rubric — Not Official Recruiter Scoring)

| Category | Max | Self-Score | Evidence |
| :--- | :---: | :---: | :--- |
| Recurring cycle logic | 15 | 15 | Deterministic IDs, completion-based 7/15/30-day + working-day daily + optional fixed schedule |
| Single-point employee workflow | 15 | 15 | Persistent rows, single editable Col K, proof validation, formula-injection guard, multi-cell paste |
| Daily task completion | 10 | 10 | `POSTED \| summary \| HH:MM` attestation, next working day scheduling, backlog independence |
| Manager visibility & acknowledgement | 10 | 10 | `Manager Dashboard`, validated dropdown, notes, acknowledgement leaves task unresolved |
| Automated manager alerts | 10 | 10 | Stage 2 after 17:00 IST, HTML email template, sheet deep link, ack instructions |
| Leadership escalation | 15 | 15 | Dual-path (>18:00 unacked & >10:00 NWD acked-unresolved), pre-escalation suppression, Stage 5 resolution |
| Duplicate prevention & reliability | 10 | 10 | `LockService`, deterministic idempotency keys, reserve-before-send, trigger deduplication |
| Working test evidence | 10 | 10 | 18 isolated GAS tests (`Tests.gs`) + 9 Node test suites verified after final build |
| UI & documentation | 5 | 5 | Navy/Teal design system, conditional formatting, native chart, Mermaid docs, demo script |
| **Total (Internal Self-Check)** | **100** | **100** | *Logic verified locally; live Google Sheet deployment pending manual OAuth paste* |
