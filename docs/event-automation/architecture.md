# Architecture: independent build-time capabilities

Status: reviewed design for gated implementation; [ADRs](../adr/README.md) retain
their individual acceptance status. Local implemented capabilities and proposed
P7/P8 orchestration/release are distinguished in [execution](execution.md).
The runtime remains Hugo + browser JavaScript on GitHub Pages.

## Capability boundaries

| Capability | Input | Output | Must not do |
| --- | --- | --- | --- |
| Discover events | Reviewed source registry | Versioned candidate records and evidence | Generate guides, crawl full session catalogs, publish event pages |
| Ingest catalog | Reviewed event descriptor + adapter config | Validated normalized snapshot + reconciliation | Discover unrelated events, select recommended sessions |
| Generate segment guides | Validated snapshot + segment rubric + approved model config | Two guide proposals + evaluation/provenance | Fetch arbitrary URLs, alter facts, write public content |
| Prepare publication | Validated snapshot + reviewed guide proposals | App-compatible event bundle + change report | Approve itself or deploy |
| Propose PR | Validated candidate/state changes or publication artifacts | Machine-owned review branch/PR | Execute retrieved/generated code or modify workflows |
| Build/serve | Reviewed merged event bundles | Event pages + static agent API | Discover events, call models, access personal calendars |

Each capability has its own callable entry point and versioned input/output
contract; shared pure validators/identity helpers are allowed. Workflow
orchestration can connect them, but no all-purpose discovery module hides these
responsibilities. Ingestion and guide generation can be run for one known event
without discovery. Proposal review is independent of discovery acceptance.

## Storage and compatibility

Proposed source-controlled state: reviewed source definitions and small candidate
records outside content/, including accepted/rejected/awaiting-catalog decisions.
Machine-owned proposal branches retain candidate/catalog proposal state across
runs until review; Actions caches are disposable accelerators, not state stores.
Job artifacts retain bounded evidence for seven days, not the only copy of
accepted state. Public content remains content/events/EVENT_ID/.

Candidate additions and human accept/reject decisions use data-only PRs with the
same genuine-check/human-review boundary as content proposals. Acceptance is a
reviewed candidate-state change, not a side effect of discovery. A separate
machine-owned operational-state branch can retain due-time checkpoints and input
hashes without modifying published content; it is not an approval store, must use
conditional writes to avoid lost updates, and must not trigger deployment.
State-path and public-content-path allowlists are distinct.

Introduce explicit schema-versioned internal contracts before new adapters.
Map validated snapshots to an explicit tested format. Legacy Hugo formats retain
their original field projections; automation-v1 now deliberately propagates
provenance, official session URLs, cancellation states and attendance evidence
through Hugo, browser models, calendar output and the static API. An empty
delivery/viewing array must not be reinterpreted as false when the source is unknown.

Preserve Ignite raw-format ingestion, published event/session/occurrence IDs,
legacy share links, browser-local state, and immutable custom/shared snapshots.
Do not silently migrate legacy attendance labels to verified livestream flags.
This initiative retains guide-required publication: no catalog-only UX change.

## Sources and AI quality

First prove one official directory and one edition-specific session source in a
bounded feasibility spike. The Microsoft events directory is a candidate source,
not a validated structured feed. Historical Ignite SSR extraction is prior art,
not proof that a future edition uses the same interface or permits ingestion.
Document adapter completeness rules, authorization/terms, expected rate limits,
and supported source versions before enabling live writes.

Catalog acquisition is deterministic; recommendation generation is AI-assisted.
Separate full-pool coverage from final synthesis using bounded chunks and
per-segment candidate evidence. Evaluate the selection with the functional
rubric and a separate critique pass. Every final claim/reference is validated;
human review decides subjective usefulness. Model output never becomes a source
of attendance or scheduling facts.

Approval is content-addressed, not an event-level boolean. Bind guide outputs,
their scorecards and reviewed input versions to their exact catalog/evidence
hashes. Only time/room changes to a learning sequence may carry selection forward
after a recorded deterministic revalidation, including conflicts and attendance.
Other evidence changes, cancellations/removals, edited guides, or rubric/model
configuration changes invalidate approval. Keep the prior published event until
renewed evaluation and human review pass; lack of regeneration opt-in is not
permission to reuse stale approval. Preparation and final PR-head checks verify
these bindings. Configure current-head checks and stale-review dismissal before
enabling the writer.

Provider/model, credential mechanism, allowed data, context limits, per-run
token/spend limits, and evaluation dataset are prerequisites for AI rollout.
No repository or user data is sent to an unapproved provider.
The execution interface also accepts a contributor-run AI skill that produces
the same validated proposal/evaluation artifacts. This is proposed, not enabled;
GitHub Models itself is retired. See [assessment](ai-execution.md) and ADR 0005.
No client/scheduler integration is assumed to inherit Actions credentials or
provide a sandbox merely because its instructions prohibit tools.

## Security and workflow trust boundaries

External HTML/JSON and model responses are data. Enforce HTTPS host allowlists,
redirect/IP destination checks (no loopback/private/metadata endpoints), response
size/page/time limits, schema/text limits, and safe rendering. Follow host access
policies; never circumvent login/CAPTCHA or fetch arbitrary model-provided URLs.

Fetch/normalize/model jobs have no content-write credential. The writer consumes
schema-validated artifacts with verified run/commit provenance, applies only
allowlisted data paths, and cannot write scripts, workflows, or executable files.
Do not execute PR code in a privileged workflow or use pull_request_target to
run untrusted code. Pin third-party Actions by SHA following current workflows.

Prefer a scoped GITHUB_TOKEN if repository policy permits proposal creation.
Current GitHub documentation states bot-created/updated opened, synchronize, and
reopened PR events can create native runs in an approval-required state; a
maintainer must approve those runs. Ordinary token-triggered pushes still do not
trigger new workflows. Verify this exact PR/head approval flow in this repository
before rollout. A narrowly scoped GitHub App installation token is an optional,
separately approved alternative for automatic CI triggering. If neither path is
available, block automated proposal rollout; never mark synthetic checks
successful or bypass native CI. Verify branch protection/review rules and
required checks on the actual repository. Record the chosen path in an ADR
before P7 implementation; workflow-run approval is not editorial publication
approval.

## Proposed cadence and capacity

These are proposed defaults, not enabled schedules or freshness guarantees.
Use standard Ubuntu runners, not larger/macOS runners.

| Operation | Proposed cadence | Bounds |
| --- | --- | --- |
| Event discovery | Weekly Monday 06:17 UTC; manual on demand | 10-minute job timeout; configured official sources only |
| Catalog refresh dispatcher | Daily 06:37 UTC, process only due accepted events | 20-minute overall processing budget; bounded fair queue; checkpoint deferred work |
| Per-event due policy | More than 30 days out: weekly; within 30 days through event end: daily | No catalog yet: weekly probe; past events: one final reconciliation, then manual |
| AI guide generation | Manual for initial candidate; changed semantic input can propose regeneration after event opt-in | No AI work on no-change fetches; provider-specific ceiling required |
| Publication | Human-reviewed PR merge | Existing native PR gates; no scheduled browser-test workflow |

A daily tick can do no work except due-state evaluation. Proposed timeout ceilings
give at most about 50 discovery runner-minutes + 620 refresh runner-minutes in a
31-day month (5 weekly and 31 daily jobs); AI, proposal jobs, checks, and deploys
are additional. Actual workloads and job rounding must be measured. Limit
proposal updates to one per event/day, with explicit manual override, to avoid
restarting the full browser matrix for every source change.

Repository visibility was confirmed public on 2026-12-04. Standard hosted public
runners do not consume private-repository included compute usage; this is not
unlimited storage, unrestricted API access, free larger runners, or free model
inference. Source/provider rate limits and organizational policies still apply.

Schedules run from the default branch and can be delayed/dropped. GitHub allows a
minimum five-minute interval, but that is neither needed nor a freshness SLA.
Public-repo schedules may disable after 60 days without activity. Avoid top-of-hour
cron, expose last success/deferred work, document manual catch-up and re-enable
steps, and do not claim an internal scheduled watchdog can detect its own total
disablement. No artificial keepalive commits.

## Audience/event/guide model

Status: locally implemented for the December 8 approved A0..A7 scope; current
execution evidence and live/release limits are separate in execution.md.
Earlier segment references describe the audience concept, not a second entity.
V1 two-segment contracts remain compatible; canonical v2 supports at least one
strong matched audience guide and explicit occurrence planning.

Global audience definitions live in data/audiences.json. Public event bundles
retain their compatible guides.json paths; new v2 proposals reference audienceId,
an exact audience registry and a full-pool audience/session-fit assessment.

Entities:

| Entity | Responsibility |
| --- | --- |
| Event | Edition identity, dates, organizer/source metadata and its session catalog; research/ingestion state is independent of published recommendations |
| Session/occurrence | Belongs to one event edition; retain stable IDs, schedule/status and evidence |
| Audience | Global stable identity, label, needs and recommendation rubric, independent of any event |
| Recommendation guide | The curated event-to-audience mapping: eventId, audienceId in the new model, intended outcome, ordered session references, rationale/takeaways, exact evidence/model/rubric bindings and review state; existing v1 segment fields require a compatible migration |

Permit multiple guides for an event/audience pair, as current Ignite startup
launch/AI paths already demonstrate; do not impose an accidental unique-pair
constraint. Sessions remain canonical event data rather than copied per audience.
Global audience/rubric changes have explicit version/hash binding so stale
recommendation approval cannot survive a changed audience definition.

An audience view lists reviewed event-specific guides for that audience across
events. An event view shows its sessions and guides grouped by
audience. Both are projections of the same guide mappings, not separate curation
copies or a generic upcoming-events directory. Unmapped research leads do not
automatically become public listings.

The homepage provides both event and audience entry paths. Audience pages at
/startups/ and /digital-natives/ select reviewed upcoming/current recommendations
at build time. Browser aging applies the same occurrence-end/status rules on
load and as time passes, without a network request. Re-evaluate after a suspended
page resumes; do not rely solely on a timer firing exactly on time. No scheduled
rebuild is approved. Without JavaScript, the listing reflects its build instant.
The active window uses eligible recommended occurrences, not every occurrence in
the event catalog. Unknown schedules stay outside the confirmed active listing.
Past events remain accessible through clearly distinguished event navigation and
stable URLs, not as filler in an empty upcoming-audience view.

Hugo builds the audience read models without a backend
or database. Preserve existing event URLs, browser-local state, share snapshots,
calendar identities and API compatibility through a versioned migration. Initial
guides stay single-event; cross-event itineraries would be a separate feature.
V2 publication requires at least one strong reviewed audience guide;
the separate v1 implementation still requires both initial segments.

### Optional event-group parent

The maintainer highlighted worldwide AI Tour stops and noted that not every
grouping is a tour. Canonical v2 uses optional EventGroup with a
distinct official edition/campaign identity and optional type such as tour.
Different editions/cycles never collapse. Standalone conferences remain Events
without a group parent. A further tour-family entity/group page is deferred.

Each city/date stop owns its country, venue, language metadata, actual sessions
and occurrences. Global tour metadata or reusable session resources do not prove
that a talk appears at a particular stop, with the same speaker/time/language.
Do not infer an official season/year or merge AI Tour/Frontier branding solely
from similar names or redirects.

December 8 simplification: country/location and language are optional descriptive
metadata, not admission gates. This supersedes the earlier strict US/English
proposal and removes the virtual-only geography decision as an implementation
blocker. Capture readily available facts without extra qualification research;
unknowns remain unknown. Do not infer geography from organizer headquarters or a
US timezone, or language from country/webpage locale. Group-level metadata still
does not manufacture local-stop facts. Country/language filtering is deferred.
Existing segment/event URLs identify a local Event, never a mixed-city agenda.

The provided adoption.microsoft.com/en-us/ai-tour/ page exposes session resource
codes and descriptions, while the provided Frontier Tour URL returned a global
landing-page title. These observations establish useful source leads, not a
verified shared edition identity or a particular local stop's current agenda.

### Matching and attendance-planning responsibilities

Separate evidence-backed audience/session-fit assessment from guide selection,
while reusing one global audience rubric and exact input bindings. The
assess-audience-fit skill emits a complete per-session/per-audience fit ledger and
aggregate event matches; generate-event-guides consumes that
ledger to propose useful shortlists. Neither skill approves publication.

"Relevant" does not mean "attendable." Realistic attendance selection needs
specific scheduled occurrences, repeat choice, non-overlap, session language,
attendance mode and available-time/transition constraints, checked
deterministically. Unknown schedules remain provisional; do not claim a feasible
itinerary from titles alone or bundle sessions across tour cities.
V1 guide steps remain learning-sequence session references. V2 guide steps add
nullable occurrenceId and an explicit learning-sequence/itinerary distinction.
Only itineraries with exact scheduled occurrences can pass deterministic
transition/window/non-overlap checks; zero transition minutes is not verified
walking time or a seat claim. Preserve user-created overlap warnings and immutable
snapshots; calendar serialization remains application code, not model output.

## References (consulted 2026-12-04)

- [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
- [Schedule behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)
- [Triggering workflows and token behavior](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow)
- [Actions limits](https://docs.github.com/en/actions/reference/limits)
- Current implementation: layouts/partials/events/manifest.html,
  layouts/partials/events/format-normalized.html, layouts/partials/events/guides.html,
  .github/workflows/pages.yml, .github/workflows/e2e.yml.
