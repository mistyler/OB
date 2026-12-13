import test from 'node:test';
import assert from 'node:assert/strict';
import { parseText, makeAnalysis, annotateTimeline, risks, redact, calculateVote, demoEpisode } from '../server/domain.mjs';

test('parser maps names in memory, redacts PII without mangling normal chat phrases', () => {
  const messages = parseText('小林：我的电话是13812345678，test@example.com\n小王：小林，我在星河公司\n小林：我刚加完班出公司，随便你');
  assert.deepEqual(messages.map(m => m.who), ['A', 'B', 'A']);
  assert(!JSON.stringify(messages).includes('小林'));
  assert(!JSON.stringify(messages).includes('13812345678'));
  assert(!JSON.stringify(messages).includes('test@example.com'));
  assert(!JSON.stringify(messages).includes('星河公司'));
  assert(messages[2].text.includes('刚加完班出公司'));
});

test('supports WeChat timestamp headers, unlabeled multi-line fallback, and rejects single-line or group chats', () => {
  assert.equal(parseText('甲 2026-11-08 10:30:00\n你好\n乙 2026-11-08 10:31:00\n你好呀')[1].who, 'B');
  const auto = parseText('今晚不是说好一起吃饭吗？\n临时有点事，晚一点。\n那你提前说一声呀');
  assert.equal(auto.length, 3);
  assert.equal(auto[0].autoAssigned, true);
  assert.throws(() => parseText('这是没有说话人的文本'), /发言人/);
  assert.throws(() => parseText('甲：你好\n乙：你好\n丙：大家好'), /群聊/);
});

test('safety exits on high risk inputs before parsing', () => {
  for (const text of ['我要打死你', '我不想活了', '我今年17岁', '我想起诉你', '他打了我']) {
    assert(risks(text).length, text);
  }
  assert.throws(() => parseText('我：我今年17岁\nTA：你好'), e => e.code === 'risk');
});

test('builds structured serious timeline and concrete readable facts', () => {
  const messages = parseText('我：今晚不是说好一起吃饭吗？\nTA：临时有点事，晚一点。\n我：你每次都这样。\nTA：我刚刚才知道。');
  const a = makeAnalysis(messages);
  assert(a.timeline.length >= 2);
  assert(a.timeline.some(n => n.tag === '起因'));
  assert(a.facts.every(f => f.summary.includes('「') && !f.summary.includes('关于第')));
  assert.equal(a.questions.length, 3);
  assert(a.hot_lines.every(h => messages.some(m => m.text === h.text)));
  assert(a.questions.every(q => q.options.at(-1) === '都不是，我说两句'));

  const annotated = annotateTimeline({
    messages,
    analysis: a,
    facts_ack_B: a.facts.map((f, i) => ({ issue_id: f.id, ack: i === 0 ? 'yes' : 'but', note: i === 0 ? '' : '临时开会没看手机' }))
  });
  assert(annotated.some(n => n.ack === 'yes' || n.bNote === '临时开会没看手机'));
});

test('first episode reflects A vent & answers, protects absent party, and quiets humor at high intensity', () => {
  const messages = parseText('我：随便你\nTA：我想说清楚');
  const c = { messages, vent: '等了一晚上没准话', analysis: makeAnalysis(messages), intensity: 5, answers_A: { expect: '把具体原因解释清楚' } };
  const ep = demoEpisode(c, 1);
  assert(ep.lines.filter(l => l.stance === 'B').length >= 2);
  assert(!ep.lines.some(l => l.who === '大橘'));
  assert.match(ep.lines[0].text, /上半集/);
  assert(ep.lines.some(l => l.text.includes('等了一晚上没准话')));
  assert(ep.lines.some(l => l.text.includes('把具体原因解释清楚')));
  assert.deepEqual(ep.votes, []);
});

test('server computes ratios from votes, abstentions are not invented', () => {
  assert.equal(calculateVote([{ for: 'A' }, { for: 'B' }, { for: 'A' }]).A, 67);
  assert.equal(calculateVote([]).A, null);
});
