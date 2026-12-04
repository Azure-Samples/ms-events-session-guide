// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { validateContract, catalogContentHash, catalogEvidenceHash } from "./contracts.mjs";
import { readJsonFile } from "./io.mjs";

try {
  const [kind, filename, catalogFile, ...extra] = process.argv.slice(2);
  if (!kind || !filename || extra.length || (kind === "guides") !== Boolean(catalogFile)) {
    throw new Error("Usage: node scripts/automation/validate.mjs KIND FILE [CATALOG_FOR_GUIDES]");
  }
  const value = await readJsonFile(filename);
  const catalog = catalogFile ? await readJsonFile(catalogFile) : undefined;
  validateContract(kind, value, { catalog });
  const hashes = kind === "catalog" ? {
    catalogHash: catalogContentHash(value), evidenceHash: catalogEvidenceHash(value),
  } : {};
  console.log(JSON.stringify({ kind, valid: true, ...hashes }));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
