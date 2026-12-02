import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeText, comparePapers, parseCSV, summarizeDataset, ordinaryLeastSquares, assessTransfer, safeExternalURL, buildContributionIssueURL, canShareAttachment } from '../src/explorer-core.mjs';

const close = (a, b, tolerance = 1e-9) => assert.ok(Math.abs(a - b) <= tolerance, `${a} != ${b}`);
const tools = [
  { id: 'lattice-order', name: '格序', conditions: ['compact lattice', 'increasing differences'] },
  { id: 'convex-duality', name: '凸对偶' },
  { id: 'envelope', name: '包络定理' },
];

test('keyword evidence recognizes bilingual mechanisms and avoids substring false positives', () => {
  const matches = analyzeText('We use increasing differences, supermodularity and a Lagrange multiplier. 包络定理需要另查假设。', tools);
  assert.deepEqual(new Set(matches.map(x => x.id)), new Set(['lattice-order', 'convex-duality', 'envelope']));
  assert.ok(matches.every(x => x.score > 0 && x.score <= 100 && x.evidence.length && x.method === 'keyword-rules'));
  assert.deepEqual(analyzeText('This is an enveloped note.', [{ id: 'test', name: 'envelope' }]), []);
  assert.deepEqual(analyzeText('', tools), []);
  assert.throws(() => analyzeText('x'.repeat(2_000_001), tools), /Split it into smaller files/);
});

test('comparison uses explicit 70/20/10 Jaccard dimensions and never rewards missing metadata', () => {
  const a = { tools: ['a', 'b', 'b'], assumptions: ['Compactness'], domains: ['Matching'] };
  const b = { tools: ['a', 'c'], assumptions: [' compactness '], domains: ['Information'] };
  const score = comparePapers(a, b);
  close(score.overall, 43.3); close(score.toolSimilarity, 33.3);
  assert.equal(score.assumptionSimilarity, 100); assert.equal(score.domainSimilarity, 0);
  assert.deepEqual(score.sharedTools, ['a']); assert.deepEqual(score.onlyA, ['b']); assert.deepEqual(score.onlyB, ['c']);
  const onlyTools = comparePapers({ tools: ['a'] }, { tools: ['a'] });
  assert.equal(onlyTools.overall, 70); assert.equal(onlyTools.assumptionSimilarity, null);
  assert.deepEqual(onlyTools.missingData, ['assumptions', 'domains']);
  assert.equal(comparePapers({}, {}).overall, null);
  assert.equal(comparePapers({ tools: ['a'] }, {}).overall, null);
});

test('CSV parser preserves commas, quotes, multiline cells, BOM and CRLF', () => {
  const result = parseCSV('\uFEFFname,x,note\r\n"A, B",1,"line one\r\nline two"\r\n"He said ""yes""",2,""\r\n');
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.headers, ['name', 'x', 'note']);
  assert.deepEqual(result.rows, [['A, B', '1', 'line one\r\nline two'], ['He said "yes"', '2', '']]);
  assert.equal(parseCSV('x\ty\n1\t2').delimiter, '\t');
  assert.deepEqual(parseCSV('x\ty\n1\t2').rows, [['1', '2']]);
});

test('CSV structural errors, duplicate headers and nonfinite values fail closed', () => {
  for (const text of ['x,x\n1,2', 'x, X \n1,2', 'x,\n1,2', 'x,y\n1', 'x,y\n"1,2', 'x,y\n"a"b,2', 'x,y\nInfinity,2', 'x,y\n1e999,2', '']) {
    const result = parseCSV(text);
    assert.ok(result.errors.length, text); assert.deepEqual(result.rows, [], text);
  }
  assert.ok(parseCSV('x\n1\n2', { maxRows: 1 }).errors.length);
  assert.ok(parseCSV('x,y\n1,2', { maxColumns: 1 }).errors.length);
  assert.equal(parseCSV('x,y\n1,2', { maxRows: 1, maxColumns: 2 }).rows.length, 1);
});

test('dataset summary distinguishes missing, categorical and all-missing columns', () => {
  const report = summarizeDataset(parseCSV('x,name,empty\n1,A,NA\n3,B,\nNA,C,null'));
  assert.equal(report.rowCount, 3);
  assert.deepEqual(report.columns[0], { name: 'x', numeric: true, missing: 1, min: 1, max: 3, mean: 2 });
  assert.equal(report.columns[1].numeric, false);
  assert.equal(report.columns[2].missing, 3); assert.equal(report.columns[2].numeric, false);
  assert.throws(() => summarizeDataset(parseCSV('x,x\n1,2')));
});

test('OLS matches a hand-computed heteroskedastic example and separates HC1 from classical SE', () => {
  const parsed = parseCSV('x,y\n-2,1\n-1,2\n0,1\n1,4\n2,5');
  const hc = ordinaryLeastSquares(parsed, { outcome: 'y', predictors: ['x'] });
  const classical = ordinaryLeastSquares(parsed, { outcome: 'y', predictors: ['x'], standardErrors: 'classical' });
  close(hc.coefficients[0].estimate, 2.6); close(hc.coefficients[1].estimate, 1);
  close(hc.coefficients[0].se, Math.sqrt(16 / 75));
  close(hc.coefficients[1].se, Math.sqrt(2 / 75));
  close(classical.coefficients[1].se, Math.sqrt(8 / 75));
  assert.equal(hc.n, 5); assert.equal(hc.residualDf, 3);
  assert.ok(hc.warnings.some(x => x.includes('Causal interpretation'))); assert.ok(hc.warnings.some(x => x.includes('Clustering')));
  assert.ok(!('p' in hc.coefficients[0]));
});

test('multivariate QR fit and both covariance estimators match independent exact-rational reference', () => {
  // Constants from an independent Fraction-based solve, not the implementation.
  const parsed = parseCSV('x,z,y\n1,0,2\n2,1,4\n3,0,5\n4,2,6\n5,1,8\n6,3,8\n7,2,11\n8,4,10');
  const coefficient = [0.8953846153846153, 1.5476923076923077, -0.683076923076923];
  const reference = { classical: [0.4942394791210972, 0.17366770964339073, 0.3021532194886185], HC1: [0.5808080886944162, 0.1961079004713705, 0.3037248236696291] };
  for (const standardErrors of ['classical', 'HC1']) {
    const result = ordinaryLeastSquares(parsed, { outcome: 'y', predictors: ['x', 'z'], standardErrors });
    result.coefficients.forEach((c, i) => { close(c.estimate, coefficient[i]); close(c.se, reference[standardErrors][i]); });
    close(result.r2, 0.9730358191426893); close(result.adjustedR2, 0.9622501467997652);
  }
});

test('OLS remains stable under a large predictor shift and scaling', () => {
  const rows = Array.from({ length: 12 }, (_, i) => [String(1e12 + i), String(i * 1e-8), String(3 + 2 * i + (i % 3 - 1) * 0.1)]);
  const base = ordinaryLeastSquares({ headers: ['x', 'y'], rows: rows.map((row, i) => [String(i), row[2]]), errors: [] }, { outcome: 'y', predictors: ['x'] });
  const shifted = ordinaryLeastSquares({ headers: ['x', 'y'], rows: rows.map(row => [row[0], row[2]]), errors: [] }, { outcome: 'y', predictors: ['x'] });
  const scaled = ordinaryLeastSquares({ headers: ['x', 'y'], rows: rows.map(row => [row[1], row[2]]), errors: [] }, { outcome: 'y', predictors: ['x'] });
  close(shifted.coefficients[1].estimate, base.coefficients[1].estimate);
  close(scaled.coefficients[1].estimate * 1e-8, base.coefficients[1].estimate);
  close(shifted.coefficients[1].se, base.coefficients[1].se);
  close(scaled.r2, base.r2);
});

test('OLS rejects singular, insufficient, nonnumeric and self-predicted models', () => {
  const singular = parseCSV('x,z,y\n1,2,1\n2,4,3\n3,6,4\n4,8,7');
  assert.throws(() => ordinaryLeastSquares(singular, { outcome: 'y', predictors: ['x', 'z'] }), /collinear|singular/);
  assert.throws(() => ordinaryLeastSquares(singular, { outcome: 'y', predictors: ['y'] }), /outcome/);
  assert.throws(() => ordinaryLeastSquares(parseCSV('x,y\n1,2\n2,3'), { outcome: 'y', predictors: ['x'] }), /degrees of freedom/);
  assert.throws(() => ordinaryLeastSquares(parseCSV('x,y\n1,2\nbad,3\n3,4'), { outcome: 'y', predictors: ['x'] }), /nonnumeric/);
  assert.throws(() => ordinaryLeastSquares(parseCSV('x,y\n1,2\n1,3\n1,4'), { outcome: 'y', predictors: ['x'] }), /constant/);
  assert.throws(() => ordinaryLeastSquares(singular, { outcome: 'y', predictors: ['x'], standardErrors: 'magic' }));
});

test('missing observations are explicitly dropped, constant outcomes have no defined R²', () => {
  const result = ordinaryLeastSquares(parseCSV('x,y\n1,2\n2,2\n3,2\n4,NA\n,2'), { outcome: 'y', predictors: ['x'] });
  assert.equal(result.n, 3); assert.equal(result.dropped, 2); assert.equal(result.r2, null);
  close(result.coefficients[0].estimate, 2); close(result.coefficients[1].estimate, 0);
  assert.equal(result.coefficients[1].t, null);
  const noIntercept = ordinaryLeastSquares(parseCSV('x,y\n1,2\n2,4\n3,6'), { outcome: 'y', predictors: ['x'], intercept: false });
  close(noIntercept.coefficients[0].estimate, 2); close(noIntercept.r2, 1);
  assert.ok(noIntercept.warnings.some(x => x.includes('uncentered')));
});

test('transfer assessment cannot turn declared assumptions into a solved theorem', () => {
  const first = assessTransfer({ requiredAssumptions: ['compact lattice'], checkedAssumptions: ['compact lattice'] }, tools[0]);
  assert.equal(first.total, 2); assert.equal(first.covered, 1); assert.equal(first.status, 'needs-review');
  const all = assessTransfer({ checkedAssumptions: ['compact lattice', 'increasing differences'] }, tools[0]);
  assert.equal(all.status, 'assumptions-recorded'); assert.equal(all.coverage, 1);
  assert.equal(assessTransfer({ checkedAssumptions: ['compact lattice'], rejectedAssumptions: ['compact lattice'] }, tools[0]).status, 'blocked');
  assert.equal(assessTransfer({}, {}).status, 'needs-specification');
});

test('external URLs reject script schemes, credentials, control characters and relative paths', () => {
  for (const value of ['javascript:alert(1)', 'data:text/html,hi', '//example.com', '/local', 'https://user:pass@example.com', 'https://example.com\n.evil.test']) assert.equal(safeExternalURL(value), null);
  assert.equal(safeExternalURL(' https://example.org/paper '), 'https://example.org/paper');
});

test('GitHub contribution drafts preserve structured records and handle long payloads honestly', () => {
  const record = { id: 'draft-1', text: '中文数学假设' };
  const short = buildContributionIssueURL('ffxrqyzby954-create/economics-langlands', { kind: 'paper', title: '对比', body: '原创说明', record });
  const url = new URL(short.url);
  assert.ok(url.searchParams.get('title').startsWith('[EL:paper]'));
  assert.ok(url.searchParams.get('body').includes(JSON.stringify(record, null, 2)));
  assert.equal(short.truncated, false);
  const long = buildContributionIssueURL('owner/repo', { kind: 'gap', title: 'Long', record: { text: '经济'.repeat(10000) } });
  assert.equal(long.truncated, true); assert.ok(long.url.length < 7500); assert.ok(long.fullBody.length > 10000);
  assert.ok(new URL(long.url).searchParams.get('body').includes('Attach the downloaded contribution JSON'));
  assert.throws(() => buildContributionIssueURL('https://evil.test', { kind: 'paper' }));
});

test('attachment sharing only accepts declared redistribution rights', () => {
  for (const rights of ['public-domain', 'cc-by', 'cc-by-sa', 'cc0', 'own-work']) assert.equal(canShareAttachment({ rights }), true);
  for (const rights of ['metadata-only', 'unknown', 'restricted']) assert.equal(canShareAttachment({ rights, license: 'cc-by' }), false);
  assert.equal(canShareAttachment({ license: 'https://creativecommons.org/licenses/by/4.0/' }), true);
  assert.equal(canShareAttachment({ license: 'https://creativecommons.org.evil.test/licenses/by/4.0/' }), false);
  assert.equal(canShareAttachment({ license: 'cc-by-nc' }), false);
  assert.equal(canShareAttachment({ rights: 'cc-by', license: 'metadata-only' }), false);
  assert.equal(canShareAttachment({}), false);
});
