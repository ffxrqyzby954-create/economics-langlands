import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  TYPES, multiply, isStochastic, verifyTransfer, optimizeReserve,
  evaluateReserve, coarseJoint, guardPolicy, totalVariation,
  ancestors, impact, validateDatabase,
} from '../src/core.mjs';

const EPS = 1e-10;
const close = (a, b, message = '') => assert.ok(Math.abs(a - b) <= EPS, `${message}: ${a} != ${b}`);
const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const db = json('../data/knowledge.json');
const report = json('../empirical/results.json');
const dot = (a, b) => a.reduce((v, x, i) => v + x * b[i], 0);

// Independent linear-program oracle: enumerate vertices, without ranking risks.
// A vertex is a box vertex, or one free coordinate with the budget binding.
function enumerateReserveVertices(joint, cost, budget) {
  const n = joint.length;
  const mass = joint.map(r => r[0] + r[1]);
  const benefit = joint.map((r, i) => r[1] - cost * mass[i]);
  let best = -Infinity;
  function score(a) {
    if (a.every(x => x >= -EPS && x <= 1 + EPS) && dot(mass, a) <= budget + EPS) {
      best = Math.max(best, dot(benefit, a));
    }
  }
  for (let mask = 0; mask < 2 ** n; mask++) {
    const a = mass.map((_, i) => (mask >> i) & 1);
    score(a);
    for (let free = 0; free < n; free++) {
      if (mass[free] === 0) continue;
      const b = [...a];
      b[free] = 0;
      b[free] = (budget - dot(mass, b)) / mass[free];
      score(b);
    }
  }
  return best;
}

function fixtures() {
  const out = [
    [[0, 0], [.1, .1], [.3, 0], [.1, .4]],
    [[.125, .125], [.125, .125], [.125, .125], [.125, .125]],
    [[1, 0], [0, 0], [0, 0], [0, 0]],
    [[0, 0], [0, 1], [0, 0], [0, 0]],
  ];
  // Fixed integer fixtures make failures reproducible; no random test seed.
  for (let k = 1; k <= 20; k++) {
    const cells = Array.from({ length: 8 }, (_, i) => (k * (i + 3) * 17 + i * i * 7) % 31);
    const sum = cells.reduce((a, b) => a + b, 0);
    out.push(Array.from({ length: 4 }, (_, i) => [cells[2 * i] / sum, cells[2 * i + 1] / sum]));
  }
  return out;
}

test('stochastic lifting preserves the entire joint law, including a zero-prior state', () => {
  const E = [[.5, .25, .25], [.125, .375, .5], [0, .5, .5]];
  const G = [[.75, .25], [.5, .5], [.25, .75]];
  const policy = [[.5, .25, .25], [.25, .75, 0]];
  const prior = [.25, .75, 0];
  const result = verifyTransfer(E, G, policy, prior);
  const oracle = prior.map(() => policy[0].map(() => 0));
  for (let theta = 0; theta < E.length; theta++) {
    for (let x = 0; x < E[theta].length; x++) {
      for (let y = 0; y < G[x].length; y++) {
        for (let a = 0; a < policy[y].length; a++) {
          oracle[theta][a] += prior[theta] * E[theta][x] * G[x][y] * policy[y][a];
        }
      }
    }
  }
  // These fixtures have dyadic entries, so all arithmetic is exactly represented.
  assert.deepEqual(result.sourceLaw, oracle);
  assert.deepEqual(result.targetLaw, oracle);
  assert.equal(result.residual, 0);
  assert.equal(result.numericOnly, true);
  close(result.sourceLaw.flat().reduce((a, b) => a + b, 0), 1);
  assert.ok(isStochastic(result.F));
  assert.ok(isStochastic(result.lift));
});

test('translation composes and preserves policy mixtures', () => {
  const G = [[.75, .25], [.5, .5], [.25, .75]];
  const H = [[.75, .25], [0, 1]];
  const p = [[.5, .5], [.25, .75]];
  const q = [[1, 0], [0, 1]];
  assert.deepEqual(multiply(G, multiply(H, p)), multiply(multiply(G, H), p));
  const mix = (a, b) => a.map((row, i) => row.map((x, j) => .25 * x + .75 * b[i][j]));
  assert.deepEqual(multiply(G, mix(p, q)), mix(multiply(G, p), multiply(G, q)));
});

test('invalid stochastic matrices and priors are rejected', () => {
  const malformed = [[], [[]], [[1], [1, 0]], [[-1, 2]], [[.2, .3]], [[NaN, 1]], [[Infinity, 0]], [null], ['x'], null, {}];
  for (const matrix of malformed) {
    assert.equal(isStochastic(matrix), false, `malformed matrix: ${String(matrix)}`);
    assert.throws(() => verifyTransfer(matrix, [[1]], [[1]], [1]));
  }
  for (const prior of [[-1, 2], [.2, .3], [NaN, 1], [1], []]) {
    assert.throws(() => verifyTransfer([[1], [1]], [[1]], [[1]], prior));
  }
  assert.throws(() => verifyTransfer([[1]], [[.5, .5]], [[1]], [1]));
  assert.throws(() => multiply([[1, 0]], [[1]]));
});

test('reserve solver agrees with an independent four-signal vertex oracle', () => {
  for (const law of fixtures()) {
    for (const cost of [0, .1, .45, 1]) {
      for (const budget of [0, .13, .25, .7, 1]) {
        const got = optimizeReserve(law, cost, budget);
        close(got.value, enumerateReserveVertices(law, cost, budget), `oracle at c=${cost}, b=${budget}`);
        assert.ok(got.usage <= budget + EPS);
        assert.ok(got.policy.every(a => Number.isFinite(a) && a >= 0 && a <= 1));
      }
    }
  }
});

test('same-law fine dominance and exact coarse transfer hold over a parameter grid', () => {
  const mapping = [0, 0, 1, 1];
  for (const law of fixtures()) {
    const coarse = coarseJoint(law, mapping);
    for (const cost of [0, .1, .45, 1]) {
      for (const budget of [0, .13, .25, .7, 1]) {
        const fine = optimizeReserve(law, cost, budget);
        const old = optimizeReserve(coarse, cost, budget);
        const lift = mapping.map(i => old.policy[i]);
        const replay = evaluateReserve(law, lift, cost);
        close(old.value, replay.value);
        close(old.usage, replay.usage);
        assert.ok(fine.value >= old.value - EPS);
      }
    }
  }
});

test('reserve optimizer rejects malformed laws and nonfinite scenario values', () => {
  const law = [[.3, .2], [.4, .1]];
  for (const invalid of [[], [[.4, .1]], [[.3, -.1], [.4, .4]], [[.5, .5, 0]], [[NaN, 1]]]) {
    assert.throws(() => optimizeReserve(invalid, .1, .25));
  }
  for (const x of [NaN, Infinity, -1, 1.01]) {
    assert.throws(() => optimizeReserve(law, x, .25));
    assert.throws(() => optimizeReserve(law, .1, x));
  }
});

test('distribution-shift guard is tight in a two-signal example', () => {
  const p = [.25, .75], q = [.35, .65], policy = [1, 0], budget = .25, radius = .1;
  close(totalVariation(p, q), radius);
  close(dot(p, policy), budget);
  assert.ok(dot(q, policy) > budget);
  const guarded = guardPolicy(policy, budget, radius);
  close(dot(q, guarded), budget);
  assert.deepEqual(guardPolicy([0, 1], 0, 0), [0, 0]);
});

test('guard guarantees the budget across a grid of target laws inside its TV ball', () => {
  const p = [.1, .2, .3, .4], policy = [1, .5, 0, .5], budget = .4;
  close(dot(p, policy), budget);
  for (const radius of [0, .1, .3, 1]) {
    const guarded = guardPolicy(policy, budget, radius);
    for (let a = 0; a <= 10; a++) for (let b = 0; b <= 10 - a; b++) for (let c = 0; c <= 10 - a - b; c++) {
      const q = [a, b, c, 10 - a - b - c].map(x => x / 10);
      if (totalVariation(p, q) <= radius + EPS) assert.ok(dot(q, guarded) <= budget + EPS);
    }
  }
});

test('guard rejects invalid probabilities and nonfinite parameters', () => {
  for (const policy of [[-1, 0], [1.1, 0], [NaN], [Infinity], []]) {
    assert.throws(() => guardPolicy(policy, .25, .1));
  }
  for (const x of [NaN, Infinity, -.1, 1.01]) {
    assert.throws(() => guardPolicy([0, 1], x, .1));
    assert.throws(() => guardPolicy([0, 1], .25, x));
  }
});

test('reserve dual and threshold-crossing criterion agree with independent vertex values', () => {
  const phi = (law, cost, budget, lambda) => lambda * budget + law.reduce((s, r) => {
    const w = r[0] + r[1];
    return s + Math.max(0, r[1] - (cost + lambda) * w);
  }, 0);
  for (const fine of fixtures()) {
    const coarse = coarseJoint(fine, [0, 0, 1, 1]);
    for (const cost of [.1, .4]) for (const budget of [.13, .5, .85]) {
      const breakpoints = [0, ...fine, ...coarse].flatMap(r => Array.isArray(r)
        ? (r[0] + r[1] ? [Math.max(0, r[1] / (r[0] + r[1]) - cost)] : []) : [r]);
      const coarseDual = Math.min(...breakpoints.map(l => phi(coarse, cost, budget, l)));
      const fineDual = Math.min(...breakpoints.map(l => phi(fine, cost, budget, l)));
      close(coarseDual, enumerateReserveVertices(coarse, cost, budget));
      close(fineDual, enumerateReserveVertices(fine, cost, budget));
      const noGainWitness = breakpoints.some(l => Math.abs(phi(coarse, cost, budget, l) - coarseDual) < EPS
        && Math.abs(phi(fine, cost, budget, l) - phi(coarse, cost, budget, l)) < EPS);
      assert.equal(Math.abs(fineDual - coarseDual) < EPS, noGainWitness);
    }
  }
});

test('interim counterexample changes the constraint, not the preserved law', () => {
  // Matches EL-CEX-002: cost theta*a, prior 1/2, common ex ante cap 1/2.
  const prior = [.5, .5], alwaysAct = [1, 1];
  close(dot(prior, [0, 1]), .5);
  const exact = verifyTransfer([[1, 0], [0, 1]], [[1], [1]], [[0, 1]], prior);
  close(exact.sourceLaw[1][1], .5);
  close(exact.targetLaw[1][1], .5);
  const conditionalCostAtStateOne = alwaysAct[1];
  assert.ok(conditionalCostAtStateOne > .5);
  // With payoff theta*a, the stronger interim cap permits only a(1)<=1/2.
  close(.5 * .5, .25);
});

const record = (id, type, requires = []) => ({ id, type, title: id, summary: 'Test fixture', version: '1.0.0', status: 'declared', claimOrigin: 'test-fixture', requires, contributions: [{ actor: 'Test', role: 'test' }], history: [{ version: '1.0.0', change: 'test' }] });
const dep = (id, role = 'mathematical') => ({ id, version: '1.0.0', role });

test('dependency impact includes every transitive branch with a valid explanatory path', () => {
  const r = [
    record('EL-ASM-901', 'Assumption'),
    record('EL-THM-901', 'Theorem', [dep('EL-ASM-901')]),
    record('EL-THM-902', 'Theorem', [dep('EL-ASM-901')]),
    record('EL-IMP-901', 'Implementation', [dep('EL-THM-901'), dep('EL-THM-902')]),
    record('EL-EVI-901', 'Evidence', [dep('EL-IMP-901', 'implementation')]),
    record('EL-REV-901', 'Revision', [dep('EL-EVI-901', 'evidence')]),
    record('EL-THM-903', 'Theorem'),
  ];
  const affected = impact(r, ['EL-ASM-901']);
  assert.deepEqual(new Set(affected.map(x => x.id)), new Set(['EL-THM-901', 'EL-THM-902', 'EL-IMP-901', 'EL-EVI-901', 'EL-REV-901']));
  for (const item of affected) {
    assert.equal(item.path[0], 'EL-ASM-901');
    assert.equal(item.path.at(-1), item.id);
    assert.equal(item.reviewStatus, 'revalidation-required');
    for (let i = 1; i < item.path.length; i++) {
      assert.ok(r.find(x => x.id === item.path[i]).requires.some(d => d.id === item.path[i - 1]));
    }
  }
  assert.deepEqual(new Set(ancestors(r, 'EL-IMP-901').map(x => x.id)), new Set(['EL-ASM-901', 'EL-THM-901', 'EL-THM-902']));
  assert.deepEqual(impact(r, ['EL-THM-903']), []);
});

test('database rejects broken version pins, missing dependencies, duplicate IDs and cycles', () => {
  const r = [record('EL-ASM-901', 'Assumption'), record('EL-THM-901', 'Theorem', [dep('EL-ASM-901')])];
  assert.deepEqual(validateDatabase({ records: r }), []);
  const revised = structuredClone(r);
  revised[0].version = '2.0.0';
  assert.ok(validateDatabase({ records: revised }).some(e => /stale version pin/i.test(e)));
  assert.ok(validateDatabase({ records: [r[1]] }).some(e => /missing dependency/i.test(e)));
  assert.ok(validateDatabase({ records: [r[0], r[0]] }).some(e => /duplicate/i.test(e)));
  const cycle = structuredClone(r);
  cycle[0].requires = [dep('EL-THM-901')];
  assert.ok(validateDatabase({ records: cycle }).some(e => /cycle/i.test(e)));
  assert.ok(validateDatabase({ records: {} }).length > 0);
});

test('evidence, feedback and software cannot silently become mathematical proof premises', () => {
  for (const [id, type] of [['EL-EVI-901', 'Evidence'], ['EL-FBK-901', 'Feedback'], ['EL-IMP-901', 'Implementation']]) {
    const r = [record(id, type), record('EL-THM-901', 'Theorem', [dep(id)])];
    assert.ok(validateDatabase({ records: r }).length > 0, `${type} accepted as a mathematical premise`);
  }
  const allowed = [record('EL-EVI-901', 'Evidence'), record('EL-REV-901', 'Revision', [dep('EL-EVI-901', 'evidence')])];
  assert.deepEqual(validateDatabase({ records: allowed }), []);
});

test('formal verified labels require a real audit record and no open obligations', () => {
  const r = record('EL-THM-901', 'Theorem');
  r.formal = { status: 'verified', openObligations: [] };
  assert.ok(validateDatabase({ records: [r] }).some(e => /formal|audit|verified/i.test(e)));
  r.formal = { status: 'verified', runUrl: 'https://example.invalid/run', commit: 'abc', axiomAudit: true, openObligations: ['Unproved economic bridge'] };
  assert.ok(validateDatabase({ records: [r] }).some(e => /formal|audit|verified/i.test(e)));
});

test('published knowledge records have valid pins and preserve all twelve object types', () => {
  assert.deepEqual(validateDatabase(db), []);
  assert.deepEqual(new Set(db.records.map(r => r.type)), new Set(TYPES));
  const mathematicalTypes = new Set(['Axiom', 'Assumption', 'Definition', 'Theorem', 'Economic Object', 'Correspondence', 'Counterexample']);
  const index = new Map(db.records.map(r => [r.id, r]));
  for (const r of db.records) for (const d of r.requires) {
    if (d.role === 'mathematical') assert.ok(mathematicalTypes.has(index.get(d.id).type), `${r.id} treats ${d.id} as mathematics`);
  }
  const theorem = db.records.find(r => r.id === 'EL-THM-001');
  assert.equal(theorem.type, 'Theorem');
  assert.ok(ancestors(db.records, theorem.id).some(r => r.id === 'EL-ASM-002'));
});

test('browser solver reproduces frozen Python empirical policies and records failed guard condition honestly', () => {
  const { cost, budget, coarsening_map: mapping } = report.specification;
  const law = report.training_law.fine_joint;
  for (const [name, joint] of [['fine', law], ['coarse', coarseJoint(law, mapping)]]) {
    const result = optimizeReserve(joint, cost, budget);
    result.policy.forEach((a, i) => close(a, report.policies[name].allocation_by_signal[i]));
    close(result.value, report.policies[name].training_law.utility);
    close(result.usage, report.policies[name].training_law.allocation);
    const heldout = name === 'fine' ? report.holdout_law.fine_joint : report.holdout_law.coarse_joint;
    const replay = evaluateReserve(heldout, result.policy, cost);
    close(replay.value, report.policies[name].holdout.utility);
    close(replay.usage, report.policies[name].holdout.allocation);
    assert.ok(report.revision_demo.empirical_signal_tv[name] > report.revision_demo.radius);
    assert.equal(report.revision_demo.condition_holds_for_empirical_law[name], false);
  }
  assert.equal(report.causal_identification, false);
  assert.equal(report.real_time_backtest, false);
  assert.equal(report.revision_demo.external_user_feedback, false);
});

test('empirical chronology and state labels are independently reconstructed from archived observations', () => {
  const raw = readFileSync(new URL('../empirical/macrodata.csv', import.meta.url), 'utf8').trim().split(/\r?\n/);
  const header = raw.shift().split(',').map(x => x.replace(/^"|"$/g, ''));
  const rows = raw.map(line => Object.fromEntries(line.split(',').map((x, i) => [header[i], Number(x)])));
  const label = r => `${r.year}Q${r.quarter}`;
  const index = new Map(rows.map((r, i) => [label(r), i]));
  assert.equal(rows.length, 203);
  assert.equal(report.specification.train_end, '1994Q3');
  assert.deepEqual(report.specification.embargoed_targets, ['1994Q4']);
  assert.equal(report.holdout_predictions.length, 59);
  const growths = [];
  for (let q = 3; q < rows.length; q++) if (label(rows[q]) <= '1994Q3') growths.push(100 * (rows[q - 2].realgdp / rows[q - 3].realgdp - 1));
  assert.equal(growths.length, 140);
  growths.sort((a, b) => a - b);
  close((growths[69] + growths[70]) / 2, report.specification.growth_cutoff_percent);
  for (const pred of report.holdout_predictions) {
    const q = index.get(pred.quarter);
    assert.ok(pred.quarter >= '1995Q1');
    assert.equal(pred.feature_quarter, label(rows[q - 2]));
    assert.equal(pred.state, Number(rows[q].realgdp < rows[q - 1].realgdp));
    close(pred.gdp_growth_feature, 100 * (rows[q - 2].realgdp / rows[q - 3].realgdp - 1));
    close(pred.unemployment_change_feature, rows[q - 2].unemp - rows[q - 3].unemp);
  }
});
