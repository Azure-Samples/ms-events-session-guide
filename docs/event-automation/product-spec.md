# Product specification: event automation and agent access

Status: draft for review. Owner: repository maintainer.

## Outcomes

Find upcoming official Microsoft events relevant to startups and digital-native
companies; acquire trustworthy session data; propose high-quality, distinct
session guides for both segments; publish reviewed event experiences and a
static, agent-readable API. Keep GitHub Pages as the only serving infrastructure.

## Confirmed decisions

- Discovery and generation are distinct capabilities, independently runnable.
  Further separate catalog ingestion, guide recommendation, and publication.
- Human review is required before publication, including generated guides.
- AI selects recommended sessions: recommendation quality takes precedence over
  using simple keyword ranking or templates alone.
- Every newly published event in this initiative needs an evidence-supported
  guide for startups and a guide for digital natives. If either cannot be
  responsibly produced, hold publication and explain the gap.
- Calendar download/import, personal agendas, custom guides, and sharing are
  required event experiences, not optional follow-on features.

## Segment rubric

Startups: short path to product/customer validation, small-team delivery,
implementation feasibility, security basics, and cost-effective operations.
Digital natives: product/platform engineering, reliability, performance,
developer productivity, data architecture, and scaling established products.
These are needs, not company-size stereotypes. The same session can serve both
segments if each recommendation explains its distinct value.

## Scope and non-goals

Discover from reviewed official sources, not an unrestricted web crawl.
Persist candidates even when session catalogs are not available yet. Process an
explicit event selection without requiring discovery to run again.
Support source-specific adapters; do not claim universal extraction.

No hosted MCP server, automatic Outlook writes, seat reservations, automatic
registration, private agenda synchronization, or unattended public publishing.
No automatic inference of live attendance from online/recording labels.
No promise to discover every Microsoft event or every schedule change.

## Decisions still needed

Implementation readiness is per work package, not all-or-nothing.

| Decision | Blocking scope |
| --- | --- |
| Approved AI provider/model, credentials, data handling, token/cost ceiling | Live guide generation and scheduled AI calls |
| First discovery source and catalog adapter proven accessible and permitted | Live discovery/ingestion rollout; validate during source spike |
| Repository permissions, bot PR workflow approval path, and branch protections | Automatic PR creation with genuine PR CI |
| Approval of proposed polling cadence and operational budgets | Enabling schedules |
| Authorized disposable Outlook and second calendar client | CAL-004 client-import evidence |

No provider, permission, funding, or source suitability is assumed granted.
The maintainer clarified GitHub Copilot is intended, not the retired GitHub
Models service. See [AI execution assessment](ai-execution.md) and ADR 0005 for
verified billing/limit findings, the contributor skill and the supported
organization-billed Actions path. Exact model selection remains deferred; high
quality and AI recommendations are still required.

## Success measures

Measure evidence-backed discovery precision against a human-labeled fixture set;
record uncovered official sources rather than claiming global recall.
Every published recommendation must reference an existing session, use supported
facts, and pass the guide rubric. Publish count reconciliations and critical
changes for every proposed catalog update. No failed import may alter the
published catalog. Existing event identities and end-user journeys must survive.
