# Specifications and architectural decisions

The [design reference](design.md) describes the current application. Event
automation uses the existing split specifications below; delivered local
capabilities and unexecuted live/release gates are distinguished in the execution
record. Specifications describe required behavior, not proof it has shipped.

| Artifact | Responsibility |
| --- | --- |
| [Engineering contract](engineering-principles.md) | Approval, autonomous bounded execution, completion, preservation and stop conditions |
| [Runbook and command catalog](runbook.md) | Setup, exact commands, operational procedures, evidence and readiness gaps |
| [Feature template](templates/feature.md) | Reusable scope/design/tasks/evidence structure; existing split specs remain canonical |
| [Product specification](event-automation/product-spec.md) | Outcomes, boundaries, audiences, and approved decisions |
| [Functional specification](event-automation/functional-spec.md) | Numbered observable requirements and acceptance criteria |
| [Architecture](event-automation/architecture.md) | Separate capabilities, contracts, trust boundaries, and operations |
| [Data contracts](event-automation/contracts.md) | V1 and canonical v2 JSON Schemas, required/optional fields, audience/guide bindings, offline validation and compatibility |
| [Source feasibility](event-automation/source-feasibility.md) | Bounded P2 discovery-source evidence and remaining qualification gaps |
| [AI execution assessment](event-automation/ai-execution.md) | Current service availability, policy visibility, limits, and contributor-skill alternative |
| [Validation](event-automation/validation.md) | Requirement-to-evidence mapping and release gates |
| [Implementation plan](event-automation/implementation-plan.md) | Ordered work packages, dependencies, and readiness gates |
| [Execution record](event-automation/execution.md) | Delivered work packages, observed outcomes, and explicitly unexecuted rollout checks |
| [Capability commands and preview](event-automation/capabilities.md) | Offline discovery/ingestion, guide gates, reviewed bundle preparation, synthetic/static HTTP previews, and current limits |
| [Enriched browser cases](event-automation/browser-cases.md) | Generated-bundle evidence/calendar and immutable-share journeys |
| [Review record](event-automation/review.md) | Independent findings, resolutions, and remaining blockers |
| [Architectural decisions](adr/README.md) | Decision status, alternatives, and consequences |

Workflow: specify, review, approve material decisions, implement a bounded work
package, verify execution against requirements, then open a PR. Publication
requires human review and passing checks. Agents must read the relevant
specifications before changing behavior and amend them when approved behavior
changes. A test report distinguishes passed, failed, blocked, and not executed;
documentation alone is not executable coverage.

## Execution contract

Start with the [engineering contract](engineering-principles.md), then read the
selected work item's product and functional specifications, architecture,
applicable ADRs, validation matrix, and the current implementation work package.
Use stable requirement IDs in implementation changes and their evidence.
Do not treat proposed ADRs or unresolved rollout prerequisites as approved.
If implementation reveals a material design gap, amend the specification and
decision record before proceeding with the affected behavior.

Keep these documents versioned in the same repository and feature/PR workflow
as the implementation. Update work-package status and actual execution evidence
as work completes; never mark planned behavior or blocked checks as implemented.
The session workspace is not a substitute for repository design artifacts.
The Copilot entry point is
[.github/copilot-instructions.md](../.github/copilot-instructions.md).

## Interface specifications

P1 defines versioned, machine-readable JSON contracts for candidates, catalogs,
guides, provenance, and static API resources, alongside their Markdown semantics.
P1 implements the initial internal JSON Schemas and validators; P6 implements
versioned static JSON indexes/details. TypeSpec is not needed for the static interface. Reconsider
it through an ADR if a generated service API becomes part of the architecture.
