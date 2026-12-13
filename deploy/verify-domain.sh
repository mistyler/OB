#!/usr/bin/env bash
# =============================================================================
# 观察室 · 正式域名验收脚本（加完 DNS A 记录后运行）
#
#   sudo bash /tmp/verify-domain.sh
#   或指定域名：sudo bash /tmp/verify-domain.sh observer.resumetime.icu
#
# 做这些事：
#   1. 等 DNS A 记录指向 150.158.39.166（最多等 3 分钟）
#   2. reload Caddy，主动触发 ACME 立即重签（绕开此前失败后的退避等待）
#   3. 等 Let's Encrypt 证书文件落地（最多等 3 分钟）
#   4. 严格 TLS 验证（不带 -k）+ 首页 / API / 静态资源 / 深链 / Cookie
#   5. 回归确认其他站点没被影响
# 只做验证与 reload，不改应用代码、不动 .env、不碰容器。
# =============================================================================
set -Eeuo pipefail

DOMAIN="${1:-observer.resumetime.icu}"
SERVER_IP="150.158.39.166"
CERT_DIR="/var/lib/caddy/.local/share/caddy/certificates/acme-v02.api.letsencrypt.org-directory/${DOMAIN}"
CERT="${CERT_DIR}/${DOMAIN}.crt"

log() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31mERROR: %s\033[0m\n' "$*" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "请用 sudo 运行（需要 reload caddy、读证书目录）。"

# ---- 1. 等 DNS -------------------------------------------------------------
log "等待 ${DOMAIN} 的 A 记录指向 ${SERVER_IP}"
resolved=""
for i in $(seq 1 36); do
    resolved="$(getent ahostsv4 "$DOMAIN" 2>/dev/null | awk '{print $1}' | head -1 || true)"
    if [[ -z "$resolved" ]]; then
        # 本地 resolver 可能有缓存，再用公网 DoH 复核
        resolved="$(curl -sS --max-time 6 "https://dns.google/resolve?name=${DOMAIN}&type=A" 2>/dev/null \
            | grep -oE '"data":"[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+"' | head -1 \
            | grep -oE '[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+' || true)"
    fi
    [[ "$resolved" == "$SERVER_IP" ]] && break
    sleep 5
done
if [[ "$resolved" != "$SERVER_IP" ]]; then
    echo "  当前解析：${resolved:-NXDOMAIN}"
    die "A 记录尚未生效。请在阿里云/万网云解析添加：主机记录 ${DOMAIN%%.*}，类型 A，记录值 ${SERVER_IP}，TTL 600；生效后再运行本脚本。"
fi
echo "  DNS OK：${DOMAIN} → ${resolved}"

# ---- 2. reload 触发立即重签 ------------------------------------------------
log "reload Caddy，触发 Let's Encrypt 立即重新签发（绕开失败退避）"
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 \
    || die "Caddyfile 校验失败，未 reload"
systemctl reload caddy
sleep 3
systemctl is-active --quiet caddy || die "reload 后 caddy 未运行"

# ---- 3. 等证书落地 ---------------------------------------------------------
log "等待证书签发（${CERT}）"
issued=""
for i in $(seq 1 36); do
    if [[ -f "$CERT" ]] && openssl x509 -in "$CERT" -noout -checkend 0 >/dev/null 2>&1; then
        issued=yes; break
    fi
    sleep 5
done
if [[ -z "$issued" ]]; then
    echo "  最近 ACME 日志："
    journalctl -u caddy --since '5 minutes ago' --no-pager 2>&1 \
        | grep -iE "${DOMAIN}|acme|challenge" | tail -12 || true
    die "证书尚未签发，请检查 80/443 公网可达与上面的 ACME 日志。"
fi
echo "  证书信息："
openssl x509 -in "$CERT" -noout -issuer -subject -dates | sed 's/^/    /'

# ---- 4. 严格 TLS 端到端验证 ------------------------------------------------
log "严格 HTTPS 端到端验证（不带 -k，验证证书链可信）"
BASE="https://${DOMAIN}"
code="$(curl -sS -o /tmp/ob-verify-index.html -w '%{http_code}' --max-time 10 "$BASE/" || true)"
[[ "$code" == "200" ]] || die "首页返回 ${code:-无响应}（严格 TLS 未通过）"
grep -q '观察室' /tmp/ob-verify-index.html || die "首页内容异常"
echo "  GET ${BASE}/ → 200（证书链可信，首页含标题）"

conf="$(curl -sS --max-time 10 "$BASE/api/config" || true)"
echo "  GET /api/config → $conf"
[[ "$conf" == *'"mode"'* ]] || die "/api/config 未返回预期 JSON"

for p in /app.js /styles.css /icon.svg /join/abc /cases/00000000-0000-0000-0000-000000000000; do
    c="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 "$BASE$p" || true)"
    printf '  %-52s %s\n' "$p" "${c:-无响应}"
    [[ "$c" == "200" ]] || die "$p 返回 ${c:-无响应}"
done

cookie="$(curl -sS -D - -o /dev/null --max-time 10 "$BASE/api/cases" | grep -i '^set-cookie:' || true)"
echo "  Set-Cookie → ${cookie:-（本次无新会话）}"
[[ -z "$cookie" || "$cookie" == *Secure* ]] || die "生产 Cookie 缺少 Secure 标志"

# ---- 5. 其他站点回归 -------------------------------------------------------
log "回归：共享 Caddy 上的其他站点"
for site in resumetime.icu aiby.asia; do
    sc="$(curl -skS -o /dev/null -w '%{http_code}' --max-time 10 --resolve "${site}:443:127.0.0.1" "https://${site}/" || true)"
    printf '  %-24s %s\n' "https://${site}/" "${sc:-无响应}"
done

log "验收通过"
printf '  正式入口 : %s\n' "$BASE"
printf '  证书     : Let\x27s Encrypt 受信任证书（自动续期）\n'
printf '  提示     : 现在可以把 deploy/observer-room.caddy 里的自签名 IP 兜底块删掉再重跑 install.sh。\n'
