# 观察室 · 单进程 Node 服务（前端 web/ 静态页 + 后端 API 由同一进程提供）
# Node 22 自带 node:sqlite（实验特性）；python3 仅用于 ZIP 中的 TXT 解析。
FROM public.ecr.aws/docker/library/node:22-bookworm-slim

ENV NODE_ENV=production \
    NODE_NO_WARNINGS=1 \
    PORT=3000 \
    HOST=0.0.0.0 \
    DATA_DIR=/data

WORKDIR /app

# ZIP 导入需要有界的 python3；无需任何 npm 依赖。
# 默认 Debian 源在国内机器上很慢/会挂，改用同一服务器上其他项目已在用的腾讯云镜像。
RUN set -eux; \
    if [ -f /etc/apt/sources.list.d/debian.sources ]; then \
        sed -i 's|http://deb.debian.org|http://mirrors.tencentyun.com|g; s|http://security.debian.org|http://mirrors.tencentyun.com|g' /etc/apt/sources.list.d/debian.sources; \
    else \
        sed -i 's|http://deb.debian.org|http://mirrors.tencentyun.com|g; s|http://security.debian.org|http://mirrors.tencentyun.com|g' /etc/apt/sources.list; \
    fi; \
    apt-get update; \
    apt-get install -y --no-install-recommends python3 ca-certificates; \
    rm -rf /var/lib/apt/lists/*

# 仅复制运行时需要的文件。密钥/数据/测试/iOS/文档都不进镜像。
COPY package.json ./
COPY server/ ./server/
COPY web/ ./web/

# DATA_DIR 持久化卷由 compose 挂载，运行期落库（AES-256-GCM 加密）。
# 以非 root 用户运行；卷由部署脚本预置好属主。
RUN mkdir -p /data && chown -R node:node /app /data
USER node

EXPOSE 3000

# 无依赖、无构建步骤；环境变量由 compose 的 env_file 注入，直接启动 HTTP 服务。
CMD ["node", "server/index.mjs"]
