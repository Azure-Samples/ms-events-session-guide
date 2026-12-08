# Implementation execution record

Branch: feat/automated-event-discovery. This records observed results separately
from the target coverage in validation.md. No live automation has been enabled.

## Browser runtime refinement, 2026-12-08

The maintainer selected runtime-first before ADR 0004, authorizing a separate
performance PR with all projects, assertions, required checks and zero retries
preserved. Work is on perf/browser-regression-runtime from release 49f6036.
Production application code and browser scenario/assertion files are unchanged.

Measured before editing:

- PR 12 desktop WebKit: 12m04s job, comprising 3m51s browser-dependency setup and
  8m00s browser tests. Native logs report 138 MB of Ubuntu packages fetched in
  3m24s; browser binaries took about 2.5s. Package downloads, not browser downloads,
  explain most setup cost. No unverified assumption about prior runner contents
  is needed.
- Diagnostic traces of six slow WebKit flows show repeated approximately 353ms
  URL observation waits after the application's 140ms search debounce.

The helper now polls that same URL condition at bounded 25/50/100ms intervals.
All UI actions, final-card assertions and timeouts remain unchanged; no clocks,
state seeding, fake clicks or production debounce changes bypass the behavior.

| Comparable local run | Before | After | Result |
| --- | --- | --- | --- |
| Same six WebKit flows, two workers, tracing on | 34.153s | 25.542s | All six passed; about 25.2% lower wall time |
| Same full five-project matrix, four workers, normal failure-only tracing | 373.997s | 345.565s | All 720 executions passed both times; about 7.6% lower wall time |

Compared exact project/file/title sets: Chromium 156 and 141 each for Firefox,
WebKit, mobile Chromium and mobile WebKit; no skips, unexpected results, flakes
or retries. These are one measured before/after pair, not a statistical guarantee
or proof of hosted improvement. Reports:
test-results/browser-perf-{baseline,polling,full-before,full-after}-results.json.

The full workflow additionally caches completed regular .deb files using pinned
official actions/cache v5. Exact keys include OS/architecture/runner image,
browser and package lock, with no broad restore prefix. Normal Playwright
`install --with-deps` and APT metadata/integrity processing always run; no
installed-state shortcut, unsigned-package option or cleanup-hook override.
Cold/warm hosted behavior is pending native PR evidence, not claimed locally.

Tests execute extracted cache shell commands with isolated filesystem/command
fixtures, including empty caches, spaces, symlinks and partial downloads. This
caught invalid find batching that shell syntax checks alone missed; corrected
with GNU cp's target-directory option and kept the literal braces last. A
platform-specific wc whitespace expectation was corrected without changing the
required count. All 15 focused cache/tier/workflow cases passed. Logs:
test-results/browser-cache-shell-red.log and test-results/browser-cache-tests.log.
Final local `make check` passed 383 Node/Hugo cases and 15 smoke journeys;
`make build` passed. Log: test-results/browser-perf-check.log. Native cold/warm
outcomes remain pending and will be linked in the performance PR rather than
claimed from local macOS timing. No scheduled jobs, browser cases or permissions
were added. Browser binaries, application behavior, assertions and timeouts are
unchanged.

## Audience release outcome, 2026-12-08

PR 12 passed native code/smoke/build, all five browser-project jobs and CLA,
then was squash-merged as 49f603624eaa732cccadc3d8441446d6d18095cb.
The main-push Pages run 48110993419 completed successfully (build 3m10s,
deployment 10s). Public homepage, Startups and Digital natives returned HTTP 200,
with inline availability badges and no expired active recommendations.
The pull-request deploy job was skipped as intended. Durable release evidence:
https://github.com/Azure-Samples/ms-events-session-guide/pull/12#issuecomment-7524280714.
Live discovery, model execution and schedules remain disabled.

## Authorized release preparation, 2026-12-08

The maintainer explicitly approved including all current completed work, including
the preserved shared-UI/factory/source-catalog changes, in a branch PR and merging
only after native CI succeeds. The existing Pages deployment is authorized for
that merge; this does not enable discovery/refresh schedules or model calls.
Remote main's separate Source code footer-link change must be retained when
integrating the branch. Native PR and deployment outcomes are not claimed here
before execution. Next pending design decision is ADR 0004; schedule design
acceptance and schedule activation remain separate approvals.

## Inline audience availability, 2026-12-08

Per maintainer feedback, the homepage availability badge now shares the audience
title row and aligns right instead of adding a separate row above it. Reused the
existing flex header/card/badge components; scoped rules keep the badge intact
and allow long audience titles to wrap without overlap.

The initial root/prefix structural regression failed as expected, then passed.
Ten targeted Hugo/component cases and all 12 Chromium presentation cases passed
across six widths (320-1440px) and both themes, including actual same-row,
right-edge and no-overflow assertions. `make check` and `make build` passed.
Logs: test-results/audience-inline-{red,code,presentation,check}.log. Existing
journeys were extended rather than multiplied. The full browser matrix was not
repeated for this markup/CSS-only refinement; no deployment or live activation.

## Audience copy and homepage availability feedback, 2026-12-08

The maintainer requested visitor-facing audience introductions and availability
before opening an audience page. Replaced the review/build/JavaScript explanation
with "Upcoming and ongoing events" and "Events and sessions recommended for you."
Existing registration guidance remains beside attendance/save actions.

Homepage audience cards show distinct upcoming/ongoing event counts or "No
upcoming events", using the same recommended-occurrence windows as the audience
listing. Counts are server-rendered, then age and recheck on page resume without
catalog requests; guides, sessions and repeat occurrences do not inflate counts.
Empty cards remain navigable. Neutral event pages still expose all audience
recommendations; audience/event views use the same scoped mappings.

Evidence: initial failing Node/Hugo cases recorded in
test-results/audience-feedback-red.log; focused code/build/count/budget set passed
65 cases. The first browser extension froze Date while advancing timers; switched
the test's clock jumps to setSystemTime, preserving running-clock boundary and
resume assertions. This was a test-harness correction, not weakened expectations.
Final targeted E2E-081/javascript-off, E2E-093 and E2E-094 passed all 15 journeys
across five projects. Logs: test-results/audience-feedback-code.log,
test-results/audience-feedback-browser.log (initial failure) and
test-results/audience-feedback-browser-final.log.

Final `make check` passed 377 Node/Hugo cases and 15 Chromium smoke journeys;
`make build` passed. Log: test-results/audience-feedback-check.log. No browser
cases, dependencies, retries, schedules or permission changes added. The full
720-case matrix was not repeated for this bounded refinement; its prior A0..A7
result below remains historical, supplemented by current affected journeys on
every browser project. No live fetch, inference or deployment.

## A0..A7: audience-first canonical application, 2026-12-08

The maintainer approved the execution sequence on December 8. Baseline:
HEAD 32aa079 plus preserved, pre-existing dirty UI/factory/source-qualification
work. Initial `npm test` passed 338 cases. No prior edits were reset, stashed,
committed or reformatted as a side effect of this feature.

Implemented locally:

- Strict canonical v2 catalog, audience, assessment, guide, evaluation and approval
  schemas. Sessions and occurrences have independent stable references; optional
  EventGroup binds one official campaign/edition. Location/language are optional
  metadata, not US/English admission gates.
- Explicit lossless v1 migration and validated compatible public projection.
  The offline session-feed-v1 mapper transforms raw field names, checks totals,
  repeat metadata and identities, and rejects incomplete replacements. It is not
  a qualified Microsoft live adapter.
- assess-audience-fit skill plus v2 guide preparation/evaluation with complete
  per-audience/session coverage, honest no-fit outcomes, exact input/model/rubric/
  assessment bindings and retained trusted-task checks. V2 preparation requires
  at least one strong reviewed audience guide; v1 two-segment behavior is unchanged.
- Deterministic exact-occurrence scheduling, transition/window/non-overlap checks
  for itinerary claims, with provisional learning sequences for unknown times.
  The existing calendar serializer retains stable UIDs, UTC facts, safe source
  links and alarms. No generated meeting invitations or calendar-client writes.
- Global audience definitions, dual homepage navigation, generated audience
  landing/event routes and shared neutral event renderer. Canonical catalogs,
  event-local agenda storage, old root selectors and immutable shares remain
  compatible. Prepared v2 audience-registry mismatches fail the build.
- Build-time and browser-time lifecycle parity, exact occurrence-end boundaries,
  repeat gaps, cancellation/unknown schedules, bounded timers and resume checks.
  Empty active listings are honest; archived event/guide URLs remain reachable.
  Static API guide steps preserve optional exact occurrenceId without changing
  existing v1 routes or legacy required fields.

Evidence and recovery:

- Targeted canonical/v1 and assessment/generation/publication regressions passed;
  command-wrapper tests exercise named paths, missing inputs and read-only CLIs.
- Generated v2 integration maps raw source fixtures through synthetic assessment/
  attestation declarations to actual root/prefix Hugo pages, models, static API,
  immutable shares and independently parsed calendars. Non-US metadata succeeds.
  Synthetic declarations are not actual model-quality or authenticated review
  evidence.
- Integration caught a registry template context error and dropped pinned
  occurrence IDs in static API guide steps; both were fixed with regressions.
  Build/browser tests cover exact-end, repeats, unknown/canceled cases, a third
  configured audience and stale audience definitions.
- Independent read-only automation and UI reviews each completed two rounds
  within the existing limit, with no significant findings. Final-delta review
  included group mapping, exact occurrence API projection and registry bindings.
- First `make verify`, from repository root, passed 375 Node/Hugo cases and 15
  Chromium smoke journeys, then failed the full matrix: 715 passed, five failed.
  All failures were E2E-081/javascript-off, one per browser project. The new
  build-time notice duplicated the existing no-JavaScript fallback paragraph,
  making its independent strict locator ambiguous. Final build was not run
  because the wrapper correctly stopped. Log:
  test-results/audience-implementation-verify.log.
- Consolidated the two no-JavaScript notices into one semantic fallback retaining
  the original official-catalog link, existing warning and build-time disclosure;
  original E2E-081 expectations were unchanged. Added root/prefix markup
  regressions. Six focused Node/Hugo cases and all 15 corrective browser journeys
  passed (E2E-081/javascript-off, E2E-093 and E2E-094 across five projects).
  Logs: test-results/audience-corrective-code.log and
  test-results/audience-corrective-browser.log. The corrective browser run used
  its own output directory and line reporter rather than overwrite full evidence.
- Final `make verify` rerun completed with exit 0: 375 Node/Hugo cases, 15
  Chromium smoke journeys, all 720 full-matrix journeys and the final Hugo build
  passed, with no skipped cases or browser retries. Log:
  test-results/audience-implementation-verify-final.log. Generated Startups,
  Digital natives and the existing Ignite startup-view routes are present.
  A0..A7 local implementation is complete; live/release gates below remain separate.
- E2E-093 verifies audience scoping, the same saved event agenda and a real
  downloaded calendar pinned to an explicit repeat against independent oracle
  facts. E2E-094 covers open/resumed prefix-page aging and archive access.
  Browser source is 175,184 bytes against the unchanged 196,608-byte budget;
  exactly two journeys were added, with no extra generated browser fixture site,
  dependency, retry, CI-policy or schedule change.

Not executed/not claimed: qualified live discovery/catalog acquisition, actual
model generation/benchmark, authenticated human publication review, native bot-PR
CI, calendar-client imports, remote PR/merge/deployment or scheduled refresh.
Existing real content was not replaced with future-dated synthetic events.
These remain separate live/release gates, not failures hidden by local fixtures.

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

## Local command interface, 2026-12-07

Implemented CLI-001..006 from the approved local interface scope in the
implementation plan. Root helpers.sh delegates existing npm scripts/automation
CLIs; Makefile is the human-facing entry point. Defaults only show help.
Named stage inputs are quoted environment values, not an eval/ARGS string;
direct positional helper arguments remain literal. Helpers resolve repository
cwd and retain subprocess exit codes; Make surfaces its own recipe-failure status.

Development, static builds, code/smoke/full checks, synthetic preview build/serve,
discovery, ingestion, task preparation, evaluation, virtual bundle preparation and
validation remain separate commands. `make verify` runs the fast gate, full
browser matrix and static build sequentially and stops at the first failure.
Make serializes targets to avoid competing browser tiers on port 1414.
No target invokes an agent, creates/approves a PR, enables cron or merges.

Evidence:

- Initial command-interface regression: eight cases failed because the entry
  points did not exist. Corrected one test-fixture physical-path expectation for
  macOS's /var to /private/var alias without weakening argument/cwd assertions.
- Focused command/discovery/ingestion run: 90 Node cases passed. Hermetic command
  tests cover checkout/argument spaces, literal shell metacharacters, missing
  inputs, underlying errors, sequential/fail-fast verification even under make -j,
  structured preview startup, malformed metadata and server failure propagation.
- Actual Make commands exercised empty-registry discovery, catalog validation,
  two-page offline ingestion and synthetic enriched preview output; no requests
  to live sources or models. All generated test preview directories are scoped.
- `make check` passed 331 Node/Hugo cases and 14 Chromium smoke journeys, zero
  failures/skips. `make build` generated the production-content static site.
- `make preview-serve` served the synthetic event on port 1315; an actual local
  HTTP fetch confirmed its fixture label and source provenance. The temporary
  server was stopped afterward; the existing port-1313 preview was untouched.
- The full five-project matrix was not rerun for these wrappers; its orchestration
  order was checked with isolated subprocess expectations. The earlier 710-case
  P5 matrix is historical evidence, not a new wrapper-run pass.

The P7 target pipeline is documented, not implemented. Current P5 preparation
requires a human attestation; a safe draft/staging path and final-head approval
enforcement must be designed before an agent can open a review PR without prior
attestation. Source/candidate acceptance, exact model/budget, writer identity,
native bot-PR checks, protections and schedule approval remain unresolved.
No workflow, source registry, settings, dependencies or remote state changed.

## Official source-qualification catalog, 2026-12-07

The maintainer approved the qualification-catalog scope after bounded public
research, then added three specific hubs and clarified that this product
recommends sessions within an event, not upcoming events generally. Updated the
product/source requirements and superseded Reactor-first technical prioritization:
event/catalog fit takes precedence over easy metadata extraction.

Delivered automation/source-qualification.json with eleven official-domain
assessments, including all four maintainer-proposed URLs. Each records observed
entry/destination/redirect URLs, exact reviewed hosts, publisher context, evidence
and access/adapter/coverage blockers. Fabric retains an explicit observed-403
blocker and community-content classification; official hosting is not organizer
endorsement. Search-index leads are labeled, not treated as verified event dates.

The source-qualification v1 contract accepts individually reviewed microsoft.com
hosts, rejects lookalikes, credentials, non-HTTPS/alternate ports and unreviewed
hosts across entry/destination/redirect/evidence URLs, and rejects forged
qualified/approved/readiness fields. This is an offline research catalog, not a
runtime authorization store or live availability monitor.

`make sources` / `npm run sources` return the validated report: eleven domain-
eligible assessments and zero automated-discovery-ready entries. The fixed event
policy requires at least two distinct sessions in one event edition, a usable
catalog and organizer review; single-session events are excluded by default.
Two sessions is only a structural minimum, not proof of either segment guide's
quality. This records the policy; actual event-level adapter/ingestion enforcement
is not implemented by a catalog report.

Evidence: initial regression failed for the missing feature. Seven new Node cases
cover nonmutating/stable output, domain and URL attacks, explicit redirects,
forged/malformed assessments, multi-session/publisher policy and actual offline
CLI/Make execution from root and another cwd. One expectation was corrected to
mutate the Reactor record rather than the newly higher-priority Microsoft hub;
exact-host enforcement correctly rejected the original test mutation first.
Final `make check` passed 338 Node/Hugo cases and 14 Chromium smoke journeys, zero
failures/skips. Actual `make sources` and qualification-contract validation also
completed. No new browser cases, dependencies or inference calls were added.

The active discovery registry and candidate state remain byte-for-byte unchanged.
No live source adapter, scheduled crawl, model execution, publication, PR/merge or
settings change is claimed. Selecting/implementing a permitted complete adapter
and verifying multi-session event candidates remain the next separate gates.
