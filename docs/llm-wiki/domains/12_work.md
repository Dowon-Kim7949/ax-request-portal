---
title: Developer Work
tags:
  - llm-wiki
  - verified
status: verified
doc_type: domain
project: ax-request-portal
last_updated: 2026-12-21
author: cli-generated
last_edited_by: claude-code
wiki_block_version: v1
source_files:
  - src/features/work
  - src/features/detail/developer-panels.tsx
  - src/mocks/ai.ts
evidence:
  - src/features/work/assigned-page.tsx#symbol:AssignedPage
  - src/features/work/regression-page.tsx#symbol:RegressionPage
  - src/components/request/request-card.tsx#symbol:RequestDates
  - src/components/request/request-card.test.tsx
  - src/features/detail/developer-panels.tsx#symbol:DecisionCard
  - src/features/detail/developer-panels.tsx#symbol:WorkPanel
  - src/features/detail/developer-panels.tsx#symbol:ReportPanel
  - src/features/detail/developer-panels.tsx#symbol:RegressionChecks
  - src/features/detail/test-panels.tsx#symbol:TestChecklistCard
  - src/mocks/engine.ts#symbol:listRequests
  - src/mocks/engine.ts#symbol:regressionQueue
  - src/mocks/ai.ts#symbol:generateReport
  - src/mocks/ai.ts#symbol:generateScope
  - src/mocks/ai.ts#symbol:previewUrlFor
  - src/domain/report.ts#symbol:deriveWikiTrust
  - src/domain/model.ts#symbol:FeasibilityReport
  - src/domain/lifecycle.ts#symbol:selfConfirms
  - src/mocks/engine.ts#symbol:saveVerification
  - src/mocks/engine.ts#symbol:updateRegression
  - src/domain/url.ts#symbol:isSafeUrl
  - src/mocks/calendar.test.ts
related:
  - docs/llm-wiki/domains/04_detail.md
  - docs/llm-wiki/domains/09_schedule.md
  - docs/llm-wiki/GLOSSARY.md
visibility: public
contains_sensitive_info: false
reviewed_by: Kim Dowon
reviewed_at: 2026-12-21
---

# Developer Work

## Responsibility

Everything a developer does: the assigned queue (`/work`, `request:review`), the regression queue (`/work/regression`, `regression:view`) and the developer panels on the request page — feasibility report, decision, AI work, the test on the merge request's preview and regression checks. There is no release step: the requester's confirmation merges the merge request.

## Queues

- **Assigned** (`AssignedPage`): filters `myTurn` (default), `ai`, `waiting`, `open`, `closed`, applied on the client with `turnOf` and `isTerminal`; filter and project are kept in `?filter=&project=`. The server returns only requests the user is responsible for unless the user is an admin. Each card adds the requester's wanted-by date (`desiredDate`) when it is set (`RequestCard` with `showDates`); while the request is open (not `isTerminal`), a date before the head office's today (`hqToday`) is marked past due in words as well as colour. The dates come from the list response; no extra request.
- **Regression** (`RegressionPage`): open requests that have regression checks, cards with pending checks first, each card editable in place. Project names come from `useDirectory().projectName` (the id when the list is missing).
- Both queues show `LoadFailed` with a retry when nothing could be loaded, and keep the list with a `RefreshFailed` line when a poll fails.
- Layout: Assigned is a `fit` route. On a big screen the title, filters, project picker and refresh notice stay in place and only the cards scroll, in a region named "배정된 요청 목록" / "Assigned requests"; changing a filter starts the list at the top, and back from a request returns it to where it was ([Frontend Profile](../profiles/frontend.md)). The cards go to three columns on a 1344 px list (FHD). Regression is a `fit` route as well: its title and refresh notice stay in place and its cards scroll.

## Panels on the request page

- `ReportPanel` — the AI feasibility report (`FeasibilityReport`), with the model that wrote it (`generatedBy`): verdict (`feasible`, `conditional`, `out_of_scope`, `undetermined`), summary, wiki trust, evidence (wiki documents with their verified flag, code files; expandable), impact (changed screens, features to re-check — the regression candidates), plan, verification method per acceptance criterion, size (`S`/`M`/`L`), risks and open questions; unconfirmed assumptions (facts the plan relies on that neither the code nor a reviewed wiki confirmed) and every project rule with how the plan keeps it (`constraintChecks`, a copy of the rule at writing time; a conflict is highlighted and makes the verdict `conditional`). Shown only to users with `report:read` and not for `non_code` requests.
- `DecisionCard` — shown while `runWork` is available: run AI work (on the first run each report assumption must be ticked before the button is enabled; the server refuses otherwise with `assumptionsUnchecked`, and the run records them as `checkedAssumptions`; optional instructions; disabled with the reason beside it once the request reaches its per-request AI limit, `useAiRunLimit` → `overRequestLimit`, the same rule the server enforces), ask the requester (1–5 questions, prefilled from the report's open questions) or reject (reason required). On a rework after `changes_requested` it shows why the request came back (the note of the requester's `reportIssue`, or the reason of a failed merge, `releaseFailed`) and prefills the instructions with it.
- `WorkPanel` — the AI run: phases `queued → editing → testing → opening_mr → finished` with `aria-current="step"`, attempts, cost, the coding agent and model (`work.agent`, e.g. Claude Agent · Claude Opus 5.5), result, change summary (merge request number, files, lines, wiki documents touched). In `code_review` the developer opens the MR or asks for a revision (`requestRevision { note }`; disabled at the per-request limit like the run button); "revise" starts from the criteria that failed in the test. The project's provider decides the wording: PR for GitHub, MR otherwise. The preview and merge-request links are shown only when their URL passes `isSafeUrl(url, 'link')`. The preview is the merge request's deployment from the project's `repository.previewUrl` (`{pr}`, `{branch}`), with its screenshots and expiry.
- `TestChecklistCard` (in `test-panels.tsx`) — shown while `approveWork` is available: the developer tests each acceptance criterion on the preview (pass, or fail with a note), saved on every click (`saveVerification`), and approves once every criterion passed (`approveWork { checks, note? }`; the server refuses otherwise with `criteriaAllPassed`). The note goes to the requester. On the developer's own request the approval also confirms it (`selfConfirms`), so the button says it goes live.
- `RegressionChecks` — pass/fail per check, saved one at a time. A request that is `done`, `rejected` or `cancelled` refuses changes (409 `requestClosed`).

## API Services

| Hook | Endpoint | Payload → response | Errors and cache |
| --- | --- | --- | --- |
| `useRequests({ scope: 'assigned', projectId? })` | `GET /requests` | → `WorkRequestSummary[]` | Needs `request:review`; 4 s polling while live. |
| `useRegressionQueue` | `GET /regression-checks` | → `{ requestId, title, projectId, status, checks[] }[]` | Needs `regression:view`. |
| `useTransition(id)` | `POST /requests/{id}/transitions` | `runWork { instructions? ≤ 2000, checkedAssumptions? }`, `requestInfo { questions 1–5 }`, `reject { reason ≤ 1000 }`, `requestRevision { note }`, `approveWork { checks, note? }` → `WorkRequest` | 409 for a transition not allowed now; 409 `guard_failed` for `runWork` / `requestRevision` once the request has used its per-request AI budget (see [Admin](01_admin.md)) and for `approveWork` unless every criterion passed. Errors show as a toast with the server message. `onRequestChanged`. |
| `useUpdateRegression(id)` | `PUT /requests/{id}/regression` | `{ checks: [{ id, result }] }` → `WorkRequest` | 403 unless responsible; 409 `requestClosed` once the request is closed; failure toast only. |
| `useSaveVerification(id)` | `PUT /requests/{id}/verification` | `{ checks }` → `WorkRequest` | The test checklist; responsible developer only (403 `developerOnlyTest`), in `code_review` only (409 `notTesting`). See [Request Detail](04_detail.md). |

Every change to one request (the hooks above plus the requester's) runs in the mutation scope `request:<id>`, one after another ([Request Detail](04_detail.md)).

## The mock AI

`src/mocks/ai.ts` stands in for the model calls: `generateReport` writes a deterministic report (assumptions for screens without a wiki doc and for unreviewed evidence docs; every project rule as kept — the simulated AI never finds a conflict, the seed shows one on #1026), `generateScope` writes the requester's scope in the same call (no extra cost: a screen question for "other" targets, an extent question for the first neighbour the change shares code with, suggested answer "only what I asked for"), `finishWork` produces the run result with the merge request's head commit (`headSha`) and a preview at the project's `previewUrl` (`previewUrlFor`; without one, a `preview.example.com/pr-{pr}/` address) with an SVG screenshot, and the timings come from `appConfig.mock` (`reportSeconds`, `workSeconds`, `mergeSeconds`). After `confirmResult` the mock merges: `released` with a fake merge commit when the head is still `release.approvedSha`, otherwise `releaseFailed` with the reason (`mergeRefusal`). A finished run is booked as AI usage against the developer who started it (`runWork` or `requestRevision`), with their team at that moment ([AI Operations](13_ops.md)). The file states that a real backend replaces these with model calls and keeps the returned shapes, which are the contract. Wiki trust is derived, not chosen: no evidence → low, all evidence documents human-verified → high, at least half → medium (`deriveWikiTrust`); a `feasible` verdict on low trust is flagged as not backed by evidence.

## Evidence

- `src/features/work/assigned-page.tsx#symbol:AssignedPage`, `src/features/work/regression-page.tsx#symbol:RegressionPage` — queues.
- `src/components/request/request-card.tsx#symbol:RequestDates`, `src/components/request/request-card.test.tsx` — the dates on an assigned card and when they count as past due.
- `src/features/detail/developer-panels.tsx#symbol:DecisionCard`, `src/features/detail/developer-panels.tsx#symbol:WorkPanel`, `src/features/detail/developer-panels.tsx#symbol:ReportPanel`, `src/features/detail/developer-panels.tsx#symbol:RegressionChecks`, `src/features/detail/test-panels.tsx#symbol:TestChecklistCard` — panels.
- `src/mocks/engine.ts#symbol:listRequests`, `src/mocks/engine.ts#symbol:regressionQueue` — server-side scoping.
- `src/mocks/ai.ts#symbol:generateReport`, `src/mocks/ai.ts#symbol:generateScope`, `src/domain/report.ts#symbol:deriveWikiTrust` — mock AI, the requester's scope and the trust rule.
- `src/mocks/ai.ts#symbol:previewUrlFor` — the preview address from the project's setting.
- `src/domain/model.ts#symbol:FeasibilityReport` — report fields.
- `src/domain/lifecycle.ts#symbol:selfConfirms`, `src/mocks/engine.ts#symbol:saveVerification`, `src/mocks/engine.ts#symbol:updateRegression`, `src/mocks/calendar.test.ts` — the test, the developer's own request, and regression rules.
- `src/domain/url.ts#symbol:isSafeUrl` — which preview and merge-request links are shown.
- `src/features/detail/ai-limit.ts#symbol:useAiRunLimit` — the per-request limit check shared by both buttons; the model per task is chosen in [AI Operations](13_ops.md).

## Open Questions

- The merge request and test results are simulated; the real integration (repository provider API, CI status) is outside this template.

## Review Notes

- Keep this document as `needs_review` until it has been reviewed.
- Once reviewed, approve it with `llm-wiki review --approve <path>`. An agent does not approve its own edits.
