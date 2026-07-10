#!/bin/bash
# Resource-limited build for twentyone
# Limits: 2 CPUs (via taskset), 4GB memory (via Node)
#
# Usage: ./build-limited.sh [target] [options]
# Examples:
#   ./build-limited.sh twenty-front
#   ./build-limited.sh twenty-server --skip-nx-cache

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

TARGET="${1:-twenty-front}"
shift 2>/dev/null || true

echo "🔧 Building $TARGET with resource limits (2 CPU, 4GB RAM)..."
echo "   Working dir: $SCRIPT_DIR"
echo "   Extra args: $@"
echo ""

# Disable Nx daemon to ensure build runs in foreground
export NX_DAEMON=false

# Limit Node heap to 3.5GB (leaving room for overhead)
export NODE_OPTIONS="--max-old-space-size=3584"

# Use nice for lower priority, taskset for CPU affinity (cores 0-1)
# --parallel=2 limits Nx concurrent tasks
nice -n 10 taskset -c 0-1 yarn nx build "$TARGET" --parallel=2 "$@"

echo ""
echo "✅ Build complete"
