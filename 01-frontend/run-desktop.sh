#!/usr/bin/env bash
set -euo pipefail

# Resolve script directory and move to project root of the frontend
SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" &> /dev/null && pwd)"
cd "$SCRIPT_DIR"

# Start the Tauri desktop app in dev mode
if ! command -v pnpm >/dev/null 2>&1; then
  echo "pnpm not found. Please install pnpm (npm i -g pnpm) and retry." >&2
  exit 1
fi

exec pnpm tauri dev

