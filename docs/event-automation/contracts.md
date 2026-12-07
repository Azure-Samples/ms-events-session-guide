# Automation contracts, version 1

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

Candidate/source/catalog/guides/approval envelopes require schemaVersion=1. Embedded and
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
