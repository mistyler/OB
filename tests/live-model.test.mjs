import test from 'node:test';
import assert from 'node:assert/strict';
import {parseText,makeAnalysis,demoEpisode,ROLES} from '../server/domain.mjs';
Object.assign(process.env,{AI_MODE:'live',AI_API_KEY:'test-key-never-sent',AI_MODEL:'test-model',AI_PROVIDER_PRIVACY_CONFIRMED:'true'});
const {analyze,episode}=await import('../server/model.mjs');
const messages=parseText('我：我想提前知道安排\nTA：我可以说明原因');const analysis=makeAnalysis(messages);
let next;
const originalFetch=globalThis.fetch;
globalThis.fetch=async()=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(next)}}],usage:{total_tokens:120}}),{status:200});
test('live analysis verifies source quotes and exposes usage without inventing facts',async()=>{
  next={...analysis,timeline:['A 提出了对安排的期待']};const a=await analyze(messages);assert.equal(a.usage.total_tokens,120);assert.equal(a.facts[0].quote,messages[0].text);
  next={...analysis,timeline:[],hot_lines:[{who:'B',text:'聊天里不存在的话'}]};await assert.rejects(analyze(messages),/原文核对/);
});
test('live observation rejects unfair stance balance, unsafe labels and invented voter identities',async()=>{
  const c={messages,analysis,answers_A:{expect:'解释一下原因'},intensity:3};
  next=demoEpisode(c,1);let ep=await episode(c,1);assert.equal(ep.mode,'live');assert.equal(ep.usage.total_tokens,120);
  next={...next,lines:next.lines.map(l=>({...l,stance:'A'}))};await assert.rejects(episode(c,1),/公平/);
  next=demoEpisode(c,1);next.lines[1].text='你是回避型';await assert.rejects(episode(c,1),/内容检查/);
  c.facts_ack_B=c.analysis.facts.map(f=>({issue_id:f.id,ack:'yes',note:''}));c.answers_B={expect:'解释一下原因'};c.ep1=demoEpisode(c,1);
  next={...demoEpisode(c,2),votes:ROLES.filter(x=>x!=='主持人').map(who=>({who,for:'A',reason:'共同确认的内容'})),next_steps:{A:'用一句话说出期待',B:'用一句话说明想法'}};
  ep=await episode(c,2);assert.equal(ep.votes.length,6);
  next.votes[0].who='其他角色';await assert.rejects(episode(c,2),/投票格式/);
});
test('provider privacy confirmation is required before a live call',async()=>{
  process.env.AI_PROVIDER_PRIVACY_CONFIRMED='false';await assert.rejects(analyze(messages),/留存/);process.env.AI_PROVIDER_PRIVACY_CONFIRMED='true';
});
test.after(()=>{globalThis.fetch=originalFetch;});
