import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditRevision } from '../scripts/revision-impact.mjs';

const A = 'EL-ASM-901', B = 'EL-THM-901', C = 'EL-IMP-901', D = 'EL-EVI-901', U = 'EL-INS-901';
const requires = (id, role = 'mathematical', version = '1.0.0') => ({ id, role, version });
const record = (id, type, deps = []) => ({
  id, type, title: id, summary: `Synthetic ${id} fixture`, version: '1.0.0',
  status: type === 'Theorem' ? 'proved-in-note' : 'specified', claimOrigin: 'test-fixture', requires: deps,
  contributions: [{ actor: 'Synthetic test fixture', role: 'test', scope: 'No real review or contribution claimed' }],
  history: [{ version: '1.0.0', date: '2026-11-30', change: 'Synthetic registration' }],
});
const database = () => ({ records: [
  record(A, 'Assumption'), record(B, 'Theorem', [requires(A)]),
  record(C, 'Implementation', [requires(B)]),
  record(D, 'Evidence', [requires(C, 'implementation')]), record(U, 'Economic Insight'),
] });
const find = (db, id) => db.records.find(r => r.id === id);
const declaration = (version, roots) => ({
  recordVersion: version, roots, reviewer: 'Synthetic test reviewer — not a real review',
  date: '2026-11-30', note: 'Test data only. No human review is represented by this fixture.',
});

// A coherent revision updates all dependency pins as the upstream versions change.
function revisedDatabase(old) {
  const next = structuredClone(old);
  find(next, A).summary = 'Changed synthetic assumption';
  for (const id of [A, B, C, D]) {
    const r = find(next, id);
    r.version = '1.1.0';
    r.requires = r.requires.map(d => ({ ...d, version: '1.1.0' }));
  }
  return next;
}

function flagDependents(db) {
  for (const id of [B, C, D]) find(db, id).status = 'revalidation-required';
  return db;
}

test('first record registration has no imaginary previous-version obligation', () => {
  const report = auditRevision(null, database());
  assert.equal(report.ok, true);
  assert.equal(report.mode, 'first-record-registration');
  assert.equal(report.registeredIds.length, 5);
  assert.deepEqual(report.changedRoots, []);
  assert.deepEqual(report.affectedRecords, []);
  assert.deepEqual(report.errors, []);
});

test('substantive content changes require a strictly increasing semantic version', () => {
  const before = database(), next = structuredClone(before);
  find(next, A).summary = 'A different assumption';
  let report = auditRevision(before, next);
  assert.equal(report.ok, false);
  assert.ok(report.errors.some(e => e.code === 'substantive-change-without-version-increase' && e.id === A));
  find(next, A).version = '0.9.0';
  report = auditRevision(before, next);
  assert.ok(report.errors.some(e => e.code === 'substantive-change-without-version-increase'));
  assert.deepEqual(new Set(report.affectedRecords.map(r => r.id)), new Set([B, C, D]));
});

test('a bare version downgrade fails even without a content rewrite', () => {
  const before = database(), next = structuredClone(before);
  find(next, A).version = '0.9.9';
  const report = auditRevision(before, next);
  assert.ok(report.errors.some(e => e.code === 'version-not-increased'));
});

test('updating pins and explicitly flagging every dependent passes without invented reviews', () => {
  const before = database(), next = flagDependents(revisedDatabase(before));
  const report = auditRevision(before, next);
  assert.equal(report.ok, true);
  assert.equal(report.changedRoots.length, 4);
  assert.deepEqual(report.affectedRecords.map(r => r.id).sort(), [B, C, D].sort());
  for (const item of report.affectedRecords) {
    assert.equal(item.disposition, 'revalidation-required');
    assert.equal(item.declaration, undefined);
  }
  assert.equal(find(next, U).status, 'specified');
  assert.match(report.reviewScope, /not automated verification/);
});

test('an exact attributable revalidation declaration can satisfy each downstream obligation', () => {
  const before = database(), next = revisedDatabase(before);
  find(next, B).revalidation = declaration('1.1.0', [{ id: A, version: '1.1.0' }]);
  find(next, C).revalidation = declaration('1.1.0', [A, B].map(id => ({ id, version: '1.1.0' })));
  find(next, D).revalidation = declaration('1.1.0', [A, B, C].map(id => ({ id, version: '1.1.0' })));
  const report = auditRevision(before, next);
  assert.equal(report.ok, true);
  assert.ok(report.affectedRecords.every(r => r.disposition === 'review-declared'));
  assert.equal(report.affectedRecords.find(r => r.id === D).requiredRoots.length, 3);
});

test('stale, incomplete, misdated or wrong-target review declarations fail', () => {
  const before = database(), base = flagDependents(revisedDatabase(before));
  for (const patch of [
    { roots: [{ id: A, version: '1.0.0' }] },
    { roots: [] },
    { roots: [{ id: 'EL-ASM-999', version: '1.1.0' }] },
    { recordVersion: '1.0.0' },
    { reviewer: ' ' },
    { note: '' },
    { date: '2026-02-30' },
  ]) {
    const next = structuredClone(base), changed = find(next, B);
    changed.status = 'proved-in-note';
    changed.revalidation = { ...declaration('1.1.0', [{ id: A, version: '1.1.0' }]), ...patch };
    const report = auditRevision(before, next);
    assert.equal(report.ok, false);
    assert.ok(report.errors.some(e => e.code === 'downstream-revalidation-required' && e.id === B));
  }
});

test('deleting a source and its edge preserves the old dependency review obligation', () => {
  const before = database(), next = flagDependents(revisedDatabase(before));
  next.records = next.records.filter(r => r.id !== A);
  find(next, B).requires = [];
  let report = auditRevision(before, next);
  assert.equal(report.ok, true);
  assert.equal(report.changedRoots.find(r => r.id === A).toVersion, null);
  const impact = report.affectedRecords.find(r => r.id === B);
  assert.deepEqual(impact.requiredRoots.find(r => r.id === A).path, [A, B]);
  assert.equal(impact.requiredRoots.find(r => r.id === A).version, null);
  find(next, B).status = 'proved-in-note';
  find(next, B).revalidation = declaration('1.1.0', [{ id: A, version: null }]);
  report = auditRevision(before, next);
  assert.equal(report.ok, true);
  find(next, B).revalidation.roots[0].version = '1.0.0';
  assert.equal(auditRevision(before, next).ok, false);
});

test('union-graph reachability catches an old edge followed by a newly attached edge', () => {
  const before = { records: [record(A, 'Assumption'), record(B, 'Theorem', [requires(A)])] };
  const next = structuredClone(before);
  find(next, A).version = '1.1.0';
  find(next, A).summary = 'Changed premise';
  find(next, B).version = '1.1.0';
  find(next, B).requires = [];
  find(next, B).status = 'revalidation-required';
  next.records.push(record(C, 'Implementation', [requires(B, 'mathematical', '1.1.0')]));
  let report = auditRevision(before, next);
  const descendant = report.affectedRecords.find(r => r.id === C);
  assert.deepEqual(descendant.requiredRoots.find(r => r.id === A).path, [A, B, C]);
  assert.equal(report.ok, false);
  find(next, C).status = 'revalidation-required';
  report = auditRevision(before, next);
  assert.equal(report.ok, true);
});

test('raising an unresolved review flag propagates without pretending to rewrite a theorem', () => {
  const before = database(), next = structuredClone(before);
  find(next, A).status = 'revalidation-required';
  let report = auditRevision(before, next);
  assert.equal(report.changedRoots.find(r => r.id === A).reason, 'review-flag-raised');
  assert.ok(!report.errors.some(e => /version/.test(e.code)));
  assert.equal(report.ok, false);
  flagDependents(next);
  report = auditRevision(before, next);
  assert.equal(report.ok, true);
});

test('an unresolved flag cannot be silently cleared in a later pull request', () => {
  const before = flagDependents(database()), next = structuredClone(before);
  find(next, B).status = 'proved-in-note';
  let report = auditRevision(before, next);
  assert.equal(report.ok, false);
  assert.ok(report.affectedRecords.find(r => r.id === B).requiredRoots.some(r => r.id === A && r.reason === 'clearing-existing-review-flag'));
  find(next, B).revalidation = declaration('1.0.0', [{ id: A, version: '1.0.0' }]);
  report = auditRevision(before, next);
  assert.equal(report.ok, true);
});

test('history, contribution credit and JSON key order alone do not cause artificial theory revisions', () => {
  const before = database(), next = structuredClone(before);
  find(next, A).history.push({ version: '1.0.0', date: '2026-11-30', change: 'Credit clarification' });
  find(next, A).contributions.push({ actor: 'Synthetic credit', role: 'test', scope: 'Fixture only' });
  next.records = next.records.map(r => Object.fromEntries(Object.entries(r).reverse()));
  const report = auditRevision(before, next);
  assert.equal(report.ok, true);
  assert.deepEqual(report.changedRoots, []);
});

test('a claim-status promotion is substantive and malformed databases fail cleanly', () => {
  const before = database(), next = structuredClone(before);
  find(next, B).status = 'formally-verified';
  assert.ok(auditRevision(before, next).errors.some(e => e.code === 'substantive-change-without-version-increase'));
  for (const invalid of [null, {}, { records: {} }, { records: [null] }]) {
    assert.equal(auditRevision(before, invalid).ok, false);
  }
});

const script = fileURLToPath(new URL('../scripts/revision-impact.mjs', import.meta.url));
function repository(t, baseContent) {
  const cwd = mkdtempSync(join(tmpdir(), 'el-revision-test-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = args => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  git(['init', '--quiet']);
  mkdirSync(join(cwd, 'data'));
  if (baseContent !== undefined) {
    writeFileSync(join(cwd, 'data/knowledge.json'), typeof baseContent === 'string' ? baseContent : JSON.stringify(baseContent));
    git(['add', 'data/knowledge.json']);
  }
  git(['-c', 'user.name=Synthetic revision tests', '-c', 'user.email=tests@example.invalid', 'commit', '--quiet', '--allow-empty', '-m', 'Synthetic base fixture']);
  return { cwd, base: git(['rev-parse', 'HEAD']).trim() };
}

function cli(cwd, base) {
  const result = spawnSync(process.execPath, [script, '--base', base], { cwd, encoding: 'utf8' });
  assert.equal(result.error, undefined);
  return { status: result.status, report: JSON.parse(result.stdout) };
}

test('CLI reads an actual base commit and fails an unaudited changed assumption', t => {
  const before = database(), { cwd, base } = repository(t, before), next = structuredClone(before);
  find(next, A).summary = 'Unversioned content change';
  writeFileSync(join(cwd, 'data/knowledge.json'), JSON.stringify(next));
  const result = cli(cwd, base);
  assert.equal(result.status, 1);
  assert.equal(result.report.mode, 'revision-audit');
  assert.ok(result.report.errors.some(e => e.code === 'substantive-change-without-version-increase'));
});

test('CLI treats a genuinely absent base file as first registration', t => {
  const { cwd, base } = repository(t);
  writeFileSync(join(cwd, 'data/knowledge.json'), JSON.stringify(database()));
  const result = cli(cwd, base);
  assert.equal(result.status, 0);
  assert.equal(result.report.mode, 'first-record-registration');
  assert.equal(result.report.registeredIds.length, 5);
});

test('CLI distinguishes missing history and malformed base JSON from first registration', t => {
  const { cwd, base } = repository(t, 'not valid JSON');
  writeFileSync(join(cwd, 'data/knowledge.json'), JSON.stringify(database()));
  let result = cli(cwd, base);
  assert.equal(result.status, 1);
  assert.equal(result.report.errors[0].code, 'base-file-unreadable');
  result = cli(cwd, 'f'.repeat(40));
  assert.equal(result.status, 1);
  assert.equal(result.report.errors[0].code, 'base-commit-unavailable');
});

test('CLI rejects revision expressions, shell fragments and all-zero pseudo-bases', t => {
  const { cwd } = repository(t);
  for (const base of ['HEAD', 'main:data/knowledge.json', 'a'.repeat(40) + '; touch injected', '0'.repeat(40)]) {
    const result = cli(cwd, base);
    assert.equal(result.status, 1);
    assert.equal(result.report.errors[0].code, 'invalid-base');
  }
});

test('record schema exposes the exact optional revalidation declaration used by the gate', () => {
  const schema = JSON.parse(readFileSync(new URL('../data/record.schema.json', import.meta.url), 'utf8'));
  assert.equal(schema.properties.revalidation.$ref, '#/$defs/revalidationDeclaration');
  assert.deepEqual(new Set(schema.$defs.revalidationDeclaration.required), new Set(['recordVersion', 'roots', 'reviewer', 'date', 'note']));
});
