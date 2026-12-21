---
title: Domain Overview
tags:
  - llm-wiki
  - verified
status: verified
doc_type: domain_overview
project: ax-request-portal
last_updated: 2026-12-21
author: cli-generated
last_edited_by: claude-code
wiki_block_version: v1
source_files:
  - src/domain/lifecycle.ts
  - src/domain/model.ts
  - src/app/router.tsx
evidence:
  - src/domain/lifecycle.ts#symbol:TRANSITIONS
  - src/domain/lifecycle.ts#symbol:scopeRevisionsLeft
  - src/domain/lifecycle.ts#symbol:uncheckedAssumptions
  - src/domain/lifecycle.ts#symbol:turnOf
  - src/domain/lifecycle.ts#symbol:STAGES
  - src/domain/lifecycle.ts#symbol:TERMINAL_STATUSES
  - src/domain/lifecycle.ts#symbol:selfConfirms
  - src/domain/model.ts#symbol:RequestStatus
  - src/app/router.tsx#symbol:routes
related:
  - docs/llm-wiki/DOMAIN_FEATURES.md
  - docs/llm-wiki/GLOSSARY.md
  - docs/llm-wiki/domains/01_admin.md
  - docs/llm-wiki/domains/02_auth.md
  - docs/llm-wiki/domains/03_dashboard.md
  - docs/llm-wiki/domains/04_detail.md
  - docs/llm-wiki/domains/05_home.md
  - docs/llm-wiki/domains/06_login.md
  - docs/llm-wiki/domains/07_notifications.md
  - docs/llm-wiki/domains/08_requests.md
  - docs/llm-wiki/domains/09_schedule.md
  - docs/llm-wiki/domains/10_settings.md
  - docs/llm-wiki/domains/11_wizard.md
  - docs/llm-wiki/domains/12_work.md
visibility: public
contains_sensitive_info: false
reviewed_by: Kim Dowon
reviewed_at: 2026-12-21
---

# Domain Overview

## The product in one paragraph

A person asks for a change to an internal system in plain language. An AI agent reads the project's code and its LLM-WIKI and writes a feasibility report. A developer then decides: ask a question, reject, or let the AI do the work after confirming the report's unverified assumptions. The AI opens a merge request, which the repository's CI deploys to a preview; the developer tests each acceptance criterion there and approves; the requester looks at the result and confirms, and the backend merges the merge request, which deploys it to production. People act three times on the way (two when the developer filed the request), and nobody schedules a release. An optional scope check (`workflow.scopeCheck`, off by default) adds a step before the developer: the requester confirms the AI's plain-language reading of the request. Every step is a lifecycle event, and the UI only offers the events the current user may fire.

## Request lifecycle

Thirteen statuses (`RequestStatus`) and seventeen events (`TRANSITIONS` in `src/domain/lifecycle.ts`, the single source of truth for both the UI and the mock server):

| Event | From | To | By |
| --- | --- | --- | --- |
| `startReport` | `submitted` | `reporting` | system |
| `scopeReady` | `reporting` | `scope_check` | ai |
| `reportReady` | `reporting` | `review` (nothing to confirm: verdict `out_of_scope` / `undetermined`, or `workflow.scopeCheck` off) | ai |
| `approveScope` | `scope_check` | `review` | requester |
| `reviseScope` | `scope_check` | `reporting` (the report and scope are rewritten) | requester |
| `requestInfo` | `review` | `info_needed` | developer |
| `provideInfo` | `info_needed` | `reporting` (the report is regenerated) | requester |
| `reject` | `review`, `info_needed` | `rejected` | developer |
| `runWork` | `review`, `changes_requested` | `in_progress` | developer |
| `workFinished` | `in_progress` | `code_review` | ai |
| `requestRevision` | `code_review` | `in_progress` | developer |
| `approveWork` | `code_review` | `verification` | developer |
| `reportIssue` | `verification` | `changes_requested` | requester |
| `confirmResult` | `verification` | `releasing` | requester |
| `released` | `releasing` | `done` (the backend merged the merge request) | system |
| `releaseFailed` | `releasing` | `changes_requested` (the merge failed; the reason is the timeline note) | system |
| `cancel` | `submitted`, `reporting`, `scope_check`, `review`, `info_needed` | `cancelled` | requester |

- Terminal statuses: `done`, `rejected`, `cancelled`.
- `turnOf(status)` says whose move it is (requester, developer, ai, system, none); lists and the home page use it for "your turn". `releasing` is the system's turn: the backend is merging.
- `STAGES` folds the statuses into seven progress stages for the stepper; exceptions stay on the stage where they happened.
- Guards (`LifecycleError.guard` names the rule): `approveWork` needs every acceptance criterion passed on the preview (`criteriaAllPassed`); `approveScope` needs a valid choice for every scope question; `reviseScope` is allowed `SCOPE_REVISIONS_MAX` (2) times per request; `runWork` from `review` needs every report assumption confirmed (`uncheckedAssumptions`), and a re-run after `changes_requested` keeps the earlier confirmation. `reportIssue` needs a note (the command's schema, not a guard).
- `workFinished` resets the test checklist (`verification`) to pending: each build is tested again. `approveWork` stores the results and pins the merge request's head commit in `release.approvedSha`; the merge goes through only while the head is still that commit.
- `SELF_CONFIRM` / `selfConfirms`: when the developer who sends `approveWork` is the requester, the backend applies `confirmResult` right after it in the same operation, so the request goes straight to `releasing`.
- `scope_check` is the requester's turn and sits on the `review` stage; its requester label is `confirm_scope`. It only happens with `workflow.scopeCheck` on.
- Only the eleven human events can be sent by the client (`TransitionCommand`); `ai` and `system` events happen on the server (in the template, on a timer in the mock). The mock chooses `scopeReady` or `reportReady` when the report is done, and merges a few seconds after `confirmResult`.

## Domains

| Document | Route(s) | Who |
| --- | --- | --- |
| [Auth](02_auth.md) | guards, session, permissions | everyone |
| [Login](06_login.md) | `/login` | anonymous |
| [Auth](02_auth.md) | `/setup` (a setup link: set a password, then signed in) | anyone holding the link |
| [Home](05_home.md) | `/` | everyone, composed by permission |
| [Request Wizard](11_wizard.md) | `/requests/new` | `request:create` |
| [My Requests](08_requests.md) | `/requests` | `request:read:own` |
| [Request Detail](04_detail.md) | `/requests/:id` | readers of the request |
| [Developer Work](12_work.md) | `/work`, `/work/regression`, developer panels | `request:review`, `regression:view` |
| [Release Schedule](09_schedule.md) | `/schedule` | `schedule:view` |
| [Executive Dashboard](03_dashboard.md) | `/dashboard` | `dashboard:view` |
| [Admin](01_admin.md) | `/admin/projects`, `/admin/users` (people and teams) | `project:manage`, `user:manage` |
| [AI Operations](13_ops.md) | `/ops/usage`, `/ops/agents`, `/ops/pricing`, `/ops/budget` | `usage:view`, `agent:manage`, `budget:manage` |
| [Notifications](07_notifications.md) | `/notifications` | everyone |
| [Settings](10_settings.md) | `/settings` | everyone |

## API Services

All 45 endpoints are declared once in `src/api/contract.ts` and published as `docs/openapi.json`; each domain document lists the ones it uses. Cross-domain cache rule: every mutation that changes a request calls `onRequestChanged`, which replaces that request in the cache and invalidates request lists, the regression queue, notifications, the dashboard and the release schedule. See [Architecture Conventions](../ARCHITECTURE_CONVENTIONS.md).

## Evidence

- `src/domain/lifecycle.ts#symbol:TRANSITIONS` — the transition table above.
- `src/domain/lifecycle.ts#symbol:scopeRevisionsLeft`, `src/domain/lifecycle.ts#symbol:uncheckedAssumptions` — the scope and assumption guards.
- `src/domain/lifecycle.ts#symbol:selfConfirms` — the confirmation a developer's own request chains onto the approval.
- `src/domain/lifecycle.ts#symbol:turnOf`, `src/domain/lifecycle.ts#symbol:STAGES`, `src/domain/lifecycle.ts#symbol:TERMINAL_STATUSES` — turn, stage and terminal rules.
- `src/domain/model.ts#symbol:RequestStatus` — the thirteen statuses.
- `src/app/router.tsx#symbol:routes` — routes and their `handle.permission` (all under one pathless root route, see [Auth](02_auth.md)); the menus read the same permissions (`permissionsFor`), so a menu offers only pages that would open.

## Review Notes

- Keep this document as `needs_review` until it has been reviewed.
- Once reviewed, approve it with `llm-wiki review --approve <path>`. An agent does not approve its own edits.
