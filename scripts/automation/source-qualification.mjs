// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { validateContract } from "./contracts.mjs";

export function describeSourceQualifications(catalog) {
  validateContract("source-qualification", catalog);
  const result = structuredClone(catalog);
  result.sources.sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
  return {
    ...result,
    summary: { assessed: result.sources.length, domainEligible: result.sources.length, automatedDiscoveryReady: 0 },
    sources: result.sources.map((source) => ({
      ...source, domainEligible: true, automatedDiscoveryReady: false,
    })),
    limitations: "This offline research catalog is not access approval, source authorization, organizer endorsement, a live capability probe or proof of a usable multi-session event catalog. No network, discovery, ingestion, inference or publication is performed. All entries retain explicit blockers; activation requires separate reviewed adapters, coverage and access evidence.",
  };
}
