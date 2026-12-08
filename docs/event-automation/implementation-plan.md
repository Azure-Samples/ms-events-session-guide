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

December 8 update: A0..A7 below are locally implemented. Final `make verify`
passed 375 Node/Hugo cases, 15 smoke journeys, 720 full-browser journeys and
the static build. See execution.md for the initial no-JavaScript regression,
its corrective evidence, independent reviews and the unexecuted live/release
gates. This does not mark P7/P8 rollout or actual model/client qualification done.

## Audience-first implementation sequence, 2026-12-08

Approved for execution by the maintainer on December 8 ("approve, start execution").
This sequence extends the existing P1..P6 foundations rather than restarting them;
observed results are recorded separately in execution.md. The original
two-segment publication target is
superseded by at least one strongly matched, reviewed audience guide.

Outcome: validated source data drives event pages, audience recommendations,
static API and deterministic calendar downloads. Homepage visitors can navigate
by event or audience. Active audience listings age out without requiring a deploy.

| Step | Bounded deliverable | Dependencies and exit evidence |
| --- | --- | --- |
| A0: reconcile and baseline | Reconcile product/functional/contracts/design/ADRs and this plan; preserve all existing dirty factory/UI work; record current baseline. Use Audience, optional EventGroup (bounded official campaign/edition, optional type such as tour), Event, Session, Occurrence and RecommendationGuide. No additional tour-family entity or group page initially | Independent plan review within the existing three-round limit; existing targeted tests before changes. Historical results are not a current baseline |
| A1: canonical contracts and migration | Implement explicit next-version JSON Schemas and semantic validators for the agreed entities, audience definitions, fit assessments and guide/approval bindings. Define required-known, required-nullable and optional fields. Location/country/language are nice-to-have; missing or non-US/non-English values do not gate publication. Preserve v1 readers and stable identities; distinguish source audience labels from our audience matches | A0; ING-002/007 and AUD-004. Positive/negative required/optional/null fixtures, stable-reference/duplicate tests, one/multiple/no-audience matches, no silent coercion/truncation, unchanged old payloads. Version/schema/rubric changes require explicit new input bindings and review, never recycled v1 approvals |
| A2: source mapping and validated ingestion | Add the source-adapter mapping boundary to canonical data; adapt existing offline/legacy inputs explicitly and demonstrate one bounded raw-format fixture mapping. Reuse safe transport, completeness/reconciliation and last-good retention. Keep UI/templates free of provider parsing | A1; ING-001..007. Independently authored expected records, malformed/incomplete/unknown-field failures, repeat/cancellation/update cases and deterministic output. Fixture coverage is not live-source qualification; unsupported live sources remain blocked |
| A3: audience assessment and guide skills | Add assess-audience-fit with full-pool per-session/per-audience fit/no-fit/insufficient-evidence output. Extend generate-event-guides to consume validated assessment and configurable audiences, prioritize useful guides only for supported matches, and retain separate critique. Reuse the same rubric and snapshot bindings across stages | A1/A2; GUIDE-001..007. Hermetic task/envelope/reference/hash/coverage/no-match tests and adversarial-source-text cases. No keyword-only replacement or live model benchmark claim; actual model runs require approved client/model/data/budget |
| A4: schedule-aware preparation and calendar wiring | Bind guides to actual selected occurrences when claiming an attendance plan; deterministically check repeats, cancellations, overlaps and explicit attendance/time/transition constraints. Unknown schedules stay provisional. Prepare a public bundle only with at least one strong reviewed audience guide; retain existing calendar serializer and resolve exact selected facts into it | A1..A3; PUB-001, GUIDE-004/007, CAL-001..003. Single-audience success, zero-match/stale-approval failures, feasible/infeasible itinerary cases, exact UTC/UID/link/reminder calendar parsing. Do not invent travel buffers or available time, silently drop user selections, write calendars, register users or send invitations |
| A5: shared views and homepage | Add extensible audience registry/navigation and /startups/, /digital-natives/, /<audience>/<eventId>/ views over canonical mappings. Retain neutral /events/<eventId>/ and homepage event browsing; clearly separate ended events. Reuse shared components, event-local storage and snapshot helpers. Show optional metadata only when known and record EventGroup relationships without mixing city agendas | A1/A4; UX-001..004, AUD-001/003/004, API-001/002. Generated Hugo root/prefix parity, audience isolation, extensibility beyond the initial two IDs, unchanged legacy event selectors/shares/agendas, accessible theme/responsive navigation. Preserve existing static API routes/shapes; expose new fields/read models through explicit compatible projections/versioning |
| A6: listing lifecycle | Implement one lifecycle policy with explicit test clocks, used by Hugo build selection and browser aging. Base audience/event active windows on remaining scheduled noncanceled recommended occurrences, not every catalog session. Recheck at boundaries and when suspended tabs resume; keep stable ended-page access and honest empty states | A4/A5; UX-005, AUD-002/003. Independent expected results for upcoming/ongoing/exact-end/past/unknown/repeated/canceled cases, build/browser parity and a focused open-page/resume browser journey. No scheduled rebuild/source refresh added |
| A7: integration, evidence and handoff | Exercise raw fixture -> canonical catalog -> synthetic labeled assessment/guide/attestation fixtures -> generated event/audience/API -> actual downloaded calendar. Add minimal browser wiring coverage, update commands/capability/execution/review records and inspect diff ownership | A1..A6; all mapped criteria. Independent implementation review under the existing limit, focused regressions then make verify (fast gate, full browser matrix, static build sequentially). Check appearance in both themes and small/large layouts, with source/artifact budgets preserved. Synthetic fixtures never stand in for genuine model output or authenticated editorial approval |

Implementation proceeds package by package without requesting permission between
already-approved steps. A required failing check or material design conflict must
be resolved or reported as blocked, not bypassed. Execute A0..A7 in dependency
order; independent data/UI work can proceed concurrently behind agreed contracts.

### Local completion versus live rollout

Local completion means the contracts, skills, adapters, views, lifecycle and
calendar wiring work end-to-end on validated fixtures and existing compatible
content, with current evidence. Because the existing event is past, the active
audience landing can correctly be empty; use clearly synthetic future previews
for implementation evidence, never rewrite real event dates to fill the page.

Shipping a genuinely new event remains a separately gated completion path:
qualify and authorize an official source/catalog adapter, acquire a complete
catalog, run an approved model and real editorial review, then obtain explicit
PR/merge/deployment authorization. Report these as blocked/not run when unavailable.
Do not present local fixture completion as an operational discovery service.

Excluded from this feature: country/language filters or proof-gathering,
on-demand recording discovery, cross-event itineraries, automatic registration,
calendar-client writes, new schedules, paid model calls without approval,
repository permission/CI policy changes and automatic publication.

| Package | Deliverable and requirements | Dependencies and exit evidence |
| --- | --- | --- |
| P0: baseline and decisions | Record dirty-worktree baseline; preserve unrelated UI work; approve specs/ADRs and source/provider/permission/cadence gates | Documentation review; targeted baseline before editing each implementation surface; no remote writes |
| P1: contracts and identity | Version schemas, capability CLI contracts, normalization/provenance/attendance and compatibility helpers (ING-002/003/005/006) | P0; independent fixture expectations and old/new format regression; explicit schema migration decision |
| P2: discovery only | Source spike + registry + independently callable discovery + candidate review state (DISC-001..005) | P1; one proven official source, permitted fixtures, unknown-date/dedup/SSRF/state tests; no catalog/page generation |
| P3: catalog ingestion only | Source adapter spike + normalized snapshot, completeness/reconciliation and diffs (ING-001..006) | P1; independently runs from reviewed descriptor; real source reconciliation plus deterministic regression fixtures |
| P4: AI guide generation only | Approved execution adapter (contributor skill or model API), full-pool selection, matched-audience proposals, critique/evaluation, input-bound approvals and budget controls (GUIDE-001..007); delivered v1 still requires both initial segments until A1/A3 migration | P3 validated snapshot and client/provider/data/budget approval; qualified benchmark; stale-approval/cancellation/carry-forward cases; human-reviewed outputs |
| P5: event experience and calendar | Prepare event bundles, reject stale guide/evidence bindings, source-field propagation, reviewed audience guides, .ics reminders/links and existing UX (PUB-001, UX-001..003, CAL-001..004); delivered v1 both-guide gate migrates in A4 | P3/P4; changed/canceled-session blocking, real generated-bundle integration and downloads; authorized client imports separately gated |
| P6: static agent API | Stable discovery entry point, per-event/session indexes/details/guides (API-001/002) | P1 and P5 public model; root/prefix HTTP traversal and parity tests |
| P7: controlled orchestration | Separate discovery/refresh workflows, manual generation/preparation, scoped writer and PR idempotency, due-state scheduling/observability (PUB-002..004, OPS-001..003) | P2..P5; token/native-run approval path and cadence approval; actual PR-native and final-head evidence-binding checks, stale-review dismissal, failures and concurrent-edit recovery |
| P8: end-to-end release | Evidence-backed candidate -> at least one strongly matched reviewed audience guide -> reviewed PR -> site/API/download; failure recovery and runbook | P6/P7; all applicable acceptance evidence, full native regression; authorized merge/deploy only |

Do not enable schedules or paid model calls merely because their workflow files
exist. Before live rollout, maintainers explicitly approve configuration and verify
repository protections. P2 and P3 share contracts, not an all-purpose implementation.
P6 can proceed with legacy fixtures before new-source rollout, but is not complete
until parity is demonstrated on the generated event bundle.

## Execution discipline

### Approved browser-runtime refinement, 2026-12-08

The maintainer selected runtime-first after the audience release. Deliver a
separate performance PR before continuing ADR 0004. Preserve every browser
project, existing assertions/coverage, required checks and zero retries.
Allowed scope is test execution/setup/caching with measured before/after
evidence; do not change production behavior, add dependencies, enable schedules
or weaken permissions/checks as a performance shortcut.

| Criterion | Required evidence |
| --- | --- |
| PERF-001 | Record actual hosted setup versus test runtime and slow-case timings; distinguish 720 browser executions from distinct parameterized cases and keep smoke separate |
| PERF-002 | Optimize redundant execution/wait/setup cost without deleting assertions, bypassing UI behavior under test or relaxing timeout/retry/matrix requirements; preserve telemetry/network guards and failure diagnostics |
| PERF-003 | Compare identical selected cases, engine, workers and tracing settings before/after, then run unchanged full-matrix and fast gates; report hardware/setup variability and do not infer hosted gains solely from local timing |
| PERF-004 | Keep source/artifact budgets, independent expectations and runtime/build/source bindings; record failed attempts and current results, not just the fastest run |

Baseline release PR 12: WebKit 12m04s total, including 3m51s installation and
8m00s browser tests. Native logs show dependency package installation, not the
~2.5-second browser-binary download, dominates setup; speculative browser caching
is not an adequate fix. Local six-flow WebKit baseline with two workers and
diagnostic traces passed in 34.15s. Trace evidence shows repeated ~353ms URL
polls after a 140ms input debounce; preserve the condition and improve observation
latency rather than bypassing the debounce or replacing the UI actions.

### Approved audience-navigation amendment, 2026-12-08

Local implementation scope: audience terminology, independent audience/event
mappings, dual homepage navigation, /startups/ and /digital-natives/ landing
pages and audience/event views. Require at least one strong reviewed audience
guide, not guides for every audience. Canonical v2 provides the separate compatible
path while preserving v1 IDs, hashes, shares and routes.

| Criterion | Required evidence |
| --- | --- |
| AUD-001 | Homepage event links remain reachable alongside audience links; audience landing/detail views use canonical event/session mappings under root and repository-prefix deployments |
| AUD-002 | Hugo selection and browser aging agree on explicit recommended-occurrence end instants, upcoming/ongoing/ended boundaries, repeats, cancellations and unknown schedules; an open/resumed page expires entries without a deploy |
| AUD-003 | Honest empty active listings retain navigation; past event/guide URLs remain accessible and marked ended; old shares, event selectors and event-local agendas remain compatible |
| AUD-004 | New UI/domain terminology is audience; legacy v1 segment payloads and approval bindings are not silently renamed or invalidated; global audience rubric changes invalidate affected approvals through an explicit contract |

Use UX-004/005 and existing Node/Hugo/browser runners. Keep boundary permutations
in Node/Hugo and minimal navigation/time-transition wiring in browser cases.
This amendment does not enable scheduled rebuilds, sources, models or publication.
The A0..A7 sequence above incorporates optional EventGroup and explicit
occurrence-planning contracts. The December 8 simplification removes
strict US/English eligibility and the virtual-only geography decision as blockers:
location/country/language are nice-to-have metadata. No extra proof collection or
country/language filters are part of the initial feature.

Contract work, requested December 8: ING-007 uses an explicit canonical v2 schema
and migration before wiring new metadata/guide fields into application views.
The field/unknown/optional matrix
and adapter-to-build sequence are in contracts.md. Separate structural validity,
audience/publication readiness, active-list readiness and calendar eligibility.
Use source-adapter fixture mapping, strict positive/negative schema cases,
reference/completeness checks and generated Hugo/browser/calendar parity; do not
treat a schema pass as editorial approval or add raw-provider parsing to the UI.
The local v2 mapper and validators are implemented; they are not an authorized
live adapter. Acceptance evidence is recorded in execution.md.

### Future GitHub pipeline

Maintainer target: scheduled discovery -> accepted/qualified upcoming event ->
complete session ingestion -> approved Copilot agent proposes supported audience guides
-> critique/deterministic validation -> isolated draft event/page/API preparation
-> pre-PR tests/build -> data-only draft PR -> native checks at that exact PR head
-> request human editorial/publication review -> human-authorized merge -> existing
Pages deployment. This sequence is not implemented or enabled by the local wrappers.

Keep discovery and due-refresh entry points independent. Share helpers/Make
commands with Actions rather than duplicating business logic in YAML; separate
unprivileged source/model jobs from the scoped writer. Empty/no-change/outage runs
must not regenerate guides, open duplicate PRs or launch unnecessary browser
matrices. Run app checks conditionally for a real proposed content change, not as
a recurring browser-test schedule.

Two approval boundaries need explicit P7 design before that sequence can run
unattended: discovery is not candidate acceptance, and the current P5 prepare
command requires a retained human attestation before producing its bundle.
P7 needs an approved isolated draft/staging path for preview/review before final
editorial approval; it must not fabricate an attestation or weaken final-head
evidence/review checks just to create a PR. Changed inputs/head invalidate earlier
approval. The generating/writing agent never approves or merges its own output.

Cadence, source access/qualification, exact model/data/budget/tool restrictions,
writer identity/native PR-check triggering and server-side review protections
remain the existing unresolved gates. No cron, paid agent, repository setting,
remote PR or auto-merge is activated by adding local entry points.

### Approved local command interface

Add root helpers.sh and Makefile as thin entry points over the existing commands,
not a replacement discovery/AI engine or a privileged pipeline. This bounded
work implements the local interface first; scheduled orchestration remains P7.

| Criterion | Required evidence |
| --- | --- |
| CLI-001 | Help/default Make target is safe and documents development, preview, checks and separate automation stages; no implicit install, live fetch, inference or publication |
| CLI-002 | Helpers run from the repository root, forward explicit arguments without eval/shell interpolation, validate required Make inputs, preserve underlying helper exit codes and surface errors |
| CLI-003 | Make supports named artifact inputs, including paths with spaces, and can call the same helpers intended for future Actions steps |
| CLI-004 | Verification runs code/smoke, full browser regression and static build sequentially; failure stops later stages, including under make -j |
| CLI-005 | Actual local empty-registry discovery is visibly a no-op, offline ingestion/validation remain runnable, and synthetic preview is labeled rather than represented as real AI output |
| CLI-006 | Local docs distinguish implemented commands from the future scheduled pipeline, its approval/evidence bindings and human review/merge gates |

Use the existing Node runner for hermetic shell/Make dispatch and failure tests,
then exercise actual offline command paths and the existing PR gate. Preserve
all prior factory/UI edits. No dependency, workflow, schedule, permission,
credential, PR/merge or live-source/model activation is part of this interface.

### Approved source-qualification catalog

The maintainer selected qualification-catalog after the December 7 source
research: create automation/source-qualification.json, a versioned offline
validation contract and `make sources`. No Reactor/other discovery adapter or
live source activation is included. Existing source access/publication gates stay
unchanged; the catalog is not an authorization store.

| Criterion | Required evidence |
| --- | --- |
| SRC-001 | Catalog identifies the assessed official Microsoft sources, including the maintainer's four proposed hubs, with observed URLs, scope, publisher context, evidence and explicit blockers |
| SRC-002 | Initial eligibility is restricted to microsoft.com and individually reviewed subdomains; reject lookalikes, credentials, non-HTTPS/alternate ports and wildcard/unreviewed hosts |
| SRC-003 | Entry, destination, observed redirect-chain and evidence URLs satisfy the exact per-record host list; redirect chains cannot imply approval of another host |
| SRC-004 | make sources is offline/read-only, reports domain eligibility separately from automated readiness, and cannot invent qualified/approved status |
| SRC-005 | Strict schema/semantic/CLI regressions cover malformed or forged assessments, stable output, nonzero failures and unchanged active registry; current candidate/state files are untouched |
| SRC-006 | Preserve the product as session recommendations within one event edition: single-session events are excluded by default; require at least two distinct sessions and a usable catalog, not a series or a list of unrelated events; official hosting does not establish organizer trust |

Reuse Ajv, the existing CLI IO/error patterns and command wrappers; add no
dependencies, network requests or UI/browser cases for this catalog.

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
