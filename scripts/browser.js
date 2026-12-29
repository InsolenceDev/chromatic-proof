import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from 'playwright-core';

const base = '/chromatic-proof/';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
};

// Use the GitHub Pages subdirectory so root-relative assets fail locally too.
async function serve(req, res) {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (!pathname.startsWith(base)) return res.writeHead(404).end();
  const name = pathname.slice(base.length) || 'index.html';
  const type = types[extname(name)];
  if (!type || !/^[\w/-]+\.\w+$/.test(name)) return res.writeHead(404).end();
  try {
    const bytes = await readFile(new URL('../dist/' + name, import.meta.url));
    res.writeHead(200, { 'Content-Type': type }).end(bytes);
  } catch {
    res.writeHead(404).end();
  }
}

async function audit(page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  assert.deepEqual(violations.map(v => [v.id, v.nodes.map(n => [n.target, n.failureSummary])]), []);
}

async function layouts(page) {
  for (const width of [1360, 1024, 900, 871, 870, 820, 610, 501, 500, 390, 366, 360, 320]) {
    await page.setViewportSize({ width, height: width === 1360 ? 930 : 844 });
    await page.evaluate(() => document.fonts.ready);
    // Toolbar icons have negative margins by design. Check the visible page
    // edges and the elements that actually clip children or input values.
    const clipped = await page.evaluate(() => {
      const issues = [];
      for (const el of document.querySelectorAll('html, .sample, #ink, #paper, button')) {
        if (el.scrollWidth > el.clientWidth + 1) {
          issues.push([el.id || el.className || el.tagName, el.scrollWidth, el.clientWidth]);
        }
      }
      const frame = document.querySelector('.sample').getBoundingClientRect();
      const mark = document.querySelector('.headline span').getBoundingClientRect();
      if (mark.right > frame.right || mark.bottom > frame.bottom) issues.push('Poster lettering');
      return issues;
    });
    assert.deepEqual(clipped, [], 'Clipped content at ' + width + 'px: ' + JSON.stringify(clipped));
    if (width === 390 && process.argv.includes('--preview')) {
      await page.screenshot({ path: 'docs/mobile.png', fullPage: true });
    }
    if (width === 1360 || width === 390) await audit(page);
  }
}

async function check(page, root) {
  const failures = [];
  page.on('console', entry => { if (entry.type() === 'error') failures.push(entry.text()); });
  page.on('pageerror', e => failures.push(e.message));
  page.on('requestfailed', req => failures.push(req.url()));
  page.on('response', res => {
    if (res.status() >= 400) failures.push([res.status(), res.url()]);
  });
  page.on('request', req => {
    const { protocol, origin } = new URL(req.url());
    if (/^https?:$/.test(protocol) && origin !== new URL(root).origin) failures.push(req.url());
  });
  const get = id => page.locator('#' + id);
  const response = await page.goto(root, { timeout: 60000 });
  assert.equal(response.status(), 200);
  assert.equal(await get('ratio').innerText(), '6.71:1');
  await layouts(page);

  await page.setViewportSize({ width: 390, height: 844 });
  for (const view of ['article', 'interface']) {
    await page.locator('[data-view="' + view + '"]').click();
    assert.ok(page.url().endsWith('/' + view));
    assert.ok(await get(view).isVisible());
    await page.evaluate(() => document.fonts.ready);
  }

  await get('save').click();
  await page.reload();
  assert.equal(await get('count').innerText(), '1');
  await get('exchange').click();
  await get('save').click();
  await get('open-library').click();
  assert.equal(await page.locator('.saved-row').count(), 2);
  await audit(page);
  const pending = page.waitForEvent('download');
  await get('download-css').click();
  const download = await pending;
  assert.equal(download.suggestedFilename(), 'chromatic-proof.css');
  assert.equal(await readFile(await download.path(), 'utf8'), [
    ':root {',
    '  /* Contrast 6.71:1 */',
    '  --ink-1: #443AD8;',
    '  --paper-1: #EAFE92;',
    '',
    '  /* Contrast 6.71:1 */',
    '  --ink-2: #EAFE92;',
    '  --paper-2: #443AD8;',
    '}',
    '',
  ].join('\n'));
  await page.locator('.saved-row > button:last-child').last().click();
  await page.locator('.saved-row > button:first-child').click();
  assert.equal(await get('count').innerText(), '1');

  await get('ink').fill('777');
  await get('paper').fill('#fff');
  await get('paper').blur();
  assert.equal(await get('ratio').innerText(), '4.47:1');
  const normalAA = page.locator('#scores tr:first-child td').first();
  assert.equal(await normalAA.innerText(), 'Fail');
  await page.getByRole('button', { name: /Apply foreground #767676/ }).click();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())));
  assert.equal(await page.evaluate(() => document.activeElement.id), 'undo');
  assert.equal(await get('ink').inputValue(), '#767676');
  assert.ok(parseFloat(await get('ratio').innerText()) >= 4.5);
  assert.equal(await normalAA.innerText(), 'Pass');
  await get('undo').click();
  assert.equal(await get('ink').inputValue(), '#777777');
  assert.equal(await normalAA.innerText(), 'Fail');

  await get('ink').fill('nope');
  assert.ok(await get('hint').isVisible());
  assert.ok(await get('save').isDisabled());
  await get('paper').fill('000');
  await get('ink').press('Escape');
  assert.equal(await get('ink').inputValue(), '#777777');
  assert.equal(await get('ratio').innerText(), '4.68:1');
  await get('paper').fill('777');
  await get('target').selectOption('7');
  assert.equal(await page.locator('.fix').count(), 0);
  assert.match(await get('guidance').innerText(), /Neither color/);
  await get('explain').click();
  assert.ok(await get('about').isVisible());
  await page.keyboard.press('Escape');
  const swatch = page.locator('#picks button').last();
  const before = await swatch.getAttribute('title');
  await get('next').click();
  const selected = await swatch.getAttribute('title');
  assert.notEqual(selected, before);
  await swatch.click();
  assert.equal(await get('ink').inputValue() + ' on ' + await get('paper').inputValue(), selected);
  await page.goto(root + '#ffffff-on-000000/article');
  await page.waitForFunction(() => document.querySelector('#ratio').innerText === '21.00:1');
  assert.ok(await get('article').isVisible());

  // Check copy actions without changing the developer's system clipboard.
  await page.evaluate(() => {
    navigator.clipboard.writeText = async text => { window.lastCopy = text; };
  });
  await get('copy-css').click();
  assert.match(await page.evaluate(() => window.lastCopy), /--ink: #FFFFFF;/);
  await get('share').click();
  assert.equal(await page.evaluate(() => window.lastCopy), page.url());
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => { throw new Error('Clipboard unavailable'); };
  });
  await get('share').click();
  await get('manual').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#manual textarea').inputValue(), page.url());
  assert.deepEqual(failures, []);
}

const server = createServer(serve);
let browser;
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const root = 'http://127.0.0.1:' + server.address().port + base;
  const channel = process.env.BROWSER_CHANNEL || (process.platform === 'win32' ? 'msedge' : 'chrome');
  browser = await chromium.launch({ channel });
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  await check(page, root);
  console.log('Chromatic Proof layouts, accessibility, repairs, saved pairs and CSS export passed.');
} finally {
  await browser?.close();
  server.close();
}
