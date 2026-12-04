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
