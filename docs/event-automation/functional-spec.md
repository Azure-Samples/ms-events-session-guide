# Functional specification

Status: approved requirements for gated implementation; see [review](review.md).
Requirement IDs are stable; implementation and test evidence must refer to them.
Coverage and release status are recorded separately in [execution](execution.md).
Unknown source facts remain unknown, not invented defaults.
The December 7 audience-model amendment requires at least one matched reviewed
audience guide. Existing v1 generation/preparation still require both initial
segments; canonical v2 implements the separate configurable-audience path.
Terminology amendment, 2026-12-08: audience replaces segment in new UI/domain
concepts. Historical v1 field names and evidence bindings remain compatible;
this amendment does not rename historical serialized artifacts.

## Discovery: does not fetch complete catalogs or write event pages

| ID | Requirement and acceptance criterion |
| --- | --- |
| DISC-001 | Read a reviewed registry of official source adapters. Enforce permitted HTTPS hosts and redirect destinations, request/byte/time/page limits, and source access terms. Unsupported/authenticated/blocked sources produce an explicit blocked result. |
| DISC-002 | Emit edition-specific candidates with stable identity, official URL, source evidence, dates/time zone when known, segment relevance rationale, retrieval time, and lifecycle state. Missing dates do not become fabricated upcoming dates. |
| DISC-003 | Deduplicate equivalent editions and preserve distinct years, regions, and occurrences. Repeated discovery does not create duplicate candidates or PRs. |
| DISC-004 | Separate discovered, needs-review, accepted, rejected, and awaiting-catalog states. Acceptance authorizes processing, not publication; rejected candidates retain a reason so rediscovery does not reopen them unchanged. |
| DISC-005 | Durable reviewed candidate records live outside Hugo's published content. Report partial discovery failures and coverage by source. A source outage does not delete accepted candidates. |

Initial source eligibility is limited to individually reviewed HTTPS hosts under
microsoft.com, not URLs merely containing the Microsoft name. Domain eligibility,
exact-host/redirect approval and automated discovery readiness are separate.
Other Microsoft-owned root domains need explicit ownership review before
inclusion. The offline qualification catalog records findings and blockers, not
access grants; see [source feasibility](source-feasibility.md).

## Catalog ingestion: independently takes an event selection

| ID | Requirement and acceptance criterion |
| --- | --- |
| ING-001 | Consume an accepted candidate or an explicit reviewed event descriptor. Fetch only through the selected source adapter; discovery is not a prerequisite command. |
| ING-002 | Version contracts for event metadata, sessions, occurrences, provenance, source adapters, and guide inputs. Validate IDs, references, ISO times/offsets, IANA zones, durations, links, bounded text/arrays, and duplicates before bundle preparation. Retain legacy Ignite compatibility. |
| ING-003 | Distinguish onsite, live-online, recording availability, and unknown states with evidence. Online alone cannot establish livestream availability. Store source update time separately from successful retrieval time and normalized-content version. |
| ING-004 | Reconcile all pages and counts when the source provides totals; report accepted/rejected/duplicate counts. Truncation, exhausted limits, critical invalid records, unexplained count drops, or inability to demonstrate completeness blocks publication, not successful partial replacement. An absent official total needs adapter-specific coverage evidence and explicit reviewer acceptance. |
| ING-005 | Preserve stable session and occurrence IDs across title/time/room changes. Report changes, cancellations, and missing records. Absence alone is not cancellation; never silently delete published identities or invalidate guides. |
| ING-006 | Same normalized inputs and adapter version produce identical semantic output. Failures retain the last good published state; raw retrieval metadata must not cause content churn or model calls. |
| ING-007 | Source-specific adapters map raw payloads into a versioned canonical app contract before rendering or recommendation. Define required-known, required-nullable and optional fields explicitly; preserve evidence and unknowns. Independently validate schema, cross-record semantics, completeness, reviewed-guide readiness and calendar-export readiness. Location/country/language are optional enrichment: capture readily available values without extra proof/research requirements; unknown or non-US/non-English values do not block otherwise suitable events. Do not infer language from country or webpage locale. Optional enrichment absence must not break rendering; required scheduling gaps block export, not become fabricated times. Invalid updates retain the last good publication with actionable diagnostics. Canonical v2 has an explicit offline raw mapper; normalized-v1 ingestion remains a separate interchange, not a universal live-source adapter. |

## AI guides: independently takes a validated catalog snapshot

| ID | Requirement and acceptance criterion |
| --- | --- |
| GUIDE-001 | Assess the full validated candidate pool against configured segment definitions and propose guides only for genuinely supported segment matches. Keep an auditable per-session/per-segment fit and selection ledger, including no-match/insufficient-evidence outcomes. At least one strong reviewed guide is required for event publication; never pad a weak segment. No title-only sampling or silent truncation; partition large catalogs with documented coverage and bounded hierarchical selection. |
| GUIDE-002 | Each guide declares audience, fit, intended outcome, ordered sessions, rationale, and practical takeaway for each step. Claim only what the session evidence supports; do not invent speaker experience, demos, availability, or depth from level labels alone. |
| GUIDE-003 | Validate every session reference; retain prompt/model/config/input versions and selection coverage. Bind scorecards and human approvals to the exact guide hash, recommendation-evidence hash, rubric/prompt/model/config versions, and catalog snapshot used for review. Prefer useful specificity over filling a fixed number of steps. Flag insufficient evidence or segment fit instead of padding a weak guide. |
| GUIDE-004 | Distinguish a learning sequence from a timed itinerary. Explain overlaps and repeated-occurrence choices. Respect explicit attendance preferences; label unknowns and exclude unverified sessions from live-online-only recommendations. |
| GUIDE-005 | Evaluate factual grounding, segment fit, technical specificity, coverage, redundancy, and usefulness. Every criterion scores 0 (unacceptable), 1 (needs revision), or 2 (meets criterion); each guide proposed for publication requires 2 on every criterion plus human approval. Unsupported segments stay unmatched, not weak published guides. A second AI critique is supporting evidence, not the approval authority. |
| GUIDE-006 | Treat retrieved/model text as untrusted data; no shell, arbitrary URL fetching, workflow edits, or tools available to guide generation. Validate structured responses, bound requests/tokens/retries/spend, and surface provider errors. A cheaper model or deterministic fallback must not silently replace approved generation. |
| GUIDE-007 | Cache approved-input proposals by semantic catalog, segment rubric, prompt, and model/config version. Retrying a failed run resumes bounded work; unchanged catalogs do not regenerate guides. Time/room-only updates may carry forward a learning-sequence selection only after deterministic occurrence/reference/attendance/conflict revalidation and a recorded old/new snapshot binding; the updated PR still needs publication review. Changed recommendation evidence, canceled/missing selected sessions, guide edits, rubric changes, or model/config changes invalidate prior guide approval and evaluation; require renewed evaluation and human review, with regeneration if needed. If AI regeneration is unavailable or not opted in, block the update rather than publish stale recommendations. |

## Preparation and publication

| ID | Requirement and acceptance criterion |
| --- | --- |
| PUB-001 | Prepare a complete event bundle only from validated metadata/catalog and at least one strongly matched, reviewed segment guide whose evidence bindings satisfy GUIDE-003/007. Events with no matched served segment stay unpublished. Recheck bindings during preparation and against final PR-head artifacts before promotion. Reject stale or mismatched approval manifests even when JSON schemas pass. A catalog-not-yet-available candidate stays unpublished. Existing unrelated event guide formats remain valid. |
| PUB-002 | Create/update a machine-owned proposal branch/PR per event edition; never overwrite reviewer edits silently. Include input hashes, diff/reconciliation, guide evaluation, coverage gaps, and verification evidence. Any bot/reviewer edit requires binding checks at the new head; repository protections must require current-head checks and renewed review for changed content. No-op runs do not commit retrieval timestamps alone or reopen rejected proposals. |
| PUB-003 | No workflow auto-merges or bypasses required checks/review. PR checks must execute for bot-created PRs and updated heads. Separate unprivileged processing from tightly scoped content/PR writing. Publication happens only through reviewed merge and existing Pages deployment. |
| PUB-004 | Critical changes, cancellations, rejected records, unsupported sources, and schema drift are visible to the reviewer. Failure stops promotion, reports its cause, and preserves published files. Rollback uses a reviewed revert; published event/session identity compatibility is preserved. |

## Required event page, sessions, and calendar experience

| ID | Requirement and acceptance criterion |
| --- | --- |
| UX-001 | Event page shows edition/name, summary, dates, event time zone, official catalog and registration link when known, provenance/freshness, and its reviewed segment guides. Segment views show only their matched reviewed recommendations. Explicitly show unavailable/unknown facts rather than misleading actions. |
| UX-002 | Session details expose title/code, abstract, speakers, topics/type/level when known, official session link, occurrences, event/local times, room or online attendance facts, recording status, and schedule/cancellation state. Search/filter facts must agree with detail views. |
| UX-003 | Preserve search/filter, per-event browser-local agendas, conflict detection, occurrence selection, custom guides, immutable shared snapshots, responsive/accessibility/theme behavior, and no-JavaScript official-link fallback. Saving is not reservation/registration. |
| UX-004 | Homepage provides direct event navigation and distinct audience entry links, initially /startups/ and /digital-natives/. Each audience card shows its unique active-event count (1 event, 2 events) or No upcoming events before navigation, using the same build/browser lifecycle as the audience listing. Do not count guides, sessions or repeats as additional events. Empty cards remain navigable. Audience and /<audience>/<eventId>/ views derive from shared reviewed mappings and canonical event/session data; neutral event pages retain all audience recommendations. Preserve /events/<eventId>/, existing query/share routing and root/repository-prefix deployment. Use audience in new public copy; do not break legacy audience IDs or v1 segment artifacts. |
| UX-005 | Audience active listings include only eligible published reviewed recommendations with at least one scheduled, noncanceled, eligible recommended occurrence whose end instant is in the future. Hugo build-time selection and browser-time aging use identical rules on load and across time boundaries in an open page. Remove expired entries without deleting event/guide URLs; clearly distinguish ongoing, ended and unknown schedules. Empty active results show an honest empty state, not expired filler. Build-time/no-JavaScript output reflects the build instant; browser aging is not source refresh or scheduled deployment. |

Audience landing introductions explain the visitor's value, not implementation:
"Upcoming and ongoing events" / "Events and sessions recommended for you."
Do not expose build timestamps or JavaScript/review-process explanations there.
The build/runtime distinction remains maintainer documentation; registration
reminders remain contextual to attendance/save/export actions.
| CAL-001 | Download a session, agenda, or guide as standards-compliant .ics. Use exact selected occurrence, stable event-scoped UID, UTC instants, escaped/folded Unicode-safe text, session link, title, description, speakers, and location. Add a 15-minute DISPLAY reminder by default; document client settings may override it. |
| CAL-002 | Unscheduled or canceled occurrences cannot export as active attendance entries. Explain exclusions; disable empty exports. Preserve overlapping selections and warn; never silently drop one. Keep shared/custom snapshots immutable and explain reimport/update limitations. |
| CAL-003 | End users explicitly import downloads into Outlook/other calendar clients. No automatic account access, meeting invitations, or seat claims. Document import steps and warning that downloads are snapshots, not live subscriptions. |
| CAL-004 | Independently parse actual browser-downloaded .ics files; separately record authorized Outlook and a second-client import evidence for times, links, text, reminders, overlaps, and reimport behavior. File validation alone is not proof of client import. |

## Static agent entry point

| ID | Requirement and acceptance criterion |
| --- | --- |
| API-001 | Publish stable /agents.md, /api/v1/events.json, per-event indexes/details/guides with schema versions, official links, freshness, and attendance evidence. Generate only from the same validated public catalog used by the UI. Respect repository-prefix deployment; URL paths are relative to the app base. |
| API-002 | An HTTP-fetch-only consumer can navigate from entry point to an event, filter its index, and fetch exact session/occurrence details. Bound index sizes and test escaping, stable identifiers, and complete link traversal; declare static filtering, not server-side search or MCP compatibility. |

## Operations

| ID | Requirement and acceptance criterion |
| --- | --- |
| OPS-001 | Discovery and catalog refresh use separate manual/scheduled workflows. Generation and publication are explicitly selected downstream operations, not discovery side effects. Cadence, limits, and AI budget are configuration with reviewed defaults; tests are not scheduled. |
| OPS-002 | Serialize writes per candidate/event, bound retries/backoff and event batches, retain checkpoints durably, and support manual catch-up. Scheduled delivery is best effort; display freshness and failures, not an SLA. |
| OPS-003 | Every run reports processed/deferred/failed sources/events, counts, duration, request/model use, and next due work. Sanitize logs, cap artifacts/retention, and offer a disable switch without disabling PR tests or the current site. |
