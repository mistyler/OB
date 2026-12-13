import {mkdtemp,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
process.env.DATA_DIR=await mkdtemp(path.join(tmpdir(),'observer-browser-'));
process.env.OBSERVER_NO_LISTEN='true';process.env.AI_MODE='demo';process.env.CASE_DAILY_LIMIT='20';
const {handler}=await import('../server/index.mjs');
const {client}=await import('./harness.mjs');
export function connect(){const request=client(handler);return async route=>{const r=route.request(),url=new URL(r.url());if(url.pathname.startsWith('/api/')){const result=await request(url.pathname+url.search,r.method(),r.postData()?JSON.parse(r.postData()):undefined);await route.fulfill({status:result.status,headers:result.headers,body:JSON.stringify(result.body)});}else{const files={'/app.js':'text/javascript','/styles.css':'text/css','/icon.svg':'image/svg+xml','/manifest.webmanifest':'application/manifest+json'};const file=files[url.pathname]?url.pathname:'/index.html';await route.fulfill({contentType:files[url.pathname]||'text/html',body:await readFile(new URL('../web'+file,import.meta.url))});}};}
