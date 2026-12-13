/** Optional real UI + real backend handler test, without opening a TCP port. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { connect } from './browser-fixture.mjs';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  ({ chromium } = require('/opt/homebrew/lib/python3.13/site-packages/playwright/driver/package/index.js'));
}

const browser = await chromium.launch({ headless: true });
try {
  await mkdir('.output', { recursive: true });
  const contextA = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const contextB = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const a = await contextA.newPage();
  const b = await contextB.newPage();
  const errors = [];
  for (const p of [a, b]) {
    p.on('pageerror', e => errors.push(e.message));
    await p.route('http://observer.test/**', connect());
  }

  // Streamlined 3-click A flow!
  await a.goto('http://observer.test/');
  await a.getByRole('button', { name: /用吵架示例一键体验/ }).click();
  await a.getByRole('button', { name: /进入观察室/ }).click();
  await a.getByRole('button', { name: /开播上半集/ }).click();
  await a.getByRole('button', { name: /立即看完整期/ }).click();
  await a.getByRole('button', { name: /邀请 TA 讲下半集/ }).click();
  const invite = new URL(await a.locator('input[aria-label="邀请链接"]').inputValue());
  await a.getByRole('button', { name: '关闭', exact: true }).click();

  // Streamlined B flow!
  await b.goto('http://observer.test' + invite.pathname + invite.search);
  await b.getByRole('button', { name: /上麦讲讲我的下半集/ }).click();
  const factCount = await b.locator('.fact-card').count();
  for (let i = 0; i < factCount; i++) {
    await b.locator('.fact-card').nth(i).getByRole('button', { name: /认，是原话/ }).click();
  }
  await b.getByRole('button', { name: /提交下半集/ }).click();
  await b.getByRole('button', { name: /立即看完整期/ }).click();
  await b.getByRole('button', { name: /揭晓投票与大结局台阶卡/ }).click();

  await a.reload();
  if (await a.getByRole('button', { name: /立即看完整期/ }).count()) await a.getByRole('button', { name: /立即看完整期/ }).click();
  if (await a.getByRole('button', { name: /揭晓投票与大结局台阶卡/ }).count()) await a.getByRole('button', { name: /揭晓投票与大结局台阶卡/ }).click();

  await a.getByRole('button', { name: /接受这个台阶/ }).click();
  await b.getByRole('button', { name: /接受这个台阶/ }).click();
  await b.getByRole('button', { name: /生成演播室和解卡/ }).click();

  const downloaded = b.waitForEvent('download');
  await b.getByRole('button', { name: /保存高清 3:4 卡片/ }).click();
  await (await downloaded).saveAs('.output/settlement-ui-test.png');

  assert.equal(await b.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(errors, []);
  console.log('PASS: Streamlined A → invite → B → timeline & flip → finale → two acceptances → PNG download');
} finally {
  await browser.close();
}
