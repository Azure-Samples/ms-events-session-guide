# ADR 0001: Separate discovery, ingestion, generation, and publication

Status: accepted, 2026-12-04.

Context: discovery identifies events; it is not responsible for acquiring every
session, recommending sessions, or building public pages. The maintainer
explicitly requires separate discovery and generation capabilities.

Decision: independently callable discovery, ingestion, AI guide generation,
bundle preparation, and proposal/publication boundaries, connected only through
versioned contracts and workflow orchestration. Shared pure helpers are allowed.

Alternatives: a monolithic crawler-to-page script is simpler initially but
couples retries, permissions, source changes, editorial work, and tests. Separate
hosted microservices add unnecessary operational infrastructure.

Consequences: more explicit contracts and state transitions; a known event can
be processed without rediscovery, and guides regenerated without refetching.
Each capability can fail or be reviewed independently.
