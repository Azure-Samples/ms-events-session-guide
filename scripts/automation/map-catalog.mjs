// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { readJsonFile } from "./io.mjs";
import { mapSourceCatalog } from "./canonical.mjs";

// Usage: node scripts/automation/map-catalog.mjs RAW EVENT PROVENANCE [PREVIOUS]
// Reads offline session-feed-v1 JSON and prints a validated v2 result. No writes
// or network access. See mapSourceCatalog for the synthetic source field names.
try {
  const paths = process.argv.slice(2);
  if (paths.length < 3 || paths.length > 4) {
    throw new Error("Usage: node scripts/automation/map-catalog.mjs RAW EVENT PROVENANCE [PREVIOUS]");
  }
  const [raw, descriptor, provenance, previous = null] = await Promise.all(paths.map(readJsonFile));
  const grouped = descriptor && Object.hasOwn(descriptor, "event");
  if (grouped && (Object.keys(descriptor).length !== 2 || !Object.hasOwn(descriptor, "eventGroup"))) {
    throw new Error("Grouped event descriptor requires exactly event and eventGroup.");
  }
  const event = grouped ? descriptor.event : descriptor;
  const eventGroup = grouped ? descriptor.eventGroup : undefined;
  process.stdout.write(`${JSON.stringify(mapSourceCatalog(raw, { event, provenance, eventGroup, previous }), null, 2)}\n`);
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
