.DEFAULT_GOAL := help
.NOTPARALLEL:

REGISTRY ?= automation/discovery-sources.json
CANDIDATES ?= automation/candidates.json

export REGISTRY CANDIDATES RESPONSES AT SOURCE EVENT PREVIOUS
export CATALOG CONFIG PROPOSAL EVALUATION APPROVAL AUTHORIZED_TASK KIND FILE
export RAW PROVENANCE AUDIENCES ASSESSMENT V2_TASK

.PHONY: help install dev build test smoke test-full check verify preview preview-serve \
        sources discover ingest map-catalog assess-task assess-validate guide-task guide-evaluate prepare validate

help install dev build test smoke test-full check verify preview preview-serve \
sources discover ingest map-catalog assess-task assess-validate guide-task guide-evaluate prepare validate:
	@bash ./helpers.sh "$@"
