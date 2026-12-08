// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { readJsonFile } from "./io.mjs";
import { describeSourceQualifications } from "./source-qualification.mjs";

try {
  if (process.argv.length > 3) throw new Error("Usage: node scripts/automation/sources.mjs [QUALIFICATION_CATALOG]");
  const file = process.argv[2] ?? new URL("../../automation/source-qualification.json", import.meta.url);
  process.stdout.write(`${JSON.stringify(describeSourceQualifications(await readJsonFile(file)))}\n`);
} catch (error) {
  process.stderr.write(`Source qualification failed: ${String(error.message).replace(/[\x00-\x1f\x7f]/g, " ").slice(0, 1000)}\n`);
  process.exitCode = 1;
}
