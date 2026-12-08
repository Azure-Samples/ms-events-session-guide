#!/usr/bin/env bash
# Copyright (c) Microsoft Corporation. Licensed under the MIT license.
set -euo pipefail

root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd -- "$root"

action="${1:-help}"
if (( $# )); then shift; fi

usage() {
  printf '%s\n' \
    "Usage: bash helpers.sh COMMAND [CLI arguments]" \
    "       make TARGET [NAME=value ...]" \
    "" \
    "Local application:" \
    "  help           Show this help (the default; no side effects)" \
    "  install        Explicit npm ci; may access the package registry" \
    "  dev            Run the current app on port 1313" \
    "  build          Build the static site" \
    "  test           Node/model/Hugo regressions" \
    "  smoke          Critical Chromium journeys" \
    "  test-full      Full five-project browser matrix" \
    "  check          Code regressions plus Chromium smoke" \
    "  verify         check -> test-full -> build, sequentially and fail-fast" \
    "  preview        Build synthetic enriched event; print JSON with serve details" \
    "  preview-serve  Build and serve that synthetic event on port 1315" \
    "" \
    "Separate automation stages (JSON to stdout; paths relative to repo root):" \
    "  sources        List assessed Microsoft sources and blockers; no network" \
    "  discover       [REGISTRY CANDIDATES [RESPONSES] [--at TIMESTAMP]]" \
    "  ingest         SOURCE EVENT [PREVIOUS] [--offline RESPONSES]" \
    "  map-catalog    RAW EVENT PROVENANCE [PREVIOUS] (offline mapping)" \
    "  assess-task    CATALOG AUDIENCES CONFIG (no model inference)" \
    "  assess-validate CATALOG AUDIENCES ASSESSMENT" \
    "  guide-task     CATALOG CONFIG [AUDIENCES ASSESSMENT] (no model inference)" \
    "  guide-evaluate CATALOG PROPOSAL EVALUATION" \
    "  prepare        CATALOG PROPOSAL EVALUATION APPROVAL AUTHORIZED_TASK" \
    "  validate       KIND FILE [CATALOG_FOR_GUIDES [V2_TASK]]" \
    "" \
    "Make inputs use those uppercase names; discover additionally accepts AT." \
    "Discover defaults to automation/discovery-sources.json and automation/candidates.json." \
    "The live registry is currently empty; it is not general web research." \
    "No command here runs an agent, creates a PR, enables cron, approves or merges." \
    "See docs/runbook.md for prerequisites, evidence and future pipeline boundaries."
}

require_value() {
  if [[ -z "$2" ]]; then
    printf 'Missing %s for %s; set the Make input or pass CLI arguments to helpers.sh.\n' "$1" "$action" >&2
    exit 2
  fi
}

no_arguments() {
  if (( $# )); then
    printf '%s does not accept additional arguments.\n' "$action" >&2
    exit 2
  fi
}

case "$action" in
  help|-h|--help)
    no_arguments "$@"
    usage
    exit 0
    ;;
  install) exec npm ci "$@" ;;
  dev|build|test|sources) script="$action" ;;
  smoke) script="test:e2e:smoke" ;;
  test-full) script="test:e2e:full" ;;
  check) script="test:pr" ;;
  verify)
    no_arguments "$@"
    "$BASH" "$root/helpers.sh" check
    "$BASH" "$root/helpers.sh" test-full
    exec "$BASH" "$root/helpers.sh" build
    ;;
  preview) script="preview:automation" ;;
  preview-serve)
    no_arguments "$@"
    preview="$("$BASH" "$root/helpers.sh" preview)"
    exec node --input-type=module -e '
      import { spawnSync } from "node:child_process";
      const { serve } = JSON.parse(process.argv[1]);
      console.log(`Synthetic fixture preview only: ${serve.eventUrl}`);
      const result = spawnSync(serve.command, serve.args, { stdio: "inherit" });
      if (result.error) throw result.error;
      process.exit(result.status ?? 1);
    ' "$preview"
    ;;
  discover)
    printf '%s\n' "Discovery uses a reviewed registry, not web search; an empty registry is a no-op, not coverage." >&2
    script="discover:events"
    if (( $# == 0 )); then
      set -- "${REGISTRY:-automation/discovery-sources.json}" "${CANDIDATES:-automation/candidates.json}"
      if [[ -n "${RESPONSES:-}" ]]; then set -- "$@" "$RESPONSES"; fi
      if [[ -n "${AT:-}" ]]; then set -- "$@" --at "$AT"; fi
    fi
    ;;
  ingest)
    script="ingest:catalog"
    if (( $# == 0 )); then
      require_value SOURCE "${SOURCE:-}"
      require_value EVENT "${EVENT:-}"
      set -- "$SOURCE" "$EVENT"
      if [[ -n "${PREVIOUS:-}" ]]; then set -- "$@" "$PREVIOUS"; fi
      if [[ -n "${RESPONSES:-}" ]]; then set -- "$@" --offline "$RESPONSES"; fi
    fi
    ;;
  map-catalog)
    script="map:catalog"
    if (( $# == 0 )); then
      require_value RAW "${RAW:-}"
      require_value EVENT "${EVENT:-}"
      require_value PROVENANCE "${PROVENANCE:-}"
      set -- "$RAW" "$EVENT" "$PROVENANCE"
      if [[ -n "${PREVIOUS:-}" ]]; then set -- "$@" "$PREVIOUS"; fi
    fi
    ;;
  assess-task|assess-validate)
    script="assess:audiences"
    if (( $# == 0 )); then
      require_value CATALOG "${CATALOG:-}"
      require_value AUDIENCES "${AUDIENCES:-}"
      if [[ "$action" == "assess-task" ]]; then
        require_value CONFIG "${CONFIG:-}"
        set -- "$CATALOG" "$AUDIENCES" "$CONFIG"
      else
        require_value ASSESSMENT "${ASSESSMENT:-}"
        set -- "$CATALOG" "$AUDIENCES" "$ASSESSMENT"
      fi
    fi
    if [[ "$action" == "assess-task" ]]; then set -- prepare "$@"
    else set -- validate "$@"; fi
    ;;
  guide-task)
    script="generate:guides"
    if (( $# == 0 )); then
      require_value CATALOG "${CATALOG:-}"
      require_value CONFIG "${CONFIG:-}"
      set -- "$CATALOG" "$CONFIG"
      if [[ -n "${AUDIENCES:-}" || -n "${ASSESSMENT:-}" ]]; then
        require_value AUDIENCES "${AUDIENCES:-}"
        require_value ASSESSMENT "${ASSESSMENT:-}"
        set -- "$@" "$AUDIENCES" "$ASSESSMENT"
      fi
    fi
    set -- prepare "$@"
    ;;
  guide-evaluate)
    script="generate:guides"
    if (( $# == 0 )); then
      require_value CATALOG "${CATALOG:-}"
      require_value PROPOSAL "${PROPOSAL:-}"
      require_value EVALUATION "${EVALUATION:-}"
      set -- "$CATALOG" "$PROPOSAL" "$EVALUATION"
    fi
    set -- evaluate "$@"
    ;;
  prepare)
    script="prepare:event"
    if (( $# == 0 )); then
      require_value CATALOG "${CATALOG:-}"
      require_value PROPOSAL "${PROPOSAL:-}"
      require_value EVALUATION "${EVALUATION:-}"
      require_value APPROVAL "${APPROVAL:-}"
      require_value AUTHORIZED_TASK "${AUTHORIZED_TASK:-}"
      set -- "$CATALOG" "$PROPOSAL" "$EVALUATION" "$APPROVAL" "$AUTHORIZED_TASK"
    fi
    ;;
  validate)
    script="validate:automation"
    if (( $# == 0 )); then
      require_value KIND "${KIND:-}"
      require_value FILE "${FILE:-}"
      set -- "$KIND" "$FILE"
      if [[ "$KIND" == "guides" ]]; then
        require_value CATALOG "${CATALOG:-}"
        set -- "$@" "$CATALOG"
        if [[ -n "${V2_TASK:-}" ]]; then set -- "$@" "$V2_TASK"; fi
      fi
    fi
    ;;
  *)
    printf 'Unknown command: %s. Run make help or bash helpers.sh help.\n' "$action" >&2
    exit 2
    ;;
esac

if (( $# )); then
  exec npm run --silent "$script" -- "$@"
fi
exec npm run --silent "$script"
