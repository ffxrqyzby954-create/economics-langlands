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

test('five paintings each lead to the next page with a separate caption, then a title alone', async () => {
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
  const title = html.match(/<div id="title">([\s\S]*?)<\/div>/)[1];
  assert.equal(title.replace(/<\/?(?:h1|em)\b[^>]*>/g, '').trim(), 'Modern Financial Mathematics in new eras');
});
