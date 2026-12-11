import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';
import { diffPayload } from '../dist/diff.js';

const demo = new URL('../dist/form-payload-diff.html', import.meta.url);
const fixture = await readFile(new URL('../examples/save-profile.html', import.meta.url), 'utf8');
const expected = { profile: { displayName: 'Sample User', nickname: 'Sam' }, newsletter: false };
let browser, server, origin;

before(async () => {
  assert.ok(existsSync(demo), 'Run npm run build first.');
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE
  });
  server = createServer((request, response) => {
    if (request.method === 'POST' && request.url === '/api/profile') {
      request.resume();
      request.on('end', () => { response.writeHead(204); response.end(); });
    } else {
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      response.end(fixture);
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject); server.listen(0, '127.0.0.1', resolve);
  });
  origin = 'http://127.0.0.1:' + server.address().port;
});
after(async () => {
  await browser?.close();
  if (server?.listening) await new Promise(resolve => server.close(resolve));
});

for (const [mode, reason] of [['omitted', 'missing'], ['null', 'null'], ['empty', 'empty-string'], ['valid', null]]) {
  test('real Chromium POST: ' + mode, async () => {
    const page = await browser.newPage();
    try {
      await page.goto(origin + '/?case=' + mode);
      assert.equal(await page.getByLabel('Nickname').inputValue(), 'Sam');
      assert.equal(await page.getByLabel('Nickname').isDisabled(), true);
      const requestPromise = page.waitForRequest(r => r.url() === origin + '/api/profile' && r.method() === 'POST');
      await page.getByRole('button', { name: 'Save' }).click();
      const request = await requestPromise;
      const diff = diffPayload(expected, request.postDataJSON());
      await page.getByText('Saved', { exact: true }).waitFor();
      if (reason) assert.deepEqual(diff.map(d => [d.pointer, d.reason]), [['/profile/nickname', reason]]);
      else assert.deepEqual(diff, []);
    } finally { await page.close(); }
  });
}

test('standalone offline preview reports the three canned cases without external requests', async () => {
  const ctx = await browser.newContext({ offline: true });
  const page = await ctx.newPage();
  const remote = [], errors = [];
  page.on('request', r => { if (/^https?:/.test(r.url())) remote.push(r.url()); });
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto(demo.href);
    for (const [button, reason] of [['Omitted field', 'Key omitted'], ['Explicit null', 'Explicit null'], ['Empty string', 'Empty string']]) {
      await page.getByRole('button', { name: button, exact: true }).focus();
      await page.keyboard.press('Space');
      const report = page.getByRole('list', { name: 'Payload differences' });
      await report.getByText(reason, { exact: true }).waitFor();
      assert.match(await report.innerText(), /\/profile\/nickname/);
      assert.equal(await page.getByRole('button', { name: button, exact: true }).getAttribute('aria-pressed'), 'true');
    }
    assert.deepEqual(remote, []);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('preview on narrow viewport handles invalid JSON and custom matching input', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 720 } });
  try {
    await page.goto(demo.href);
    const actual = page.getByLabel('Actual JSON');
    await actual.fill('{broken');
    await page.getByRole('button', { name: 'Compare payloads' }).click();
    assert.equal(await page.getByRole('status').innerText(), 'Actual payload is not valid JSON.');
    assert.equal(await actual.getAttribute('aria-invalid'), 'true');
    await actual.fill(await page.getByLabel('Expected JSON').inputValue());
    await page.getByRole('button', { name: 'Compare payloads' }).click();
    assert.equal(await page.getByRole('status').innerText(), 'Payloads match.');
    assert.equal(await actual.getAttribute('aria-invalid'), null);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  } finally { await page.close(); }
});
