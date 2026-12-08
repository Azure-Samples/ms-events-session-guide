# Specification and plan review

Status: revision 3 APPROVED for gated implementation, not live release.

Scope: product/functional specifications, architecture, ADRs, validation strategy,
and implementation plan. The initial rounds below track document quality, not implementation
test execution. Later dated implementation reviews are distinguished explicitly;
current observed outcomes live in execution.md.

The initial draft records the maintainer's explicit decisions: separate discovery
and generation, human approval before publication, AI-selected high-quality
guides, and both startup/digital-native segments. Provider, source feasibility,
repository permissions, schedule approval, and calendar-client evidence remain
explicit readiness gates.

## Audience implementation reviews, 2026-12-08

The maintainer approved A0..A7 implementation after the audience/optional-metadata
amendments. Independent read-only reviewers examined separate substantial scopes:
canonical contracts/mapping/assessment/preparation, and shared audience views/
lifecycle/legacy compatibility. Round 1 reported no significant issues in either
scope. After integration fixes, round 2 examined the final deltas and again
reported no significant issues; no third round was required.

Final-delta coverage included optional group descriptors, exact occurrence pins,
static API projection, whole-registry stale-review checks, repeat-gap lifecycle
parity and the actual browser calendar-download scenario. Integration independently
caught and fixed the registry context error and dropped API pin; these were not
silently waived. Automated and real-world acceptance remain separate: see the
dated execution record for actual gate results and unexecuted live/model/client/
publication checks. These reviews do not authenticate human editorial approval.

## Round 1

Independent rubber-duck reviewer: APPROVE, no blocking defects; three
nonblocking gaps fixed before implementation:

| Finding | Resolution |
| --- | --- |
| Candidate acceptance/write path was underspecified | Architecture now explicitly separates candidate-review PRs, publication PRs, and operational checkpoints; both review paths require real checks and human approval |
| Outcome-level decision table omitted client-import authorization | Product specification now includes CAL-004 client authorization gate |
| Discovery precision lacked an evidence owner/formula | P2 validation now reports labeled-set precision, raw counts, and unevaluable cases |

Author source verification also found current GitHub token-trigger guidance
differs from historical behavior. Updated architecture and plan: scoped
GITHUB_TOKEN PRs may require maintainer approval for native CI; verify actual
repository behavior, with an App token optional, not an assumed prerequisite.
ADRs 0003/0004 remain proposed until maintainer decisions, not automatically
accepted because an independent reviewer finds the plan sound.

## Round 2

A different independent reviewer: REVISE, one material finding.
Prior guide approval/evaluation was versioned but not explicitly bound to the
catalog promoted after refresh. Fixed GUIDE-003/007 and PUB-001/002, architecture,
P4/P5/P7, and validation: exact content/evidence/version bindings; narrow
time/room-only carry-forward with deterministic revalidation; cancellation,
missing-session, guide/config/evidence changes invalidate approval; no opt-in or
provider outage cannot authorize stale publication; final-head checks and
stale-review dismissal required.

## Round 3: convergence

Independent convergence reviewer: APPROVE, no material findings.
Confirmed requirement/evidence/work-package coverage, consistent approval
invalidation and final-head rules, capability separation, calendar requirements,
and explicit live-rollout gates. The three-round stopping rule is satisfied.
No application implementation tests or live-rollout proofs are claimed.

Next: resolve the scoped configuration decisions and execute P0/P1 onward,
collecting per-package evidence. Schedule enablement, AI provider calls, remote
proposal writing, deployment, and actual calendar imports remain gated.

## AI execution feasibility addendum

After provider input, verified official documentation says GitHub Models retired
July 30, 2026. A read of Azure-Samples Copilot model policy returned 403; no policy
availability claim is made. Added ai-execution.md and proposed ADR 0005:
contributor-run skill or approved API as interchangeable execution adapters.
Updated P4 and validation while preserving capability/approval boundaries.
Author reviewed the addendum against GUIDE-001..007 and PUB-001..004:
quality criteria, exact input bindings, approval and permission gates are
unchanged. The fallback changes execution location, not the generation contract.
ADR 0005 and actual client/model/scheduler qualification still need maintainer
approval and execution evidence; no new independent-review verdict is claimed.

Maintainer then clarified Copilot is intended. Official Actions billing/setup
documentation confirms supported GITHUB_TOKEN organization-billed Copilot,
copilot-requests: write, an owner-enabled organization policy, and no
individual-budget protection for that path. Assessment/ADR now distinguish
signed-in/PAT owner consumption from organization-billed scheduled runs; no
inference call or policy change was used to probe access.

## Implementation reviews: P2/P3/P4/P6

P2/P3 review: three material defects, each fixed with regression coverage:
invalid saved-state envelopes resetting decisions; timestamp/local-day mismatch;
cross-source cancellation conflicts overwriting facts. Focused 107-case suite
passed after fixes.

P4/P6 review: no material P4 findings; one P6 defect where Hugo's case-insensitive
merge collapsed case-distinct session codes. Reproduced the failure before
switching to case-sensitive storage. API/event 52-case suite passed afterward,
including complete production HTTP traversal and negative raw-resource checks.

The combined existing PR gate passed 290 code/Hugo and 13 smoke cases. These
results validate the implemented offline/legacy scopes, not unimplemented P5/P7/
P8 behavior or unexecuted live model/source qualification.

## Implementation reviews: P5 and lean browser evidence

Initial P5 review identified three defects: missing preferredInstance in the UI
test harness, numeric provenance adapter IDs accepted by Hugo but rejected by
the browser, and fallback URLs accepted upstream but rejected by calendar output.
Fixed each with regression coverage. Recovery also corrected URL validation
accidentally inserted into the metadata date loop and the preview workflow's
checksum asset name.

Final independent review identified one further defect: approved summaries with
leading/trailing whitespace failed Hugo snapshot equality after metadata trimming.
Reproduced in an actual generated build; automation-v1 now preserves the exact
approved summary while legacy trimming remains unchanged. Reviewer confirmed the
fix and regression, with no remaining findings in the reviewed scope.

Browser optimization retains all five projects and failure diagnostics, builds
enriched fixtures once per run, removes successful restart profiles, and narrows
hosted evidence uploads. The full 710-case matrix passed; the PR gate passed
323 Node/Hugo cases plus 14 smoke journeys. See execution.md for sizes, commands
and unexecuted live-release/client-import gates.
