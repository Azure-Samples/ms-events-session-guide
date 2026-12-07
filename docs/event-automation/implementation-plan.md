# Implementation plan

Status: P0/P1 delivered; P2/P3 offline foundations, P4 contributor tooling and P6
static API implemented on branch. P5 local enriched preparation/experience is
implemented; authorized client imports and P7/P8 rollout remain gated.
Branch: feat/automated-event-discovery.
See [review](review.md) for plan iterations and [validation](validation.md) for
the stopping rule and execution gates.

## Work packages

Execution record, 2026-12-04: existing Node/Hugo baseline passed 160 tests before
implementation, including the unrelated dirty UI work. P1 adds internal JSON
Schema contracts and offline validators only; see [contracts](contracts.md).
Targeted contract/catalog/state regressions pass 53 tests, including 17 new
contract cases. Independent implementation review found no significant issues;
the existing PR gate passed 177 code/Hugo and 13 Chromium smoke cases.
See [execution](execution.md) for precise scope and unexecuted checks.
Subsequent P2/P3 implementations run against fixtures with a shared safe-fetch
boundary; P4 has offline preparation/evaluation and a contributor skill, not
automatic paid inference; P6 serves the existing public catalog as static data.
The P5 PR gate passes 323 code/Hugo cases and 14 smoke journeys; generated
root/prefix bundles cover enriched UI-model/share/calendar/API parity.
Qualified Microsoft sources and real model benchmarks remain incomplete.
See [capabilities](capabilities.md) for executable commands
and [source feasibility](source-feasibility.md) for source limitations.
No live source/model/schedule activation.

| Package | Deliverable and requirements | Dependencies and exit evidence |
| --- | --- | --- |
| P0: baseline and decisions | Record dirty-worktree baseline; preserve unrelated UI work; approve specs/ADRs and source/provider/permission/cadence gates | Documentation review; targeted baseline before editing each implementation surface; no remote writes |
| P1: contracts and identity | Version schemas, capability CLI contracts, normalization/provenance/attendance and compatibility helpers (ING-002/003/005/006) | P0; independent fixture expectations and old/new format regression; explicit schema migration decision |
| P2: discovery only | Source spike + registry + independently callable discovery + candidate review state (DISC-001..005) | P1; one proven official source, permitted fixtures, unknown-date/dedup/SSRF/state tests; no catalog/page generation |
| P3: catalog ingestion only | Source adapter spike + normalized snapshot, completeness/reconciliation and diffs (ING-001..006) | P1; independently runs from reviewed descriptor; real source reconciliation plus deterministic regression fixtures |
| P4: AI guide generation only | Approved execution adapter (contributor skill or model API), full-pool selection, two-segment proposals, critique/evaluation, input-bound approvals and budget controls (GUIDE-001..007) | P3 validated snapshot and client/provider/data/budget approval; qualified benchmark; stale-approval/cancellation/carry-forward cases; human-reviewed outputs |
| P5: event experience and calendar | Prepare event bundles, reject stale guide/evidence bindings, source-field propagation, both guides, .ics reminders/links and existing UX (PUB-001, UX-001..003, CAL-001..004) | P3/P4; changed/canceled-session blocking, real generated-bundle integration and downloads; authorized client imports separately gated |
| P6: static agent API | Stable discovery entry point, per-event/session indexes/details/guides (API-001/002) | P1 and P5 public model; root/prefix HTTP traversal and parity tests |
| P7: controlled orchestration | Separate discovery/refresh workflows, manual generation/preparation, scoped writer and PR idempotency, due-state scheduling/observability (PUB-002..004, OPS-001..003) | P2..P5; token/native-run approval path and cadence approval; actual PR-native and final-head evidence-binding checks, stale-review dismissal, failures and concurrent-edit recovery |
| P8: end-to-end release | Evidence-backed candidate -> two guides -> reviewed PR -> site/API/download; failure recovery and runbook | P6/P7; all applicable acceptance evidence, full native regression; authorized merge/deploy only |

Do not enable schedules or paid model calls merely because their workflow files
exist. Before live rollout, maintainers explicitly approve configuration and verify
repository protections. P2 and P3 share contracts, not an all-purpose implementation.
P6 can proceed with legacy fixtures before new-source rollout, but is not complete
until parity is demonstrated on the generated event bundle.

## Execution discipline

For each package: read contracts, add targeted failing regression/acceptance
tests, implement only the responsible capability, run targeted tests, investigate
failures, then run broader existing gates when justified. Compare implementation
to each mapped requirement and retain failures/blocked evidence honestly.

Unexpected edits to an implementation surface require reconciling with the
existing user changes; never stash, reset, commit, or reformat unrelated work.
No new dependency until needed by an implementation choice or missing-tool
failure. No application changes in the documentation/design milestone.

## Unresolved gates

- First permitted discovery/catalog sources: investigate and approve P2/P3 spikes.
- AI service/model, identity/data approval and hard budget: blocks P4 live calls.
- Repository token/native-run approval path and branch protections: blocks P7
  automatic PR writer rollout; GitHub App is an optional alternative.
  Read-only readiness inspection on 2026-12-04 found main protected=false and no
  active effective branch rules; required review/check protection must be added
  by an authorized administrator before automated publication proposal rollout.
  Following repository elevation, Actions is enabled with all actions allowed;
  default workflow token access is read and GITHUB_TOKEN PR creation/approval is
  disabled. Approve an explicit writer identity/setting without enabling bot
  self-approval. Organization model-policy access still returns 403; no Copilot
  policy/budget enablement assumed.
- Cadence and queue/proposal budgets: blocks schedule enablement.
- Authorized Outlook and second calendar client: blocks CAL-004 evidence.
- AI execution addendum: GitHub Models retired; contributor-skill alternative is
  proposed in ADR 0005. Organization Copilot allowlist read was denied (403);
  do not infer availability. A maintainer can approve a supported client/model
  path without requiring an Actions inference service. Scheduler integration is
  a separate verification gate, not required for initial manual skill use.

The plan is structurally ready only after the independent-review gate. Live
implementation/release readiness is not implied by plan approval.
