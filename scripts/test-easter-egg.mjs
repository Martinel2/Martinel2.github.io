import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import puppeteer from 'puppeteer';

const root = resolve('site');
const server = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const file = resolve(root, `.${pathname.endsWith('/') ? `${pathname}index.html` : pathname}`);
    assert.ok(file.startsWith(`${root}/`));
    res.setHeader('Content-Type', { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await puppeteer.launch({ headless: true });
try {
  for (const route of ['/', '/en/']) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    const url = `http://127.0.0.1:${server.address().port}${route}`;
    await page.goto(url);
    await page.evaluate(() => localStorage.setItem('egg-progress', '4'));
    await page.reload();
    await page.click('.hanging');
    await page.waitForSelector('.wiki-graph.puzzle');
    const clickNode = id => page.click(`.wiki-graph .node[data-id="${id}"] circle`);
    await clickNode('attendance');
    await clickNode('fruition');
    assert.equal(await page.$$eval('.wiki-graph .found', nodes => nodes.length), 0);
    assert.match(await page.$eval('.graph-quest', el => el.textContent), route === '/' ? /근태관리/ : /Attendance/);
    const path = ['attendance', 'java', 'api', 'pilltip', 'chatbot', 'rag', 'fruition'];
    for (const id of path) await clickNode(id);
    await page.waitForSelector('.wiki-graph.solved.with-me');
    assert.equal(await page.$$eval('.wiki-graph line.found', lines => lines.length), 6);
    assert.equal(await page.evaluate(() => localStorage.getItem('egg-progress')), '5');
    await page.click('.me-node');
    assert.ok(await page.$eval('#cooking-dialog', dialog => dialog.open));
    await page.reload();
    await page.waitForSelector('.wiki-graph.solved.with-me');
    assert.equal(await page.$$eval('.wiki-graph .node.found', nodes => nodes.length), 7);
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log('KO/EN easter egg: wrong-path reset, seven-node completion, dialog and saved completion passed.');
} finally {
  await browser.close();
  server.close();
}
