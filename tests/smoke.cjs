// Real-browser smoke test for Charvik Adventures.
// Loads game.html in a headless Chromium-based browser, walks the core
// screens (title -> map -> character select -> play -> pause), checks the
// canvas actually renders and animates, and fails on any console/page error
// or failed request.
//
// Run:  node tests/smoke.cjs
// Env:  PW_CHANNEL=msedge|chrome|chromium   (default: try msedge, then chrome)
//       PLAYWRIGHT_PATH=<dir with playwright module>  (if not resolvable from the repo)
// Screenshots land in tests/artifacts/ (git-ignored).

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ART = path.join(__dirname, 'artifacts');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8'
};

function loadPlaywright() {
  const candidates = ['playwright', process.env.PLAYWRIGHT_PATH].filter(Boolean);
  for (const c of candidates) {
    try { return require(c); } catch (e) { /* try next */ }
  }
  console.error('FAIL: cannot resolve the "playwright" module. Set PLAYWRIGHT_PATH to the module directory.');
  process.exit(2);
}

function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let rel = decodeURIComponent((req.url || '/').split('?')[0]);
      if (rel === '/') rel = '/index.html';
      if (rel === '/favicon.ico') { res.writeHead(204); res.end(); return; } // browser auto-request; not a game resource
      const file = path.normalize(path.join(ROOT, rel));
      if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      fs.readFile(file, (err, buf) => {
        if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
        res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
        res.end(buf);
      });
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

function same(a, b) { return Buffer.compare(a, b) === 0; }

async function runPass(browser, base, pass) {
  const errors = [];
  const context = await browser.newContext({
    viewport: pass.viewport,
    deviceScaleFactor: pass.isMobile ? 2 : 1,
    isMobile: !!pass.isMobile,
    hasTouch: !!pass.hasTouch
  });
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url() + ' ' + (r.failure() ? r.failure().errorText : '')));
  page.on('response', (r) => { if (r.status() >= 400 && !/favicon\.ico/.test(r.url())) errors.push('http ' + r.status() + ': ' + r.url()); });

  const checks = [];
  const ok = (cond, label) => { checks.push({ ok: !!cond, label }); if (!cond) console.error('  ✗ ' + label); };

  await page.goto(base + '/game.html', { waitUntil: 'load', timeout: 30000 });
  await page.waitForSelector('#scrTitle:not(.hide)', { timeout: 10000 });
  ok(true, 'title screen visible');

  const canvas = await page.evaluate(() => {
    const c = document.getElementById('cv');
    if (!c) return null;
    const r = c.getBoundingClientRect();
    return { w: c.width, h: c.height, rw: Math.round(r.width), rh: Math.round(r.height) };
  });
  ok(canvas && canvas.w > 0 && canvas.h > 0 && canvas.rw > 0, 'canvas #cv has a non-zero size (' + (canvas ? canvas.w + 'x' + canvas.h : 'missing') + ')');

  await page.screenshot({ path: path.join(ART, pass.name + '-1-title.png') });

  await page.click('#btnStart');
  await page.waitForSelector('#scrMap:not(.hide)', { timeout: 5000 });
  const nodeCount = await page.locator('.node').count();
  ok(nodeCount > 0, 'island map shows chapter nodes (' + nodeCount + ')');
  await page.screenshot({ path: path.join(ART, pass.name + '-2-map.png') });

  const firstNode = page.locator('.node:not(.locked)').first();
  ok((await firstNode.count()) > 0, 'at least one chapter is unlocked');
  await firstNode.click();
  await page.waitForSelector('#scrChar:not(.hide)', { timeout: 5000 });
  ok(true, 'character select opens after picking a chapter');

  const firstChar = page.locator('.charc:not(.lock)').first();
  ok((await firstChar.count()) > 0, 'at least one explorer is selectable');
  await firstChar.click();
  await page.waitForSelector('#hud:not(.hide)', { timeout: 8000 });
  ok(true, 'play HUD appears after picking an explorer');

  // let the level intro settle, then verify the canvas keeps animating
  await page.waitForTimeout(1400);
  const a = await page.screenshot();
  await page.waitForTimeout(650);
  const b = await page.screenshot();
  ok(!same(a, b), 'canvas is animating (two frames differ)');
  fs.writeFileSync(path.join(ART, pass.name + '-3-play.png'), b);

  // drive the character: run right + jump + fire
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(700);
  await page.keyboard.down('Space');
  await page.waitForTimeout(120);
  await page.keyboard.up('Space');
  await page.waitForTimeout(500);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.press('KeyJ');
  await page.waitForTimeout(400);
  const c = await page.screenshot();
  ok(!same(b, c), 'controls change the game frame (moved/jumped/fired)');
  fs.writeFileSync(path.join(ART, pass.name + '-4-after-input.png'), c);

  await page.keyboard.press('Escape');
  await page.waitForSelector('#scrPause:not(.hide)', { timeout: 4000 });
  ok(true, 'Escape opens the pause screen');
  await page.screenshot({ path: path.join(ART, pass.name + '-5-pause.png') });
  await page.keyboard.press('Escape');
  await page.waitForSelector('#scrPause.hide', { state: 'attached', timeout: 4000 });
  ok(true, 'Escape resumes from pause');

  // pause button in the HUD should also work
  const pauseBtn = page.locator('#btnPause');
  if (await pauseBtn.count()) {
    await pauseBtn.click({ force: true });
    await page.waitForTimeout(250);
    const paused = await page.locator('#scrPause:not(.hide)').count();
    ok(paused > 0, '#btnPause opens the pause screen');
    if (paused) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
  }

  ok(errors.length === 0, 'no console / page / network errors' + (errors.length ? ' — ' + errors.slice(0, 5).join(' | ') : ''));

  await context.close();
  return checks;
}

(async () => {
  fs.mkdirSync(ART, { recursive: true });
  const { chromium } = loadPlaywright();
  const channels = process.env.PW_CHANNEL ? [process.env.PW_CHANNEL] : ['msedge', 'chrome'];
  let browser = null;
  for (const ch of channels) {
    try { browser = await chromium.launch({ channel: ch, headless: true }); break; } catch (e) { /* try next */ }
  }
  if (!browser) {
    try { browser = await chromium.launch({ headless: true }); } catch (e) {
      console.error('FAIL: could not launch a Chromium-based browser (tried ' + channels.join(', ') + '). Set PW_CHANNEL.');
      process.exit(2);
    }
  }

  const { srv, port } = await startServer();
  const base = 'http://127.0.0.1:' + port;
  const passes = [
    { name: 'desktop', viewport: { width: 1280, height: 720 } },
    { name: 'mobile', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
  ];

  let total = 0, failed = 0;
  try {
    for (const pass of passes) {
      console.log('\n▶ ' + pass.name + ' (' + pass.viewport.width + 'x' + pass.viewport.height + ')');
      const checks = await runPass(browser, base, pass);
      for (const ch of checks) { total++; if (!ch.ok) failed++; console.log('  ' + (ch.ok ? '✓' : '✗') + ' ' + ch.label); }
    }
  } finally {
    await browser.close();
    srv.close();
  }

  console.log('\n' + (failed ? 'FAIL' : 'PASS') + ' — ' + (total - failed) + '/' + total + ' checks passed. Screenshots: tests/artifacts/');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('FAIL: smoke test crashed —', e && e.stack || e); process.exit(1); });
