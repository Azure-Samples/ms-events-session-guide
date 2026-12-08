# Automation contracts

Implemented in P1. These are internal offline interchange contracts, not
published API routes or completed discovery/generation capabilities.
Subsequent executable capability interfaces and limits are in
[capabilities](capabilities.md); P1 validation alone is never a publishing gate.
JSON Schema draft 2020-12 files live in schemas/automation/v1/; their URN IDs are
registered locally, never resolved over the network. The pinned development
libraries Ajv and ajv-formats enforce those schemas for both CLI and tests.

## Validate an artifact

```sh
npm run validate:automation -- catalog path/to/catalog.json
npm run validate:automation -- candidate path/to/candidate.json
npm run validate:automation -- source path/to/source.json
npm run validate:automation -- event path/to/event.json
npm run validate:automation -- guides path/to/proposal.json path/to/catalog.json
npm run validate:automation -- approval path/to/approval.json
npm run validate:automation -- source-qualification automation/source-qualification.json
```

Success writes one JSON result to stdout. Failure writes a diagnostic to stderr,
exits nonzero, and does not write a success result. Files are limited to 20 MB.
There are no network requests, model calls, filesystem writes, or publication
side effects. The declared file limits are not a complete hostile-runtime sandbox.

## Contracts and boundaries

| Kind | Purpose and invariants |
| --- | --- |
| event | Complete edition metadata needed for ingestion, including official/catalog URLs, optional registration URL represented as null, ISO event dates, IANA time zone, permanent lowercase event ID |
| candidate | Discovery/review record outside public content; unknown dates/time zone are null; explicit lifecycle and both segment rationales; accepted/rejected decisions need a reason |
| source | One adapter capability (discovery or catalog), version, exact allowed hostnames and positive request/page/byte/timeout limits; access review is explicit and approved review needs its timestamp |
| catalog | schemaVersion 1 envelope, event metadata, provenance and bounded instances; IDs unique and session/code mappings one-to-one; schedule, status and attendance are explicit |
| guides | schemaVersion 1 proposal, both segments, full-pool session coverage declaration, exact catalog/evidence hashes and rubric/prompt/model/config versions; unique paths and valid nonrepeated session references |
| approval | P5 local human-attestation envelope, decision=approved, eventId, exact catalog/evidence/proposal/evaluation/task SHA-256 bindings, approvedBy and approvedAt |
| source-qualification | Offline assessed-source catalog, reviewed Microsoft root/exact hosts and redirect/evidence URLs, publisher context, multi-session policy and unresolved blockers; not a runtime access grant |

Candidate/source/catalog/guides/approval/source-qualification envelopes require schemaVersion=1. Embedded and
standalone event metadata use the event schema's v1 URN; they have no independent
version flag. Unknown extra fields are rejected, not silently discarded.
P2 adds optional candidate sourceStatus to distinguish source scheduling facts
from human state. Provenance/timestamp definitions are also individually
available to internal validators without constructing placeholder catalog rows.

All occurrences retain the existing id, sessionId, code, descriptive fields and
delivery/viewing labels. New fields are officialUrl (nullable), status, and
attendance. Start/end are both null or offset-bearing RFC3339 timestamps; known
instants must be chronological and agree with whole-minute duration, including
DST transitions. Canceled occurrences may retain their former times.

Attendance has separate onsite, liveOnline and recording facts, each with a
true/false/null value. Both true and false require URL, observation timestamp and
supporting excerpt; unknown uses null evidence. Legacy delivery/viewing labels
are not proof. Schema validation checks evidence structure, not the truth of an
excerpt or whether a source host is official.

Source validation checks URL syntax and exact configured hostname matching,
not official-domain ownership, DNS/public-IP safety, redirects, authorization,
terms, pagination completeness, or permission to fetch. Those are P2/P3 gates.
Guide validation checks references, declarations and bindings, not actual model
coverage, claim truth, editorial quality, approval, or permission to publish.
P4 scorecards and P5 approval bindings add deterministic preparation gates;
neither verifies reviewer identity or grants publication permission.

The approval shape is exactly `{schemaVersion, decision, eventId, catalogHash,
evidenceHash, proposalHash, evaluationHash, taskHash, approvedBy, approvedAt}`.
The preparation command additionally requires the trusted retained authorized
task, recomputes its current full-input binding, and rejects stale artifacts
even if their individual schemas pass. Attestations are not emitted into public
content. Final PR-head verification and genuine reviewer approval remain P7 gates.

## Identity, hashing and updates

scripts/automation/contracts.mjs exports:

- validateContract(kind, value, {catalog}): validates without mutating input.
- eventScopedKey(eventId, id): unambiguous event-scoped identity key; never
  derive published identities from mutable titles/times.
- catalogContentHash(snapshot): SHA-256 of canonical public facts, event
  metadata, source URL and adapter version.
- catalogEvidenceHash(snapshot): same content without occurrence time,
  duration or room; cancellation, attendance, membership and descriptive changes
  remain significant.
- compareCatalogs(previous, next): rejects reassigned event/session/code/
  occurrence identities; reports sorted added, changed, missing and newly
  canceled occurrence IDs. Missing is not cancellation. This is not a complete
  publication reconciliation report: event-level changes are reflected in hashes.
- migrateLegacyCatalog(legacy, event, provenance): explicit import of an
  unversioned normalized source; no automatic migration or public writes.

Retrieval time, source-update time, raw-byte hash and evidence observation time
do not change semantic hashes. Occurrence ordering and set-valued label ordering
are canonicalized; occurrence timestamps compare as UTC instants, while
descriptive strings are preserved. Validate the full
snapshot first; hashing malformed input is never a successful fallback.
Hash equality is not editorial approval or authorization.

## Compatibility decision

The existing Hugo Ignite/raw and normalized pipelines are unchanged. P1 does not
modify published catalogs, browser storage, calendar behavior, or shared snapshots.
Legacy import preserves session/occurrence/code identities, translates empty
start/end to null, and records all verified attendance facts as unknown. It
rejects enriched/versioned records rather than silently dropping their evidence.
P5 adds explicit automation-v1 projection through Hugo, browser models, immutable
shares, calendars and the static API. Preparation validates the narrower browser
text/identifier/URL bounds before emitting a bundle, without truncating approved
inputs. Legacy normalized/ Ignite field projections remain unchanged.

## Canonical app contracts, version 2

Implemented locally for the December 8 audience feature. JSON Schemas live in
schemas/automation/v2/, with strict Ajv/semantic validation in canonical.mjs and
audience-generation.mjs. Existing v1 schemas, validators, approvals and readers
remain separate; no unknown fields are silently added to a v1 interchange.
Passing local contracts does not qualify a live source/model or grant publication.

The application consumes canonical validated data, never arbitrary provider
payloads. Keep source facts in the catalog, audience-fit assessments and curated
guides in separately validated artifacts, and publication approvals outside
public content. A source's audience labels are not our reviewed audience matches.

### Required, unknown and optional

- Required known values establish identity or enable a specific capability.
  Missing, malformed or conflicting values block that capability with a diagnostic.
- Required nullable facts keep the normalized shape predictable: null means
  unknown, not false, empty, not applicable or a guessed default. Known status
  values carry their own meaning (for example canceled versus unscheduled).
- Optional relationships/enrichment can be absent when genuinely inapplicable,
  such as an event with no group. Absence of enrichment must not crash rendering.
  The schemas define absence/null behavior per field, not accept both
  indiscriminately. Arrays must not assert complete absence where only ignorance
  is known; use an explicit unknown representation where that distinction matters.
  In v2, optional session descriptive fields are omitted when unavailable; the
  compatible v1 rendering projection uses existing empty-text/list conventions.
  Explicit attendance facts always retain their true/false/null evidence shape.

### Field responsibilities

| Record | Required known core | Nullable/optional or conditionally required data |
| --- | --- | --- |
| Catalog envelope | schemaVersion=2, event, sessions, occurrences, provenance; mapping result separately reports completeness/reconciliation | Source update timestamp may be unknown; retrieval timestamp and adapter version may not |
| Event | Stable ID, name, summary, official/catalog links, dates and IANA zone | registrationUrl is required but nullable; optional nullable countryCode/city/venue/languages and optional eventGroupId. Missing location/country/language never blocks publication; occurrence attendance facts describe delivery mode |
| EventGroup, when present | Stable ID, name, source relationship and bounded campaign/edition identity | Type such as tour and descriptive metadata; group metadata never manufactures local-stop facts |
| Session | Stable event-scoped ID, title; source provenance inherited from catalog | description, speakers, type, level, topics, code, delivery, sourceAudiences, viewing, nullable officialUrl/language may be omitted. Delivery language is not a recommendation gate. Missing description may prevent a grounded recommendation without making the identity record malformed |
| Occurrence | Stable ID, sessionId, status, attendance and nullable start/end | Start/end are both unknown or both valid offset-bearing timestamps with end after start; positive whole-minute duration is derived. Optional location uses existing display conventions. Scheduled attendance/export requires known times; canceled rows may retain former times |
| Audience | Stable ID, label, versioned needs/rubric | Descriptive presentation metadata; not restricted to the two initial audiences by a hardcoded enum |
| Recommendation guide | Stable ID, eventId, audienceId, outcome/fit, ordered session references and rationales, exact input/rubric/model bindings | Selected occurrence references are required to claim a timed attendance plan; alternatives must reference real occurrences. Approval/evaluation are separate bound artifacts, not model-asserted permission |

Use ISO 3166-1 alpha-2 country codes and BCP 47 language tags in the new contract.
Country and language are optional enrichment, not eligibility gates. Preserve
readily available source values and existing provenance; do not require a separate
per-field evidence artifact or additional research to populate them. An English
webpage, source locale or country does not establish session delivery language.
Unknown values stay unknown. A known non-US location or non-English language does
not reject an otherwise suitable event under the simplified initial policy.
The earlier strict US/English and virtual-only geography gate proposals are
superseded; country/language filters are deferred. Explicit future user attendance
preferences would need their own policy, not silent inferred values.

### Capability gates, not one misleading valid flag

| Gate | Additional requirements and result |
| --- | --- |
| Structural/semantic validity | Correct schema/version/types/limits, stable unique IDs, valid cross-references, safe links, dates/time zones, consistent facts and complete ingestion. Reject malformed or incomplete replacement snapshots; retain the last good publication |
| Recommendation/publication readiness | Adequate catalog evidence, at least one strongly matched audience guide, exact evaluation/approval bindings and existing human review. Location/country/language are optional enrichment, not gates. Valid structure alone never authorizes publication |
| Active-list readiness | At least one eligible scheduled noncanceled recommended occurrence with a future end instant, using UX-005 rules. Unknown times do not fabricate an upcoming listing |
| Calendar export readiness | Resolve each selected occurrence from canonical data: stable event/occurrence identity for UID, title, exact start/end and a validated direct session link or explicitly labeled official-catalog fallback. Supply DTSTAMP and the existing default alarm deterministically. Missing optional speakers/room cannot invent data; missing times or cancellation disables that entry with an explanation |

Calendar output is deterministic RFC 5545 serialization from validated records,
not model-written calendar text. Resolve location from verified onsite/online
facts and explicitly disclose unknown location. Retain UTC conversion, escaping,
folding, stable UIDs, reminder behavior and user-controlled import. Explicit user
selections keep existing overlap warnings; a generated guide cannot claim a
feasible itinerary without occurrence/conflict checks. Calendar capability does
not imply registration, invitations or automatic client writes.

### Adapter-to-application sequence

1. A separately authorized source adapter reads the raw payload and maps it to
   this canonical contract, normalizing supported values and preserving evidence.
   Record the adapter version and completeness/reconciliation result. Do not
   silently drop malformed rows or truncate text to make validation pass.
2. Validate schema and cross-record semantics, then readiness and change
   reconciliation. Report actionable field/record diagnostics; preserve unknowns.
   Raw source data must not bypass validation into Hugo or browser views.
3. Audience assessment and guide generation consume the validated snapshot;
   validate their outputs and exact references/hashes, then obtain human review.
4. Prepare the approved public projection and validate it at the app boundary.
   Hugo builds event/audience/API views from those same facts. Browser aging and
   calendar export reuse the shared policy helpers rather than source-specific
   parsing or separately copied field mappings.

The schemas are strict: unknown properties fail validation. Audience definitions
are `{schemaVersion:2,audiences:[{id,slug,label,version,rubric}]}`; IDs and route
slugs are independently unique, with reserved routes rejected. Event groups
are optional `{id,name,edition,officialUrl,type?}` with an exact eventGroupId
reference. V1 migration refuses inconsistent metadata between repeated deliveries
rather than discard facts. Missing source codes use stable session IDs in the
compatible projection, with collisions and browser bounds validated.

The mapper supports the explicit offline synthetic session-feed-v1 format,
mapping sessionKey/occurrenceKey/abstract/startsAt/endsAt and other documented
source fields to v2. It validates declared totals and retains source IDs, rejects
unknown fields, duplicate occurrences and inconsistent repeat metadata, and blocks
updates missing published occurrences. See canonical.mjs and its independent raw
fixture; this is not qualification of a Microsoft live source.

V2 assessment/generation tasks retain full canonical session/occurrence chunks,
current audience definitions, exact model/config, rubric/prompt and snapshot
bindings. Assessment covers every configured audience and every session. Guide
proposals can report zero guides, but preparation rejects zero or weak matches.
Each published guide needs a complete six-criterion scorecard and bounded critique/
revision history. Itineraries bind exact scheduled occurrences and configured
transition/window/attendance constraints; learning sequences remain provisional.

V2 approvals add audienceHash and assessmentHash to the existing snapshot,
proposal, evaluation and trusted task bindings. No old approval is migrated.
Prepared output remains three virtual files with an explicit validated
automation-v1 public catalog projection, optional frontmatter metadata and
occurrenceId on pinned guide steps. The private guides resource retains the
reviewed audience registry; Hugo rejects a mismatch with current definitions.
Published v1 API routes remain compatible, with an additive optional occurrenceId
on guide steps. Source catalogs, approvals and raw guide resources stay unpublished.

The existing v1 ingestion adapter only accepts the normalized-v1 interchange;
it is not a universal raw Microsoft event mapper. Live adapters remain
source-specific and separately qualified. No new live access is authorized by
this implementation. Canonical and audience-generation/integration cases cover
required/nullable/optional fields, missing location/language enrichment, stable
references, completeness failures, v1 migration and generated Hugo/share/calendar
parity. Live model qualification and authenticated review remain separate gates.
