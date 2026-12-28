import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {renderDiscover} from '../src/workspace-navigation.mjs';

const entry = 'modern-financial-mathematics/';
const root = new URL('../src/', import.meta.url);
const assets = new URL(entry, root);
const html = await readFile(new URL('index.html', assets), 'utf8');

test('the featured prologue opens under the Pages subpath without replacing the research navigation', async () => {
  const host = {};
  renderDiscover(host, {icon: () => '', release: 'test'});
  assert.ok(host.innerHTML.includes('href="' + entry + '"'));
  assert.match(host.innerHTML, /href="#knowledge"/);
  assert.match(html, /href="\.\.\/#discover"/);
  const index = await readFile(new URL('index.html', root), 'utf8');
  assert.ok(index.includes('href="' + entry + 'cover.css"'));
  for (const file of ['crane.svg', 'cover.css', 'prologue.css', 'prologue.js', 'cormorant-regular.woff', 'cormorant-italic.woff']) {
    assert.ok((await readFile(new URL(file, assets))).length, file);
  }
});

test('five paintings each lead to the next page with a separate caption, then the original title', async () => {
  const pages = [...html.matchAll(/<figure id="([^"]+)">([\s\S]*?)<\/figure>/g)];
  assert.equal(pages.length, 5);
  const seen = new Set();
  for (const [i, [, id, body]] of pages.entries()) {
    assert.equal(id, 'scene-' + (i + 1));
    assert.equal(body.match(/href="#([^"]+)"/)[1], pages[i + 1]?.[1] ?? 'title');
    const [, file] = body.match(/<img [^>]*src="([^"]+)"[^>]*alt="[^"]+"[^>]*>/);
    const image = await readFile(new URL(file, assets));
    assert.equal(image.toString('ascii', 8, 12), 'WEBP');
    assert.equal(image.readUInt32LE(4) + 8, image.length);
    seen.add(file);
    assert.match(body, /<\/a>\s*<figcaption>[\s\S]*?<p>[^<]+/);
  }
  assert.equal(seen.size, pages.length);
  const title = html.match(/<section id="title"[^>]*>[\s\S]*?<h1[^>]*>(.*?)<\/h1>/)[1];
  assert.equal(title.replace(/<\/?em>/g, ''), 'Modern Financial Mathematics in new eras');
});

test('the title opens three community notebooks and a separate column with a way back to the story', async () => {
  const paths = ['test-your-theory', 'ask-your-question', 'develop-your-tool'];
  const afterword = html.split('<section id="title"')[1];
  assert.match(afterword, /href="#scene-5"/);
  const triptych = afterword.match(/<nav class="triptych"[^>]*>([\s\S]*?)<\/nav>/)[1];
  assert.deepEqual([...triptych.matchAll(/href="([^"]+)\.html"/g)].map(match => match[1]), paths);
  assert.deepEqual([...afterword.matchAll(/href="([^"]+)\.html"/g)].map(match => match[1]), [...paths, 'column']);
  const column = await readFile(new URL('column.html', assets), 'utf8');
  assert.ok(column.includes('href="./#title"'));
  assert.ok(column.includes('href="column.html" aria-current="page"'));
  const art = await readFile(new URL('three-paths.webp', assets));
  assert.equal(art.toString('ascii', 8, 12), 'WEBP');
  assert.equal(art.readUInt32LE(4) + 8, art.length);
  for (const path of paths) {
    const page = await readFile(new URL(path + '.html', assets), 'utf8');
    assert.match(page, /href="\.\/#title"/);
    assert.ok(page.includes('href="' + path + '.html" aria-current="page"'));
    assert.ok(page.includes('<form id="' + path + '"'));
    assert.match(page, /<button type="button">/);
    for (const name of ['paths.css', 'community.css', 'notebook.js']) {
      assert.ok(page.includes('="' + name));
      assert.ok((await readFile(new URL(name, assets))).length);
    }
    assert.match(page, /href="#community"/);
    assert.match(page, /id="community"/);
    assert.match(page, /Review &amp; publish/);
    assert.match(page, /Continue to GitHub/);
    const fields = [...page.matchAll(/<(?:textarea|input)\b[^>]* name="([^"]+)"/g)].map(m => m[1]);
    if (path === 'test-your-theory') assert.deepEqual(fields, ['theory', 'results', 'credit']);
    if (path === 'ask-your-question') {
      const steps = ['asked', 'stated', 'proved', 'formalized', 'validated'];
      assert.deepEqual(fields, ['question', ...steps.flatMap(s => [s + '-by', s + '-source']), 'connection', 'credit']);
    }
    if (path === 'develop-your-tool') assert.deepEqual(fields, ['algorithm', 'decision', 'repository', 'license', 'credit']);
  }
});
