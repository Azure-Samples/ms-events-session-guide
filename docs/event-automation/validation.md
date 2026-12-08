# Validation and execution evidence

Status: target coverage; observed package results are in [execution](execution.md).
Rows below describe the full initiative, not completed coverage.
Use the existing Node test runner, Hugo build fixtures, Playwright tiers, and
ical.js. Add tests alongside the responsible implementation, not a second runner.

## Traceability matrix

| Requirement IDs | Planned evidence |
| --- | --- |
| DISC-001..005 | Reviewed official-source fixtures; upcoming/past/unknown dates; edition deduplication; accepted/rejected persistence; redirect/private-host attacks; partial source failures; no public-content writes; P2 reports precision (true relevant candidates / all proposed relevant candidates) against a human-labeled set, with raw counts and unevaluable cases separate |
| ING-001..006 | Independently reviewed expected normalized records; paginated reconciliation; missing totals; invalid time/DST/identity data; unknown livestreams; renamed/moved/repeated/canceled/missing sessions; deterministic reruns; retain-last-good failures |
| ING-007 | automation-canonical and automation-audience-generation/integration cases: required/nullable/optional fields; raw-adapter mapping and completeness diagnostics; missing country/location/language does not block publication, known non-US/non-English metadata retained without rejection and unknowns not inferred; audience/session/occurrence references, explicit v1 migration and exact bindings; generated event/audience/API/calendar parity with missing-time/canceled exclusions |
| GUIDE-001..007 | Full candidate-pool coverage ledger; missing/chunked records; configurable audience rubric scorecards and explicit no-fit/insufficient-evidence outcomes; invalid references/claims; injected instructions; provider failure/rate/token/cost limits; no-change model-call suppression; approval hash/version invalidation for changed evidence/canceled sessions; recorded carry-forward only for validated time/room changes |
| PUB-001..004 | Incomplete bundle rejection; at least one matched reviewed audience guide with exact approval/input bindings, zero-match rejection; duplicate PR/no-op/reviewer-edit handling; race/stale-base and stale-scorecard failures; final-head binding validation; path/provenance checks; actual bot-created PR native CI; human approval and reviewed rollback |
| UX-001..003 | Real generated bundle in directory/detail/search/filter/agenda/custom/share flows, prefix deployment, mobile/desktop themes/accessibility, provenance and official links, old Ignite state/shares |
| UX-004/005, AUD-001..004 | audiences/audience-build and canonical integration cases, E2E-093/094: dual homepage entry paths; audience/event mapping parity; build/browser clock boundaries, ongoing/repeated occurrences, cancellations and unknown schedules; open/resumed-page aging, honest empty states, ended-page access and root/prefix routing; legacy v1 payload/hash and event-local state compatibility. No scheduled build/source/model activation. |
| CAL-001..004 | Parse downloaded calendars independently: UTC/DST, stable UID, Unicode/escaping/folding, direct URL, 15-minute VALARM, exclusions/overlaps/repeats; authorized Outlook + second-client import evidence separately |
| API-001..002 | HTTP-fetch-only link traversal from /agents.md under root and repository prefix; complete index/detail referential integrity; attendance/freshness parity with UI |
| OPS-001..003 | Due-time boundary/fairness/checkpoint tests, UTC schedules, time/request budgets, disabled/no-op mode, sanitized run summaries, recovery from missing caches, no scheduled browser tests |

## Test levels and limits

Browser runtime PERF-001..004 uses the same matrix, assertions, guards and zero
retries. Compare selected before/after runs with identical tracing and worker
settings, then the full matrix. Native setup and browser execution are separate
measurements; a faster local subset is not evidence of faster hosted end-to-end
CI. Do not remove scenarios or introduce state-seeding shortcuts to improve a
benchmark while claiming unchanged UI coverage.

Source-qualification SRC-001..006 cases validate the offline catalog, strict
Microsoft-root/exact-host and redirect/evidence URL checks, publisher distinctions,
same-edition multi-session policy, rejection of forged approval/readiness, stable
read-only CLI/Make output and unchanged active discovery/candidate files.
The catalog's session policy is not proof of actual event-level filtering or
complete live adapter coverage; those require verified event/session data.

The local helpers/Make interface has CLI-001..006 criteria in the implementation
plan. tests/command-interface.test.mjs uses isolated subprocess stubs for exact
argument transport, paths with spaces, missing inputs, exit codes, fail-fast
verification order and structured preview serving. Actual offline validation,
empty-registry discovery, ingestion and a generated preview exercise real CLIs.
These checks do not qualify live sources or prove scheduled agent/PR execution.

Fast PR tests use versioned, permitted source fixtures with independently
reviewed expected facts. Do not generate golden expectations from the parser being
tested. Live-source checks are separate manual/scheduled operational checks and
report source failures, not nondeterministic PR outcomes.

An ingestion completeness check must validate the entire fetched record set.
Manual source sampling supplements, not replaces, pagination/count evidence.
Before the first adapter release, compare at least ten source records, or every
record for a smaller catalog, spanning attendance formats, unknown fields,
repeats, and changed schedules wherever available; fixtures cover absent variants.

AI evaluation uses a reviewed benchmark snapshot and editorial expected-value
rubric, not an exact fixed session list. Run at least three generations per
segment/model configuration during model qualification; report every failure
and revision, not just the best sample. All published final proposals must score
2 on all six GUIDE-005 criteria and receive human approval. Passing three
samples is evidence on that benchmark, not a statistical guarantee of quality.

For a contributor-skill execution adapter, use the same guide contracts,
benchmark, scorecards, full-pool coverage and input/approval bindings as a direct
API. Test missing client/model access, denied tools, usage-limit interruption,
invalid/incomplete proposals and resume behavior without publishing. Document
the actual host permission restrictions; skill instructions are not a sandbox.
Scheduler adapters require their own authorized end-to-end execution evidence.

Existing Node tests and npm run test:pr protect routine changes; use targeted
selectors for the work package first. Full npm run test:e2e:full runs for the
release candidate and native PR matrix. Browser tiers run sequentially because
they own port 1414. Leave the existing local preview unchanged.

Keep exhaustive input permutations in Node/Hugo cases and browser tests focused
on actual wiring/downloads. Browser modules have a 192 KiB combined source budget
and a 48 KiB per-file budget, enforced by tests/test-tiers.test.mjs. Enriched
fixture sites build once per run before the site manifest, not per worker or
browser; smoke builds only the original, full builds original and updated.
Successful persistent-profile restart cases delete their own profile only after
all assertions; failures retain it. Traces/screenshots remain failure-only.
Hosted uploads allowlist reports, calendars, failures, coverage and exact build/
source/site/fixture bindings, excluding disposable generated sites and caches.
Compare the same full matrix when reporting size reductions; subset size is not
full-run evidence.

Actual client imports require an explicitly authorized disposable calendar/client.
Prior ad-hoc Outlook API event creation is not .ics import evidence. Until the
Outlook and second-client import cases are demonstrated, CAL-004 is blocked and
calendar interoperability must not be claimed complete.

## Plan quality gate

Independent reviewer examines requirements, architecture, plan, and evidence
matrix for missing dependencies, contradictions, security boundaries, compatibility,
testability, source/provider feasibility, and operational limits. Author resolves
each material finding and requests another independent pass on the revised set.
Stop when there are zero unresolved implementation-blocking findings, each
requirement has a work package and evidence owner, and remaining configuration
decisions have explicit blocked gates. At most three review rounds per scope;
otherwise return to the maintainer with the unresolved decisions, not a claim of
approval. Review convergence is not implementation verification.

## Execution and release gate

Per work package, record requirement IDs, changed surfaces, test command/results,
commit/input hashes, and unresolved limitations in PR evidence. Test failures must
be investigated, not suppressed or hidden by retries. Separate baseline failures
from introduced ones. Never treat blocked/unselected tests as passed.

Release proof: discover a real candidate, ingest a complete catalog, generate and
review both segment guides, prepare a data-only PR, observe genuine checks for
that PR head, manually merge when authorized, then inspect published page/API and
calendar download. Validate provider/source outages leave the current site intact.
Remote writes, merges/deployment, paid model calls, and client imports need their
respective approvals; local fixtures cannot substitute for those live proofs.
