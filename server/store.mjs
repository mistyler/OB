import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync, chmodSync } from 'node:fs';
import path from 'node:path';
import { requireThat } from './domain.mjs';
const dir=path.resolve(process.env.DATA_DIR||'.data'); mkdirSync(dir,{recursive:true,mode:0o700});
let key=process.env.DATA_KEY;
if(!key) { requireThat(process.env.NODE_ENV!=='production','生产环境必须设置 DATA_KEY。',500); const file=path.join(dir,'dev.key'); if(!existsSync(file)) writeFileSync(file,randomBytes(32).toString('hex'),{mode:0o600}); key=readFileSync(file,'utf8').trim(); }
requireThat(/^[0-9a-f]{64}$/i.test(key),'DATA_KEY 必须是 64 位十六进制。',500);
const secret=Buffer.from(key,'hex');
const db=new DatabaseSync(path.join(dir,'cases.sqlite')); chmodSync(path.join(dir,'cases.sqlite'),0o600);
db.exec('PRAGMA secure_delete=ON; PRAGMA journal_mode=DELETE; CREATE TABLE IF NOT EXISTS cases(id TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL, payload TEXT NOT NULL); CREATE TABLE IF NOT EXISTS limits(key TEXT PRIMARY KEY, day TEXT NOT NULL, n INTEGER NOT NULL);');
function encrypt(data) { const iv=randomBytes(12); const cipher=createCipheriv('aes-256-gcm',secret,iv); const body=Buffer.concat([cipher.update(JSON.stringify(data)),cipher.final()]); return Buffer.concat([iv,cipher.getAuthTag(),body]).toString('base64'); }
function decrypt(data) { const buf=Buffer.from(data,'base64'); const cipher=createDecipheriv('aes-256-gcm',secret,buf.subarray(0,12)); cipher.setAuthTag(buf.subarray(12,28)); return JSON.parse(Buffer.concat([cipher.update(buf.subarray(28)),cipher.final()]).toString()); }
export const store={
  get(id) { const row=db.prepare('SELECT payload,expires FROM cases WHERE id=?').get(id); if(!row) return null; if(row.expires<=Date.now()) {this.delete(id); return null;} return decrypt(row.payload); },
  list(owner) { this.cleanup(); return db.prepare('SELECT payload FROM cases WHERE owner=? ORDER BY rowid DESC').all(owner).map(r=>decrypt(r.payload)); },
  save(c) { db.prepare('INSERT INTO cases(id,owner,expires,payload) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET expires=excluded.expires,payload=excluded.payload').run(c.id,c.owner,c.expires,encrypt(c)); },
  delete(id) { db.prepare('DELETE FROM cases WHERE id=?').run(id); },
  cleanup() { db.prepare('DELETE FROM cases WHERE expires<=?').run(Date.now()); db.prepare('DELETE FROM limits WHERE day<?').run(new Date().toISOString().slice(0,10)); },
  count(key) { return db.prepare('SELECT n FROM limits WHERE key=? AND day=?').get(key,new Date().toISOString().slice(0,10))?.n||0; },
  increment(key) { const day=new Date().toISOString().slice(0,10); db.prepare('INSERT INTO limits(key,day,n) VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET n=CASE WHEN day=excluded.day THEN n+1 ELSE 1 END, day=excluded.day').run(key,day); },
  close() {db.close();}
};
store.cleanup();
setInterval(()=>store.cleanup(),60000).unref();
