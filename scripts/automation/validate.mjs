// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { readFile, stat } from "node:fs/promises";
import { validateContract, catalogContentHash, catalogEvidenceHash } from "./contracts.mjs";

try {
  const [kind, filename, catalogFile, ...extra] = process.argv.slice(2);
  if (!kind || !filename || extra.length || (kind === "guides") !== Boolean(catalogFile)) {
    throw new Error("Usage: node scripts/automation/validate.mjs KIND FILE [CATALOG_FOR_GUIDES]");
  }
  const readJson = async (path) => {
    const limit = 20_000_000;
    if ((await stat(path)).size > limit) throw new Error("Contract input exceeds 20 MB.");
    const data = await readFile(path);
    if (data.length > limit) throw new Error("Contract input exceeds 20 MB.");
    try {
      return JSON.parse(data.toString("utf8"));
    } catch (cause) {
      throw new Error("Contract input is not valid JSON.", { cause });
    }
  };
  const value = await readJson(filename);
  const catalog = catalogFile ? await readJson(catalogFile) : undefined;
  validateContract(kind, value, { catalog });
  const hashes = kind === "catalog" ? {
    catalogHash: catalogContentHash(value), evidenceHash: catalogEvidenceHash(value),
  } : {};
  console.log(JSON.stringify({ kind, valid: true, ...hashes }));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
