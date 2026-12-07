# Implementation execution record

Branch: feat/automated-event-discovery. This records observed results separately
from the target coverage in validation.md. No live automation has been enabled.

## P0: baseline, 2026-12-04

Read specifications/ADRs before implementation. Preserved all existing dirty UI
files and their changes, including docs/design.md and the component-contract
tests. Node 22.20.0 and Hugo 0.159.1 were already installed.

Baseline command: npm test. Result: 160 passed, zero failed/skipped. No repository
settings, workflows, source catalogs, existing UI code, or browser storage changed.
Unresolved policy/model/budget/source/calendar-client gates remain in the plan.

## P1: contracts and identity

Delivered internal draft-2020-12 schemas for complete events, discovery candidates,
source adapter definitions, normalized catalog snapshots/occurrences/provenance/
attendance, and two-segment guide proposals. Added strict semantic validation,
identity keys/update comparison, content/evidence hashes, explicit legacy import,
and an offline read-only CLI. See contracts.md for the implemented interface and
its limits; none of these artifacts is a publishing approval.

Dependencies: pinned Ajv 8.20.0 and ajv-formats 3.0.1, installed through the existing
Microsoft package feed. These are development/offline validation libraries; no
new test runner, backend, inference SDK, or browser dependency was introduced.

Evidence:

- Added 17 requirement-tagged Node cases, with independent synthetic fixture
  expectations and migration of the existing Fabrikam normalized fixture.
- Initial red run failed on the intentionally absent contracts module.
- Early executions caught an overly specific error-message expectation and a
  mistaken raw-vs-normalized fixture selection; corrected those tests without
  weakening the contract. Legacy migration additionally rejects enriched inputs.
- Targeted command: node --test tests/automation-contracts.test.mjs
  tests/catalog.test.mjs tests/event-state.test.mjs; 53 passed, zero failed.
- CLI exercised: npm run validate:automation -- catalog
  tests/fixtures/automation/catalog.v1.json; emitted valid=true with content and
  evidence hashes. Tests also cover nonzero failure exit and no success output.
- Independent read-only code review: no significant findings in the staged P1
  implementation.
- Existing npm run test:pr: 177 code/Hugo cases and 13 Chromium smoke journeys
  passed, zero failed/skipped. Smoke includes actual calendar download, sharing,
  occurrence choice, saved agendas, event isolation, navigation and registration.
- Final UTC-equivalence regression additionally protects against offset/formatting
  churn in semantic hashes; final npm test passed all 177 code/Hugo cases with
  zero failures/skips after that change.

Implemented foundations cover parts of ING-002/003/005/006 and the input-shape/
reference foundations for DISC/GUIDE requirements. This is not completion of all
those requirements: P2/P3 implement safe acquisition/completeness and identity
mapping from real sources; P4 implements actual AI selection/evaluation; P5
propagates facts into the UI and binds approval; P6/P7 provide API/orchestration.

Not executed/not claimed: full five-project browser release matrix, live source
acquisition, model calls, guide quality benchmark, bot-created PR/native-check
smoke, deployment, Outlook/second-client imports, policy changes or schedules.
Actual calendar-client import evidence remains blocked as previously specified.

## P2: initial source spike only

An independent read-only researcher investigated the official Microsoft events
directory and Build family within bounded public requests. The Build sitemap is
a viable structured primitive, but observed edition/configuration conflicts,
incomplete sitemap count verification and unverified reuse terms prevent source
qualification. Findings and remaining work are in source-feasibility.md.
No discovery adapter, source approval or live event publication resulted.

## P2/P3: executable offline foundations

Implemented separate discovery/ingestion libraries and CLIs with bounded input
IO and shared public HTTP transport. Live review must be approved; DNS is checked
and pinned, private/reserved destinations and unapproved redirects are rejected,
robots and rate/size/time/request limits enforced. No default live registry entry.
Added pinned development libraries ipaddr.js 2.5.0, parse5 8.1.1 and robots-parser
3.1.2 through the existing feed; no new runner.

Discovery parses supported JSON-LD, preserves unknown metadata and human review
state, detects identity/edition conflicts, and reports partial failures without
deleting candidates. Ingestion implements strict normalized-v1 paging with
explicit totals, SHA-256 page checks, reconciliation, old-identity preservation,
and blocked missing/invalid/truncated updates. Both have explicit offline modes.
These are not yet qualified adapters for Microsoft's general directory or
Build/Ignite source formats.

Independent P2/P3 review found three bugs. Added regressions and corrected:
malformed previous-state envelopes cannot default to empty; timestamp dates use
the declared event zone; conflicting source statuses fail atomically instead of
last-source-wins. Additional guards cover immutable source policy, missing
redirect locations and offline errors never falling back to live access.

Focused P1/P2/P3 run: 107 passed, zero failed/skipped. Includes fixed-clock CLI
reruns and an independently labeled discovery fixture, full/partial paging,
denials, redirects, DNS, timeout, malformed state, source outages and cancellation.
Offline ingestion CLI reconciled two pages/two synthetic occurrences with no
rejects/duplicates. See capabilities.md for exact interfaces.

## P4: contributor workflow and offline evaluation

Added repository generate-event-guides skill, lossless bounded full-pool task
preparation, exact proposal/evaluation/config hashes, both segment coverage
ledgers, score/critique/revision checks, evidence URL membership and attendance/
cancellation guards. Deterministic tooling never performs inference or approves
publication. The host must enforce no-tools reasoning and retain authorization
bindings outside model-controlled artifacts.

Nineteen generation cases plus seventeen P1 compatibility cases passed (36 total).
Independent review found no material P4 issues. CLI preparation and evaluation
were exercised using manually authored synthetic artifacts; the fixture's
readyForHumanReview outcome is not actual AI quality qualification.
Approved real model, usage budgets and the repeated-generation benchmark remain
unexecuted live gates.

## P6: legacy static API and real HTTP traversal

Hugo now generates agents.md, the event index, bounded 100-session index pages,
session details and curated guides from the same existing normalized UI data.
No raw source resource is published. Prefix deployment, arbitrary Unicode/path
characters in IDs, exact counts, pagination and unknown legacy evidence are
covered using actual ephemeral-port HTTP fetches without application JavaScript.
Each compact index is capped at 1 MiB UTF-8 bytes and oversized builds fail.

Independent review found case-insensitive Hugo map merging could collapse valid
case-distinct session codes. Reproduced the failing guide traversal first, then
replaced that lookup with case-sensitive scratch storage; the regression remains.
Updated the old raw-resource guard with exact API path exceptions and negative
leak tests, not a broad JSON/Markdown exemption.

API + existing event/build regressions: 52 passed, zero failed/skipped.
Coverage includes all 1,343 production sessions / 1,500 occurrences, root/prefix
fixtures, Unicode byte-size rejection and case-sensitive guide references.
Verified attendance/status/direct session URL remain unknown for legacy data;
P5 enriched-catalog propagation and generated-bundle parity remain pending.

## Combined regression checkpoint

After review fixes, npm run test:pr passed 290 Node/Hugo cases and all 13
Chromium critical journeys, with zero failures/skips. Existing personal
agenda/share/calendar/download/registration behavior remains covered by the same
smoke suite. No user UI edits were reverted or included as unrelated changes.

Still not claimed: qualified live discovery/ingestion, actual AI generation or
benchmarking, P5 preparation/publication/UI enrichment, scheduled orchestration,
bot PR approval/check rollout, full five-project release matrix, deployment, or
authorized Outlook/second-client imports. No paid calls, settings changes, pushes
or schedules were triggered.

## P5: reviewed preparation, enriched experience and calendar, 2026-12-07

Implemented local PUB-001 preparation: exact catalog/evidence/proposal/evaluation/
trusted-task bindings and local human-attestation schema; two segment guides;
every row checked against browser/share limits; exactly three virtual bundle
files and their hashes. No file writing, authenticated approval, PR or deployment.
Time/room-only carry-forward remains deliberately unsupported: stale full-task
bindings require renewed review rather than silently accepting updated inputs.

Explicit automation-v1 Hugo projection carries source/evidence, official links,
status and attendance through UI models, immutable shared snapshots and P6 API.
Legacy shapes and unknown facts remain unchanged. Actual root/prefix generated
bundles cover model/share/calendar/API parity and raw-resource leak rejection.
UX-001..003 and CAL-001..003 add safe source facts, event/local times,
noncanceled preferred repeats, canceled/unscheduled export exclusions, direct or
labeled fallback URLs and 15-minute DISPLAY alarms. Existing agenda, custom
guide, conflict, registration and legacy navigation journeys remain protected.

The synthetic preview command builds isolated test content and prints a serve
command on port 1315; it does not start a server or touch the existing preview.
The new manual read-only Actions workflow retains static preview artifacts, with
no source access/inference/publication. No remote dispatch has been executed.

Review and regression evidence:

- Earlier P5 review found a missing preferredInstance test-harness dependency,
  numeric adapter IDs accepted by Hugo, and inconsistent fallback-URL validation.
  Corrected all three and retained negative regressions.
- Recovery exposed a misplaced URL validator in the metadata date loop and an
  incorrect Hugo checksum asset URL. Fixed both. The previous full browser run's
  two enriched mobile-WebKit failures were caused by that date-loop regression.
- Final independent review found a valid whitespace-containing approved summary
  failed Hugo's snapshot/frontmatter comparison. Reproduced with an actual red
  Hugo build, then preserved exact summaries only for automation-v1; legacy
  trimming stays unchanged. Root/prefix regression passed and reviewer confirmed
  the finding resolved, with no remaining findings in the reviewed scope.
- Final npm run test:pr: 323 Node/Hugo cases and 14 Chromium smoke journeys passed,
  zero failures/skips. Focused binding/build/source-budget run: 39 passed.
- npm run test:e2e:full: 710 journeys passed across desktop Chromium/Firefox/
  WebKit and mobile Chromium/WebKit, zero failures/skips/flaky outcomes.
  Enriched evidence/download/share cases also passed separately on all five
  projects after adding an explicit changed-current-source assertion.

### Browser size and retained evidence

Measured the same 710-case full-matrix scope before/after optimization. The old
run passed 708 cases and failed two; the corrected run passed all 710. Retained
test-results/e2e disk usage fell from 46 MiB to 1.9 MiB (about 96%). Successful
persistent-profile directories previously held 45,888,766 bytes, mostly Firefox
caches; now they are removed only after restart and isolation assertions succeed.
Failed profiles and failure-only traces/screenshots remain available.

The successful run retained 725,855 file-content bytes in 481 output files, with
no profile directories. The HTML report is separate (about 6.8 MiB disk usage).
Generated sites/caches/resources are not included in hosted evidence uploads;
allowlisted reports, downloaded calendars, coverage and exact build/site/source/
fixture bindings retain seven-day retention. Artifact size is not a storage SLA.

Enriched sites build once per run (one smoke, two full), not per browser/worker.
Browser module sources total 171,967 bytes versus 172,570 before this optimization,
including the stronger updated-source assertion. Node guards enforce a 192 KiB
combined / 48 KiB per-module budget without reducing the 14-case smoke gate or
five-project matrix. Exhaustive contract permutations stay in Node/Hugo tests.

Local implementation does not complete live release gates: qualified Microsoft
sources, approved model/budget/benchmark, actual bot-PR/current-head review
enforcement, authorized Outlook plus second-client imports, and P7/P8 rollout
remain unexecuted. Nothing was pushed, merged or deployed.
