# Product specification: event automation and agent access

Status: scope approved for gated implementation; see [review](review.md).
Owner: repository maintainer. Live configuration and release decisions below
remain pending; this is not approval to enable them.

## Outcomes

Find upcoming official Microsoft events relevant to startups and digital-native
companies; acquire trustworthy session data; propose high-quality, distinct
session guides for supported audiences; publish reviewed event experiences and a
static, agent-readable API. Keep GitHub Pages as the only serving infrastructure.

## Confirmed decisions

- Discovery and generation are distinct capabilities, independently runnable.
  Further separate catalog ingestion, guide recommendation, and publication.
- Human review is required before publication, including generated guides.
- AI selects recommended sessions: recommendation quality takes precedence over
  using simple keyword ranking or templates alone.
- Revised publication policy (2026-12-07): an event needs at least one strong,
  reviewed guide for a served audience; do not force a guide for every audience.
  An audience-fit assessment must identify relevant sessions and an event-level
  match, or record no fit/insufficient evidence. Events matching no served audience
  stay internal and unpublished. The compatible v1 pipeline still requires both
  initial segments; canonical v2 implements the configurable-audience policy.
- Calendar download/import, personal agendas, custom guides, and sharing are
  required event experiences, not optional follow-on features.
- Terminology, 2026-12-08: use audience, not segment, for the public experience
  and new domain concepts. Existing v1 segment fields, IDs and signed/hash-bound
  artifacts retain their meaning until an explicit compatible migration.
- The homepage retains direct event navigation and adds audience navigation.
  Audience pages focus on reviewed upcoming/current attendance recommendations,
  not past-event archives or unreviewed discovery leads.
- Build-time selection and browser-time aging are approved. Aging removes expired
  recommendations from active listings without deleting event/guide URLs. This
  does not approve scheduled rebuilds, source refresh or model calls.
- Simplification, 2026-12-08: location/country and delivery language are
  nice-to-have metadata, not discovery, recommendation or publication gates.
  This supersedes the earlier strict US/English eligibility proposal. Capture
  readily available source values; leave unknowns unknown rather than infer
  English from country or webpage language. Do not spend extra research effort
  proving these fields or add country/language filters in the initial feature.
  Prioritize usable event catalogs and strong reviewed audience recommendations.

## Audience rubric

Startups: short path to product/customer validation, small-team delivery,
implementation feasibility, security basics, and cost-effective operations.
Digital natives: product/platform engineering, reliability, performance,
developer productivity, data architecture, and scaling established products.
These are needs, not company-size stereotypes. The same session can serve both
audiences if each recommendation explains its distinct value.

## Approved audience navigation and lifecycle target

The homepage offers two complementary entry paths: browse events and browse by
audience. Initially support Startups at /startups/ and Digital natives at
/digital-natives/, with extensible audience definitions. Keep /events/<eventId>/
and existing links working; /<audience>/<eventId>/ is the audience-specific
recommendation view over the same canonical event/session data.

Hugo selects eligible, published, reviewed recommendations at build time. Browser
aging uses the same timestamp rules on load and while the page remains open.
Keep an in-progress recommendation active only while a scheduled, noncanceled,
eligible recommended occurrence has not ended; remove it from the active listing
at the last such end instant. Use explicit instants, not viewer-local date
guesses. Unknown schedules do not qualify for the confirmed upcoming listing.

Expired guides remain reachable and clearly marked ended. Preserve direct event
navigation, with past events visibly separated from active attendance choices.
If there are no qualifying upcoming recommendations, show an honest empty state
and retain audience/event navigation; do not backfill with expired guides.
On-demand recommendations require separately verified recording links and are
not part of this target. Browser aging cannot learn source changes or publish new
events; new reviewed content appears on the next authorized build/deployment.

Local audience views and aging implement this target; current execution evidence
and live/release limits are tracked separately in execution.md.

## Scope and non-goals

Discovery is internal acquisition for recommending sessions within a given event,
not a separate upcoming-events listing product. Screen out single-session
webinars/events by default. A candidate needs distinct selectable sessions within
one coherent event edition and enough usable catalog evidence for meaningful
guides; a series or a hub listing unrelated events is not itself such an event.
Two distinct sessions is only the minimum structural screen, not proof of quality
or sufficient evidence for an audience guide. Verify the event organizer even
when the source is hosted on an official Microsoft community domain.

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
