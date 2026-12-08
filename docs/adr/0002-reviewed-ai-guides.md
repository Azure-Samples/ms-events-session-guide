# ADR 0002: AI-generated segment guides require human publication review

Status: accepted boundaries, 2026-12-04; provider/model/budget pending.

Context: high-quality startup and digital-native recommendations are core value.
The maintainer selected AI recommendations and review before publication.

Decision: generate distinct evidence-grounded guide proposals for both segments
from validated catalog snapshots. Use explicit rubric evaluation, bounded
critique/revision, and human editorial approval. Discovery acceptance alone
cannot publish an event. No weak placeholder guide to satisfy a build constraint.

Amendment, 2026-12-07: the maintainer changed the target publication rule to at
least one matched, reviewed segment guide per event, not both initial segments.
Assessment must work from session evidence and record no-match/insufficient-fit
outcomes; unmatched events remain unpublished. Human editorial review, exact
evidence bindings and the prohibition on padded guides remain unchanged.
The v1 generation/preparation contracts still enforce both initial segments;
the December 8 canonical v2 path implements the new audience rule separately.
Existing approvals are not migrated or reused for changed input/schema bindings.

Alternatives: deterministic templates alone do not satisfy the quality objective.
Unattended model-to-production publication cannot provide the requested review
boundary. Manual-only guides leave the generation requirement unmet.

Consequences: AI credentials, context/cost limits, approved data handling, model
qualification and editorial time are required. No paid calls before approval.
Retain current guide-required publication; catalog-only pages are not introduced
by this initiative. Unsupported segment fit keeps the event in a review state.
