// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { readJsonFile } from "./io.mjs";
import { ingestCatalog } from "./ingestion.mjs";

export async function main(args = process.argv.slice(2)) {
  const usage = "Usage: node scripts/automation/ingest.mjs SOURCE EVENT [PREVIOUS] [--offline RESPONSES_JSON]";
  const offlineIndex = args.indexOf("--offline");
  let responsesFile;
  if (offlineIndex !== -1) {
    if (offlineIndex < 2 || offlineIndex > 3 || args.length !== offlineIndex + 2) throw new Error(usage);
    responsesFile = args[offlineIndex + 1];
    if (!responsesFile) throw new Error(usage);
  }
  const positional = offlineIndex === -1 ? args : args.slice(0, offlineIndex);
  const [sourceFile, eventFile, previousFile] = positional;
  if (!sourceFile || !eventFile || positional.length > 3 ||
      args.some((arg, index) => arg.startsWith("--") && index !== offlineIndex)) {
    throw new Error(usage);
  }
  const [source, event, previous, responses] = await Promise.all([
    readJsonFile(sourceFile), readJsonFile(eventFile),
    previousFile ? readJsonFile(previousFile) : null,
    responsesFile ? readJsonFile(responsesFile) : null,
  ]);
  let getPage;
  if (responsesFile) {
    if (!responses || typeof responses !== "object" || Array.isArray(responses)) {
      throw new Error("Offline responses must be an explicit JSON object mapping requested URLs to responses.");
    }
    getPage = async (url) => {
      if (!Object.hasOwn(responses, url)) throw new Error(`No offline response for requested URL: ${url}`);
      return responses[url];
    };
  }
  const result = await ingestCatalog({
    source, event, previous, getPage, mode: responsesFile ? "offline" : "live",
  });
  console.log(JSON.stringify(result));
  return result;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    await main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
