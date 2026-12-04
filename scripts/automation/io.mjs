// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { readFile, stat } from "node:fs/promises";

export async function readJsonFile(path) {
  const limit = 20_000_000;
  if ((await stat(path)).size > limit) throw new Error("Automation input exceeds 20 MB.");
  const data = await readFile(path);
  if (data.length > limit) throw new Error("Automation input exceeds 20 MB.");
  try {
    return JSON.parse(data.toString("utf8"));
  } catch (cause) {
    throw new Error("Automation input is not valid JSON.", { cause });
  }
}
