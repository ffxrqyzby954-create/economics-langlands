#!/usr/bin/env node
/**
 * Compare versioned research records before a pull request is accepted.
 * This checks provenance obligations; a supplied review declaration is not
 * evidence that the reviewer or the mathematical conclusion is correct.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { auditDiscoveryRevisions } from './discovery-impact.mjs';

const REVIEW_REQUIRED = 'revalidation-required';
const VERSION = /^\d+\.\d+\.\d+$/;
const ID = /^EL-[A-Z]{3}-\d{3}$/;
const METADATA = new Set(['id', 'version', 'history', 'contributions', 'revalidation']);

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  }
  return value;
}

function stable(value) { return JSON.stringify(canonical(value)); }

function newer(next, previous) {
  const a = next.split('.').map(BigInt), b = previous.split('.').map(BigInt);
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

function meaningfulFields(before, after) {
  const administrativeStatus = before.status === REVIEW_REQUIRED || after.status === REVIEW_REQUIRED;
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter(key => !METADATA.has(key) && !(key === 'status' && administrativeStatus))
    .filter(key => stable(before[key]) !== stable(after[key])).sort();
}

function readIndex(db, label, errors) {
  if (!db || !Array.isArray(db.records)) {
    errors.push({ code: 'invalid-database', message: `${label}: records must be an array` });
    return new Map();
  }
  const index = new Map();
  for (const record of db.records) {
    if (!record || typeof record !== 'object' || !ID.test(record.id ?? '') || !VERSION.test(record.version ?? '') || !Array.isArray(record.requires)) {
      errors.push({ code: 'invalid-record', message: `${label}: each record needs a stable ID, numeric semantic version and dependency array` });
      continue;
    }
    if (index.has(record.id)) errors.push({ code: 'duplicate-record', id: record.id, message: `${label}: duplicate stable ID ${record.id}` });
    for (const dependency of record.requires) {
      if (!dependency || !ID.test(dependency.id ?? '') || !VERSION.test(dependency.version ?? '')) {
        errors.push({ code: 'invalid-dependency', id: record.id, message: `${label}: invalid dependency reference in ${record.id}` });
      }
    }
    index.set(record.id, record);
  }
  return index;
}

function graphs(...indexes) {
  const children = new Map(), parents = new Map();
  for (const index of indexes) for (const record of index.values()) {
    for (const dependency of record.requires) {
      if (!children.has(dependency.id)) children.set(dependency.id, new Set());
      if (!parents.has(record.id)) parents.set(record.id, new Set());
      children.get(dependency.id).add(record.id);
      parents.get(record.id).add(dependency.id);
    }
  }
  return { children, parents };
}

function reach(graph, root) {
  const paths = new Map([[root, [root]]]), queue = [root];
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    for (const next of [...(graph.get(id) ?? [])].sort()) {
      if (paths.has(next)) continue;
      paths.set(next, [...paths.get(id), next]);
      queue.push(next);
    }
  }
  paths.delete(root);
  return paths;
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function declarationProblems(record, required, oldIndex, newIndex) {
  const declaration = record.revalidation, problems = [];
  if (!declaration || typeof declaration !== 'object' || Array.isArray(declaration)) return ['Missing revalidation declaration'];
  if (declaration.recordVersion !== record.version) problems.push('recordVersion must name this exact record version');
  for (const key of ['reviewer', 'note']) {
    if (typeof declaration[key] !== 'string' || !declaration[key].trim()) problems.push(`${key} must be a nonempty attributable declaration`);
  }
  if (!validDate(declaration.date)) problems.push('date must be a real calendar date in YYYY-MM-DD form');
  if (!Array.isArray(declaration.roots) || declaration.roots.length === 0) return [...problems, 'roots must list the reviewed source IDs and exact current versions'];
  const reviewed = new Map();
  for (const root of declaration.roots) {
    if (!root || typeof root.id !== 'string' || (!newIndex.has(root.id) && !oldIndex.has(root.id))) {
      problems.push('A reviewed root is unknown to both versions');
      continue;
    }
    if (reviewed.has(root.id)) problems.push(`Duplicate reviewed root ${root.id}`);
    const version = newIndex.get(root.id)?.version ?? null;
    if (root.version !== version) problems.push(`Stale reviewed root ${root.id}; expected ${version ?? 'null for deletion'}`);
    reviewed.set(root.id, root.version);
  }
  for (const root of required) {
    if (!reviewed.has(root.id) || reviewed.get(root.id) !== root.version) problems.push(`Review must cover ${root.id}@${root.version ?? 'deleted'}`);
  }
  return problems;
}

/**
 * oldDb=null registers the first record set. Every old/new dependency role
 * participates in reachability. Removing an edge cannot erase its obligation.
 */
export function auditRevision(oldDb, newDb) {
  const errors = [];
  const oldIndex = oldDb == null ? new Map() : readIndex(oldDb, 'base', errors);
  const newIndex = readIndex(newDb, 'current', errors);
  const report = {
    schemaVersion: '1.0.0',
    mode: oldDb == null || oldIndex.size === 0 ? 'first-record-registration' : 'revision-audit',
    ok: false,
    registeredIds: [...newIndex.keys()].filter(id => !oldIndex.has(id)).sort(),
    removedIds: [...oldIndex.keys()].filter(id => !newIndex.has(id)).sort(),
    changedRoots: [],
    affectedRecords: [],
    errors,
    reviewScope: 'Automated provenance gate only. A revalidation declaration is an attributable claim, not automated verification of identity, review quality or mathematical truth.',
  };
  if (errors.length) return report;

  for (const [id, before] of oldIndex) {
    const after = newIndex.get(id);
    if (!after) {
      report.changedRoots.push({ id, fromVersion: before.version, toVersion: null, reason: 'record-removed', changedFields: ['record'] });
      continue;
    }
    const fields = meaningfulFields(before, after);
    const versionChanged = before.version !== after.version;
    if (fields.length || versionChanged) {
      report.changedRoots.push({ id, fromVersion: before.version, toVersion: after.version, reason: fields.length ? 'substantive-change' : 'version-change', changedFields: fields });
      if (!newer(after.version, before.version)) {
        errors.push({ code: fields.length ? 'substantive-change-without-version-increase' : 'version-not-increased', id,
          message: `${id}: ${fields.length ? 'substantive content changed' : 'version changed'} but ${after.version} does not exceed ${before.version}` });
      }
    } else if (before.status !== REVIEW_REQUIRED && after.status === REVIEW_REQUIRED) {
      // Raising a concern is not a theorem rewrite, but its dependents must
      // inherit the review obligation even before the claim itself is edited.
      report.changedRoots.push({ id, fromVersion: before.version, toVersion: after.version,
        reason: 'review-flag-raised', changedFields: ['status'] });
    }
  }
  report.changedRoots.sort((a, b) => a.id.localeCompare(b.id));

  const { children, parents } = graphs(oldIndex, newIndex);
  const obligations = new Map();
  function requireReview(target, root, path, reason) {
    if (!newIndex.has(target)) return;
    if (!obligations.has(target)) obligations.set(target, new Map());
    obligations.get(target).set(root, { id: root, version: newIndex.get(root)?.version ?? null, path, reason });
  }
  for (const root of report.changedRoots) {
    for (const [target, path] of reach(children, root.id)) requireReview(target, root.id, path, 'changed-upstream-record');
  }

  // A later PR must not clear an unresolved flag merely because the change that
  // caused it is now in its base. Conservatively require current review of all
  // upstream records in the union graph; retain a flag if the scope is unknown.
  for (const [id, before] of oldIndex) {
    const after = newIndex.get(id);
    if (before.status !== REVIEW_REQUIRED || !after || after.status === REVIEW_REQUIRED) continue;
    const upstream = reach(parents, id);
    if (!upstream.size) requireReview(id, id, [id], 'clearing-existing-review-flag');
    for (const [root, reversePath] of upstream) requireReview(id, root, [...reversePath].reverse(), 'clearing-existing-review-flag');
  }

  for (const [id, roots] of [...obligations].sort(([a], [b]) => a.localeCompare(b))) {
    const record = newIndex.get(id);
    const requiredRoots = [...roots.values()].sort((a, b) => a.id.localeCompare(b.id));
    const affected = { id, version: record.version, requiredRoots, disposition: REVIEW_REQUIRED };
    if (record.status !== REVIEW_REQUIRED) {
      const problems = declarationProblems(record, requiredRoots, oldIndex, newIndex);
      affected.disposition = problems.length ? 'missing-or-invalid-revalidation' : 'review-declared';
      if (problems.length) errors.push({ code: 'downstream-revalidation-required', id,
        message: `${id}: retain status='${REVIEW_REQUIRED}' or supply a complete review declaration`, details: problems });
      else affected.declaration = record.revalidation;
    }
    report.affectedRecords.push(affected);
  }
  report.ok = errors.length === 0;
  return report;
}

function cli() {
  const args = process.argv.slice(2);
  if (args.length !== 2 || args[0] !== '--base' || !/^[a-fA-F0-9]{40}$/.test(args[1]) || /^0{40}$/.test(args[1])) {
    return { ok: false, mode: 'input-error', errors: [{ code: 'invalid-base', message: 'Usage: node scripts/revision-impact.mjs --base <nonzero 40-hex commit SHA>' }] };
  }
  const base = args[1].toLowerCase(), cwd = process.cwd();
  const git = arguments_ => execFileSync('git', arguments_, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 16 * 1024 * 1024 });
  // Check the commit separately. A missing/shallow base is not first registration.
  try { git(['cat-file', '-e', `${base}^{commit}`]); }
  catch { return { ok: false, mode: 'base-error', base, errors: [{ code: 'base-commit-unavailable', message: 'The requested base commit is unavailable; fetch its history before auditing.' }] }; }
  let oldDb = null;
  try {
    const path = git(['ls-tree', '--name-only', base, '--', 'data/knowledge.json']).trim();
    if (path) oldDb = JSON.parse(git(['show', `${base}:data/knowledge.json`]));
  } catch {
    return { ok: false, mode: 'base-error', base, errors: [{ code: 'base-file-unreadable', message: 'The base record file exists but could not be read as JSON; it is not a first-registration case.' }] };
  }
  try {
    const current = JSON.parse(readFileSync(resolve(cwd, 'data/knowledge.json'), 'utf8'));
    const report={...auditRevision(oldDb,current),base};
    report.discoveryAudits=[];
    for(const [file,collections] of [['data/research-exchange.json',['projects','tasks']],['data/transfer-library.json',['templates']]]) {
      const exists=git(['ls-tree','--name-only',base,'--',file]).trim();
      if(!exists&&!existsSync(resolve(cwd,file)))continue;
      const before=exists?JSON.parse(git(['show',`${base}:${file}`])):null;
      const after=JSON.parse(readFileSync(resolve(cwd,file),'utf8'));
      for(const collection of collections){
        const audit=auditDiscoveryRevisions(before,after,collection);
        report.discoveryAudits.push({file,collection,...audit});
        for(const message of audit.errors)report.errors.push({code:'discovery-version-history-required',message});
      }
    }
    report.ok=report.errors.length===0;
    return report;
  } catch {
    return { ok: false, mode: 'current-error', base, errors: [{ code: 'current-file-unreadable', message: 'data/knowledge.json could not be read and audited.' }] };
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const report = cli();
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  process.exitCode = report.ok ? 0 : 1;
}
