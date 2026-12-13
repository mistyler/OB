# 观察室 · 部署说明

## 架构一句话

前端（`web/` 静态页）与后端（`server/index.mjs` 的 HTTP API）由**同一个 Node 进程**提供，没有独立的前端构建或前端服务器。部署就是把这个进程跑起来并给它一个 HTTPS 入口。

```
浏览器 ──HTTPS──> Caddy(443，共享) ──127.0.0.1:13003──> [Docker] observer-room :3000
                                                       └─ ./data/cases.sqlite (AES-256-GCM 加密)
```

`server/store.mjs` 把整局数据加密写入 SQLite，原文与上传文件只在内存解析。因此 `DATA_KEY` 一旦丢失或改变，已有数据永久无法解密。

## 当前服务器环境（2026-11-08 实测）

`150.158.39.166` 是**共享生产机**，不要把它当空机器：

- Ubuntu 22.04，`ubuntu` 用户有 passwordless sudo。
- **Caddy v2.11.4** 占用 80/443，托管 `aiby.asia`、`resumetime.icu`、`http://150.158.39.166`（inkdown 下载与跳转）。`/etc/caddy/Caddyfile` 是共享配置，**改之前必须备份并 `caddy validate`**。
- **Docker 29 + Compose 2.40** 可用；已有 `resume-time` 的 4 个容器在跑，占用 `127.0.0.1:13002`。
- 系统里**没有 node / npm / nginx**。所以选 Docker 部署，不动系统 Node，也不装 nginx 去抢 80/443。
- 云安全组看起来只放行 22/80/443，因此新增对外端口不可靠；复用 Caddy 的 443 按主机名分流是唯一稳妥的方式。
- 裸 IP 的 HTTPS 请求**不带 SNI**，Caddy 无法选择证书，会返回 `tlsv1 alert internal error`（该现象在本次部署前就存在，访问 `https://127.0.0.1` 即可复现）。因此 Caddyfile 顶部必须有全局块 `{ default_sni 150.158.39.166 }`，`install.sh` 会幂等添加；域名请求自带 SNI，已有站点不受影响。

据此：容器只监听 `127.0.0.1:13003`，由 Caddy 加一个精确站点块做 HTTPS 反代，外加一个全局 `default_sni`。**不覆盖、不重排任何已有站点。**

## 快速部署

```sh
# 本机（macOS，仓库根目录）：打包可部署文件
bash deploy/pack.sh                       # 生成 /tmp/observer-room.tgz

# 上传到服务器
scp /tmp/observer-room.tgz ubuntu@150.158.39.166:/tmp/

# 服务器：一键部署（幂等，可重复运行）
ssh ubuntu@150.158.39.166
sudo bash /tmp/install.sh /tmp/observer-room.tgz
```

`install.sh` 会：解包到 `/opt/observer-room`（保留已有 `.env` 与 `data/`）→ 首次生成 `DATA_KEY` → `docker compose up -d` → 等健康检查 → 备份 Caddyfile、幂等替换站点片段 → `caddy validate` 通过后 `systemctl reload caddy` → 端到端验证（含现有站点回归与证书状态）。Caddy 校验失败会自动回滚，现有站点不受影响。`PUBLIC_URL` 默认 `https://observer.resumetime.icu`，可用 `PUBLIC_URL=... sudo bash /tmp/install.sh ...` 覆盖。

> `install.sh` 在服务器上的 `/tmp/install.sh`，需要单独上传：`scp deploy/install.sh ubuntu@150.158.39.166:/tmp/install.sh`。`pack.sh` 默认把 `install.sh` 也打进包，所以也可以 `tar xzf` 后从包内取。

## 正式域名（当前配置）与过渡兜底

正式入口是 **https://observer.resumetime.icu**，Caddy 自动向 Let's Encrypt 申请并续期受信任证书，站点块里开了 HSTS；`.env` 的 `PUBLIC_URL` 就是这个地址。

选它而不是 `aiby.asia` 的原因（2026-11-08 实测）：`aiby.asia` 公网解析到 Cloudflare 的 IP（172.67.141.107 / 104.21.9.34，橙色云代理），且根路径已被 TF01 游戏站点占满（`/api/tf01/*`、`/downloads/*`、`/healthz` 和兜底响应），与观察室的根绝对路径冲突。而 `resumetime.icu` 是 **A 记录直连 150.158.39.166**、不带 CDN 代理，Caddy 已证明能给它自动签发/续期受信任证书（现有证书有效），给它加一个独立子域名最干净。

**上线前唯一需要你做的一步（我无 DNS 权限）**：在 `resumetime.icu` 的 DNS 管理处加一条

```
A    observer    150.158.39.166    TTL 600
```

生效前 `https://observer.resumetime.icu` 暂时不可用（DNS 未指向本机 / 证书待签发），这是「先切配置、后加 DNS」的正常中间态，其他站点不受影响。Caddy 会在后台持续重试 ACME，一旦 DNS 生效即自动签发证书，**无需重跑部署脚本**。

加完 A 记录后，直接在服务器上一键验收（会等 DNS、reload Caddy 触发立即重签、等证书落地，再跑严格 TLS 与完整回归）：

```sh
sudo bash /tmp/verify-domain.sh
# 脚本已随部署上传到服务器；仓库副本在 deploy/verify-domain.sh
```

这一步是必要的：Caddy 此前为未解析的域名失败过几次 ACME 验证，会进入退避重试，主动 reload 可以让它立刻重签，不必干等。脚本只做验证与 reload，不改代码、不碰容器与 `.env`。

手动验证也行：

```sh
curl -sS https://observer.resumetime.icu/api/config          # 应返回 {"mode":"live",...}
echo | openssl s_client -connect observer.resumetime.icu:443 -servername observer.resumetime.icu 2>/dev/null \
  | openssl x509 -noout -issuer -dates                         # 签发者应为 Let's Encrypt
```

`install.sh` 会打印当前证书状态与 DNS 解析结果；DNS 未就绪时不会整体失败。

过渡兜底：`deploy/observer-room.caddy` 里还保留 `https://150.158.39.166 { tls internal ... }` 自签名块，DNS 生效前仍可查看页面（浏览器需手动信任证书）。注意 `PUBLIC_URL` 已指向域名，因此**从 IP 入口发起的写入操作会被同源校验拒绝**——它只用于查看，正式使用请走域名。域名证书签发成功后，可把该兜底块整块删掉再重跑部署脚本。

`PUBLIC_URL` 必须与浏览器地址栏的**源**完全一致，否则 `server/index.mjs` 的同源校验会拒绝所有 POST，Secure Cookie 也不会回传。想改域名：同步改 `deploy/observer-room.caddy`、`deploy/env.production.example` 与 `install.sh` 的 `PUBLIC_URL` 默认值，再重跑 `install.sh`。

## 真实 AI（Live 模式）

当前接入 **OpenRouter**（OpenAI 兼容 `/chat/completions`）。线上 `.env` 已配置，密钥只存在服务器 `/opt/observer-room/.env`（权限 600），未进仓库、镜像、tarball 或日志：

```dotenv
AI_MODE=live
AI_BASE_URL=https://openrouter.ai/api/v1
AI_API_KEY=<服务器 .env，勿提交>
AI_MODEL=nvidia/nemotron-3.5-super-vl:free
AI_VISION_MODEL=nvidia/nemotron-3.5-super-vl:free
AI_PROVIDER_PRIVACY_CONFIRMED=true
```

- 服务在缺密钥时**仍能正常启动**、页面与 `/api/config` 可用，但「生成观察」会返回 503「尚未配置模型服务」。改完 `.env` 后 `cd /opt/observer-room && sudo docker compose up -d` 重启即可。
- `AI_PROVIDER_PRIVACY_CONFIRMED=true` 只有在**实际确认**供应商的数据留存、不用于训练条款后才可开启，否则真实调用一律 503。当前已按上线要求开启；如合规结论有变，改回 `false` 即可立即阻断全部真实调用。
- **不要用 `openrouter/free`**：它是随机路由，每次可能落到不同免费后端，约半数输出通不过本应用「选项必须原样引用聊天原话」的严格校验（表现为 502「请重试」）。实测 `nvidia/nemotron-3.5-super-vl:free` 文本生成与截图识别均稳定通过，且支持视觉，因此文本与视觉都固定它。
- **免费额度**：OpenRouter 免费模型每账号每天 50 次请求（响应头 `X-RateLimit-Limit/Remaining/Reset`，北京时间次日 08:00 重置）。耗尽后上游返回 429，应用表现为 503「模型服务暂不可用」，额度重置后自动恢复。正式内测建议充值（≥10 美元可解锁每天 1000 次）或换付费模型。
- 密钥只在后端读取；`.env` 权限 600，未打进镜像、未写进仓库、未进日志。
- 想临时切回演示模式：`AI_MODE=demo` 后重启容器。

## 运维速查

```sh
cd /opt/observer-room
sudo docker compose ps                 # 状态与健康检查
sudo docker compose logs -f --tail=100 # 日志（应用不记录请求正文）
sudo docker compose restart           # 改 .env 后重启
sudo docker compose down              # 停止（data/ 保留）
sudo docker compose up -d --build     # 更新代码后重建

# 备份：DATA_KEY 与数据库必须分开保存
sudo tar czf ~/observer-data.tgz -C /opt/observer-room data
sudo grep '^DATA_KEY=' /opt/observer-room/.env     # 单独、离线保存
```

数据目录 `data/` 在宿主机上，容器重建不会丢。数据库按 72 小时硬删除策略由应用自己清理（每分钟一次）。

## 安全与合规提醒（沿用 README）

- 生产必须 `NODE_ENV=production` + 外部 `DATA_KEY` + 准确 HTTPS `PUBLIC_URL`；关闭请求正文日志、数据库与磁盘快照备份；密钥不与数据库一起分发。
- 自签名兜底仅供联调；正式入口用受信任证书的域名。公开内测前还需：真实模型密钥与隐私协议、人工标注质量评测、真机分享入口与微信兼容、运营主体的隐私政策/ICP 备案/模型与算法资质。本工程不能替代这些外部手续。
- 来源 IP 限流在反代后依赖 `X-Real-IP` 传递（已在 Caddy 片段配置）。
- 当前按单进程部署；生成请求同步等待，B 状态每 4 秒轮询。切勿开多实例（加密 SQLite + 内存互斥锁假定单进程）。

## 不用 Docker 的备选

`deploy/observer-room.service` 提供 systemd 单元（需服务器自行安装 Node ≥ 22.13 与 python3）。把 `HOST=127.0.0.1`、`PORT=3000`、Caddy 反代目标改成 `127.0.0.1:3000` 即可，其余环境变量与 HTTPS 配置不变。
