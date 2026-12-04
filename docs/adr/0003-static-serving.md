# ADR 0003: Keep serving static; expose an agent-readable static API

Status: accepted for branch implementation, 2026-12-04; deployment remains reviewed.

Context: users should query event/session/guide data through agents without a
hosted application server. GitHub Pages does not execute standard MCP requests.

Decision: build stable Markdown/JSON discovery and data resources alongside the
existing Hugo UI from the same normalized model. Agents fetch and filter indexes
and follow detail links; no MCP protocol or server-side search claim.

Alternatives: hosted MCP adds runtime infrastructure; a local MCP adapter adds
installation. A sitemap alone lacks schema, attendance evidence and compact
session navigation.

Consequences: updates require reviewed deployment; static indexes need size and
link-integrity controls. Public agent access cannot expose browser-local agendas.
The initial P6 implementation operates on legacy public catalogs; P5 enriched
metadata parity remains a separate release requirement.
