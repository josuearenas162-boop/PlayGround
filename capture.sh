#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="${PROJECT_DIR:-$(cd "$(dirname "$0")" && pwd)}"
PROJECT_DIR="$(cd "$PROJECT_DIR" && pwd -P)"
: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to an output directory outside the project}"
: "${RUNTIME_DIR:?RUNTIME_DIR must point to the worker runtime}"

[[ "$CAPTURE_DIR" = /* ]] || { echo 'CAPTURE_DIR must be an absolute path.' >&2; exit 1; }
/usr/bin/time -p mkdir -p "$CAPTURE_DIR"
CAPTURE_DIR="$(/usr/bin/time -p realpath -- "$CAPTURE_DIR")"
case "$CAPTURE_DIR/" in
  "$PROJECT_DIR/"*) echo 'Capture evidence must be outside the project source.' >&2; exit 1 ;;
esac

capture_runner="$RUNTIME_DIR/scripts/default-capture.mjs"
/usr/bin/time -p test -f "$capture_runner"
# The runtime capture runner owns and closes its Chromium instance. It distinguishes
# temporary browser/navigation failures (75) from page/rendering defects (1).
/usr/bin/time -p env CAPTURE_URL="$CAPTURE_URL" CAPTURE_DIR="$CAPTURE_DIR" \
  CAPTURE_READY_SELECTOR='canvas#game' CAPTURE_STRICT=1 \
  node "$capture_runner"

/usr/bin/time -p node --input-type=module - "$CAPTURE_DIR" <<'NODE'
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const directory = process.argv[2];
for (const [name, width, height] of [['final-desktop.png', 1440, 900], ['final-mobile.png', 390, 844]]) {
  const path = join(directory, name);
  const image = readFileSync(path);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (image.length < 24 || !image.subarray(0, 8).equals(signature) || image.readUInt32BE(16) !== width || image.readUInt32BE(20) !== height) {
    throw new Error(`Invalid or incomplete ${name} screenshot`);
  }
  console.log(`${name}: ${width}x${height}, ${statSync(path).size} bytes`);
}
NODE
