// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { readJsonFile } from "./io.mjs";
import { discoverEvents } from "./discovery.mjs";
import { validateContract } from "./contracts.mjs";

try {
  const args = process.argv.slice(2);
  const atIndex = args.indexOf("--at");
  let now = new Date();
  if (atIndex !== -1) {
    if (![2, 3].includes(atIndex) || args.length !== atIndex + 2) throw new Error("Invalid --at arguments.");
    validateContract("timestamp", args[atIndex + 1]);
    now = new Date(args[atIndex + 1]);
  }
  const [registryFile, previousFile, offlineFile, ...extra] = atIndex === -1 ? args : args.slice(0, atIndex);
  if (!registryFile || !previousFile || extra.length) {
    throw new Error("Usage: node scripts/automation/discover.mjs REGISTRY PREVIOUS_CANDIDATES [OFFLINE_RESPONSES] [--at TIMESTAMP]");
  }
  const registry = await readJsonFile(registryFile);
  const saved = await readJsonFile(previousFile);
  const previous = Array.isArray(saved) ? saved :
    saved?.schemaVersion === 1 && Array.isArray(saved.candidates) ? saved.candidates : null;
  if (previous === null) throw new Error("Previous discovery state must be a candidate array or a versioned candidates envelope.");
  const responses = offlineFile ? await readJsonFile(offlineFile) : null;
  if (offlineFile && (!responses || typeof responses !== "object" || Array.isArray(responses))) {
    throw new Error("Offline responses must be a JSON URL-to-response map.");
  }
  const result = await discoverEvents({
    registry, previous, now, mode: offlineFile ? "offline" : "live",
    ...(offlineFile ? { getPage: async (url) => {
      if (!Object.hasOwn(responses, url)) throw new Error("Offline response missing for requested source.");
      return responses[url];
    } } : {}),
  });
  console.log(JSON.stringify(result));
  if (!result.complete) process.exitCode = 2;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
