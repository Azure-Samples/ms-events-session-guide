# Feature or bounded work package: [Outcome]

Status: Template - not approved for implementation.

Copy using the project's document naming convention; a real work item starts
Draft and needs human scope/design approval. For existing split specifications,
link their canonical requirements, design, plan and validation rather than
duplicating them here. Do not move event-automation documents just to fit a template.

## Approval and status

| Dimension | Value in a new work item |
| --- | --- |
| Scope/design approval | Draft; [human decision owner and approval reference when granted] |
| Implementation | Not started |
| Verification | Not run |
| Release | Not requested |

Approval authorizes only the described bounded work and its checks, not new
dependencies, CI/security changes, spending, external mutations or release.
Once approved, execute its tasks without repeated prompts for unchanged scope.

## Requirements: what and why

User/outcome: [Who needs this, what problem it solves, observable value.]

Canonical context: [Links to product, functional requirements, architecture and
applicable ADRs; keep their existing IDs.]

Scope and non-goals: [Explicit inclusions/exclusions and affected paths.]

| Criterion ID | Input or condition | Expected observable behavior |
| --- | --- | --- |
| [Existing requirement ID, or AC-1 for a new criterion] | [Concrete condition] | [Checkable result] |

Edge/failure cases: [Invalid input, empty states, persistence, compatibility,
authorization, concurrency and recovery; mark genuinely irrelevant areas.]

## Design: how

Approach and boundaries: [Components, data/contracts and protected paths affected.]

Alternatives/decisions: [Tradeoffs and ADR references; unresolved decisions remain
Proposed, not an accepted default.]

Risks and rollout: [Data/client compatibility, local versus live evidence,
rollback, budgets and human permissions. Identify blockers and their owners.]

## Tasks: execution

- [ ] T1: Add a targeted failing regression/acceptance case where applicable.
- [ ] T2: Implement the approved bounded change.
- [ ] T3: Run focused and required checks; retain actual outcomes.
- [ ] T4: Obtain independent acceptance evidence and hand off for human review.

Replace starter tasks with project-specific dependencies. Link the
[command catalog](../runbook.md#command-catalog); select exact commands/cwd and
prerequisites before execution. Use the existing split implementation plan for
an initiative that already has one.

## Acceptance evidence and handoff

| Criterion | Exact check/procedure and cwd | Actual result | Revision/input identity and evidence |
| --- | --- | --- | --- |
| [ID] | [Command/procedure] | Not run | [Artifact/log/reference and coverage limits] |

Record Failed, Blocked and Not run with reasons; earlier successes are historical
evidence, not a new pass. An independent review is supporting evidence, not human
scope or merge approval. State what is implemented locally, what remains blocked,
and whether required acceptance is complete. Do not mark the larger feature
accepted while required criteria remain unresolved. A draft PR is not release.
