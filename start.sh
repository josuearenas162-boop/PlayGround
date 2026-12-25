#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="${PROJECT_DIR:-$(cd "$(dirname "$0")" && pwd)}"
OPENCODE_WEB_DIR="${OPENCODE_WEB_DIR:?OPENCODE_WEB_DIR must point to worker metadata}"
PORT="${PORT:-3000}"
export PORT

cd "$PROJECT_DIR"
/usr/bin/time -p mkdir -p "$PROJECT_DIR/dist"
for asset in index.html style.css game.js; do
  /usr/bin/time -p cp "$PROJECT_DIR/$asset" "$PROJECT_DIR/dist/$asset"
done

# The project uses only Node's built-in modules, so there are no dependencies to install.
/usr/bin/time -p node --input-type=module -e '
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
const project = resolve(process.env.PROJECT_DIR || process.cwd());
const directory = resolve(project, "dist");
if (!directory.startsWith(project + "/")) throw new Error("Built directory must be inside the project");
writeFileSync(`${process.env.OPENCODE_WEB_DIR}/deployment-output.json`, JSON.stringify({ project, directory }));
'

cd "$PROJECT_DIR/dist"
exec /usr/bin/time -p node ../server.mjs
