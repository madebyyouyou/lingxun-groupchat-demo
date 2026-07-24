#!/usr/bin/env sh
# 启动群聊分支后端（macOS / Linux）
#
#   ./start.sh              mock 模式：不调用任何大模型，零配置、开箱即玩
#   ./start.sh claude       真实模型：为每条发言 spawn 一个 CLI 子进程，走本机登录态
#   PORT=9000 ./start.sh    换端口

set -eu
cd -- "$(dirname -- "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Startup failed: node was not found. Please install Node.js 20 or newer." >&2
  exit 1
fi

MODE="${1:-mock}"
PORT="${PORT:-8787}"

echo "Starting backend: MODE=$MODE PORT=$PORT"
if [ "$MODE" = "claude" ]; then
  echo "Claude mode requires this terminal to be logged in already."
fi

XZ_MODE="$MODE" PORT="$PORT" exec node ./server.mjs
