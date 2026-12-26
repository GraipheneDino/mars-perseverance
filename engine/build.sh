#!/bin/sh
# Compiles the engine and puts it where the app loads it.
set -eu
cd "$(dirname "$0")"
PATH="$HOME/.cargo/bin:$PATH"
target_dir="${CARGO_TARGET_DIR:-target}"

cargo build --release --target wasm32-unknown-unknown --target-dir "$target_dir"
cp "$target_dir/wasm32-unknown-unknown/release/mars_engine.wasm" ../js/core/engine.wasm
