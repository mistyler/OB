import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {client} from './harness.mjs';
const dir=await mkdtemp(path.join(tmpdir(),'observer-fixture-'));Object.assign(process.env,{DATA_DIR:dir,OBSERVER_NO_LISTEN:'true',AI_MODE:'demo',CASE_DAILY_LIMIT:'20'});
const {handler}=await import('../server/index.mjs');const {store}=await import('../server/store.mjs');const A=client(handler),B=client(handler),out={};
const text='我：今晚不是说好一起吃饭吗？\nTA：临时有点事，晚一点。\n我：那你提前告诉我一声呀，我一直在等。\nTA：我刚刚才知道。\n我：你每次都这样。\nTA：我不是故意的。\n我：算了，随便你。\nTA：我晚点再和你说。';
async function record(name,who,url,body){const r=await who(url,body?'POST':'GET',body);if(r.status>=400)throw new Error(JSON.stringify(r));out[name]=r.body;return r.body;}
await record('config',A,'/api/config');const parsed=await record('parsed',A,'/api/parse',{text,consent:true,adult:true});const c=await record('created',A,'/api/cases',{messages:parsed.messages,adult:true,consent:true});const base='/api/cases/'+c.id;
await record('vented',A,base+'/vent',{text:''});const answers=Object.fromEntries(c.analysis.questions.map(q=>[q.id,q.options[0]]));await record('ep1',A,base+'/episode1',{answers,intensity:3});const invite=await record('invite',A,base+'/invite',{shareAnswers:true});await record('sent',A,base);
const u=new URL(invite.url);const join='/api/invitations/'+u.pathname.split('/')[2];await record('preview',B,join+u.search);await record('claimed',B,join+'/claim'+u.search,{consent:true,adult:true});await record('responded',B,base+'/respond',{answers:Object.fromEntries(c.analysis.questions.filter(q=>['hurt','expect','wish'].includes(q.id)).map(q=>[q.id,q.options[0]])),facts:c.analysis.facts.map(f=>({issue_id:f.id,ack:'yes',note:''}))});await record('finale',A,base+'/finale',{});await record('acceptedA',A,base+'/accept',{});await record('settled',B,base+'/accept',{});await writeFile('.output/ui-fixture.json',JSON.stringify(out));store.close();await rm(dir,{recursive:true,force:true});
