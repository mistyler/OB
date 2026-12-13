import http from 'node:http';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { store } from './store.mjs';
import {
  AppError,
  requireThat,
  str,
  redact,
  checkRisk,
  parseText,
  cleanMessages,
  validateAnswers,
  makeFinale,
  annotateTimeline,
  caseTitle,
  ROLES
} from './domain.mjs';
import { mode, episode, readImages, analyze } from './model.mjs';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
const publicURL = process.env.PUBLIC_URL || `http://localhost:${port}`;
const hash = x => createHash('sha256').update(x).digest('hex');
const escHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const active = new Set();
const requests = new Map();

function respond(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

async function body(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 12_000_000) throw new AppError('内容太大，请减少图片或文件大小。', 413);
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString() || '{}');
  } catch {
    throw new AppError('请求内容格式不正确。');
  }
}

function identity(req, res) {
  let sid = (req.headers.cookie || '')
    .split(';')
    .map(s => s.trim())
    .find(s => s.startsWith('observer_session='))
    ?.slice(17);
  if (!sid || !/^[a-f0-9]{64}$/.test(sid)) {
    sid = randomBytes(32).toString('hex');
    res.setHeader(
      'Set-Cookie',
      `observer_session=${sid}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`
    );
  }
  return hash(sid);
}

function guard(req, key) {
  const minute = Math.floor(Date.now() / 60000);
  const value = requests.get(key);
  const count = value?.minute === minute ? value.count + 1 : 1;
  requests.set(key, { minute, count });
  requireThat(count <= 120, '稍等一下，观察室正在换场。', 429);
  if (requests.size > 10000) for (const [k, v] of requests) if (v.minute !== minute) requests.delete(k);
  if (['POST', 'DELETE', 'PUT'].includes(req.method)) {
    const origin = req.headers.origin;
    requireThat(
      !origin || origin === new URL(publicURL).origin || (origin === `http://${req.headers.host}` && process.env.NODE_ENV !== 'production'),
      '请求来源不正确。',
      403
    );
    requireThat((req.headers['content-type'] || '').startsWith('application/json'), '请使用 JSON 请求。', 415);
  }
}

function readCase(id, sid) {
  const c = store.get(id);
  requireThat(c, '这局已删除或已到期。', 410, 'gone');
  const role = c.owner === sid ? 'A' : c.bSession === sid ? 'B' : null;
  requireThat(role, '你还没有加入这一局。如更换了浏览器，可使用发起人回看链接找回。', 403);
  return { c, role };
}

function visible(c, role) {
  const v = structuredClone(c);
  if (role === 'A' && c.ownerToken) {
    v.resumeUrl = `${publicURL}/resume/${c.ownerToken}?case=${c.id}`;
  }
  delete v.owner;
  delete v.ownerToken;
  delete v.ownerHash;
  delete v.bSession;
  delete v.inviteHash;
  delete v.inviteToken;
  delete v.usage;
  delete v.ep1?.usage;
  delete v.ep2?.usage;
  delete v.analysis?.usage;
  v.title = caseTitle(c);
  v.feedback = { [role]: c.feedback?.[role] };
  v.role = role;
  if (role === 'B') {
    const maskList = [];
    if (c.vent && c.vent.length > 1) maskList.push(c.vent);
    delete v.vent;
    if (!c.shareAnswers) {
      for (const a of Object.values(c.answers_A || {})) if (typeof a === 'string' && a.length > 1) maskList.push(a);
      delete v.answers_A;
      delete v.intensity;
    }
    if (maskList.length) {
      for (const ep of [v.ep1, v.ep2]) {
        if (ep?.lines) {
          ep.lines = ep.lines.map(l => ({
            ...l,
            text: maskList.reduce((text, secret) => text.split(secret).join('自己当时的期待'), l.text)
          }));
        }
      }
      if (v.finale?.next_steps?.A) {
        v.finale.next_steps.A = maskList.reduce((text, secret) => text.split(secret).join('当时的期待'), v.finale.next_steps.A);
      }
    }
  }
  return v;
}

function summary(c) {
  return {
    id: c.id,
    state: c.state,
    created: c.created,
    expires: c.expires,
    mode: c.mode,
    settle: c.settle,
    messageCount: c.messages.length,
    title: caseTitle(c)
  };
}

async function lock(id, fn) {
  requireThat(!active.has(id), '观察团正在整理这一局，请稍候。', 409);
  active.add(id);
  try {
    return await fn();
  } finally {
    active.delete(id);
  }
}

async function renderHtml(url) {
  let html = await readFile(path.join(root, 'web/index.html'), 'utf8');
  const joinMatch = url.pathname.match(/^\/join\/([a-f0-9]{64})$/);
  if (joinMatch) {
    const id = url.searchParams.get('case');
    const c = id ? store.get(id) : null;
    if (c && c.inviteHash === hash(joinMatch[1])) {
      const bCount = Math.max(2, (c.ep1?.lines || []).filter(l => l.stance === 'B').length);
      const ogTitle = `观察室 · 有 ${bCount} 位观察员替你说话了`;
      const ogDesc = 'TA 把一段聊天带进了观察室。目前只播了上半集，不用装 App，点开讲讲你的下半集。';
      html = html
        .replace(/<title>.*?<\/title>/, `<title>${escHtml(ogTitle)}</title>`)
        .replace(
          /<meta name="description" content=".*?">/,
          `<meta name="description" content="${escHtml(ogDesc)}"><meta property="og:title" content="${escHtml(ogTitle)}"><meta property="og:description" content="${escHtml(ogDesc)}"><meta property="og:type" content="website">`
        );
    }
  }
  return html;
}

export const handler = async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
  );
  try {
    const url = new URL(req.url, publicURL);
    const p = url.pathname;
    if (!p.startsWith('/api/')) {
      const known = {
        '/app.js': 'text/javascript; charset=utf-8',
        '/styles.css': 'text/css; charset=utf-8',
        '/icon.svg': 'image/svg+xml',
        '/manifest.webmanifest': 'application/manifest+json'
      };
      if (known[p]) {
        const content = await readFile(path.join(root, 'web', p));
        res.writeHead(200, { 'Content-Type': known[p], 'Cache-Control': 'no-cache' });
        return res.end(content);
      }
      const html = await renderHtml(url);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      return res.end(html);
    }

    const sid = identity(req, res);
    guard(req, hash(req.socket.remoteAddress || 'local'));
    const b = ['POST', 'PUT', 'DELETE'].includes(req.method) ? await body(req) : {};

    if (p === '/api/config' && req.method === 'GET') {
      return respond(res, 200, { mode, vision: mode === 'live', roles: ROLES, retentionHours: 72 });
    }
    if (p === '/api/cases' && req.method === 'GET') {
      return respond(res, 200, { cases: store.list(sid).map(summary) });
    }
    if (p === '/api/parse' && req.method === 'POST') {
      requireThat(b.consent === true && b.adult === true, '请先确认年龄与本次处理约定。');
      if (b.images) return respond(res, 200, { messages: cleanMessages(await readImages(b.images)) });
      let text = b.text;
      if (b.zip) {
        requireThat(typeof b.zip === 'string' && b.zip.length < 11_000_000, 'ZIP 文件过大。');
        const result = await new Promise((resolve, reject) => {
          const child = execFile('python3', [path.join(root, 'server/zip-reader.py')], { timeout: 10000, maxBuffer: 2_000_000 }, (e, out) => {
            if (e) reject(new AppError('ZIP 解析失败，请改用 TXT。'));
            else resolve(JSON.parse(out));
          });
          child.stdin.end(Buffer.from(b.zip, 'base64'));
        });
        requireThat(!result.error, result.error);
        text = result.text;
      }
      return respond(res, 200, { messages: parseText(text) });
    }
    if (p === '/api/cases' && req.method === 'POST') {
      requireThat(b.consent === true && b.adult === true, '请先确认你已满 18 岁，并同意本次处理。');
      requireThat(
        store.count(sid) < Number(process.env.CASE_DAILY_LIMIT || 1) &&
          store.count(`ip:${hash(req.socket.remoteAddress || '')}`) < Number(process.env.CASE_DAILY_LIMIT || 1) * 5,
        '今天的发起名额已用完，明天再来聊聊。',
        429,
        'daily_limit'
      );
      return await lock('create:' + sid, async () => {
        const messages = cleanMessages(b.messages);
        const analysis = await analyze(messages);
        const created = Date.now();
        const ownerToken = randomBytes(32).toString('hex');
        const c = {
          id: randomUUID(),
          owner: sid,
          ownerToken,
          ownerHash: hash(ownerToken),
          state: 'venting',
          messages,
          analysis,
          created,
          expires: created + 72 * 3600000,
          mode,
          shareAnswers: true,
          answers_A: {},
          answers_B: {},
          facts_ack_B: [],
          settle: { A: false, B: false },
          nicknames: { A: '嘉宾 A', B: '嘉宾 B' },
          intensity: 3,
          feedback: {}
        };
        store.save(c);
        store.increment(sid);
        store.increment(`ip:${hash(req.socket.remoteAddress || '')}`);
        return respond(res, 201, visible(c, 'A'));
      });
    }

    const resumeMatch = p.match(/^\/api\/resumptions\/([a-f0-9]{64})\/claim$/);
    if (resumeMatch && req.method === 'POST') {
      const token = resumeMatch[1];
      const id = url.searchParams.get('case') || b.case;
      requireThat(typeof id === 'string', '缺少本局编号。', 404);
      const c = store.get(id);
      requireThat(c && c.ownerHash === hash(token), '回看链接已失效或本局已删除。', 410, 'gone');
      requireThat(c.bSession !== sid, '当前浏览器已是嘉宾 B，请换一个浏览器使用发起人链接。', 409);
      c.owner = sid;
      store.save(c);
      return respond(res, 200, visible(c, 'A'));
    }

    const invitation = p.match(/^\/api\/invitations\/([a-f0-9]{64})(?:\/(claim|decline))?$/);
    if (invitation) {
      const token = invitation[1];
      const id = url.searchParams.get('case') || b.case;
      requireThat(typeof id === 'string', '邀请缺少本局编号。', 404);
      const c = store.get(id);
      requireThat(c && c.inviteHash === hash(token), '邀请已到期或这局已删除。', 410, 'gone');
      if (req.method === 'GET' && !invitation[2]) {
        return respond(res, 200, {
          id: c.id,
          title: caseTitle(c),
          expires: c.expires,
          mode: c.mode,
          claimed: Boolean(c.bSession),
          own: c.owner === sid,
          joined: c.bSession === sid,
          declined: !!c.declined,
          timelineCount: (c.analysis?.timeline || []).length,
          lines: (c.ep1?.lines || []).filter(l => l.stance === 'B').slice(0, 2)
        });
      }
      requireThat(req.method === 'POST', '不支持此操作。', 405);
      requireThat(c.owner !== sid, '这是你发起的观察，请把链接发给 TA；测试时请用另一个浏览器。', 409, 'owner');
      requireThat(!c.bSession || c.bSession === sid, '本局已有人回应，只有认领邀请的浏览器可以继续。', 409, 'claimed');
      requireThat(!c.declined, '这份邀请已结束。', 410);
      if (invitation[2] === 'decline') {
        requireThat(!c.bSession, '你已加入本局，可在页面底部删除整局。', 409);
        c.declined = true;
        c.state = 'finale';
        c.finale = {
          facts: { agreed: [], disputed: c.analysis.facts.map(f => f.summary), items: c.analysis.facts },
          timeline: annotateTimeline(c),
          vote: { A: null, B: null, total: 0, ballots: [], summary: 'B 选择不参与，观察团只看了上半集，不作单方站队。' },
          next_steps: { A: '给彼此一点冷却空间，只用一句话说出你真正的期待，不追问结果。', B: '' },
          unilateral: true
        };
        store.save(c);
        return respond(res, 200, { declined: true });
      }
      requireThat(invitation[2] === 'claim' && ['sent', 'sorting_B'].includes(c.state), '邀请暂不可用。', 409);
      requireThat(b.consent === true && b.adult === true, '请先确认已满 18 岁并同意参与。');
      c.bSession = sid;
      c.state = 'sorting_B';
      store.save(c);
      return respond(res, 200, visible(c, 'B'));
    }

    const match = p.match(/^\/api\/cases\/([a-f0-9-]{36})(?:\/(\w+))?$/);
    if (match) {
      const { c, role } = readCase(match[1], sid);
      const action = match[2];
      if (req.method === 'GET' && !action) return respond(res, 200, visible(c, role));
      if (req.method === 'DELETE' && !action) {
        requireThat(!active.has(c.id), '观察团正在整理，请稍后再删除。', 409);
        store.delete(c.id);
        return respond(res, 200, { deleted: true });
      }
      requireThat(req.method === 'POST', '不支持此操作。', 405);
      if (action === 'vent') {
        requireThat(role === 'A' && c.state === 'venting', '当前不能提交吐槽。', 409);
        checkRisk(str(b.text));
        c.vent = redact(str(b.text));
        c.state = 'sorting_A';
        store.save(c);
        return respond(res, 200, visible(c, role));
      }
      if (action === 'episode1') {
        requireThat(role === 'A' && ['venting', 'sorting_A'].includes(c.state), '当前不能开始第一期。', 409);
        return await lock(c.id, async () => {
          if (typeof b.vent === 'string') {
            checkRisk(str(b.vent));
            c.vent = redact(str(b.vent));
          }
          c.answers_A = validateAnswers(c.analysis.questions, b.answers);
          requireThat(Number.isInteger(b.intensity) && b.intensity >= 1 && b.intensity <= 5, '请选择情绪强度。');
          c.intensity = b.intensity;
          c.ep1 = await episode(c, 1);
          c.state = 'ep1_live';
          store.save(c);
          return respond(res, 200, visible(c, role));
        });
      }
      if (action === 'invite') {
        requireThat(role === 'A' && ['ep1_live', 'sent', 'sorting_B'].includes(c.state), '当前不能生成邀请。', 409);
        if (c.state === 'sorting_B') {
          return respond(res, 200, {
            url: `${publicURL}/join/${c.inviteToken}?case=${c.id}`,
            resumeUrl: c.ownerToken ? `${publicURL}/resume/${c.ownerToken}?case=${c.id}` : undefined,
            expires: c.expires,
            shareAnswers: c.shareAnswers
          });
        }
        c.shareAnswers = b.shareAnswers !== false;
        if (!c.inviteToken) {
          c.inviteToken = randomBytes(32).toString('hex');
          c.inviteHash = hash(c.inviteToken);
        }
        c.state = 'sent';
        store.save(c);
        return respond(res, 200, {
          url: `${publicURL}/join/${c.inviteToken}?case=${c.id}`,
          resumeUrl: c.ownerToken ? `${publicURL}/resume/${c.ownerToken}?case=${c.id}` : undefined,
          expires: c.expires,
          shareAnswers: c.shareAnswers
        });
      }
      if (action === 'respond') {
        requireThat(role === 'B' && c.state === 'sorting_B', '当前不能提交回应。', 409);
        return await lock(c.id, async () => {
          requireThat(Array.isArray(b.facts) && b.facts.length === c.analysis.facts.length, '请逐条核对事实。');
          requireThat(
            new Set(b.facts.map(f => f.issue_id)).size === c.analysis.facts.length &&
              c.analysis.facts.every(f => b.facts.some(a => a.issue_id === f.id && ['yes', 'no', 'but'].includes(a.ack))),
            '事实回应不完整。'
          );
          c.facts_ack_B = b.facts.map(f => {
            checkRisk(str(f.note));
            return { issue_id: f.issue_id, ack: f.ack, note: redact(str(f.note, 1000)) };
          });
          const questions = c.analysis.questions.filter(q => ['hurt', 'expect', 'wish'].includes(q.id));
          c.answers_B = validateAnswers(questions, b.answers);
          c.ep2 = await episode(c, 2);
          c.finale = makeFinale(c, c.ep2);
          c.state = 'ep2_live';
          store.save(c);
          return respond(res, 200, visible(c, role));
        });
      }
      if (action === 'finale') {
        requireThat(['ep2_live', 'finale', 'settled'].includes(c.state), '结局还没准备好。', 409);
        if (c.state === 'ep2_live') c.state = 'finale';
        store.save(c);
        return respond(res, 200, visible(c, role));
      }
      if (action === 'accept') {
        requireThat(['finale', 'settled'].includes(c.state) && !c.finale.unilateral, '双方参与后才能接受和解。', 409);
        if (typeof b.nickname === 'string' && b.nickname.trim()) {
          checkRisk(str(b.nickname, 20));
          c.nicknames ||= { A: '嘉宾 A', B: '嘉宾 B' };
          c.nicknames[role] = redact(str(b.nickname, 16));
        }
        c.settle[role] = true;
        if (c.settle.A && c.settle.B) {
          c.state = 'settled';
          c.settledAt = Date.now();
        }
        store.save(c);
        return respond(res, 200, visible(c, role));
      }
      if (action === 'feedback') {
        requireThat(Number.isInteger(b.score) && b.score >= 1 && b.score <= 5, '请选择 1–5 分。');
        c.feedback[role] = b.score;
        store.save(c);
        return respond(res, 200, { ok: true });
      }
    }
    throw new AppError('没有找到这个入口。', 404);
  } catch (e) {
    const expected = e instanceof AppError;
    if (!expected) console.error('request_failed', e.name);
    respond(res, expected ? e.status : 500, {
      error: expected ? e.message : '观察室暂时出了点小状况，请重试。',
      code: expected ? e.code : 'internal'
    });
  }
};

const server = http.createServer(handler);
if (process.env.OBSERVER_NO_LISTEN !== 'true') {
  server.listen(port, host, () => console.log(`观察室 http://${host}:${port} · ${mode === 'demo' ? '演示模式' : 'AI 模式'}`));
}
server.on('error', e => {
  console.error(e.code === 'EPERM' ? '当前环境禁止监听端口；请在本机终端运行 npm start。' : `服务启动失败：${e.code}`);
  process.exitCode = 1;
});
process.on('SIGTERM', () =>
  server.close(() => {
    store.close();
    process.exit(0);
  })
);
