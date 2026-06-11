#!/usr/bin/env bash
set -euo pipefail
# Builds the lake-writer piece into ./dist/*.tgz (where the compose
# piece-installer looks). The Activepieces monorepo is only a build env.
# Usage: ./build.sh   (set AP_DIR to reuse an existing activepieces checkout)

AP_DIR="${AP_DIR:-$HOME/Projects/vendor/activepieces}"
PIECE_SRC="$(cd "$(dirname "$0")" && pwd)"
DEST="packages/pieces/custom/lake-writer"
ENV_FILE="$PIECE_SRC/.env"
VERSION_FILE="$PIECE_SRC/.activepieces-version"
AP_VERSION="${ACTIVEPIECES_VERSION:-}"

if [ -z "$AP_VERSION" ] && [ -f "$ENV_FILE" ]; then
  AP_VERSION="$(sed -n 's/^ACTIVEPIECES_VERSION=//p' "$ENV_FILE" | head -1)"
fi
if [ -z "$AP_VERSION" ] && [ -f "$VERSION_FILE" ]; then
  AP_VERSION="$(sed -n '1p' "$VERSION_FILE" | tr -d '[:space:]')"
fi

if [ ! -d "$AP_DIR" ]; then
  if [ -n "$AP_VERSION" ]; then
    git clone --depth 1 --branch "$AP_VERSION" https://github.com/activepieces/activepieces "$AP_DIR"
  else
    git clone --depth 1 https://github.com/activepieces/activepieces "$AP_DIR"
  fi
fi
cd "$AP_DIR"

if [ ! -d "$DEST" ]; then
  mkdir -p "$DEST"
fi

rsync -a --delete "$PIECE_SRC/src/" "$DEST/src/"
cp "$PIECE_SRC/package.json" "$PIECE_SRC/tsconfig.json" "$PIECE_SRC/tsconfig.lib.json" "$PIECE_SRC/.eslintrc.json" "$DEST/"
rm -rf "$DEST/dist"
bun install

bun run build-piece lake-writer

mkdir -p "$PIECE_SRC/dist"
rm -f "$PIECE_SRC/dist/"*.tgz
cp "$DEST"/dist/*.tgz "$PIECE_SRC/dist/"
echo "Built into $PIECE_SRC/dist/:"
ls "$PIECE_SRC/dist/"*.tgz
echo "Now: cd ../../.. && docker-compose up -d   (installer picks it up)"
