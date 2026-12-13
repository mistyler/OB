import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { client } from './harness.mjs';

const dir = await mkdtemp(join(tmpdir(), 'observer-tests-'));
Object.assign(process.env, { DATA_DIR: dir, DATA_KEY: 'a'.repeat(64), AI_MODE: 'demo', CASE_DAILY_LIMIT: '20', OBSERVER_NO_LISTEN: 'true' });
const { handler } = await import('../server/index.mjs');
const { store } = await import('../server/store.mjs');
const A = client(handler), B = client(handler), C = client(handler), D = client(handler);
let id, invite, resumeUrl, first;

test('complete A/B flow with timeline, OG preview, resumption link, disputed facts and symmetric acceptance', async t => {
  await t.test('one-step or two-step A setup works; previews inject OG tags without claiming invitation', async () => {
    const parsed = await A('/api/parse', 'POST', { adult: true, consent: true, text: '我：随便你\nTA：我想解释一下\n我：我希望先说一声\nTA：可以' });
    assert.equal(parsed.status, 200);
    const denied = await A('/api/cases', 'POST', { messages: parsed.body.messages, consent: false, adult: true });
    assert.equal(denied.status, 400);
    const created = await A('/api/cases', 'POST', { messages: parsed.body.messages, consent: true, adult: true });
    assert.equal(created.status, 201);
    id = created.body.id;
    resumeUrl = new URL(created.body.resumeUrl);
    assert(created.body.analysis.timeline.length >= 2);
    assert.equal((await B('/api/cases/' + id)).status, 403);
    assert.equal((await A('/api/cases/' + id + '/accept', 'POST', {})).status, 409);

    const answers = Object.fromEntries(created.body.analysis.questions.map(q => [q.id, q.options[0]]));
    answers.expect = '只想说出这条私密期待ZXQ';
    first = (await A('/api/cases/' + id + '/episode1', 'POST', { vent: '只有A知道的吐槽内容HIDDEN', answers, intensity: 4 })).body;
    assert.equal(first.state, 'ep1_live');
    assert(JSON.stringify(first.ep1.lines).includes('只有A知道的吐槽内容HIDDEN'));

    const result = await A('/api/cases/' + id + '/invite', 'POST', { shareAnswers: false });
    assert.equal(result.status, 200);
    invite = new URL(result.body.url);

    // Dynamic OG meta tags rendered for invite HTML
    const htmlPage = await B(invite.pathname + invite.search);
    assert.equal(htmlPage.status, 200);
    assert(String(htmlPage.body).includes('og:title') && String(htmlPage.body).includes('观察员替你说话了'));

    const preview = await B('/api/invitations/' + invite.pathname.split('/')[2] + invite.search);
    assert.equal(preview.body.claimed, false);
    const preview2 = await C('/api/invitations/' + invite.pathname.split('/')[2] + invite.search);
    assert.equal(preview2.body.claimed, false);
  });

  await t.test('initiator can recover session on a new browser via resumeUrl', async () => {
    const token = resumeUrl.pathname.split('/')[2];
    const reclaimed = await D('/api/resumptions/' + token + '/claim' + resumeUrl.search, 'POST', {});
    assert.equal(reclaimed.status, 200);
    assert.equal(reclaimed.body.role, 'A');
  });

  await t.test('first active responder owns B; third browser and initiator cannot impersonate B', async () => {
    const route = '/api/invitations/' + invite.pathname.split('/')[2] + '/claim' + invite.search;
    assert.equal((await D(route, 'POST', { adult: true, consent: true })).status, 409);
    const claim = await B(route, 'POST', { adult: true, consent: true });
    assert.equal(claim.status, 200);
    assert.equal(claim.body.role, 'B');
    assert.equal(claim.body.answers_A, undefined);
    assert.equal(claim.body.inviteToken, undefined);
    assert.equal(claim.body.owner, undefined);
    assert(!JSON.stringify(claim.body).includes('只想说出这条私密期待ZXQ'));
    assert(!JSON.stringify(claim.body).includes('只有A知道的吐槽内容HIDDEN'));
    assert.equal(claim.body.intensity, undefined);
    assert.equal(claim.body.ep1.usage, undefined);
    assert.equal((await C(route, 'POST', { adult: true, consent: true })).status, 409);
  });

  await t.test('rejects forged fact IDs, computes transparent votes when consensus exists, and annotates timeline', async () => {
    const c = (await B('/api/cases/' + id)).body;
    const answers = Object.fromEntries(c.analysis.questions.filter(q => ['hurt', 'expect', 'wish'].includes(q.id)).map(q => [q.id, q.options[1] || q.options[0]]));
    const facts = c.analysis.facts.map((f, i) => ({ issue_id: f.id, ack: i === 0 ? 'yes' : i === 1 ? 'no' : 'but', note: i ? '我有另一种理解' : '' }));
    const invalid = await B('/api/cases/' + id + '/respond', 'POST', { answers, facts: facts.map(f => ({ ...f, issue_id: 'invalid' })) });
    assert.equal(invalid.status, 400);

    const responded = await B('/api/cases/' + id + '/respond', 'POST', { answers, facts });
    assert.equal(responded.status, 200);
    assert.equal(responded.body.state, 'ep2_live');
    assert.equal(responded.body.finale.facts.agreed.length, 1);
    assert.equal(responded.body.finale.facts.disputed.length, 2);
    assert(responded.body.ep2.lines.some(l => l.flip));
    assert.equal(responded.body.finale.vote.total, 6);
    assert(responded.body.finale.timeline.length >= 2);
    assert.equal((await D('/api/cases/' + id)).body.facts_ack_B[1].note, '我有另一种理解');
  });

  await t.test('only both acceptances produce reconciliation with custom nicknames; either party may delete', async () => {
    await B('/api/cases/' + id + '/finale', 'POST', {});
    const acceptA = await D('/api/cases/' + id + '/accept', 'POST', { nickname: '阿泽' });
    assert.equal(acceptA.body.state, 'finale');
    assert.equal(acceptA.body.settle.A, true);
    assert.equal(acceptA.body.nicknames.A, '阿泽');
    const acceptB = await B('/api/cases/' + id + '/accept', 'POST', { nickname: '小满' });
    assert.equal(acceptB.body.state, 'settled');
    assert.equal(acceptB.body.settle.B, true);
    assert.equal((await B('/api/cases/' + id + '/feedback', 'POST', { score: 5 })).status, 200);
    assert.equal((await B('/api/cases/' + id, 'DELETE', {})).status, 200);
    assert.equal((await D('/api/cases/' + id)).status, 410);
  });
});

test('security: cross-origin mutations, oversized/invalid input and risk exits', async () => {
  assert.equal((await A('/api/parse', 'POST', { adult: true, consent: true, text: '我：你好\n你：好的' }, { origin: 'https://evil.example' })).status, 403);
  const risk = await A('/api/parse', 'POST', { adult: true, consent: true, text: '我：我想自杀\nTA：我陪你' });
  assert.equal(risk.status, 422);
  assert.equal(risk.body.code, 'risk');
  assert.equal((await A('/api/parse', 'POST', { adult: true, consent: true, images: ['data:image/jpeg;base64,abc'] })).status, 503);
});

test('encrypted at rest, expiry hard deletion and quota persist independently of case deletion', async () => {
  const c = { id: 'expiry-test', owner: 'a', expires: Date.now() + 10000, messages: [{ adult: true, consent: true, text: 'a-private-secret' }] };
  store.save(c);
  assert(!(await readFile(join(dir, 'cases.sqlite'))).includes(Buffer.from('a-private-secret')));
  c.expires = Date.now() - 1000;
  store.save(c);
  assert.equal(store.get(c.id), null);
  assert(store.count('anything') === 0);
  store.increment('quota');
  assert.equal(store.count('quota'), 1);
});

test('declining produces a clearly unilateral ending without a settlement button', async () => {
  const c = structuredClone(first);
  c.id = '11111111-1111-4111-8111-111111111111';
  const { createHash } = await import('node:crypto');
  const token = 'b'.repeat(64);
  c.inviteHash = createHash('sha256').update(token).digest('hex');
  c.inviteToken = token;
  c.state = 'sent';
  c.owner = 'nobody';
  delete c.role;
  store.save(c);
  const out = await C('/api/invitations/' + token + '/decline?case=' + c.id, 'POST', {});
  assert.equal(out.status, 200);
  const saved = store.get(c.id);
  assert.equal(saved.finale.unilateral, true);
  assert.equal(saved.settle.A, false);
  assert.match(saved.finale.vote.summary, /上半集/);
});

test.after(async () => {
  store.close();
  await rm(dir, { recursive: true, force: true });
});
