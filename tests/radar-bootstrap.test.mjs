import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { MAX_RADAR_BYTES, prepareRadar } from '../scripts/prepare-radar.mjs';

function workspace(t) {
  const directory = mkdtempSync(join(tmpdir(), 'radar-bootstrap-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  mkdirSync(join(directory, 'bootstrap'));
  return directory;
}

function fixture(directory, contents, changes = {}) {
  const compressed = gzipSync(contents, { level: 1 });
  const manifest = {
    schemaVersion: '1.0.0', encoding: 'gzip',
    sha256: createHash('sha256').update(contents).digest('hex'),
    uncompressedBytes: contents.length, compressedBytes: compressed.length,
    ...changes,
  };
  writeFileSync(join(directory, 'bootstrap', 'problem-radar.json.gz'), compressed);
  writeFileSync(join(directory, 'bootstrap', 'manifest.json'), JSON.stringify(manifest));
  return manifest;
}

test('bundled bootstrap restores its exact reviewed snapshot and counts in a fresh checkout', t => {
  const directory = workspace(t);
  for (const name of ['manifest.json', 'problem-radar.json.gz']) {
    copyFileSync(new URL(`../data/bootstrap/${name}`, import.meta.url), join(directory, 'bootstrap', name));
  }
  const manifest = JSON.parse(readFileSync(join(directory, 'bootstrap', 'manifest.json'), 'utf8'));
  const archive = readFileSync(join(directory, 'bootstrap', 'problem-radar.json.gz'));
  assert.equal(archive.readUInt32LE(4), 0, 'gzip mtime must be zero');
  const result = prepareRadar({ dataDirectory: directory });
  const restored = readFileSync(join(directory, 'problem-radar.json'));
  const parsed = JSON.parse(restored);
  assert.equal(result.restored, true);
  assert.equal(restored.length, manifest.uncompressedBytes);
  assert.equal(createHash('sha256').update(restored).digest('hex'), manifest.sha256);
  assert.deepEqual(parsed.counts, manifest.initialCounts);
  assert.equal(parsed.papers.length, manifest.initialCounts.papers);
  assert.equal(parsed.questions.length, manifest.initialCounts.authorOpenStatements);
  assert.deepEqual(readdirSync(directory).sort(), ['bootstrap', 'problem-radar.json']);
});

test('an existing canonical snapshot is never overwritten, even without a bootstrap archive', t => {
  const directory = workspace(t);
  const original = Buffer.from('a newer canonical snapshot is deliberately retained\n');
  const target = join(directory, 'problem-radar.json');
  writeFileSync(target, original);
  assert.equal(prepareRadar({ dataDirectory: directory }).restored, false);
  assert.deepEqual(readFileSync(target), original);
});

test('a checksum mismatch leaves the canonical file absent', t => {
  const directory = workspace(t);
  fixture(directory, Buffer.from('{"papers":[],"questions":[],"sourceStatuses":[]}'), { sha256: '0'.repeat(64) });
  assert.throws(() => prepareRadar({ dataDirectory: directory }), /checksum/i);
  assert.equal(existsSync(join(directory, 'problem-radar.json')), false);
});

test('an advertised snapshot larger than 30 MB is rejected before restoration', t => {
  const directory = workspace(t);
  fixture(directory, Buffer.from('{}'), { uncompressedBytes: MAX_RADAR_BYTES + 1 });
  assert.throws(() => prepareRadar({ dataDirectory: directory }), /30 MB/);
  assert.equal(existsSync(join(directory, 'problem-radar.json')), false);
});

test('a misleading small manifest cannot bypass the actual decompression limit', t => {
  const directory = workspace(t);
  fixture(directory, Buffer.alloc(MAX_RADAR_BYTES + 1, 32), { uncompressedBytes: MAX_RADAR_BYTES });
  assert.throws(() => prepareRadar({ dataDirectory: directory }), { code: 'ERR_BUFFER_TOO_LARGE' });
  assert.equal(existsSync(join(directory, 'problem-radar.json')), false);
});
