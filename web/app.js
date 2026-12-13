const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

if (window.webkit?.messageHandlers?.observerNative) {
  document.documentElement.classList.add('ios-native');
}

const icons = {
  back: 'M19 12H5M11 18l-6-6 6-6',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  plus: 'M12 5v14M5 12h14',
  text: 'M4 6h16M4 12h16M4 18h10',
  image: 'M3 4h18v16H3zM3 15l5-5 4 4 3-3 6 5M15.5 8.5h.01',
  file: 'M14 2H6v20h12V8zM14 2v6h6M9 13h6M9 17h4',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  chat: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  check: 'M20 6 9 17l-5-5',
  close: 'M18 6 6 18M6 6l12 12',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  clock: 'M12 6v6l4 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z',
  spark: 'm12 3 2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z',
  download: 'M12 3v12m-4-4 4 4 4-4M4 17v3h16v-3',
  trash: 'M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z',
  mic: 'M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3zM19 10v2a7 7 0 0 1-14 0v-2M12 19v3',
  swap: 'M7 16V4m0 0L3 8m4-4 4 4M17 8v12m0 0 4-4m-4 4-4-4',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01'
};
const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name] || icons.chat}"/></svg>`;

const cast = [
  { name: '主持人', sub: '控场主持', tag: '程序正义', bg: '#e6dfc9', shirt: '#6f7860', hair: '#4c493b', style: 0, desc: '盯紧严肃时间线，控场不偏袒。只听到单方时，先把投票箱锁上。' },
  { name: '老陈', sub: '15年过来人', tag: '人间清醒', bg: '#e4e7d6', shirt: '#7d8a6c', hair: '#535647', style: 1, desc: '结婚十五年实战派，专看具体卡在哪一步、谁先递个顺手的梯子。' },
  { name: '小满', sub: '共情嘴替', tag: '情绪接住', bg: '#f4dfd0', shirt: '#b87f66', hair: '#735443', style: 2, desc: '永远先听见你的委屈，帮把嘴硬底下的真实期待翻译出来。' },
  { name: '刀姐', sub: '毒舌逻辑控', tag: '一针见血', bg: '#e1e5d3', shirt: '#85906e', hair: '#494e3f', style: 3, desc: '专戳“翻旧账、说反话、抓错重点”的逻辑漏洞，嘴狠心善不伤人。' },
  { name: '阿律', sub: '缺席辩护人', tag: '对称发声', bg: '#dce4df', shirt: '#5e7d73', hair: '#445850', style: 4, desc: '上半集强制替没到场的 B 举牌留白；下半集反过来保护 A 的情绪账。' },
  { name: '黛玉', sub: '潜台词显微镜', tag: '细节捕手', bg: '#efe0dc', shirt: '#a98583', hair: '#695650', style: 5, desc: '细品标点、停顿与“随便你”背后的欲言又止，不乱扣大帽子。' },
  { name: '大橘', sub: '吃瓜降温猫', tag: '气氛担当', bg: '#f5e8c4', shirt: '#c69d59', hair: '#b8803f', style: 6, desc: '幽默拆穿双向嘴硬，给紧绷空气松绑；遇到高火气局自动安静陪坐。' }
];

function avatar(name, cls = '') {
  const p = cast.find(c => c.name === name) || cast[0];
  const n = p.style;
  return `<svg class="avatar ${cls}" viewBox="0 0 80 80" role="img" aria-label="${p.name}"><circle cx="40" cy="40" r="40" fill="${p.bg}"/><path d="M12 80c1-17 10-26 28-26s27 9 28 26" fill="${p.shirt}"/>${
    n === 6
      ? `<path d="m21 31 1-17 14 10m10 0 14-10-1 20" fill="${p.hair}"/><ellipse cx="40" cy="43" rx="24" ry="22" fill="#cf9c58"/><path d="M36 24v12m8-12v12" stroke="#9e6e38" stroke-width="3"/><path d="m36 48 4 3 4-3" fill="#9f6d44"/><path d="M18 49h12m20 0h12" stroke="#956c43"/>`
      : `<path d="M19 43C16 20 24 12 40 12s25 13 21 34" fill="${p.hair}"/><ellipse cx="40" cy="39" rx="19" ry="23" fill="#e9c3a0"/><path d="M20 32c1-16 13-22 25-19 12 2 17 10 17 21-12-1-19-10-20-15-3 9-10 12-22 13" fill="${p.hair}"/>${
          n === 2 || n === 5 ? `<path d="M18 30v29l9-7-4-22m36 0v30l-9-9 4-22" fill="${p.hair}"/>` : ''
        }<path d="M34 51q6 5 12 0" fill="none" stroke="#ab7e61" stroke-width="1.8" stroke-linecap="round"/>`
  }<circle cx="32" cy="40" r="1.8" fill="#535342"/><circle cx="48" cy="40" r="1.8" fill="#535342"/>${
    [0, 1, 4].includes(n)
      ? `<g fill="none" stroke="${p.hair}" stroke-width="1.6"><rect x="24" y="34" width="13" height="11" rx="4"/><rect x="43" y="34" width="13" height="11" rx="4"/><path d="M37 38h6"/></g>`
      : ''
  }${n === 3 ? '<path d="m27 33 10 2m7 0 10-2" stroke="#555a4a" stroke-width="2"/>' : ''}</svg>`;
}

const sample = `我：今晚不是说好一起吃饭吗？
TA：临时有点事，晚一点。
我：那你提前告诉我一声呀，我一直在等。
TA：我刚刚才知道。
我：你每次都这样。
TA：我不是故意的。
我：算了，随便你。
TA：我晚点再和你说。`;

const statusLabels = {
  venting: '待开播',
  sorting_A: '待开播',
  ep1_live: '上半集已播',
  sent: '等 TA 下半集',
  sorting_B: 'TA 正在回应',
  ep2_live: '下半集已翻转',
  finale: '大结局已出',
  settled: '已和解'
};

const intensityLabels = ['很平静', '有点闷', '有火气', '很上头', '快炸了'];

const state = {
  config: null,
  cases: [],
  c: null,
  path: '',
  busy: '',
  error: '',
  tab: 'text',
  text: '',
  messages: [],
  agreed: true,
  joinAgreed: true,
  vent: '',
  answers: {},
  custom: {},
  intensity: 3,
  acks: {},
  notes: {},
  modal: null,
  invite: null,
  invitation: null,
  showCount: 0,
  showKey: '',
  sideTab: 'timeline',
  finaleView: 'finale',
  showRefB: false,
  myNick: '',
  score: 0,
  quote: null,
  pendingZip: null
};

let renderTimer, polling, toastTimer;

function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

async function api(url, method = 'GET', body) {
  const r = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await r.json();
  if (!r.ok) {
    const error = new Error(data.error || '请求失败');
    error.code = data.code;
    throw error;
  }
  return data;
}

function navigate(path) {
  history.pushState({}, '', path);
  load();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

async function run(label, fn) {
  if (state.busy) return false;
  state.busy = label;
  state.error = '';
  render();
  try {
    await fn();
    return true;
  } catch (e) {
    if (e.code === 'risk') {
      state.modal = null;
      history.pushState({}, '', '/care');
      state.path = '/care';
    } else {
      state.error = e.message;
    }
    return false;
  } finally {
    state.busy = '';
    render();
  }
}

function initDefaultsForCase(c) {
  if (!c) return;
  state.intensity = c.intensity || 3;
  state.vent = c.vent || '';
  state.score = c.feedback?.[c.role] || 0;
  state.myNick = c.nicknames?.[c.role] && !/^嘉宾 [AB]$/.test(c.nicknames[c.role]) ? c.nicknames[c.role] : '';
  const qs = c.role === 'A' ? c.analysis?.questions || [] : (c.analysis?.questions || []).filter(q => ['hurt', 'expect', 'wish'].includes(q.id));
  const saved = (c.role === 'A' ? c.answers_A : c.answers_B) || {};
  state.answers = { ...saved };
  // Pre-select first sensible option if unanswered so user can complete in minimal taps
  for (const q of qs) {
    if (!state.answers[q.id] && q.options?.length > 1) {
      state.answers[q.id] = q.options[0];
    }
  }
}

async function load() {
  clearInterval(polling);
  clearTimeout(renderTimer);
  state.path = location.pathname;
  state.error = '';
  state.c = null;
  state.invitation = null;
  state.modal = null;
  state.showKey = '';
  state.showCount = 0;
  state.finaleView = 'finale';
  render();

  try {
    state.config ||= await api('/api/config');
    if (state.path.startsWith('/resume/')) {
      const token = state.path.split('/')[2];
      const claimed = await api('/api/resumptions/' + token + '/claim' + location.search, 'POST', {});
      toast('已找回发起人身份');
      navigate('/cases/' + claimed.id);
      return;
    }
    if (state.path.startsWith('/cases/')) {
      state.c = await api('/api/cases/' + state.path.split('/')[2]);
      initDefaultsForCase(state.c);
      startPolling();
    } else if (state.path.startsWith('/join/')) {
      state.invitation = await api('/api/invitations/' + state.path.split('/')[2] + location.search);
      if (state.invitation.joined) {
        navigate('/cases/' + state.invitation.id);
        return;
      }
    } else {
      state.cases = (await api('/api/cases')).cases;
    }
  } catch (e) {
    state.error = e.message;
  }
  render();
}

function startPolling() {
  if (!state.c) return;
  const id = state.c.id;
  polling = setInterval(async () => {
    if (document.hidden || state.busy || state.modal) return;
    try {
      const next = await api('/api/cases/' + id);
      const prevSig = JSON.stringify({ s: state.c.state, t: state.c.settle, b: state.c.facts_ack_B });
      const nextSig = JSON.stringify({ s: next.state, t: next.settle, b: next.facts_ack_B });
      if (prevSig !== nextSig) {
        const wasWaiting = ['sent', 'sorting_B'].includes(state.c.state) && ['ep2_live', 'finale', 'settled'].includes(next.state);
        state.c = next;
        if (wasWaiting) {
          toast('下半集已更新！观察团开启了第二轮交锋');
          document.title = '🔔 下半集已更新 · 观察室';
        }
        render();
      }
    } catch (e) {
      clearInterval(polling);
      state.c = null;
      state.error = e.message;
      render();
    }
  }, 4000);
}

function formatDate(t, withTime = false) {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'short',
    day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {})
  }).format(new Date(t));
}

function topbar() {
  const isHome = state.path === '/' || state.path === '';
  const isJoin = state.path.startsWith('/join/');
  if (isJoin) {
    return `<header class="topbar"><div class="topbar-inner"><span class="brand-link"><img src="/icon.svg" alt=""><span>观察室</span></span><span class="pill teal">下半集嘉宾通道 · 免安装</span></div></header>`;
  }
  return `<header class="topbar"><div class="topbar-inner">
    <div class="row">
      ${
        isHome
          ? `<a href="/" class="brand-link"><img src="/icon.svg" alt=""><span>观察室</span></a><span class="pill coral"><span class="dot"></span>7位观察员在线</span>`
          : `<a href="/" class="back-link">${icon('back')}<span>首页</span></a>${
              state.c ? `<span class="pill">${esc(statusLabels[state.c.state] || '进行中')}</span>` : ''
            }`
      }
    </div>
    <div class="nav-actions">
      <button class="nav-pill" data-action="open-cast">${icon('users')}<span>观察团</span></button>
      ${
        state.cases.length && isHome
          ? `<a href="/history" class="nav-pill">${icon('chat')}<span>记录</span><span class="count">${state.cases.length}</span></a>`
          : !isHome
            ? `<a href="/history" class="nav-pill">${icon('chat')}<span>记录</span></a>`
            : ''
      }
    </div>
  </div></header>`;
}

function footer() {
  return `<footer class="footer-slim">
    <span>72 小时到期硬删除 · 任一方可随时销毁整局</span>
    <span>·</span>
    <span>${state.config?.mode === 'demo' ? '当前：本地规则引擎（观察团由 AI/规则生成）' : '观察团由 AI 生成'}</span>
    <span>·</span>
    <a href="/privacy" class="link-btn muted-link">隐私约定</a>
  </footer>`;
}

function errorBox() {
  return state.error ? `<div class="error-banner" role="alert">${esc(state.error)}</div>` : '';
}

function bubbles(messages, { editable = false, highlight = false } = {}) {
  const hotSet = new Set((state.c?.analysis?.hot_lines || []).map(h => h.text));
  return `<div class="bubble-list">${messages
    .map(
      (m, idx) => `<div class="bubble-item ${m.who === 'A' ? 'self' : ''} ${highlight && hotSet.has(m.text) ? 'hot' : ''}">
        <div class="bubble-meta">
          ${
            editable
              ? `<button class="speaker-toggle" data-action="flip-msg" data-index="${idx}" title="点击切换发言人">${m.who === 'A' ? '我 (A)' : 'TA (B)'} ⇄</button>`
              : `<span>${m.who === 'A' ? '嘉宾 A' : '嘉宾 B'}${m.ts ? ' · ' + esc(m.ts) : ''}</span>`
          }
          ${editable && messages.length > 2 ? `<button class="bubble-del" data-action="del-msg" data-index="${idx}" aria-label="删除此条" title="删除此条">×</button>` : ''}
        </div>
        <div class="bubble">${esc(m.text)}</div>
      </div>`
    )
    .join('')}</div>`;
}

function timelineCard(timeline = [], compact = false) {
  if (!timeline.length) return '<p class="muted small">暂无时间线节点</p>';
  return `<div class="timeline-list">${timeline
    .map(
      node => `<div class="tl-node ${node.hot ? 'hot' : ''}">
        <div class="tl-head">
          <div class="row">
            <span class="tl-tag">${node.hot ? '⚡ ' : ''}${esc(node.tag || '节点')}</span>
            <span class="xs muted">${esc(node.ts || `步骤 ${node.step}`)}</span>
          </div>
          <span class="xs muted">${node.who === 'A' ? '嘉宾 A' : node.who === 'B' ? '嘉宾 B' : '双方'}</span>
        </div>
        <div class="tl-event">${esc(node.event)}</div>
        ${
          !compact && node.ack
            ? `<div class="tl-ack ${node.ack === 'yes' ? 'yes' : 'disputed'}">
                <strong>${node.ack === 'yes' ? '✓ 双方确认' : node.ack === 'but' ? '⚑ B 补充背景' : '❓ 存在分歧'}</strong>
                ${node.bNote ? `<span>“${esc(node.bNote)}”</span>` : ''}
              </div>`
            : ''
        }
      </div>`
    )
    .join('')}</div>`;
}

function importComposer(standalone = false) {
  const hasParsed = state.messages.length > 0;
  const hasAuto = state.messages.some(m => m.autoAssigned);
  return `<section class="card">
    ${
      hasParsed
        ? `<div class="row between wrap mb-sm">
            <div>
              <strong>已还原 ${state.messages.length} 条对话</strong>
              <span class="xs muted"> · 右侧绿色气泡代表“我 (A)”</span>
            </div>
            <div class="row">
              <button class="btn secondary sm" data-action="swap">${icon('swap')}整体互换双方</button>
              <button class="btn ghost sm" data-action="reimport">重选内容</button>
            </div>
          </div>
          ${hasAuto ? `<div class="info-tip mb-sm">已将无冒号文本按行交替分句。若某句归属不对，直接点气泡上的 <strong>「我/TA ⇄」</strong> 即可单条切换。</div>` : ''}
          ${bubbles(state.messages, { editable: true })}
          <div class="consent-row">
            <label class="check-compact">
              <input id="agree-check" type="checkbox" ${state.agreed ? 'checked' : ''}>
              <span>已满 18 岁，确认有权提交并同意 <a href="/privacy" class="coral">《72h 隐私约定》</a></span>
            </label>
            <button class="btn" data-action="create">进入观察室 ${icon('arrow')}</button>
          </div>`
        : `<div class="seg-bar">
            <div class="seg-tabs" role="tablist">
              ${[
                ['text', 'text', '粘贴文字'],
                ['file', 'file', 'TXT / ZIP'],
                ['images', 'image', '聊天截图']
              ]
                .map(
                  ([id, ic, label]) =>
                    `<button role="tab" aria-selected="${state.tab === id}" class="seg-tab ${state.tab === id ? 'active' : ''}" data-action="tab" data-value="${id}">${icon(ic)}${label}</button>`
                )
                .join('')}
            </div>
            <button class="link-btn" data-action="quick-sample">${icon('spark')}用吵架示例一键体验</button>
          </div>
          ${
            state.tab === 'text'
              ? `<textarea id="chat-input" aria-label="聊天内容" placeholder="直接粘贴聊天记录即可（支持“我：内容”、微信导出格式，或直接分行粘贴两人的对话）：&#10;&#10;我：今晚不是说好一起吃饭吗？&#10;TA：临时有点事，晚一点。&#10;我：那你提前告诉我一声呀，我一直在等。" maxlength="50000">${esc(state.text)}</textarea>`
              : `<label class="dropzone" tabindex="0" role="button" data-action="choose-file">
                  ${icon(state.tab === 'file' ? 'file' : 'image')}
                  <h3>${state.pendingZip ? '已收到 iOS 分享的聊天压缩包' : state.tab === 'file' ? '点击上传 TXT 或微信导出的 ZIP' : '点击选择聊天截图（最多 20 张）'}</h3>
                  <p>${
                    state.tab === 'file'
                      ? '支持 UTF-8 / GB18030 编码，最大 8 MB'
                      : state.config?.vision
                        ? '按截图时间顺序自动识别左右气泡'
                        : '网页端截图需配置视觉模型；iOS App 支持免费本地识别'
                  }</p>
                  <input type="file" id="upload" class="hidden" accept="${state.tab === 'file' ? '.txt,.zip' : 'image/png,image/jpeg,image/webp'}" ${state.tab === 'images' ? 'multiple' : ''}>
                </label>`
          }
          <div class="consent-row">
            <label class="check-compact">
              <input id="agree-check" type="checkbox" ${state.agreed ? 'checked' : ''}>
              <span>已满 18 岁，确认有权提交并同意 <a href="/privacy" class="coral">《72h 隐私约定》</a></span>
            </label>
            <button class="btn" data-action="parse">${state.pendingZip ? '还原分享的聊天' : '还原对话气泡'} ${icon('arrow')}</button>
          </div>`
    }
  </section>`;
}

function homePage() {
  return `<div class="stack-lg">
    <section class="hero-compact">
      <span class="pill coral">${icon('spark')}恋综观察室 · 严肃时间线 × 七种嘴替视角</span>
      <h1>把聊天丢进来，<br>让 7 位观察员<span class="em">替你们捋出个台阶。</span></h1>
      <p>先拉出客观事件时间线作基准，再听观察团各执一词——不判输赢，只给下一步。</p>
    </section>
    ${errorBox()}
    ${importComposer(false)}
    <section>
      <div class="row between mb-sm">
        <strong class="small secondary-text">常驻观察团（点头像看人设）</strong>
        <span class="xs muted">上半集强制至少 2 人替未到场的 TA 留白</span>
      </div>
      <div class="cast-strip">
        ${cast
          .map(
            p => `<button class="cast-chip" data-action="open-cast" data-who="${esc(p.name)}">
              ${avatar(p.name, 'sm')}
              <strong>${esc(p.name)}</strong>
              <span>${esc(p.sub)}</span>
            </button>`
          )
          .join('')}
      </div>
    </section>
    ${
      state.cases.length
        ? `<section class="stack">
            <div class="row between">
              <strong class="small secondary-text">最近进行中的观察（${state.cases.length}）</strong>
              <a href="/history" class="link-btn">查看全部</a>
            </div>
            ${state.cases
              .slice(0, 3)
              .map(
                c => `<a class="session-item" href="/cases/${c.id}">
                  <div>
                    <h3>${esc(c.title)}</h3>
                    <p>${formatDate(c.created, true)} · ${c.messageCount} 条对话</p>
                  </div>
                  <span class="pill ${c.state === 'settled' ? 'teal' : 'coral'}">${esc(statusLabels[c.state] || '进行中')} →</span>
                </a>`
              )
              .join('')}
          </section>`
        : ''
    }
  </div>`;
}

function setupAPage() {
  const c = state.c;
  const qs = c.analysis?.questions || [];
  const tl = c.analysis?.timeline || [];
  return `<div class="stack-lg">
    <div class="page-header">
      <div class="row between wrap">
        <span class="pill coral">开播前打板 · 约 15 秒</span>
        <button class="link-btn" data-action="fast-start">跳过补充，直接开播 →</button>
      </div>
      <h1>上麦前，帮观察团校准一下焦点</h1>
      <p>你的吐槽和点选会直接交给观察团回应；时间线已自动梳理完成。</p>
    </div>
    ${errorBox()}

    <details class="card">
      <summary class="row between" style="cursor:pointer;list-style:none">
        <span class="row"><strong>📋 编导已梳理 ${tl.length} 个客观时间线节点</strong><span class="pill teal">AI 回答参考基准</span></span>
        <span class="xs muted">展开预览 ▾</span>
      </summary>
      <div class="mt-sm">${timelineCard(tl, true)}</div>
    </details>

    <section class="card stack">
      <div>
        <div class="row between mb-sm">
          <strong>1. 一句话吐槽：哪儿最让你上头？（选填）</strong>
          ${
            'SpeechRecognition' in window || 'webkitSpeechRecognition' in window
              ? `<button class="btn secondary sm" data-action="voice">${icon('mic')}语音说</button>`
              : ''
          }
        </div>
        <input type="text" id="vent-input" maxlength="2000" placeholder="比如：等了一晚上连句准话都没有，还嫌我催……" value="${esc(state.vent)}">
        <div class="chip-row mt-sm">
          ${['就是那句气话', '半天不回消息', '态度太敷衍', '又翻旧账', '根本没get到我的点']
            .map(t => `<button class="chip ${state.vent.includes(t) ? 'active' : ''}" data-action="vent-chip" data-value="${t}">+ ${t}</button>`)
            .join('')}
        </div>
      </div>

      <div class="q-block">
        <strong>2. 现在的火气值</strong>
        <p class="q-hint">选 4–5 档时，吃瓜大橘自动闭麦，刀姐收起毒舌。</p>
        <div class="intensity-bar">
          ${[1, 2, 3, 4, 5]
            .map(
              n => `<button class="intensity-btn ${state.intensity === n ? 'selected' : ''}" data-action="set-intensity" data-value="${n}">
                <strong>${n}</strong>${intensityLabels[n - 1]}
              </button>`
            )
            .join('')}
        </div>
      </div>

      ${qs
        .map(
          (q, qi) => `<div class="q-block">
            <h3>${qi + 3}. ${esc(q.text)}</h3>
            <p class="q-hint">${esc(q.hint)}</p>
            <div class="q-options">
              ${q.options
                .map((o, oi) => {
                  const isCustomOpt = oi === q.options.length - 1;
                  const selected = isCustomOpt ? Boolean(state.custom[q.id]) : state.answers[q.id] === o && !state.custom[q.id];
                  return `<button class="option-row ${selected ? 'selected' : ''}" data-action="pick-a" data-id="${q.id}" data-index="${oi}">
                    <span class="radio"></span><span>${esc(o)}</span>
                  </button>`;
                })
                .join('')}
            </div>
            ${
              state.custom[q.id]
                ? `<input class="mt-sm custom-q-input" data-id="${q.id}" type="text" maxlength="1000" placeholder="写下你的真实想法…" value="${esc(
                    state.answers[q.id] === q.options.at(-1) ? '' : state.answers[q.id] || ''
                  )}">`
                : ''
            }
          </div>`
        )
        .join('')}

      <div class="row between mt">
        <button class="btn ghost" data-action="delete">${icon('trash')}放弃本局</button>
        <button class="btn" data-action="start-ep1">🎬 开播上半集 · 让观察团开麦 ${icon('arrow')}</button>
      </div>
    </section>
  </div>`;
}

function commentCard(line, index, phase) {
  const persona = cast.find(x => x.name === line.who);
  const stanceText = line.stance === 'A' ? '站 A' : line.stance === 'B' ? '站 B' : line.who === '主持人' ? '控场主持' : '看事实';
  return `<div class="comment-card ${line.flip ? 'is-flip' : ''}">
    ${avatar(line.who, 'sm')}
    <div class="comment-main">
      <div class="comment-header">
        <strong>${esc(line.who)}</strong>
        ${persona ? `<span class="role-sub">· ${esc(persona.sub)}</span>` : ''}
        <span class="stance-badge ${line.stance}">${stanceText}</span>
        ${line.flip ? '<span class="flip-badge">🔄 听完下半集当场改口</span>' : ''}
      </div>
      <div class="comment-text">${esc(line.text)}</div>
      <div class="comment-foot">
        <button class="quote-btn" data-action="quote" data-phase="${phase}" data-index="${index}">生成金句卡 ↗</button>
      </div>
    </div>
  </div>`;
}

function studioBody(phase = 1, embedded = false) {
  const c = state.c;
  const ep = phase === 1 ? c.ep1 : c.ep2;
  const tl = phase === 2 && c.finale?.timeline ? c.finale.timeline : c.analysis?.timeline || [];
  const key = c.id + ':' + phase;

  if (embedded) {
    state.showCount = ep.lines.length;
  } else {
    if (state.showKey !== key) {
      state.showKey = key;
      state.showCount = 1;
    }
    clearTimeout(renderTimer);
    if (state.showCount < ep.lines.length) {
      const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 20 : 950;
      renderTimer = setTimeout(() => {
        state.showCount++;
        render();
      }, delay);
    }
  }
  const n = embedded ? ep.lines.length : state.showCount;

  return `<div class="studio-layout">
    <aside class="card studio-side">
      <div class="seg-bar">
        <div class="seg-tabs">
          <button class="seg-tab ${state.sideTab === 'timeline' ? 'active' : ''}" data-action="side-tab" data-value="timeline">📋 严肃时间线</button>
          <button class="seg-tab ${state.sideTab === 'chat' ? 'active' : ''}" data-action="side-tab" data-value="chat">💬 原对话 (${c.messages.length})</button>
        </div>
      </div>
      ${
        state.sideTab === 'timeline'
          ? `${timelineCard(tl)}
             <p class="xs muted mt-sm">注：时间线仅提取客观对话顺序与双方核对状态，作为 AI 观察团发言的事实锚点。</p>`
          : bubbles(c.messages, { highlight: true })
      }
    </aside>

    <section class="card">
      <div class="row between mb">
        <div class="row">
          <span class="pill coral"><span class="dot"></span>${phase === 1 ? '上半集 · 单方视角' : '下半集 · 双方对线'}</span>
          <span class="xs muted">${n} / ${ep.lines.length} 条发言</span>
        </div>
        ${n < ep.lines.length ? `<button class="btn secondary sm" data-action="show-all">⏩ 立即看完整期</button>` : ''}
      </div>

      ${
        phase === 2 && ep.flip
          ? `<div class="info-tip mb">🎬 <strong>下半集名场面</strong>：听完 B 的核对与补充后，观察员 <strong>${esc(ep.flip.who)}</strong> 修正了上半集的判断。</div>`
          : ''
      }

      <div class="comment-stream">
        ${ep.lines.slice(0, n).map((l, i) => commentCard(l, i, phase)).join('')}
      </div>

      ${
        !embedded && n >= ep.lines.length
          ? phase === 1
            ? `<div class="sealed-box">
                <strong>🔒 观察团初评票数已封存</strong>
                <p class="xs muted mt-sm">阿律等观察员已替未到场的 B 留白。邀请 TA 免安装勾选下半集，即可触发观察团翻转与大结局。</p>
                <div class="row between wrap mt" style="justify-content:center">
                  <button class="btn full" data-action="open-invite">💌 邀请 TA 讲下半集（免安装） ${icon('arrow')}</button>
                </div>
              </div>`
            : `<div class="sealed-box">
                <strong>✅ 双方共同确认 ${c.finale.facts.agreed.length} 处 · 保留分歧 ${c.finale.facts.disputed.length} 处</strong>
                <p class="xs muted mt-sm">观察团已完成最终计票，并为你们定制了今天就能做的台阶卡。</p>
                <button class="btn full mt-sm" data-action="go-finale">🎯 揭晓投票与大结局台阶卡 ${icon('arrow')}</button>
              </div>`
          : ''
      }
    </section>
  </div>`;
}

function studioPage(phase = 1) {
  return `<div class="stack-lg">
    <div class="page-header">
      <h1>${phase === 1 ? '观察室 · 上半集开麦' : '观察室 · 下半集视角翻转'}</h1>
      <p>${phase === 1 ? '左侧为严肃时间线基准，右侧为观察团初评交锋。' : 'B 的核对已并入时间线，观察团开启第二轮碰撞。'}</p>
    </div>
    ${errorBox()}
    ${studioBody(phase, false)}
  </div>`;
}

function waitingPage() {
  const c = state.c;
  const bLines = (c.ep1?.lines || []).filter(l => l.stance === 'B').slice(0, 2);
  return `<div class="stack-lg">
    <div class="page-header">
      <span class="pill ${c.state === 'sorting_B' ? 'teal' : 'amber'}">${icon('clock')}${c.state === 'sorting_B' ? 'TA 已打开邀请，正在填写下半集…' : '等待 TA 讲下半集'}</span>
      <h1>上半集已播完，给 TA 留了位置</h1>
      <p>TA 提交后本页每 4 秒自动刷新揭晓下半集；你也可以保存下方专属回看链接随时回来。</p>
    </div>
    ${errorBox()}
    <section class="card stack">
      <div class="row between wrap">
        <strong>发给 TA 的免安装邀请</strong>
        <button class="btn sm" data-action="open-invite">${icon('copy')}复制 / 分享邀请链接</button>
      </div>
      <div class="comment-stream">
        ${bLines.map((l, i) => commentCard(l, i, 1)).join('')}
      </div>
      ${
        c.resumeUrl
          ? `<div class="card-subtle row between wrap">
              <div>
                <strong class="small">🔑 发起人专属回看链接（防丢局）</strong>
                <p class="xs muted">若你从微信切到浏览器或清理了缓存，打开此链接可直接找回本局。</p>
              </div>
              <button class="btn secondary sm" data-action="copy-resume">${icon('copy')}复制回看链接</button>
            </div>`
          : ''
      }
      <div class="row between pt-sm">
        <button class="link-btn muted-link" data-action="delete">${icon('trash')}销毁本局</button>
        <button class="btn secondary sm" data-action="review-ep1">重看上半集与时间线</button>
      </div>
    </section>
  </div>`;
}

function joinPage() {
  const i = state.invitation;
  if (!i) {
    return `<div class="stack"><div class="page-header"><h1>邀请已失效或本局已销毁</h1></div>${errorBox()}<a class="btn secondary" href="/">去观察室首页</a></div>`;
  }
  return `<div class="stack-lg">
    <section class="card" style="text-align:center;padding:26px 20px">
      <div style="margin-bottom:10px">${avatar('阿律', 'sm')} ${avatar('黛玉', 'sm')} ${avatar('小满', 'sm')}</div>
      <span class="pill teal">下半集嘉宾席 · 无需下载安装</span>
      <h1 style="font-size:24px;margin:12px 0 8px">观察团只听了上半集，<br>有 2 位观察员替你举牌了。</h1>
      <p class="secondary-text small">这不是审判席。编导梳理了 ${i.timelineCount || 3} 个对话时间线节点，等你核对事实、补上你的视角。</p>
    </section>
    ${errorBox()}
    ${
      i.own
        ? `<div class="info-tip">你当前是发起方 A 的浏览器。请把此链接发给 TA 打开（若自己测试双人流程，请用无痕窗口或另一个浏览器打开）。</div>`
        : ''
    }
    ${i.claimed && !i.joined ? `<div class="info-tip">本局下半集已被认领，请使用认领时的浏览器继续。</div>` : ''}
    <div class="comment-stream">
      ${(i.lines || []).map((l, idx) => commentCard(l, idx, 1)).join('')}
    </div>
    <section class="card stack">
      <label class="check-compact">
        <input type="checkbox" id="join-agree" ${state.joinAgreed ? 'checked' : ''}>
        <span>已满 18 岁，知晓我的回应 TA 可见；本局于 ${formatDate(i.expires, true)} 自动彻底删除</span>
      </label>
      <button class="btn full" data-action="claim" ${i.own || i.claimed || i.declined ? 'disabled' : ''}>🎤 上麦讲讲我的下半集 ${icon('arrow')}</button>
      <button class="btn ghost full sm" data-action="decline" ${i.own || i.claimed || i.declined ? 'disabled' : ''}>我不想参与本局</button>
    </section>
  </div>`;
}

function bRespondPage() {
  const c = state.c;
  const qs = (c.analysis?.questions || []).filter(q => ['hurt', 'expect', 'wish'].includes(q.id));
  const tl = c.analysis?.timeline || [];
  return `<div class="stack-lg">
    <div class="page-header">
      <span class="pill teal">下半集 · 你的视角</span>
      <h1>核对几句原话，补上你的下半集</h1>
      <p>不用写小作文，点选即可；补充说明会直接触发观察团翻转评议。</p>
    </div>
    ${errorBox()}

    <details class="card">
      <summary class="row between" style="cursor:pointer;list-style:none">
        <strong>📋 查看事件时间线与完整对话（${c.messages.length} 条）</strong>
        <span class="xs muted">点击展开 ▾</span>
      </summary>
      <div class="mt-sm stack">
        ${timelineCard(tl, true)}
        ${bubbles(c.messages)}
      </div>
    </details>

    <section class="card stack">
      <div>
        <h3>第一步：这 ${c.analysis.facts.length} 句关键发言，你认吗？</h3>
        <p class="xs muted mt-sm">只有你点「认」的条目才会纳入观察团计票共识；有苦衷请点「有隐情补一句」。</p>
      </div>
      ${c.analysis.facts
        .map(
          (f, idx) => `<div class="fact-card">
            <div class="row between">
              <span class="pill">核对 0${idx + 1}</span>
              <span class="xs muted">${f.who === 'A' ? 'TA (嘉宾 A)' : '你 (嘉宾 B)'} 在第 ${f.index || idx + 1} 句说</span>
            </div>
            <div class="fact-quote">「${esc(f.quote)}」</div>
            <div class="ack-group">
              ${[
                ['yes', '✓ 认，是原话'],
                ['but', '⚑ 有隐情补一句'],
                ['no', '✕ 不认 / 语境不对']
              ]
                .map(
                  ([val, label]) =>
                    `<button class="ack-btn ${val} ${state.acks[f.id] === val ? 'selected' : ''}" data-action="ack" data-id="${f.id}" data-value="${val}">${label}</button>`
                )
                .join('')}
            </div>
            ${
              state.acks[f.id] && state.acks[f.id] !== 'yes'
                ? `<input class="mt-sm fact-note" data-id="${f.id}" type="text" maxlength="1000" placeholder="补一句当时的真实情况或原因（选填，观察团会重点看）" value="${esc(
                    state.notes[f.id] || ''
                  )}">`
                : ''
            }
          </div>`
        )
        .join('')}

      ${
        c.shareAnswers && c.answers_A
          ? `<details class="card-subtle">
              <summary class="small secondary-text" style="cursor:pointer">看看 TA 在上半集勾选的感受（公开透明）</summary>
              <div class="mt-sm stack" style="gap:6px">
                ${Object.entries(c.answers_A)
                  .map(([k, v]) => `<div class="xs"><strong>${esc(c.analysis.questions.find(q => q.id === k)?.text || k)}</strong>：${esc(v)}</div>`)
                  .join('')}
              </div>
            </details>`
          : ''
      }
    </section>

    <section class="card stack">
      <h3>第二步：你的 3 个真实感受</h3>
      ${qs
        .map(
          (q, qi) => `<div class="q-block">
            <h3>${qi + 1}. ${esc(q.text)}</h3>
            <p class="q-hint">${esc(q.hint)}</p>
            <div class="q-options">
              ${q.options
                .map((o, oi) => {
                  const isCustomOpt = oi === q.options.length - 1;
                  const selected = isCustomOpt ? Boolean(state.custom[q.id]) : state.answers[q.id] === o && !state.custom[q.id];
                  return `<button class="option-row ${selected ? 'selected' : ''}" data-action="pick-b" data-id="${q.id}" data-index="${oi}">
                    <span class="radio"></span><span>${esc(o)}</span>
                  </button>`;
                })
                .join('')}
            </div>
            ${
              state.custom[q.id]
                ? `<input class="mt-sm custom-q-input" data-id="${q.id}" type="text" maxlength="1000" placeholder="写下你的想法…" value="${esc(
                    state.answers[q.id] === q.options.at(-1) ? '' : state.answers[q.id] || ''
                  )}">`
                : ''
            }
          </div>`
        )
        .join('')}

      <div class="row between mt">
        <button class="btn ghost" data-action="delete">${icon('trash')}删除整局</button>
        <button class="btn" data-action="submit-b">🚀 提交下半集 · 看观察团翻转 ${icon('arrow')}</button>
      </div>
    </section>
  </div>`;
}

function finalePage() {
  const c = state.c;
  const f = c.finale;
  const settled = c.state === 'settled';
  const role = c.role;
  const tl = f.timeline || c.analysis?.timeline || [];
  const nameA = c.nicknames?.A || '嘉宾 A';
  const nameB = c.nicknames?.B || '嘉宾 B';

  return `<div class="stack-lg">
    <div class="row between wrap">
      <div>
        <span class="pill ${settled ? 'teal' : 'coral'}">${settled ? '🎉 本案已和解 · 观察团全体起立' : '🎯 本期大结局'}</span>
        <h1 style="font-size:24px;margin-top:6px">${settled ? '给彼此的台阶，你们稳稳接住了。' : '不判输赢对错，只看下一步怎么迈。'}</h1>
      </div>
      <a href="/" class="btn secondary sm">${role === 'B' ? '+ 我也发起一期' : '+ 开启新一期'}</a>
    </div>

    ${
      !f.unilateral
        ? `<div class="view-switcher" role="tablist">
            <button class="switch-pill ${state.finaleView === 'finale' ? 'active' : ''}" data-action="finale-view" data-value="finale">🎯 结局与台阶卡</button>
            <button class="switch-pill ${state.finaleView === 'ep2' ? 'active' : ''}" data-action="finale-view" data-value="ep2">🎙️ 下半集翻转 (${c.ep2?.lines?.length || 0})</button>
            <button class="switch-pill ${state.finaleView === 'ep1' ? 'active' : ''}" data-action="finale-view" data-value="ep1">⏪ 上半集回放 (${c.ep1?.lines?.length || 0})</button>
            <button class="switch-pill ${state.finaleView === 'timeline' ? 'active' : ''}" data-action="finale-view" data-value="timeline">📋 严肃时间线 (${tl.length})</button>
          </div>`
        : ''
    }

    ${errorBox()}

    ${
      state.finaleView === 'ep2' && c.ep2
        ? studioBody(2, true)
        : state.finaleView === 'ep1' && c.ep1
          ? studioBody(1, true)
          : state.finaleView === 'timeline'
            ? `<section class="card"><h3 class="mb">📋 完整事件时间线与双方核对状态</h3>${timelineCard(tl)}</section>`
            : `<div class="stack-lg">
                <section class="card">
                  <div class="row between mb-sm">
                    <h3>📊 观察团关注倾向（主持人弃权）</h3>
                    <span class="xs muted">仅基于双方确认的事实计票</span>
                  </div>
                  ${
                    f.vote.total
                      ? `<div class="vote-numbers">
                          <span class="a-side">${esc(nameA)} ${f.vote.A}% <small class="muted">(${f.vote.counts?.A || 0}票)</small></span>
                          <span class="b-side"><small class="muted">(${f.vote.counts?.B || 0}票)</small> ${f.vote.B}% ${esc(nameB)}</span>
                        </div>
                        <div class="vote-bar">
                          <div class="bar-a" style="width:${f.vote.A}%"></div>
                          <div class="bar-b" style="width:${f.vote.B}%"></div>
                        </div>
                        ${
                          f.vote.ballots?.length
                            ? `<div class="ballot-grid">
                                ${f.vote.ballots
                                  .map(
                                    v => `<div class="ballot-item">
                                      ${avatar(v.who, '')}
                                      <div>
                                        <strong>${esc(v.who)}</strong> <span class="stance-badge ${v.for}">投 ${v.for}</span>
                                        <div class="muted">${esc(v.reason)}</div>
                                      </div>
                                    </div>`
                                  )
                                  .join('')}
                              </div>`
                            : ''
                        }`
                      : `<div class="card-subtle mt-sm" style="text-align:center"><strong>本局暂无投票比例</strong><p class="xs muted mt-sm">${esc(f.vote.summary)}</p></div>`
                  }
                  ${f.vote.total ? `<p class="xs muted mt-sm">${esc(f.vote.summary)}</p>` : ''}
                </section>

                <section class="card stack">
                  <div class="row between">
                    <h3>🪜 今天谁先迈一小步？（10 分钟内独立可完成）</h3>
                    <span class="pill teal">无需等对方先开口</span>
                  </div>
                  <div class="steps-grid">
                    <div class="step-card for-a">
                      <div class="row between">
                        <h4 class="coral">给 ${esc(nameA)} 的台阶动作</h4>
                        <button class="link-btn" data-action="copy-text" data-text="${esc(f.next_steps.A)}">${icon('copy')}复制</button>
                      </div>
                      <p>${esc(f.next_steps.A)}</p>
                    </div>
                    ${
                      !f.unilateral
                        ? `<div class="step-card for-b">
                            <div class="row between">
                              <h4 class="teal">给 ${esc(nameB)} 的台阶动作</h4>
                              <button class="link-btn" data-action="copy-text" data-text="${esc(f.next_steps.B)}">${icon('copy')}复制</button>
                            </div>
                            <p>${esc(f.next_steps.B)}</p>
                          </div>`
                        : ''
                    }
                  </div>
                </section>

                <section class="card stack">
                  <div class="row between">
                    <h3>📋 关键事实与时间线核对清单</h3>
                    <button class="link-btn" data-action="finale-view" data-value="timeline">查看完整时间线 →</button>
                  </div>
                  ${
                    f.facts.agreed.length
                      ? `<div class="stack" style="gap:8px">
                          ${f.facts.agreed
                            .map(x => `<div class="tl-ack yes" style="border:0;padding:6px 10px;background:var(--teal-soft);border-radius:8px"><strong>✓ 双方确认</strong><span>${esc(x)}</span></div>`)
                            .join('')}
                        </div>`
                      : ''
                  }
                  ${
                    f.facts.disputed.length
                      ? `<div class="stack" style="gap:8px">
                          ${f.facts.disputed
                            .map(x => `<div class="tl-ack disputed" style="border:0;padding:6px 10px;background:var(--amber-soft);border-radius:8px"><strong>❓ 保留各自视角</strong><span>${esc(x)}</span></div>`)
                            .join('')}
                        </div>`
                      : ''
                  }
                </section>

                <section class="card settle-box stack">
                  ${settled ? `<div style="justify-self:center"><span class="stamp-badge">本案已和解 · 观察团全体起立</span></div>` : ''}
                  <h2>${settled ? '双向奔赴达成！快收好你们的和解纪念卡' : c.settle[role] ? '你已接住台阶，正在等 TA 点接受…' : '愿意试着迈出这一小步吗？'}</h2>
                  <p class="small secondary-text">${
                    settled
                      ? '可随时保存高颜值 3:4 演播室和解卡留念或分享。'
                      : '点“接受”代表愿意尝试自己的这一小步，不代表承认错都在你。双方都接受后解锁和解印章卡。'
                  }</p>
                  ${
                    !settled && !f.unilateral && !c.settle[role]
                      ? `<div style="max-width:280px;margin:0 auto;width:100%">
                          <input type="text" id="my-nick" maxlength="16" placeholder="和解卡上的你的署名（选填，默认嘉宾 ${role}）" value="${esc(state.myNick)}">
                        </div>`
                      : ''
                  }
                  <div style="justify-self:center">
                    ${
                      settled
                        ? `<button class="btn" data-action="settlement-card">${icon('download')}生成演播室和解卡 (PNG)</button>`
                        : !f.unilateral
                          ? `<button class="btn" data-action="accept" ${c.settle[role] ? 'disabled' : ''}>${
                              c.settle[role] ? '✓ 已接受，等 TA 回应' : '❤️ 接受这个台阶，我愿意试一试'
                            }</button>`
                          : ''
                    }
                  </div>
                  <div class="xs muted">${esc(nameA)}：${c.settle.A ? '✓ 已接受' : '待接受'} &nbsp; · &nbsp; ${esc(nameB)}：${c.settle.B ? '✓ 已接受' : '待接受'}</div>
                </section>

                <div class="feedback-row">
                  <span>这期观察团听懂你了吗？</span>
                  ${[1, 2, 3, 4, 5]
                    .map(v => `<button class="score-btn ${state.score === v ? 'selected' : ''}" data-action="feedback" data-value="${v}" aria-label="${v} 分">${v}</button>`)
                    .join('')}
                </div>

                <div class="row between">
                  <button class="link-btn muted-link" data-action="delete">${icon('trash')}彻底删除本局</button>
                  ${c.resumeUrl ? `<button class="link-btn muted-link" data-action="copy-resume">${icon('copy')}复制回看链接</button>` : ''}
                </div>
              </div>`
    }
  </div>`;
}

function historyPage() {
  return `<div class="stack-lg">
    <div class="page-header">
      <h1>我的观察记录</h1>
      <p>仅保存在当前浏览器会话中，创建满 72 小时自动硬删除。</p>
    </div>
    ${
      state.cases.length
        ? `<div class="stack">${state.cases
            .map(
              c => `<a class="session-item" href="/cases/${c.id}">
                <div>
                  <h3>${esc(c.title)}</h3>
                  <p>${formatDate(c.created, true)} · ${c.messageCount} 条发言 · ${formatDate(c.expires, true)} 到期</p>
                </div>
                <span class="pill ${c.state === 'settled' ? 'teal' : 'coral'}">${esc(statusLabels[c.state] || '进行中')} →</span>
              </a>`
            )
            .join('')}</div>`
        : `<section class="card" style="text-align:center;padding:32px">
            <p class="secondary-text">还没有进行中的观察记录。</p>
            <a href="/" class="btn mt-sm">去发起第一期 ${icon('arrow')}</a>
          </section>`
    }
  </div>`;
}

function privacyPage() {
  return `<div class="stack-lg">
    <div class="page-header">
      <h1>隐私与观察约定</h1>
      <p>把话说开的前提，是安全感与边界清晰。</p>
    </div>
    <section class="card stack">
      <div><h3>1. 72 小时到期硬删除</h3><p class="small secondary-text mt-sm">原始文件与图片仅在内存临时解析，不落盘；本局数据在服务端使用 AES-256-GCM 加密存储，创建满 72 小时自动硬删除，任一方也可随时一键彻底销毁整局。</p></div>
      <div><h3>2. 对称透明与缺席保护</h3><p class="small secondary-text mt-sm">上半集观察团强制替未到场的 B 留白，不作单方判决；B 免安装即可核对事实与补充视角，仅双方共同认可的事实计入投票依据。</p></div>
      <div><h3>3. 不处理的边界场景</h3><p class="small secondary-text mt-sm">涉及暴力、自伤、未成年人、法律与财产纠纷的内容不进入娱乐化观察室，请优先寻求身边信任的人或专业机构帮助。</p></div>
    </section>
  </div>`;
}

function carePage() {
  return `<div class="stack-lg">
    <div class="page-header">
      <h1>这件事，值得更严肃认真地被照顾</h1>
    </div>
    <section class="card stack">
      <div class="info-tip">检测到对话可能涉及人身安全、自伤风险、未成年人或法律纠纷，观察室已停止娱乐化评议，且未保存刚才提交的内容。</div>
      <p class="secondary-text small">如果你此刻感到不安全或非常难受，请先去安全的地方，联系信任的亲友，或拨打当地紧急求助与心理援助热线。</p>
      <div><a href="/" class="btn secondary">返回首页</a></div>
    </section>
  </div>`;
}

function modal() {
  const m = state.modal;
  if (!m) return '';

  if (m === 'cast') {
    return `<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-label="认识观察团">
      <div class="modal-head"><h2>🎙️ 常驻 7 人观察团</h2><button class="icon-close" data-action="close-modal" aria-label="关闭">${icon('close')}</button></div>
      <p class="xs muted mb">严肃时间线打底 + 七种鲜明视角交锋，确保每一边都有人替你把话说透。</p>
      <div class="stack">
        ${cast
          .map(
            p => `<div class="row" style="align-items:flex-start;padding:10px;border-radius:12px;background:#faf9f5;border:1px solid var(--line)">
              ${avatar(p.name, 'sm')}
              <div>
                <div class="row"><strong>${esc(p.name)}</strong><span class="pill">${esc(p.sub)} · ${esc(p.tag)}</span></div>
                <p class="xs secondary-text mt-sm">${esc(p.desc)}</p>
              </div>
            </div>`
          )
          .join('')}
      </div>
    </section></div>`;
  }

  if (m === 'invite') {
    return `<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-label="邀请 TA">
      <div class="modal-head"><h2>💌 邀请 TA 讲下半集</h2><button class="icon-close" data-action="close-modal" aria-label="关闭">${icon('close')}</button></div>
      <div class="share-card-preview">
        <div class="row mb-sm">${avatar('阿律', 'sm')}${avatar('黛玉', 'sm')}<span class="pill teal">下半集嘉宾席</span></div>
        <strong>「有 2 位观察员替你举牌了，但缺你的版本。」</strong>
        <p class="xs secondary-text mt-sm">不用装 App，点选核对几句事实就能触发观察团翻转。</p>
      </div>
      <label class="check-compact mt-sm">
        <input type="checkbox" id="share-answers" ${state.c.shareAnswers ? 'checked' : ''} ${state.c.state === 'sorting_B' ? 'disabled' : ''}>
        <span>向 TA 公开我的问卷回答（默认开启，程序更透明）</span>
      </label>
      ${
        state.invite
          ? `<div class="row mt" style="gap:8px">
              <input type="url" readonly aria-label="邀请链接" value="${esc(state.invite.url)}">
              <button class="btn sm" data-action="copy-invite" style="flex-shrink:0">${icon('copy')}复制</button>
            </div>
            <button class="btn secondary full mt-sm" data-action="native-share">调用系统分享发给 TA</button>
            <p class="xs muted mt-sm" style="text-align:center">请私发给 TA 一人，认领后自动绑定 TA 的浏览器。</p>`
          : `<div class="mt" style="text-align:center"><div class="spinner" style="margin:0 auto"></div></div>`
      }
    </section></div>`;
  }

  if (m === 'delete') {
    return `<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-label="删除本局">
      <div class="modal-head"><h2>彻底销毁这一局？</h2><button class="icon-close" data-action="close-modal" aria-label="关闭">${icon('close')}</button></div>
      <p class="secondary-text small">双方的对话、时间线、回应与观察记录将立即从数据库硬删除，不可恢复。</p>
      <div class="row between mt">
        <button class="btn secondary" data-action="close-modal">取消</button>
        <button class="btn" data-action="confirm-delete">${icon('trash')}确认永久删除</button>
      </div>
    </section></div>`;
  }

  if (m === 'decline') {
    return `<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-label="不参与">
      <div class="modal-head"><h2>确认不参与本局？</h2><button class="icon-close" data-action="close-modal" aria-label="关闭">${icon('close')}</button></div>
      <p class="secondary-text small">不参与完全是你的权利。本局将标记为“B 未参与的单方上半集”，观察团不会生成偏袒投票。</p>
      <div class="row between mt">
        <button class="btn secondary" data-action="close-modal">再想想</button>
        <button class="btn" data-action="confirm-decline">确认不参与</button>
      </div>
    </section></div>`;
  }

  const isSettle = m === 'settlement';
  const c = state.c;
  const nameA = c?.nicknames?.A || '嘉宾 A';
  const nameB = c?.nicknames?.B || '嘉宾 B';
  const quoteText = isSettle ? c?.finale?.highlightQuote || '把赌气的壳剥掉，底下全是在乎。' : state.quote?.text || '';
  return `<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-label="分享卡片">
    <div class="modal-head"><h2>${isSettle ? '🎉 演播室和解纪念卡' : '💬 观察团金句卡'}</h2><button class="icon-close" data-action="close-modal" aria-label="关闭">${icon('close')}</button></div>
    <div class="share-card-preview">
      <div class="row between">
        <span class="card-kicker">THE OBSERVER ROOM · 观察室</span>
        ${isSettle ? `<span class="stamp-badge" style="margin:0;font-size:10px;padding:2px 8px">本案已和解</span>` : `<span class="pill coral">${esc(state.quote?.who)}</span>`}
      </div>
      ${
        isSettle && c?.finale?.vote?.total
          ? `<div class="mt-sm xs secondary-text">观察团关注比：${esc(nameA)} ${c.finale.vote.A}% : ${c.finale.vote.B}% ${esc(nameB)}</div>`
          : ''
      }
      <div class="card-quote">“${esc(quoteText)}”</div>
      <div class="row between xs muted">
        <span>${isSettle ? `${esc(nameA)} & ${esc(nameB)} · 观察团全体起立` : `—— 观察员 · ${esc(state.quote?.who)}`}</span>
        <span>${formatDate(c?.settledAt || Date.now())}</span>
      </div>
    </div>
    <button class="btn full mt" data-action="download-card">${icon('download')}保存高清 3:4 卡片 (PNG)</button>
  </section></div>`;
}

async function downloadCard() {
  const settled = state.modal === 'settlement';
  const c = state.c;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1440;
  const ctx = canvas.getContext('2d');

  // Warm magazine background
  ctx.fillStyle = '#f8f3e6';
  ctx.fillRect(0, 0, 1080, 1440);
  ctx.fillStyle = '#fffdf8';
  ctx.strokeStyle = '#dfd6be';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(56, 56, 968, 1328, 36);
  ctx.fill();
  ctx.stroke();

  // Header brand
  ctx.fillStyle = '#8b8471';
  ctx.font = 'bold 24px -apple-system, "PingFang SC", sans-serif';
  ctx.fillText('THE OBSERVER ROOM · 恋综观察室', 116, 148);

  ctx.fillStyle = '#1f2320';
  ctx.font = 'bold 58px -apple-system, "PingFang SC", sans-serif';
  ctx.fillText(settled ? '本 案 已 和 解' : `观察员 · ${state.quote?.who || '金句'}`, 116, 232);

  // Stamp if settled
  if (settled) {
    ctx.save();
    ctx.translate(820, 195);
    ctx.rotate(-0.08);
    ctx.strokeStyle = '#e05a3a';
    ctx.lineWidth = 5;
    ctx.strokeRect(-135, -42, 270, 84);
    ctx.fillStyle = '#e05a3a';
    ctx.font = 'bold 30px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('观察团全体起立', 0, 11);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  // Vote ratio bar on settlement card
  let yCursor = 340;
  const nameA = c?.nicknames?.A || '嘉宾 A';
  const nameB = c?.nicknames?.B || '嘉宾 B';
  if (settled && c?.finale?.vote?.total) {
    ctx.fillStyle = '#f2eee2';
    ctx.beginPath();
    ctx.roundRect(116, 300, 848, 130, 22);
    ctx.fill();

    ctx.font = 'bold 30px -apple-system, "PingFang SC", sans-serif';
    ctx.fillStyle = '#e05a3a';
    ctx.fillText(`${nameA} ${c.finale.vote.A}%`, 150, 355);
    ctx.fillStyle = '#2f6f62';
    ctx.textAlign = 'right';
    ctx.fillText(`${c.finale.vote.B}% ${nameB}`, 930, 355);
    ctx.textAlign = 'left';

    const barW = 780;
    const aW = Math.round((barW * c.finale.vote.A) / 100);
    ctx.fillStyle = '#e05a3a';
    ctx.fillRect(150, 382, aW, 20);
    ctx.fillStyle = '#2f6f62';
    ctx.fillRect(150 + aW + 6, 382, Math.max(0, barW - aW - 6), 20);
    yCursor = 520;
  }

  // Big quotation mark
  ctx.fillStyle = '#e05a3a';
  ctx.font = 'bold 120px Georgia, serif';
  ctx.fillText('“', 108, yCursor + 40);

  // Main quote text wrapping
  const mainText = settled
    ? c?.finale?.highlightQuote || '把那句赌气的壳剥掉，底下全是在乎。给彼此一个台阶，今天这页翻篇啦！'
    : state.quote?.text || '';
  ctx.fillStyle = '#222622';
  ctx.font = '500 44px -apple-system, "PingFang SC", sans-serif';
  let line = '';
  let y = yCursor + 120;
  for (const ch of mainText) {
    if (ctx.measureText(line + ch).width > 820) {
      ctx.fillText(line, 116, y);
      y += 72;
      line = '';
    }
    line += ch;
  }
  if (line) ctx.fillText(line, 116, y);

  // Attribution
  ctx.fillStyle = '#5f665c';
  ctx.font = '600 32px -apple-system, "PingFang SC", sans-serif';
  const signLine = settled
    ? `${nameA}  ×  ${nameB}  ·  ${formatDate(c?.settledAt || Date.now())}`
    : `—— 观察室 · ${state.quote?.who}${cast.find(p => p.name === state.quote?.who) ? '（' + cast.find(p => p.name === state.quote?.who).sub + '）' : ''}`;
  ctx.fillText(signLine, 116, Math.max(1060, y + 110));

  // Divider & Footer
  ctx.strokeStyle = '#e5decb';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(116, 1215);
  ctx.lineTo(964, 1215);
  ctx.stroke();

  ctx.fillStyle = '#878c84';
  ctx.font = '26px -apple-system, "PingFang SC", sans-serif';
  ctx.fillText('把聊天丢进来，让 7 位观察员给彼此一个台阶', 116, 1272);
  ctx.font = '22px -apple-system, "PingFang SC", sans-serif';
  ctx.fillText('观察团内容由 AI 生成 · 不判输赢只看下一步', 116, 1316);

  canvas.toBlob(blob => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.download = `观察室-${settled ? '和解纪念卡' : state.quote?.who + '金句卡'}.png`;
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    toast('高清卡片已下载');
  }, 'image/png');
}

function render() {
  const c = state.c;
  let wide = false;
  let content = '';

  if (state.path === '/care') content = carePage();
  else if (state.path === '/new') content = `<div class="stack-lg"><div class="page-header"><h1>导入聊天片段</h1><p>只需粘贴或上传本次分歧相关的几句对话。</p></div>${errorBox()}${importComposer(true)}</div>`;
  else if (state.path === '/privacy') content = privacyPage();
  else if (state.path === '/history') content = historyPage();
  else if (state.path === '/cast') {
    state.modal = 'cast';
    content = homePage();
  } else if (state.path.startsWith('/join/')) {
    content = joinPage();
  } else if (state.path.startsWith('/cases/')) {
    if (!c) {
      content = state.error
        ? `<div class="stack">${errorBox()}<a href="/" class="btn secondary">返回观察室首页</a></div>`
        : `<div style="text-align:center;padding:72px 20px"><div class="spinner" style="margin:0 auto 14px"></div><p class="muted">正在进入演播室…</p></div>`;
    } else if (state.replay) {
      wide = true;
      content = `<div class="stack"><button class="back-link" data-action="exit-replay">${icon('back')}返回等待页</button>${studioPage(1)}</div>`;
    } else if (['venting', 'sorting_A'].includes(c.state)) {
      content = setupAPage();
    } else if (c.state === 'ep1_live') {
      wide = true;
      content = studioPage(1);
    } else if (['sent', 'sorting_B'].includes(c.state)) {
      content = c.role === 'A' ? waitingPage() : bRespondPage();
    } else if (c.state === 'ep2_live') {
      wide = true;
      content = studioPage(2);
    } else {
      wide = ['ep1', 'ep2'].includes(state.finaleView);
      content = finalePage();
    }
  } else {
    content = homePage();
  }

  $('#app').innerHTML =
    topbar() +
    `<main class="shell-main ${wide ? 'wide' : ''}">${content}${footer()}</main>` +
    modal() +
    (state.busy
      ? `<div class="loading-overlay" role="status" aria-live="polite"><div class="spinner"></div><strong>${esc(state.busy)}</strong><p class="xs muted mt-sm">编导正在核对时间线与观察团台词…</p></div>`
      : '');

  for (const el of document.querySelectorAll('.topbar,.shell-main')) el.inert = Boolean(state.modal);
}

async function openInviteModal() {
  state.modal = 'invite';
  state.error = '';
  render();
  if (!state.invite) {
    await run('正在生成私密邀请…', async () => {
      state.invite = await api(`/api/cases/${state.c.id}/invite`, 'POST', { shareAnswers: state.c.shareAnswers });
      state.c = await api('/api/cases/' + state.c.id);
      state.modal = 'invite';
    });
  }
}

async function filesChanged(files) {
  const list = [...files];
  if (!list.length) return;
  if (!state.agreed) {
    state.agreed = true;
  }
  await run('正在还原对话气泡…', async () => {
    let b;
    if (state.tab === 'file') {
      const f = list[0];
      if (f.size > 8_000_000) throw new Error('文件最大 8 MB。');
      if (f.name.toLowerCase().endsWith('.zip')) b = { zip: await fileBase64(f) };
      else if (f.name.toLowerCase().endsWith('.txt')) {
        const buf = await f.arrayBuffer();
        let text;
        try {
          text = new TextDecoder('utf-8', { fatal: true }).decode(buf);
        } catch {
          text = new TextDecoder('gb18030').decode(buf);
        }
        b = { text };
      } else throw new Error('请选择 TXT 或 ZIP 文件。');
    } else {
      if (list.length > 20) throw new Error('一次最多选择 20 张截图。');
      if (!state.config.vision) throw new Error('网页端截图识别需配置视觉模型；也可直接粘贴文字或使用 iOS App 本地识别。');
      list.sort((a, b2) => a.lastModified - b2.lastModified);
      b = { images: await Promise.all(list.map(compressImage)) };
    }
    state.messages = (await api('/api/parse', 'POST', { ...b, consent: true, adult: true })).messages;
  });
}

function fileBase64(f) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result.split(',')[1]);
    r.onerror = reject;
    r.readAsDataURL(f);
  });
}

async function compressImage(f) {
  if (f.size > 15_000_000) throw new Error('单张截图不能超过 15 MB。');
  const bitmap = await createImageBitmap(f);
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1280 / bitmap.width);
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  if (canvas.height > 16000) throw new Error('截图过长，请分段截取。');
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.82);
}

async function copyString(strVal, msg = '已复制到剪贴板') {
  try {
    await navigator.clipboard.writeText(strVal);
    toast(msg);
  } catch {
    toast('复制受限，请手动长按复制');
  }
}

async function action(name, el) {
  if (name === 'open-cast') {
    state.modal = 'cast';
    render();
    return;
  }
  if (name === 'close-modal') {
    state.modal = null;
    state.error = '';
    render();
    return;
  }
  if (name === 'tab') {
    state.tab = el.dataset.value;
    state.messages = [];
    state.error = '';
    render();
    return;
  }
  if (name === 'quick-sample') {
    state.tab = 'text';
    state.text = sample;
    state.agreed = true;
    await run('正在载入示例对话…', async () => {
      state.messages = (await api('/api/parse', 'POST', { text: sample, consent: true, adult: true })).messages;
    });
    return;
  }
  if (name === 'parse') {
    if (!state.agreed) {
      state.error = '请先勾选确认已满 18 岁与《72h 隐私约定》。';
      render();
      return;
    }
    if (state.pendingZip) {
      await run('正在解析分享的聊天文件…', async () => {
        state.messages = (await api('/api/parse', 'POST', { zip: state.pendingZip, consent: true, adult: true })).messages;
        state.pendingZip = null;
      });
      return;
    }
    if (state.tab !== 'text') {
      $('#upload')?.click();
      return;
    }
    await run('正在还原对话气泡…', async () => {
      state.messages = (await api('/api/parse', 'POST', { text: state.text, consent: true, adult: true })).messages;
    });
    return;
  }
  if (name === 'swap') {
    state.messages = state.messages.map(m => ({ ...m, who: m.who === 'A' ? 'B' : 'A' }));
    render();
    return;
  }
  if (name === 'flip-msg') {
    const idx = Number(el.dataset.index);
    if (state.messages[idx]) {
      state.messages[idx] = { ...state.messages[idx], who: state.messages[idx].who === 'A' ? 'B' : 'A' };
      render();
    }
    return;
  }
  if (name === 'del-msg') {
    const idx = Number(el.dataset.index);
    if (state.messages.length > 2) {
      state.messages = state.messages.filter((_, i) => i !== idx);
      render();
    }
    return;
  }
  if (name === 'reimport') {
    state.messages = [];
    render();
    return;
  }
  if (name === 'create') {
    if (!state.agreed) {
      state.error = '请先勾选确认已满 18 岁与《72h 隐私约定》。';
      render();
      return;
    }
    await run('正在梳理事件时间线与争点…', async () => {
      const c = await api('/api/cases', 'POST', { messages: state.messages, consent: true, adult: true });
      state.messages = [];
      state.text = '';
      navigate('/cases/' + c.id);
    });
    return;
  }
  if (name === 'vent-chip') {
    const v = el.dataset.value;
    if (!state.vent.includes(v)) state.vent = state.vent ? `${state.vent}，${v}` : v;
    render();
    return;
  }
  if (name === 'set-intensity') {
    state.intensity = Number(el.dataset.value);
    render();
    return;
  }
  if (name === 'pick-a' || name === 'pick-b') {
    const qs = name === 'pick-a' ? state.c.analysis.questions : state.c.analysis.questions.filter(q => ['hurt', 'expect', 'wish'].includes(q.id));
    const q = qs.find(x => x.id === el.dataset.id);
    const i = Number(el.dataset.index);
    const isCustom = i === q.options.length - 1;
    state.custom[q.id] = isCustom;
    state.answers[q.id] = q.options[i];
    render();
    if (isCustom) $(`.custom-q-input[data-id="${q.id}"]`)?.focus();
    return;
  }
  if (name === 'fast-start' || name === 'start-ep1') {
    const qs = state.c.analysis.questions;
    const finalAnswers = {};
    for (const q of qs) {
      finalAnswers[q.id] = (state.answers[q.id] || q.options[0]).trim() || q.options[0];
    }
    await run('观察团正在对照时间线录制上半集…', async () => {
      state.c = await api(`/api/cases/${state.c.id}/episode1`, 'POST', {
        vent: state.vent,
        answers: finalAnswers,
        intensity: state.intensity
      });
      state.showKey = '';
      state.sideTab = 'timeline';
    });
    return;
  }
  if (name === 'side-tab') {
    state.sideTab = el.dataset.value;
    render();
    return;
  }
  if (name === 'show-all') {
    state.showCount = 99;
    clearTimeout(renderTimer);
    render();
    return;
  }
  if (name === 'open-invite') {
    await openInviteModal();
    return;
  }
  if (name === 'copy-invite') {
    await copyString(state.invite.url, '邀请链接已复制，快发给 TA 吧');
    return;
  }
  if (name === 'copy-resume') {
    if (state.c?.resumeUrl) await copyString(state.c.resumeUrl, '发起人专属回看链接已复制');
    return;
  }
  if (name === 'copy-text') {
    await copyString(el.dataset.text || '', '台阶话术已复制');
    return;
  }
  if (name === 'native-share') {
    if (window.webkit?.messageHandlers?.observerNative) {
      window.webkit.messageHandlers.observerNative.postMessage({ type: 'share', url: state.invite.url });
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({
          title: '观察室 · 有 2 位观察员替你说话了',
          text: '观察团只看了上半集，给你留了下半集的位置（免安装）。',
          url: state.invite.url
        });
      } catch {}
    } else {
      await copyString(state.invite.url, '当前浏览器不支持系统分享，已为你复制链接');
    }
    return;
  }
  if (name === 'review-ep1') {
    state.replay = true;
    state.showKey = '';
    render();
    return;
  }
  if (name === 'exit-replay') {
    state.replay = false;
    render();
    return;
  }
  if (name === 'claim') {
    if (!state.joinAgreed) {
      state.error = '请先勾选确认已满 18 岁并知晓规则。';
      render();
      return;
    }
    const route = '/api/invitations/' + state.path.split('/')[2] + '/claim' + location.search;
    await run('正在为你布置下半集席位…', async () => {
      const c = await api(route, 'POST', { case: state.invitation.id, adult: true, consent: true });
      navigate('/cases/' + c.id);
    });
    return;
  }
  if (name === 'decline') {
    state.modal = 'decline';
    render();
    return;
  }
  if (name === 'confirm-decline') {
    const route = '/api/invitations/' + state.path.split('/')[2] + '/decline' + location.search;
    await run('正在记录你的决定…', async () => {
      await api(route, 'POST', { case: state.invitation.id });
      state.modal = null;
      toast('已婉拒参与，照顾好自己');
      navigate('/');
    });
    return;
  }
  if (name === 'ack') {
    state.acks[el.dataset.id] = el.dataset.value;
    render();
    return;
  }
  if (name === 'submit-b') {
    if (state.c.analysis.facts.some(f => !state.acks[f.id])) {
      state.error = '请先为每一条关键发言点选「认 / 有隐情补一句 / 不认」。';
      render();
      return;
    }
    const qs = state.c.analysis.questions.filter(q => ['hurt', 'expect', 'wish'].includes(q.id));
    const finalAnswers = {};
    for (const q of qs) {
      finalAnswers[q.id] = (state.answers[q.id] || q.options[0]).trim() || q.options[0];
    }
    await run('观察团正在合并时间线并录制下半集翻转…', async () => {
      state.c = await api(`/api/cases/${state.c.id}/respond`, 'POST', {
        facts: state.c.analysis.facts.map(f => ({
          issue_id: f.id,
          ack: state.acks[f.id],
          note: state.notes[f.id] || ''
        })),
        answers: finalAnswers
      });
      state.showKey = '';
      state.sideTab = 'timeline';
    });
    return;
  }
  if (name === 'go-finale') {
    state.replay = false;
    await run('正在揭晓投票与台阶卡…', async () => {
      state.c = await api(`/api/cases/${state.c.id}/finale`, 'POST', {});
      state.finaleView = 'finale';
    });
    return;
  }
  if (name === 'finale-view') {
    state.finaleView = el.dataset.value;
    render();
    return;
  }
  if (name === 'accept') {
    await run('正在盖下你的和解印章…', async () => {
      state.c = await api(`/api/cases/${state.c.id}/accept`, 'POST', { nickname: state.myNick });
      if (state.c.state === 'settled') toast('🎉 双方已达成和解！观察团全体起立');
    });
    return;
  }
  if (name === 'feedback') {
    const score = Number(el.dataset.value);
    state.score = score;
    render();
    await api(`/api/cases/${state.c.id}/feedback`, 'POST', { score });
    toast('感谢反馈！');
    return;
  }
  if (name === 'delete') {
    state.modal = 'delete';
    render();
    return;
  }
  if (name === 'confirm-delete') {
    await run('正在永久销毁本局数据…', async () => {
      await api(`/api/cases/${state.c.id}`, 'DELETE', {});
      state.modal = null;
      toast('本局数据已彻底删除');
      navigate('/');
    });
    return;
  }
  if (name === 'quote') {
    const p = Number(el.dataset.phase || 1);
    const ep = p === 2 ? state.c.ep2 : state.c.ep1;
    const l = ep?.lines?.[Number(el.dataset.index)];
    if (!l) return;
    state.quote = { who: l.who, text: l.text };
    state.modal = 'quote';
    render();
    return;
  }
  if (name === 'settlement-card') {
    if (state.c?.state !== 'settled') return;
    state.modal = 'settlement';
    render();
    return;
  }
  if (name === 'download-card') {
    await downloadCard();
    return;
  }
  if (name === 'voice') {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const r = new SR();
    r.lang = 'zh-CN';
    r.onresult = e => {
      state.vent = (state.vent ? state.vent + ' ' : '') + e.results[0][0].transcript;
      render();
    };
    r.onerror = () => toast('语音识别未成功，请直接输入');
    r.start();
    toast('正在倾听，说完自动填入…');
  }
}

document.addEventListener('click', e => {
  const actionEl = e.target.closest('[data-action]');
  if (actionEl) {
    if (e.target.id === 'upload' || actionEl.dataset.action === 'choose-file') return;
    e.preventDefault();
    if (!state.busy) {
      action(actionEl.dataset.action, actionEl).catch(err => {
        state.error = err.message;
        render();
      });
    }
    return;
  }
  const a = e.target.closest('a[href]');
  if (a && a.origin === location.origin && !a.hasAttribute('download')) {
    e.preventDefault();
    state.replay = false;
    navigate(a.pathname + a.search);
  }
});

document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'chat-input') state.text = el.value;
  if (el.id === 'vent-input') state.vent = el.value;
  if (el.id === 'my-nick') state.myNick = el.value;
  if (el.classList.contains('custom-q-input')) {
    const id = el.dataset.id;
    const qs = state.c.analysis.questions;
    const q = qs.find(x => x.id === id);
    state.answers[id] = el.value.trim() || q?.options.at(-1) || '';
  }
  if (el.classList.contains('fact-note')) {
    state.notes[el.dataset.id] = el.value;
  }
});

document.addEventListener('change', async e => {
  const el = e.target;
  if (el.id === 'agree-check') state.agreed = el.checked;
  if (el.id === 'join-agree') state.joinAgreed = el.checked;
  if (el.id === 'upload') filesChanged(el.files);
  if (el.id === 'share-answers' && state.c) {
    state.c.shareAnswers = el.checked;
    state.invite = await api(`/api/cases/${state.c.id}/invite`, 'POST', { shareAnswers: el.checked });
    render();
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && state.modal) {
    state.modal = null;
    render();
  }
  if (['Enter', ' '].includes(e.key) && e.target.classList.contains('dropzone')) {
    e.preventDefault();
    $('#upload')?.click();
  }
});

window.addEventListener('popstate', () => {
  state.replay = false;
  load();
});

window.observerImport = async function (text) {
  state.text = text;
  state.tab = 'text';
  state.agreed = true;
  state.messages = [];
  navigate('/');
  await run('正在还原导入的对话…', async () => {
    state.messages = (await api('/api/parse', 'POST', { text, consent: true, adult: true })).messages;
  });
};

window.observerImportImages = async function (images) {
  state.agreed = true;
  const ok = await run('正在识别分享的截图…', async () => {
    state.messages = (await api('/api/parse', 'POST', { images, consent: true, adult: true })).messages;
  });
  if (!ok) throw new Error('图片导入失败');
};

window.observerImportZip = async function (zip) {
  state.tab = 'file';
  state.agreed = true;
  state.messages = [];
  state.pendingZip = zip;
  navigate('/');
  await run('正在还原分享的压缩包…', async () => {
    state.messages = (await api('/api/parse', 'POST', { zip, consent: true, adult: true })).messages;
    state.pendingZip = null;
  });
};

load();
