import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {renderMWGExercises} from '../src/mwg-exercises.mjs';
import {renderDiscover, spaceFor} from '../src/workspace-navigation.mjs';

const read = async path => readFile(new URL(path, import.meta.url), 'utf8');
const chapters = JSON.parse(await read('../data/mwg-exercises.json'));
const answers = JSON.parse(await read('../data/mwg-solutions.json'));
const index = chapters.flatMap(chapter => chapter.exercises);

test('the MWG index retains each distinct chapter-end number and its listing page', () => {
  assert.equal(chapters.length, 23);
  assert.equal(index.length, 714);
  assert.equal(new Set(index.map(item => item.id)).size, index.length);
  for (const [chapterIndex, chapter] of chapters.entries()) {
    assert.equal(chapter.number, chapterIndex + 1);
    assert.ok(chapter.exercises.length);
    for (const item of chapter.exercises) {
      assert.match(item.id, new RegExp('^' + chapter.number + '\\.[A-Z]{1,2}\\.[1-9]\\d*$'));
      assert.ok(Number.isInteger(item.page) && item.page >= 15 && item.page <= 925);
    }
  }
  assert.equal(index.find(item => item.id === '2.E.1').page, 36);
  assert.equal(index.find(item => item.id === '23.BB.3').page, 925);
});

test('every published MWG entry supplies a derivation, a proof map, and economic interpretation', async () => {
  const ids = new Set(index.map(item => item.id));
  const module = {exports: {}};
  runInNewContext(await read('../src/vendor/katex/katex.min.js'), {module, exports: module.exports});
  const {renderToString} = module.exports;
  for (const [id, entry] of Object.entries(answers)) {
    assert.ok(ids.has(id), id);
    assert.ok(entry.title && entry.steps.length && entry.meaning.length, id);
    assert.ok(entry.map.length >= 3 && entry.map.every(stage => stage.length >= 1 && stage.length <= 3), id);
    const text = [...entry.steps.flatMap(step => {
      assert.ok(step.body.length, id);
      return step.body;
    }), ...entry.map.flat(), ...entry.meaning];
    for (const paragraph of text) {
      assert.ok(typeof paragraph === 'string' && paragraph.trim(), id);
      for (const match of paragraph.matchAll(/\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g)) {
        assert.doesNotThrow(() => renderToString(match[1] ?? match[2], {throwOnError: true}), id);
      }
    }
  }
  assert.ok(chapters.slice(0, 2).flatMap(chapter => chapter.exercises).every(exercise => answers[exercise.id]));
});

test('the homepage and exercise links reach the MWG reader with accurate publication status', async t => {
  const home = {innerHTML: ''};
  renderDiscover(home, {icon: () => '', release: 'test'});
  assert.match(home.innerHTML, /href="#mwg-exercises"/);
  assert.equal(spaceFor('mwg-exercises')?.id, 'knowledge');

  t.mock.method(globalThis, 'fetch', async path => ({
    ok: true,
    json: async () => path.endsWith('mwg-exercises.json') ? chapters : answers
  }));
  function host() {
    const nodes = new Map();
    return {
      innerHTML: '',
      isConnected: true,
      querySelector(selector) {
        if (!nodes.has(selector)) nodes.set(selector, {
          value: selector === '#mwg-chapter' ? '1' : '',
          addEventListener(event, callback) { this[event] = callback; }
        });
        return nodes.get(selector);
      }
    };
  }
  const ready = host(), math = t.mock.fn();
  await renderMWGExercises(ready, {params: {exercise: 'mwg 1.b.5'}, math});
  assert.match(ready.innerHTML, /1\.B\.5 · Utility representation on a finite set/);
  assert.match(ready.innerHTML, /AI Solution/);
  assert.match(ready.innerHTML, /Proof Map &amp; Economic Meaning/);
  assert.match(ready.innerHTML, new RegExp(Object.keys(answers).length + ' of 714 solutions published'));
  assert.equal(math.mock.callCount(), 1);
  const search = ready.querySelector('#mwg-search');
  search.value = '23.bb.3';
  search.input();
  assert.match(ready.querySelector('.mwg-exercise-list').innerHTML, /exercise=23\.BB\.3/);
  const published = ready.querySelector('#mwg-published');
  published.checked = true;
  published.change();
  assert.equal(ready.querySelector('.mwg-result-count').textContent, 'No matching exercises');

  const pending = host();
  await renderMWGExercises(pending, {params: {exercise: '23.BB.3'}, math});
  assert.match(pending.innerHTML, /awaiting publication/);
  assert.doesNotMatch(pending.innerHTML, /id="mwg-solution-heading"/);
});
