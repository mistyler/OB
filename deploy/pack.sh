#!/usr/bin/env bash
# 观察室 · 打包可部署文件（macOS / Linux 通用）
# 只打运行时需要的源码与部署配置；不打包密钥、数据、构建产物、iOS、测试、文档。
# 输出：/tmp/observer-room.tgz
set -Eeuo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-/tmp/observer-room.tgz}"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

mkdir -p "$STAGE/observer-room/server" \
         "$STAGE/observer-room/web" \
         "$STAGE/observer-room/deploy"

cp "$ROOT/package.json" "$STAGE/observer-room/"
cp "$ROOT/Dockerfile" "$STAGE/observer-room/"
cp "$ROOT/docker-compose.yml" "$STAGE/observer-room/"
cp "$ROOT/.dockerignore" "$STAGE/observer-room/"
cp "$ROOT/.env.example" "$STAGE/observer-room/"
cp "$ROOT/README.md" "$STAGE/observer-room/"
cp "$ROOT"/server/*.mjs "$ROOT"/server/*.py "$STAGE/observer-room/server/"
cp "$ROOT"/web/* "$STAGE/observer-room/web/"
cp "$ROOT"/deploy/* "$STAGE/observer-room/deploy/"

# install.sh 也放进包，方便从包内直接取用
chmod +x "$STAGE/observer-room/deploy/install.sh" "$STAGE/observer-room/deploy/pack.sh"

tar czf "$OUT" -C "$STAGE" observer-room
echo "已生成：$OUT"
echo "内容："
tar tzf "$OUT" | sed 's/^/  /'
echo
echo "上传：scp $OUT ubuntu@150.158.39.166:/tmp/observer-room.tgz"
echo "      scp deploy/install.sh ubuntu@150.158.39.166:/tmp/install.sh"
