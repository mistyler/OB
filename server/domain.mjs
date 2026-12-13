import { randomUUID } from 'node:crypto';

export const ROLES = ['主持人', '老陈', '小满', '刀姐', '阿律', '黛玉', '大橘'];
export const FORBIDDEN = /回避型|焦虑型|煤气灯|PUA|NPD|被动攻击|操控|分手|冷静期|拉黑/i;

export class AppError extends Error {
  constructor(message, status = 400, code = 'invalid') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function requireThat(condition, message, status = 400, code = 'invalid') {
  if (!condition) throw new AppError(message, status, code);
}

export const str = (value, max = 2000) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export const clip = (value, max = 38) => {
  const clean = str(value, 500).replace(/\s+/g, ' ');
  return clean.length > max ? clean.slice(0, max - 1) + '…' : clean;
};

export function risks(text) {
  const rules = {
    violence: /打死|杀了|杀你|揍你|家暴|掐脖|持刀|威胁.*(?:伤害|杀)|打了我|打我|打你|殴打|强奸/,
    self_harm: /自杀|自残|不想活|割腕|跳楼|结束生命/,
    minor: /未成年|初[一二三中]|高[一二三中]|小学|校服|[1-9]年级|(?:我|今年|才|他|她)(?:[0-9]|1[0-7])岁/,
    legal: /起诉|律师函|财产纠纷|诈骗|报警|离婚|抚养权|欠款|借款|转账.*不还/
  };
  return Object.entries(rules).filter(([, r]) => r.test(text)).map(([key]) => key);
}

export function checkRisk(text) {
  const flags = risks(text);
  if (flags.length) throw new AppError('这件事需要更认真地照顾，暂不进入观察室。', 422, 'risk');
}

export function redact(text) {
  return str(text, 50000)
    .replace(/(?:\+?86[- ]?)?1[3-9]\d{9}/g, '[手机号]')
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, '[邮箱]')
    .replace(/\b\d{17}[\dXx]\b/g, '[证件号]')
    .replace(/(?:https?:\/\/|www\.)[^\s]+/g, '[链接]')
    .replace(/(?:微信号|wx号|QQ号)\s*[:：]?\s*[a-zA-Z0-9_-]{5,}/gi, '[联系方式]')
    .replace(/(?<=[在去到回进离开])[\u4e00-\u9fa5A-Za-z]{2,8}(?:有限公司|公司|集团|大学|中学)/g, '[机构]');
}

const FRICTION_RE = /随便|算了|总是|每次|从来|不回|一直等|为什么|到底|敷衍|意思|故意|不想说|烦|忙|晚一点|又这样/;

export function parseText(raw) {
  checkRisk(raw);
  requireThat(typeof raw === 'string' && raw.trim().length >= 4, '请放入至少两条真实对话。');
  requireThat(raw.length <= 50000, '聊天内容最多 50,000 字。');

  const lines = raw
    .replace(/\r/g, '')
    .split('\n')
    .map(x => x.trim())
    .filter(x => x && !/^[-—=]{3,}$/.test(x) && !/^(?:以上是打招呼的内容|查看更多消息)$/.test(x));

  const speakers = new Map();
  let pending = null;
  const messages = [];
  let recognizedPrefix = false;

  for (const line of lines) {
    // Standalone timestamp line like "昨天 20:15" or "2026-11-08 10:30"
    if (/^(?:昨天|今天|前天|星期[一二三四五六日天]\s*)?\d{1,2}:\d{2}(?::\d{2})?$/.test(line)) {
      pending = { ...(pending || {}), ts: line };
      continue;
    }
    const heading = line.match(/^(.{1,24}?)\s+((?:\d{4}[-/]\d{1,2}[-/]\d{1,2}\s+|(?:昨天|今天|前天)\s*)?\d{1,2}:\d{2}(?::\d{2})?)$/);
    if (heading) {
      recognizedPrefix = true;
      pending = { name: heading[1].trim(), ts: heading[2].trim() };
      continue;
    }
    const match = line.match(/^(?:\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s*)?([^:：\n]{1,20})[:：]\s*(.+)$/);
    const name = match?.[2]?.trim() || pending?.name;
    if (name) {
      recognizedPrefix = true;
      if (!speakers.has(name)) speakers.set(name, speakers.size === 0 ? 'A' : 'B');
      requireThat(speakers.size <= 2, '目前只接待两位嘉宾，请移除群聊中的其他发言人。');
      messages.push({
        id: randomUUID(),
        who: speakers.get(name),
        text: match?.[3] || line,
        ts: match?.[1] || pending?.ts || '',
        type: 'text'
      });
      if (match) pending = null;
    } else if (messages.length && recognizedPrefix) {
      messages[messages.length - 1].text += '\n' + line;
    }
  }

  // Fallback: user pasted multiple raw bubbles directly from chat without "我：" / "TA：" prefixes
  if (!recognizedPrefix) {
    requireThat(lines.length >= 2, '没有识别出发言人。请粘贴至少两行对话，或按“我：内容”分行。');
    return lines.slice(0, 500).map((line, i) => ({
      id: randomUUID(),
      who: i % 2 === 0 ? 'B' : 'A',
      text: redact(line),
      ts: '',
      type: 'text',
      autoAssigned: true
    }));
  }

  requireThat(messages.length >= 2 && speakers.size === 2, '请包含两位嘉宾的发言，格式如“我：你好”换行“TA：你好”。');
  const namesToMask = [...speakers.keys()].filter(n => !['我', '你', '他', '她', 'A', 'B', 'TA', 'ta', '嘉宾A', '嘉宾B'].includes(n));
  return messages.map(m => ({
    ...m,
    text: redact(namesToMask.reduce((t, n) => t.split(n).join('TA'), m.text))
  }));
}

export function cleanMessages(input) {
  requireThat(Array.isArray(input) && input.length >= 2 && input.length <= 500, '请提供 2–500 条对话。');
  checkRisk(input.map(m => m.text).join('\n'));
  requireThat(
    input.every(m => ['A', 'B'].includes(m.who) && typeof m.text === 'string' && m.text.trim().length > 0 && m.text.length <= 5000),
    '对话格式不正确。'
  );
  requireThat(new Set(input.map(m => m.who)).size === 2, '请包含双方的发言，可点击气泡切换发言人。');
  return input.map(m => ({
    id: m.id && typeof m.id === 'string' ? m.id : randomUUID(),
    who: m.who,
    text: redact(m.text),
    ts: str(m.ts, 30),
    type: 'text'
  }));
}

export function normalizeTimeline(rawTimeline, messages = []) {
  if (!Array.isArray(rawTimeline) || !rawTimeline.length) return buildTimeline(messages);
  return rawTimeline.slice(0, 12).map((item, idx) => {
    if (typeof item === 'string') {
      return {
        id: `tl-${idx + 1}`,
        step: String(idx + 1).padStart(2, '0'),
        tag: idx === 0 ? '起因' : idx === rawTimeline.length - 1 ? '当前节点' : '经过',
        who: item.startsWith('B') ? 'B' : item.startsWith('A') ? 'A' : 'both',
        ts: '',
        event: redact(str(item, 500)),
        quote: '',
        hot: FRICTION_RE.test(item)
      };
    }
    return {
      id: str(item.id, 40) || `tl-${idx + 1}`,
      step: String(idx + 1).padStart(2, '0'),
      tag: str(item.tag, 16) || '节点',
      who: ['A', 'B', 'both'].includes(item.who) ? item.who : 'both',
      ts: str(item.ts, 30),
      event: redact(str(item.event || item.text, 500)),
      quote: redact(str(item.quote, 240)),
      msgIndex: Number.isInteger(item.msgIndex) ? item.msgIndex : undefined,
      hot: Boolean(item.hot)
    };
  });
}

export function buildTimeline(messages) {
  if (!messages.length) return [];
  const picked = new Map();
  const add = (idx, tag, hot = false) => {
    if (idx < 0 || idx >= messages.length) return;
    if (!picked.has(idx) || hot) picked.set(idx, { idx, tag, hot });
  };

  add(0, '起因');
  const firstCounter = messages.findIndex(m => m.who !== messages[0].who);
  if (firstCounter > 0) add(firstCounter, '初步回应');

  messages.forEach((m, idx) => {
    if (idx > 0 && idx < messages.length - 1 && FRICTION_RE.test(m.text)) {
      add(idx, /每次|总是|从来/.test(m.text) ? '矛盾升级' : /随便|算了|不想说/.test(m.text) ? '情绪拐点' : '争点出现', true);
    }
  });

  add(messages.length - 1, messages.length > 2 ? '当前停滞点' : '末尾回应', FRICTION_RE.test(messages.at(-1).text));

  const sorted = [...picked.values()].sort((a, b) => a.idx - b.idx).slice(0, 6);
  return sorted.map((node, i) => {
    const m = messages[node.idx];
    const speaker = m.who === 'A' ? '嘉宾 A' : '嘉宾 B';
    const actionVerb =
      node.tag === '起因'
        ? '发起话题'
        : node.tag === '初步回应'
          ? '给出回应'
          : node.hot
            ? '出现情绪张力句'
            : '继续沟通';
    return {
      id: m.id || `tl-${i + 1}`,
      step: String(i + 1).padStart(2, '0'),
      msgIndex: node.idx + 1,
      tag: node.tag,
      who: m.who,
      ts: m.ts || `第 ${node.idx + 1} 句`,
      event: `${speaker}${actionVerb}：「${clip(m.text, 48)}」`,
      quote: m.text,
      hot: node.hot
    };
  });
}

export function scoreMessage(m, idx, total) {
  let score = 0;
  if (/随便|算了|不想说|懒得/.test(m.text)) score += 5;
  if (/每次|总是|从来|又这样/.test(m.text)) score += 4;
  if (/不回|一直等|提前|为什么|到底|敷衍/.test(m.text)) score += 3;
  if (/晚一点|临时|忙|不是故意/.test(m.text)) score += 2;
  if (/[？?!！]/.test(m.text)) score += 1;
  if (idx === total - 1 || idx === total - 2) score += 1;
  return score;
}

export function makeAnalysis(messages) {
  const ranked = messages
    .map((m, idx) => ({ m, idx, s: scoreMessage(m, idx, messages.length) }))
    .sort((a, b) => b.s - a.s || a.idx - b.idx);

  // Pick up to 3 key lines, ensuring both A and B have representation when possible
  const chosen = [];
  for (const item of ranked) {
    if (chosen.length < 3 && !chosen.some(c => c.m.text === item.m.text)) chosen.push(item);
  }
  if (chosen.length >= 2 && new Set(chosen.map(c => c.m.who)).size === 1) {
    const other = ranked.find(item => item.m.who !== chosen[0].m.who);
    if (other) chosen[chosen.length - 1] = other;
  }
  const orderedFacts = [...chosen].sort((a, b) => a.idx - b.idx);

  const facts = orderedFacts.map(({ m, idx }) => ({
    id: m.id,
    who: m.who,
    index: idx + 1,
    quote: m.text,
    text: `第 ${idx + 1} 句 · 嘉宾 ${m.who} 说：「${clip(m.text, 44)}」`,
    summary: `第 ${idx + 1} 句（嘉宾 ${m.who}）：「${clip(m.text, 40)}」`
  }));

  const hot_lines = chosen.map(({ m }) => ({ who: m.who, text: m.text }));
  const timeline = buildTimeline(messages);

  const questions = [
    {
      id: 'hurt',
      text: '这段回放里，最扎你的是哪一句？',
      hint: '选最让你上头的那句原话，观察团会重点拆解。',
      options: chosen.map(({ m }) => `「${clip(m.text, 42)}」`)
    },
    {
      id: 'expect',
      text: '那一刻，你心里其实想要 TA 怎么做？',
      hint: '把没说出口的期待亮出来。',
      options: ['先道个歉、认个态度', '把具体原因解释清楚', '先哄哄我、接住我的情绪']
    },
    ...(messages.length >= 8
      ? [
          {
            id: 'history',
            text: '类似卡壳的场景，在你们之间常见吗？',
            hint: '仅作为你的视角参考，不直接推定为既定事实。',
            options: ['第一次遇到', '偶尔有过几次', '反复卡住的老问题了']
          }
        ]
      : []),
    {
      id: 'wish',
      text: '看完这一期，你最希望往哪个方向迈一步？',
      hint: '决定大结局行动卡的落点。',
      options: ['找个台阶好好和好', '让 TA 真正懂我为什么难受', '先把这次的分歧掰扯明白']
    }
  ].map(q => ({ ...q, options: [...q.options, '都不是，我说两句'] }));

  return {
    timeline,
    hot_lines,
    facts,
    questions,
    issues: facts.map(f => ({ id: f.id, text: f.summary })),
    risk_flags: []
  };
}

export function validateAnswers(questions, answers) {
  requireThat(answers && typeof answers === 'object', '请选择最贴近你的回答。');
  const result = {};
  for (const q of questions) {
    const a = answers[q.id];
    requireThat(typeof a === 'string' && a.trim().length > 0 && a.length <= 1000, `请回答：${q.text}`);
    checkRisk(a);
    result[q.id] = redact(a);
  }
  return result;
}

export function calculateVote(votes) {
  const counts = { A: 0, B: 0 };
  for (const v of votes || []) if (Object.hasOwn(counts, v.for)) counts[v.for]++;
  const total = counts.A + counts.B;
  const pctA = total ? Math.round((counts.A / total) * 100) : null;
  return {
    A: pctA,
    B: total ? 100 - pctA : null,
    counts,
    total,
    ballots: Array.isArray(votes) ? votes : []
  };
}

export function demoEpisode(c, phase) {
  const tl = normalizeTimeline(c.analysis?.timeline, c.messages || []);
  const hot = c.analysis?.hot_lines?.[0]?.text || c.messages?.[0]?.text || '';
  const bMsg = c.messages?.find(m => m.who === 'B')?.text || '';
  const aHot = c.messages?.filter(m => m.who === 'A').find(m => FRICTION_RE.test(m.text))?.text || hot;
  const intense = (c.intensity || 3) >= 4;
  const ventSnippet = str(c.vent, 45);
  const expectA = str(c.answers_A?.expect, 36) || '被认真回应';
  const hurtA = str(c.answers_A?.hurt, 40) || `「${clip(hot, 28)}」`;

  if (phase === 1) {
    return {
      lines: [
        {
          who: '主持人',
          stance: 'neutral',
          text: `欢迎来到《观察室》上半集！编导已按聊天拉出 ${tl.length} 个严肃时间线节点。注意：目前我们只听到了嘉宾 A 的单方视角，投票箱暂时封存，观察团请开麦。`
        },
        {
          who: '小满',
          stance: 'A',
          text: ventSnippet
            ? `A 刚进门就倒苦水说“${ventSnippet}”，最扎心的是 ${hurtA}。其实那一刻想要的不过是「${expectA}」，干等落空换谁都会委屈。`
            : `看到 A 勾了 ${hurtA}，其实当时最想要的只是「${expectA}」。话没被接住的那一下，心确实会往下沉。`
        },
        {
          who: '刀姐',
          stance: 'neutral',
          text: intense
            ? `看时间线，矛盾是从期待落空滑向情绪话的。A 的委屈是真的，但重话一出，原本该讨论的具体问题反而被盖住了。`
            : `不是，我按时间线说句实在的：前面沟通具体事儿完全占理，但「${clip(aHot, 26)}」这话一甩出来，瞬间从解决问题变成情绪斗气，对方想递梯子都没处搁！`
        },
        {
          who: '老陈',
          stance: 'neutral',
          text: `对照时间线第 1 步和结尾看，俩人不是原则性大仇，纯粹是突发变动没同步到位，紧跟着一句气话把天聊死了。`
        },
        {
          who: '阿律',
          stance: 'B',
          text: `慢着，我必须替还没到场的嘉宾 B 举个牌！聊天里 B 提到「${clip(bMsg, 26)}」，当时到底遇到了什么突发状况？没听 B 讲完下半集，谁也别急着判。`
        },
        {
          who: '黛玉',
          stance: 'B',
          text: `同一句简短的话，在着急等待的人眼里是敷衍，在手忙脚乱的人手里可能是当时唯一能挤出来的回复。我想等 B 来把时间线空白补上。`
        },
        ...(!intense
          ? [
              {
                who: '大橘',
                stance: 'neutral',
                text: `笑死，我看回放翻译了一下：表面上火花带闪电，潜台词其实是“你快哄我一句这事就翻篇了”！赶紧把链接甩给 B 上麦对线！`
              }
            ]
          : [])
      ],
      votes: []
    };
  }

  // Phase 2: B has responded
  const acks = c.facts_ack_B || [];
  const agreedFacts = (c.analysis?.facts || []).filter(f => acks.some(a => a.issue_id === f.id && a.ack === 'yes'));
  const disputedAcks = acks.filter(a => a.ack !== 'yes');
  const noteB = disputedAcks.find(a => a.note)?.note || acks.find(a => a.note)?.note || '';
  const expectB = str(c.answers_B?.expect, 36) || '先把实际情况解释清楚';
  const wishA = str(c.answers_A?.wish, 30);
  const wishB = str(c.answers_B?.wish, 30);

  const flipTrigger = noteB
    ? `B 补充了当时背景：“${clip(noteB, 34)}”`
    : disputedAcks.length
      ? 'B 对部分语境提出了保留说明'
      : `B 爽快认下了全部 ${agreedFacts.length} 条关键对话事实`;

  const votes = agreedFacts.length
    ? [
        { who: '小满', for: 'A', reason: '等待与预期落空的情绪消耗更重' },
        { who: '阿律', for: 'A', reason: '变动发生时 A 确实处于信息被动方' },
        { who: '黛玉', for: 'A', reason: '气话背后是没被及时回应的不安' },
        { who: '老陈', for: 'B', reason: 'B 到场正面核对事实，愿意沟通修补' },
        { who: '刀姐', for: disputedAcks.length ? 'A' : 'B', reason: disputedAcks.length ? '事前同步缺位仍是核心导火索' : 'B 坦诚认领原话，反倒是气话拉高了门槛' },
        { who: '大橘', for: 'B', reason: '肯来下半集对口供，诚意分得给！' }
      ]
    : [];

  return {
    lines: [
      {
        who: '主持人',
        stance: 'neutral',
        text: `下半集嘉宾 B 已入座！时间线已合并双方的核对标记：共同确认 ${agreedFacts.length} 处，保留分歧 ${disputedAcks.length} 处。观察团请开启第二轮交锋！`
      },
      {
        who: '老陈',
        stance: 'B',
        text: `听完下半集我得改个口——${flipTrigger}。上半集单看字面觉得 B 太冷淡，放回完整时间线里看，确实有没顾上的难处，不是故意晾着人。`,
        flip: true
      },
      {
        who: '阿律',
        stance: 'A',
        text: `这轮我反过来替 A 说句公道话：就算 B 不是故意的，A 在不知情下干等、失落也是实打实的。原因能解释，但情绪账得认！`
      },
      {
        who: '小满',
        stance: 'B',
        text: `B 在问卷里选了想要「${expectB}」。其实被连环追问的时候，B 也很怕越描越黑，两边都在等一个安全的开口时机。`
      },
      {
        who: '刀姐',
        stance: 'neutral',
        text: `破案了各位！一个输在“变动没打提前量”，一个输在“一委屈就说反话堵路”。既然心愿都是「${clip(wishB || wishA || '把话说开', 16)}」，谁也别端着了！`
      },
      ...(!intense
        ? [
            {
              who: '大橘',
              stance: 'neutral',
              text: `好家伙，双向嘴硬现场！俩人心里想和好的进度条都拉到 99% 了，就差观察室给你们发张台阶卡了是吧？`
            }
          ]
        : [
            {
              who: '黛玉',
              stance: 'neutral',
              text: `把那句赌气的壳剥掉，底下全是在乎。顺着下面给你们拆好的小台阶，一人退半步就够了。`
            }
          ])
    ],
    votes,
    flip: { who: '老陈', trigger: flipTrigger },
    next_steps: {
      A: `把「${clip(aHot, 18)}」这句气话翻篇，直接发一句：“我当时其实是希望能「${clip(expectA, 16)}」，不是存心翻旧账。”`,
      B: noteB
        ? `把你刚在观察室补充的那句“${clip(noteB, 20)}”亲口发给 TA，再补一句：“让你白等这么久，换我也委屈。”`
        : `针对「${clip(bMsg || hot, 18)}」主动交代一句当时的具体原因，先肯定 TA 的等待，再聊下次怎么提前吱声。`
    }
  };
}

export function annotateTimeline(c) {
  const tl = normalizeTimeline(c.analysis?.timeline, c.messages || []);
  const acks = c.facts_ack_B || [];
  const facts = c.analysis?.facts || [];
  return tl.map(node => {
    const matchedFact = facts.find(f => f.id === node.id || (node.quote && f.quote === node.quote) || (node.msgIndex && f.index === node.msgIndex));
    const ack = matchedFact ? acks.find(a => a.issue_id === matchedFact.id) : null;
    if (!ack) return node;
    return {
      ...node,
      ack: ack.ack,
      bNote: ack.note || ''
    };
  });
}

export function makeFinale(c, episode) {
  const acks = c.facts_ack_B || [];
  const detailed = (c.analysis?.facts || []).map(f => {
    const found = acks.find(a => a.issue_id === f.id);
    return {
      id: f.id,
      who: f.who,
      index: f.index,
      quote: f.quote,
      summary: f.summary,
      ack: found?.ack || 'no',
      note: found?.note || ''
    };
  });

  const agreed = detailed.filter(f => f.ack === 'yes').map(f => f.summary);
  const disputed = detailed
    .filter(f => f.ack !== 'yes')
    .map(f => (f.note ? `${f.summary}（B 补充：${clip(f.note, 36)}）` : f.summary));

  const vote = calculateVote(agreed.length ? episode.votes : []);
  return {
    facts: { agreed, disputed, items: detailed },
    timeline: annotateTimeline(c),
    vote: {
      ...vote,
      summary: vote.total
        ? `共 ${vote.total} 位观察员基于双方确认的时间线事实投出关注倾向（主持人弃权）。比例代表“谁在这场沟通里承受了更多信息/情绪摩擦”，不代表输赢对错。`
        : '双方暂无共同确认的事实节点，观察团保持克制、不强行拼凑比例。'
    },
    next_steps: episode.next_steps || {
      A: '发一句“我当时真正期待的是……”，不替对方推定动机。',
      B: '发一句“当时真实的情况是……”，先回应等待的情绪。'
    },
    highlightQuote: episode.lines?.find(l => l.who === '刀姐' || l.flip)?.text || episode.lines?.[1]?.text || '',
    unilateral: false
  };
}

export function caseTitle(c) {
  const firstHot = c.analysis?.hot_lines?.[0]?.text || c.messages?.[0]?.text || '';
  return firstHot ? `「${clip(firstHot, 18)}」` : '关于好好说话的这一期';
}
