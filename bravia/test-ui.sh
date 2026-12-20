#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
node tests/screens.cjs
