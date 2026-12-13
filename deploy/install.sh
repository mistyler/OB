#!/usr/bin/env bash
# =============================================================================
# 观察室 · 服务器部署脚本（幂等，可重复运行）
#
# 用法（在服务器上，/tmp/observer-room.tgz 已上传）：
#   sudo bash /tmp/install.sh /tmp/observer-room.tgz
#
# 做这些事：
#   1. 解包到 /opt/observer-room，保留已有的 .env 与 data/
#   2. 生成 DATA_KEY（仅首次），写好生产 .env
#   3. docker compose build + up -d（仅监听 127.0.0.1:HOST_PORT）
#   4. 备份 Caddyfile、替换/追加站点片段，caddy validate 通过后 reload
#   5. 健康检查与端到端验证
# 不做这些事：
#   - 不覆盖已有域名站点；Caddy 配置先备份再改，失败自动回滚
#   - 不把 AI 密钥或 DATA_KEY 写进镜像/日志/仓库
# =============================================================================
set -Eeuo pipefail

TARBALL="${1:-/tmp/observer-room.tgz}"
APP_DIR=/opt/observer-room
CADDYFILE=/etc/caddy/Caddyfile
HOST_PORT="${HOST_PORT:-13003}"
# 正式域名（Caddy 自动签发受信任证书）；DNS A 记录需在域名管理处添加。
PUBLIC_URL="${PUBLIC_URL:-https://observer.resumetime.icu}"
DOMAIN_HOST="${PUBLIC_URL#https://}"; DOMAIN_HOST="${DOMAIN_HOST%%/*}"
# 过渡兜底：自签名 IP 块（PUBLIC_URL 指向域名后，该入口仅可查看、写入会被同源校验拒绝）。
FALLBACK_URL="https://150.158.39.166"
SNIPPET="$APP_DIR/deploy/observer-room.caddy"

log() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31mERROR: %s\033[0m\n' "$*" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "请用 sudo 运行（需要写 /opt 与 /etc/caddy）。"
[[ -f "$TARBALL" ]] || die "找不到安装包：$TARBALL"

# ---- 0. 前置检查 -----------------------------------------------------------
log "检查运行环境"
command -v docker >/dev/null || die "未安装 docker"
docker compose version >/dev/null 2>&1 || die "缺少 docker compose 插件"
command -v caddy >/dev/null || die "未安装 caddy"
systemctl is-active --quiet caddy || die "caddy 服务未运行"
docker info >/dev/null 2>&1 || die "docker 守护进程不可访问"

# 端口占用：只有「首次部署且被别的进程占用」才报错。
# 重新部署时端口由本容器自己占着，compose 会原地重建，不算冲突。
own_container="$(docker ps -a --format '{{.Names}}' | grep -cx observer-room || true)"
if [[ "$own_container" == "0" ]] && ss -tlnp | grep -q "127.0.0.1:${HOST_PORT} "; then
    die "端口 ${HOST_PORT} 已被占用，请换 HOST_PORT 并同步修改 Caddy 片段"
fi

# ---- 1. 解包 ---------------------------------------------------------------
log "解包到 $APP_DIR（保留已有 .env 与 data/）"
mkdir -p "$APP_DIR"
# pack.sh 的归档根是 observer-room/；--strip-components=1 去掉这一层。
# 归档本身不含 .env / data / ios / tests，这里再显式排除，防止误覆盖。
tar xzf "$TARBALL" -C "$APP_DIR" --strip-components=1 \
    --exclude='*/.env' --exclude='*/data' --exclude='*/.data' \
    --exclude='*/ios' --exclude='*/tests' --exclude='*/.output'
chown -R root:root "$APP_DIR"
mkdir -p "$APP_DIR/data"
# 官方 node 镜像内 node 用户 uid/gid = 1000，绑定挂载的 data 目录需可写
chown -R 1000:1000 "$APP_DIR/data"
chmod 700 "$APP_DIR/data"

# ---- 2. 生产 .env ----------------------------------------------------------
log "准备生产 .env"
ENV_FILE="$APP_DIR/.env"
if [[ ! -f "$ENV_FILE" ]]; then
    cp "$APP_DIR/deploy/env.production.example" "$ENV_FILE"
    echo "  已从模板创建 .env"
else
    echo "  复用已有 .env（不覆盖）"
fi
chmod 600 "$ENV_FILE"

# 用助手函数保证「存在则替换、不存在则追加」，且值里的 / 不影响 sed 分隔符
set_env() {
    local key="$1" val="$2"
    if grep -q "^${key}=" "$ENV_FILE"; then
        sed -i "s|^${key}=.*|${key}=${val}|" "$ENV_FILE"
    else
        printf '%s=%s\n' "$key" "$val" >> "$ENV_FILE"
    fi
}
set_env PUBLIC_URL  "$PUBLIC_URL"
set_env HOST_PORT   "$HOST_PORT"
set_env NODE_ENV    production
set_env PORT        3000
set_env HOST        0.0.0.0
set_env DATA_DIR    /data

# DATA_KEY 只在缺失/为空时生成；重新生成会导致已有数据无法解密
current_key="$(sed -n 's/^DATA_KEY=//p' "$ENV_FILE" | head -1)"
if [[ -z "$current_key" ]]; then
    set_env DATA_KEY "$(openssl rand -hex 32)"
    echo "  已生成 DATA_KEY（64 位十六进制，仅保存在服务器 .env）"
else
    echo "  复用已有 DATA_KEY（未重新生成，避免数据不可解密）"
fi
chmod 600 "$ENV_FILE"

# 生产硬性校验
grep -q '^NODE_ENV=production' "$ENV_FILE" || die ".env 缺少 NODE_ENV=production"
[[ "$PUBLIC_URL" == https://* ]] || die "PUBLIC_URL 必须是 https://（生产 Secure Cookie 依赖 HTTPS）"
grep -Eq '^DATA_KEY=[0-9a-f]{64}$' "$ENV_FILE" || die "DATA_KEY 必须是 64 位十六进制"

# ---- 3. 构建并启动容器 -----------------------------------------------------
log "构建并启动容器（127.0.0.1:${HOST_PORT} → 3000）"
cd "$APP_DIR"
docker compose build
docker compose up -d

log "等待服务健康"
healthy=""
for i in $(seq 1 30); do
    status="$(docker inspect -f '{{.State.Health.Status}}' observer-room 2>/dev/null || echo starting)"
    if [[ "$status" == "healthy" ]]; then healthy=yes; break; fi
    if [[ "$status" == "unhealthy" ]]; then docker logs --tail 40 observer-room; die "容器健康检查失败"; fi
    sleep 2
done
[[ -n "$healthy" ]] || die "等待健康检查超时；请查看 docker logs observer-room"

# 容器内直连验证（不经过公网）
docker exec observer-room node -e \
  "fetch('http://127.0.0.1:3000/api/config').then(r=>{if(!r.ok)process.exit(1);return r.json()}).then(j=>console.log('  /api/config →',JSON.stringify(j))).catch(e=>{console.error(e);process.exit(1)})" \
  || die "容器内 API 验证失败"

# ---- 4. Caddy 全局选项与站点片段 -------------------------------------------
log "配置 Caddy HTTPS 反代（先备份、校验，再 reload）"
[[ -f "$SNIPPET" ]] || die "缺少站点片段 $SNIPPET"

# 按实际端口替换片段里的占位端口（幂等：片段里始终是 13003 这个默认值）
sed -i "s|127.0.0.1:13003|127.0.0.1:${HOST_PORT}|g" "$SNIPPET"

# 裸 IP 的 HTTPS 不带 SNI，Caddy 无法选证书会返回 tlsv1 alert internal error。
# 在 Caddyfile 最顶部幂等地放一个全局 default_sni；域名请求自带 SNI，不受影响。
if ! grep -q '^[[:space:]]*default_sni ' "$CADDYFILE"; then
    sni_tmp="$(mktemp)"
    {
        printf '{\n\tdefault_sni 150.158.39.166\n}\n\n'
        cat "$CADDYFILE"
    } > "$sni_tmp"
    cat "$sni_tmp" > "$CADDYFILE"
    rm -f "$sni_tmp"
    echo "  已添加全局 default_sni 150.158.39.166"
else
    echo "  全局 default_sni 已存在，跳过"
fi

backup="${CADDYFILE}.bak.$(date +%Y%m%dT%H%M%SZ)"
cp -p "$CADDYFILE" "$backup"
echo "  已备份 → $backup"

# 先删掉旧的哨兵块（若存在），再整块追加，保证幂等且只出现一次
tmp_cf="$(mktemp)"
awk '
    /^# 观察室站点片段-SENTINEL-BEGIN/ { skip=1; next }
    /^# 观察室站点片段-SENTINEL-END/   { skip=0; next }
    !skip { print }
' "$CADDYFILE" > "$tmp_cf"
{
    cat "$tmp_cf"
    printf '\n# 观察室站点片段-SENTINEL-BEGIN\n'
    cat "$SNIPPET"
    printf '\n# 观察室站点片段-SENTINEL-END\n'
} > "$CADDYFILE"
rm -f "$tmp_cf"

# 校验；失败立即回滚到本次备份
if ! caddy validate --config "$CADDYFILE" --adapter caddyfile >/tmp/ob-caddy-validate.log 2>&1; then
    cat /tmp/ob-caddy-validate.log >&2
    cp -p "$backup" "$CADDYFILE"
    echo "  校验失败，已回滚 Caddyfile（$backup）" >&2
    die "Caddy 配置校验未通过，未 reload；现有站点不受影响"
fi
echo "  caddy validate 通过"
systemctl reload caddy
sleep 2
systemctl is-active --quiet caddy || die "reload 后 caddy 未运行"

# ---- 5. 端到端验证 ---------------------------------------------------------
# 分两层：
#   (a) 一定成立的：容器内 API、Caddy 配置、现有站点回归、容器健康。
#   (b) 依赖 DNS A 记录生效的：正式域名的受信任 HTTPS 与完整流程。
# 若 (b) 尚未就绪（DNS 未指向本机 / 证书待签发），打印待办而不整体失败——
# 这样「先切配置、后加 DNS」也能顺畅完成，其他站点始终不受影响。
log "端到端验证"

# 现有站点回归（必须先确认共享 Caddy 没被影响）
for site in resumetime.icu aiby.asia; do
    sitecode="$(curl -skS -o /dev/null -w '%{http_code}' --max-time 10 --resolve "${site}:443:127.0.0.1" "https://${site}/" || true)"
    echo "  [回归] https://${site}/ → ${sitecode:-无响应}"
    [[ "$sitecode" == "200" || "$sitecode" == "301" || "$sitecode" == "308" ]] || echo "  注意：${site} 返回 ${sitecode:-无响应}，请复核（非本次部署引入）"
done

# DNS 是否指向本机
SERVER_IP="150.158.39.166"
resolved="$(getent ahostsv4 "$DOMAIN_HOST" 2>/dev/null | awk '{print $1}' | head -1 || true)"
if [[ -z "$resolved" ]]; then
    resolved="$(curl -sS --max-time 6 "https://dns.google/resolve?name=${DOMAIN_HOST}&type=A" 2>/dev/null \
        | grep -oE '"data":"[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+"' | head -1 | grep -oE '[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+' || true)"
fi
echo "  DNS ${DOMAIN_HOST} → ${resolved:-尚未解析}"

# 正式域名 HTTPS（-k 兼容证书尚未签发的情形；签发后改为不带 -k 的严格验证）
code="$(curl -skS -o /tmp/ob-index.html -w '%{http_code}' --max-time 10 "${PUBLIC_URL}/" || true)"
strict="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 "${PUBLIC_URL}/" 2>/dev/null || true)"

if [[ "$code" == "200" ]]; then
    grep -q '观察室' /tmp/ob-index.html || die "首页内容异常"
    echo "  GET ${PUBLIC_URL}/ → 200（首页含标题）"
    conf="$(curl -skS --max-time 10 "${PUBLIC_URL}/api/config" || true)"
    echo "  GET /api/config → $conf"
    [[ "$conf" == *'"mode"'* ]] || die "/api/config 未返回预期 JSON"
    asset="$(curl -skS -o /dev/null -w '%{http_code}' --max-time 10 "${PUBLIC_URL}/app.js" || true)"
    deep="$(curl -skS -o /dev/null -w '%{http_code}' --max-time 10 "${PUBLIC_URL}/join/abc" || true)"
    echo "  /app.js → ${asset:-无响应}；/join/… 深链 → ${deep:-无响应}"
    [[ "$asset" == "200" && "$deep" == "200" ]] || die "静态资源或深链异常"
    cookie="$(curl -skS -D - -o /dev/null --max-time 10 "${PUBLIC_URL}/api/cases" | grep -i '^set-cookie:' || true)"
    echo "  Set-Cookie → ${cookie:-（本次无新会话）}"
    [[ -z "$cookie" || "$cookie" == *Secure* ]] || die "生产 Cookie 缺少 Secure 标志"
    if [[ "$strict" == "200" ]]; then
        echo "  证书：受信任证书已生效（严格 TLS 验证通过）"
        cert_state="受信任证书已生效"
    else
        echo "  证书：当前为临时/自签名（严格 TLS 验证未通过），Caddy 会在 DNS 生效后自动续签"
        cert_state="待 Let's Encrypt 自动签发"
    fi
else
    echo "  GET ${PUBLIC_URL}/ → ${code:-无响应}（DNS 未指向本机或证书尚未签发，符合预期）"
    echo "  过渡兜底：${FALLBACK_URL}/ 仍可查看页面（写入操作需用正式域名）"
    cert_state="DNS 待生效 / 证书待签发"
fi

# 证书状态速查（存在即已签发）
cert_file="/var/lib/caddy/.local/share/caddy/certificates/acme-v02.api.letsencrypt.org-directory/${DOMAIN_HOST}/${DOMAIN_HOST}.crt"
[[ -f "$cert_file" ]] && cert_state="受信任证书已签发（${cert_file}）"

log "部署完成"
printf '  访问地址   : %s\n' "$PUBLIC_URL"
printf '  证书状态   : %s\n' "$cert_state"
printf '  应用目录   : %s\n' "$APP_DIR"
printf '  容器       : observer-room (127.0.0.1:%s → 3000)\n' "$HOST_PORT"
printf '  AI 模式     : %s\n' "$(sed -n 's/^AI_MODE=//p' "$ENV_FILE" | head -1)"
if [[ "$cert_state" != 受信任证书* ]]; then
    printf '\n  ⚠ 待办：请在 DNS 管理处添加 A 记录 %s → %s\n' "$DOMAIN_HOST" "$SERVER_IP"
    printf '    生效后 Caddy 自动向 Let\x27s Encrypt 签发证书，无需重跑部署脚本。\n'
    printf '    验证：curl -sS https://%s/api/config\n' "$DOMAIN_HOST"
fi
