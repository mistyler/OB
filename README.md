# 观察室

把聊天带进来，让七位观察员换个角度看看。给彼此一个台阶。

依据 `观察室-产品设计文档-v1.md` 实现的本地 MVP：**iOS 发起端 + 移动优先的 A/B Web 流程 + Node 后端**。默认演示模式可直接体验；真实 AI 通过环境变量接入。当前是可测试的工程，不是已上线、已完成资质审核的发行版。

## 启动

需要 Node.js ≥ 22.13；ZIP 解析另需 Python 3。没有运行时 npm 依赖，不必先安装包。

```sh
cp .env.example .env
npm start
```

浏览器访问 `http://localhost:3000`。默认演示模式使用规则模板，明确标识、不生成虚构投票。首页点“用示例体验一下”，确认处理约定后可走完发起流程。

测试双方时，在 A 生成邀请后，**用另一个浏览器或独立隐私窗口**打开邀请。A 不能回应自己的邀请；同一个普通浏览器的两个标签共享身份。B 主动点“讲讲下半集”才认领，微信链接预览不会提前绑定。双方各自接受后生成和解卡。

首次测试默认一天一局。反复开发可在 `.env` 设置 `CASE_DAILY_LIMIT=20`；请不要在公开测试中无限放开。

## 真实 AI

在 `.env` 填写：

```dotenv
AI_MODE=live
AI_BASE_URL=https://openrouter.ai/api/v1
AI_API_KEY=你的密钥
AI_MODEL=nvidia/nemotron-3.5-super-vl:free
AI_VISION_MODEL=nvidia/nemotron-3.5-super-vl:free
AI_PROVIDER_PRIVACY_CONFIRMED=true
```

`AI_PROVIDER_PRIVACY_CONFIRMED` 只有在实际确认供应商的数据留存、不训练条款后才开启。接口支持 OpenAI 兼容的 `/chat/completions` JSON 输出；截图需要视觉模型。密钥只在后端读取。网页一次最多 20 张截图，先压到 1280 宽，按文件修改时间排序；整次请求有 12 MB 上限。

模型不要用 `openrouter/free`：它是随机路由，不同免费后端稳定性差，约半数通不过「选项必须原样引用聊天原话」的严格校验，会让用户反复看到 502。当前固定 `nvidia/nemotron-3.5-super-vl:free`（免费、支持视觉），文本与截图识别均通过校验。OpenRouter 免费额度为每账号每天 50 次请求，正式内测建议充值或换付费模型。生产部署与模板见 `deploy/env.production.example` 与 `deploy/DEPLOYMENT.md`。

管线：解析 → 风险检查与基础脱敏 → 原话核对与出题 → 第一期 → B 核对与回应 → 第二期、后台计票与行动建议。模型输出有角色、禁用词、缺席方发言数、投票人数与引用校验。调用失败保留原阶段，允许重试；不会静默拿演示内容冒充真实 AI。每步 token 用量随局加密保存，不向前端暴露。

当前未连接真实供应商，所以**没有真实模型质量、成本或偏袒评测的实测结论**。单元测试中的 live 模式检查使用模拟供应商响应。

## iOS

打开 `ios/ObserverRoom.xcodeproj`，选择 `ObserverRoom` scheme：

1. 在主 App 和 `ShareExtension` 的 Signing 中选择自己的开发团队。
2. 将 Bundle Identifier 改为自己名下的值，并为两个 target 配置同一个 App Group。若修改 group 名称，同时修改两个 entitlement 和 Swift 中的 `group.com.observerroom.shared`。
3. 运行后点顶部齿轮，设置后端地址。真机请用能访问的 HTTPS 地址或同一局域网下的开发机地址；`localhost` 只指手机自身。局域网开发需将 `.env` 的 `HOST` 设为 `0.0.0.0`，`PUBLIC_URL` 也改成手机能访问的地址。生产必须使用 HTTPS。
4. 在照片入口最多选 20 张截图，Vision 在设备本地识别。当前依选择顺序读取，按文字位置估计左右发言人，**必须检查还原结果**；可在网页里交换 A/B。
5. 也可从系统分享表单选择“带到观察室”。支持多附件文字、图片、TXT、ZIP。扩展保存到受文件保护、排除备份的 App Group 收件箱，然后手动回到主 App 完成导入；不使用私有 API 强制拉起主 App。

收件箱原件在传到主 App 网页输入后删除；未导入的过期文件在下次启动/分享时清理。iOS 无法在 App 不运行时保证某一时刻执行文件删除，未导入附件请及时处理。Web 后端的 72 小时删除独立执行。

使用系统分享面板，可复制链接或交给已安装的分享应用。**没有冒充微信 OpenSDK 已完成接入**：微信 SDK、AppID、Universal Links、移动端聊天转发 H1 实测、APNs 都需要对应开发者配置和真机验证。

设备 SDK 无签名编译：

```sh
xcodebuild -project ios/ObserverRoom.xcodeproj \
  -scheme ObserverRoom -sdk iphoneos -configuration Debug \
  -derivedDataPath .output/DerivedData CODE_SIGNING_ALLOWED=NO build
```

## 工程结构

```text
server/domain.mjs       解析、基础脱敏、风险规则、问题、状态数据与后台计票
server/model.mjs        AI 抽取 / 出题 / 观察团 / 视觉识别与输出校验
server/store.mjs        AES-256-GCM 加密 SQLite、限流计数、到期硬删除
server/index.mjs        HTTP 服务、角色授权、邀请绑定、双人状态流程
server/zip-reader.py    有界 ZIP 读取，只读 TXT、不解压路径
web/                    响应式界面、隐私说明、金句卡与和解卡 PNG
ios/ObserverRoom/       SwiftUI、WKWebView、PhotosPicker、Vision 与原生分享
ios/ShareExtension/     系统分享扩展
tests/                  领域、双人 API、模型协议与可选浏览器测试
```

## 已实现的主要流程

- 文字 / UTF-8 或 GB18030 TXT / ZIP 导入、截图视觉接口、iOS 本地 OCR；对话还原与左右交换。
- 首次明确同意、成年确认、吐槽间、每题自定义出口、情绪强度。
- 七位观察员、逐条播放 / 跳过播放、至少两位替 B 发言、高强度关闭大橘。
- 私密邀请、A 答案可选公开、B 无需安装、主动认领绑定、认 / 不认 / 补充、对称问题。
- 第二期修正视角、共识 / 争议分开、仅基于共识计票、双方独立行动、双方接受才和解。
- 无原话的最终事实索引、允许的金句 PNG、双方和解 PNG、1–5 分反馈。
- 安全 Cookie、同源检查、服务端状态校验、基础限流、并发生成保护、重进页面恢复、回应轮询。
- 任一方删除整局、到期访问拒绝、每分钟清理、加密落库、无原始上传文件落盘。

默认演示观察团不会编造比例；真实模式中六名非主持角色各一票，后端计算比例。零共识时弃权，不凭空给出 50:50。分享金句遇到原话、私密回答片段或引号时拒绝导出该条，可选择通用金句。

## 数据与部署约定

开发环境自动生成 `.data/dev.key`，仅供本地使用。生产必须提供外部 `DATA_KEY`（64 位十六进制），设置 `NODE_ENV=production` 与准确的 HTTPS `PUBLIC_URL`，配置反向代理和进程守护。请关闭请求正文日志、数据库与磁盘快照备份。保存 `.data` 到持久卷，密钥不得与数据库打包分发。生产 Cookie 使用 Secure。

原文及上传文件只在内存解析；落库的是基础脱敏后的内容，SQLite payload 用 AES-256-GCM 加密。自动脱敏和风险识别不是完备的内容安全服务，已在首次同意和隐私页明确提示；仍需用户检查，真实公开运营前应接入供应商的安全与实体识别能力。

PRD 有“B 邀请 72 小时”与“整局 72 小时硬删除”的冲突。本实现选择更短的隐私边界：**从创建整局算 72 小时，不因邀请刷新有效期**。到期整局删除，链接显示过期；不会为了单方结局继续保留聊天。B 主动不参与会在到期前生成明确标识的单方收尾，不允许双方和解。没有把超时不回应当作默认认可。

当前按单进程部署；生成请求同步等待，有超时、互斥和失败重试，B 状态每 4 秒轮询。大流量持久任务队列、SSE、登录后的 3 局配额、APNs、漏斗埋点和 CDN 分发没有在本版本伪装实现。照片原始图不持久化。来源 IP 限流在直连开发服务下有效，正式反向代理需配置可信客户端 IP 传递策略。

## 验证

```sh
npm run check
npm test
```

17 项自动测试覆盖源引用、基础脱敏、风险退出、问题出口、公平约束、强情绪收敛、后台比例计算、双人完整 API、认领/角色/状态越权、隐藏答案、争议归类、双方接受、删除、到期清理、加密落盘、拒绝参与和模型输出契约。

可选浏览器集成测试（需要 Playwright 与 Chromium）：

```sh
npm install --no-save playwright
npx playwright install chromium
npm run test:ui
```

该测试通过浏览器路由直连真实 HTTP handler，不需要监听端口。当前受限终端禁止 Chromium 的 macOS 进程注册，因此 CLI 浏览器测试在本环境未跑完；另已通过可用浏览器环境配合真实 API 录制响应，实际点选走完 A → B → 和解 → PNG 下载，检查 390px 移动与 1440px 桌面布局。**这不等同于真实联网或模型端到端测试**。

iOS 已在 iPhoneOS SDK 上无签名编译，尚未真机安装。系统不提供可用模拟器运行服务。H1、TestFlight、推送和微信内置浏览器需在真机上验收。

## 公开内测前仍需完成

- 真实模型密钥、隐私协议、人工标注的 50 条质量评测、身份交换偏袒评测。
- 真机分享入口 H1、截图识别准确率和微信 Web 兼容性；iOS 团队签名、微信能力与 APNs 配置。
- 服务公网 HTTPS、正式运维、必要的安全供应商接入、容量测试与独立持久任务队列。
- 运营主体的隐私政策、ICP备案、模型/算法资质、App Store 审核资料；本工程不能替代这些外部手续。
