import { optimizeReserve, evaluateReserve, coarseJoint, guardPolicy, totalVariation, escapeHTML } from './core.mjs';

const E = escapeHTML;
const pct = x => `${(100 * x).toFixed(2)}%`;
const fixed = (x, n = 5) => Number(x).toFixed(n);
const mass = joint => joint.map(row => row.reduce((a, b) => a + b, 0));
const POLICY_NAMES = {
  fine: 'Fine information', coarse: 'Coarse information', transferred_coarse: 'Transferred coarse',
  no_information: 'No information', no_reserve: 'No reserve', guarded_fine: 'Guarded fine', guarded_coarse: 'Guarded coarse',
};
const ORDER = Object.keys(POLICY_NAMES);
const safeHref = value => /^(https?:\/\/|[a-zA-Z0-9_.-]+\/)/.test(String(value)) ? E(value) : '#';

function dualObjective(joint, cost, budget, price) {
  return price * budget + joint.reduce((sum, row) => {
    const p = row[0] + row[1];
    return sum + Math.max(0, row[1] - p * (cost + price));
  }, 0);
}

/** Pure calculation shared by the UI and integration tests. No holdout fitting. */
export function computeLabScenario(empirical, { cost, budget, radius }) {
  const trainFine = empirical.training_law.fine_joint;
  const testFine = empirical.holdout_law.fine_joint;
  const mapping = empirical.specification.coarsening_map;
  const trainCoarse = coarseJoint(trainFine, mapping);
  const testCoarse = coarseJoint(testFine, mapping);
  const fine = optimizeReserve(trainFine, cost, budget);
  const coarse = optimizeReserve(trainCoarse, cost, budget);
  const prior = [trainFine.reduce((s, row) => s + row[0], 0), trainFine.reduce((s, row) => s + row[1], 0)];
  const noInformation = optimizeReserve([prior], cost, budget).policy[0];
  const policies = {
    fine: fine.policy,
    coarse: coarse.policy,
    transferred_coarse: mapping.map(t => coarse.policy[t]),
    no_information: trainFine.map(() => noInformation),
    no_reserve: trainFine.map(() => 0),
    guarded_fine: guardPolicy(fine.policy, budget, radius),
    guarded_coarse: guardPolicy(coarse.policy, budget, radius),
  };
  const comparisons = ORDER.map(id => {
    const isCoarse = id === 'coarse' || id === 'guarded_coarse';
    const training = evaluateReserve(isCoarse ? trainCoarse : trainFine, policies[id], cost);
    const holdout = evaluateReserve(isCoarse ? testCoarse : testFine, policies[id], cost);
    return { id, label: POLICY_NAMES[id], policy: policies[id], training, holdout,
      budgetExcess: Math.max(0, holdout.usage - budget) };
  });
  // Every objective and Jensen gap is piecewise affine. The union of fine and
  // coarse kinks also covers all flat coarse-optimum intervals and b=0 tails.
  const candidates = [...new Set([0, ...fine.posterior, ...coarse.posterior].map(p => Math.max(0, p - cost)))].sort((a, b) => a - b);
  const dual = candidates.map(price => ({ price,
    fine: dualObjective(trainFine, cost, budget, price),
    coarse: dualObjective(trainCoarse, cost, budget, price),
  }));
  const coarseMin = Math.min(...dual.map(d => d.coarse));
  const coarseOptima = dual.filter(d => Math.abs(d.coarse - coarseMin) < 1e-10);
  const witness = coarseOptima.reduce((best, d) => d.fine - d.coarse < best.fine - best.coarse ? d : best);
  const fineTV = totalVariation(mass(trainFine), mass(testFine));
  const coarseTV = totalVariation(mass(trainCoarse), mass(testCoarse));
  return {
    cost, budget, radius, fine, coarse, comparisons, policies,
    fittedValueGain: fine.value - coarse.value,
    empiricalTV: { fine: fineTV, coarse: coarseTV },
    empiricalRadiusCondition: { fine: fineTV <= radius + 1e-12, coarse: coarseTV <= radius + 1e-12 },
    guardScale: budget + radius > 0 ? budget / (budget + radius) : 0,
    dual: { candidates: dual, coarseMinimum: coarseMin, fineMinimum: Math.min(...dual.map(d => d.fine)),
      coarseOptimalCandidates: coarseOptima.map(d => d.price), selectedPrice: witness.price,
      threshold: cost + witness.price, minimumCoarseOptimalJensenGap: Math.max(0, witness.fine - witness.coarse),
      dualResidual: Math.max(Math.abs(coarseMin - coarse.value), Math.abs(Math.min(...dual.map(d => d.fine)) - fine.value)),
    },
  };
}

function metric(label, value, note = '') {
  return `<div class="metric"><span class="muted">${E(label)}</span><strong style="display:block;font-size:1.7rem;line-height:1.35;margin:.3rem 0">${E(value)}</strong>${note ? `<span class="muted">${E(note)}</span>` : ''}</div>`;
}

function recordLink(id, text, options) {
  return options.openRecord ? `<button type="button" class="button button-quiet" data-record="${E(id)}">${E(text)}</button>` : '';
}

function downloadJSON(value, filename) {
  const blob = new Blob([JSON.stringify(value, null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(blob), anchor = document.createElement('a');
  anchor.href = url; anchor.download = filename; document.body.append(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function wireRecords(root, options) {
  root.addEventListener('click', event => {
    const record = event.target.closest('[data-record]');
    if (record && options.openRecord) options.openRecord(record.dataset.record);
    const feedback = event.target.closest('[data-feedback]');
    if (feedback && options.onFeedback) options.onFeedback(feedback.dataset.feedback);
  });
}

function policyBars(empirical, scenario) {
  const mapping = empirical.specification.coarsening_map;
  return `<div style="display:grid;gap:1.1rem">${empirical.specification.fine_signal_labels.map((label, i) => {
    const a = scenario.policies.fine[i], c = scenario.policies.coarse[mapping[i]], g = scenario.policies.guarded_fine[i];
    return `<div><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:.25rem .75rem;margin-bottom:.35rem"><strong>${E(label)}</strong><span class="muted">Contraction estimate ${pct(scenario.fine.posterior[i])}</span></div>
      <svg role="img" aria-label="${E(label)}. Fine allocation ${pct(a)}, coarse ${pct(c)}, guarded fine ${pct(g)}." viewBox="0 0 480 42" width="100%" height="42" preserveAspectRatio="none" style="display:block;max-width:100%">
        <rect x="0" y="0" width="480" height="10" rx="3" fill="#edf2f6"/><rect x="0" y="0" width="${480 * a}" height="10" rx="3" fill="#137c66"/>
        <rect x="0" y="15" width="480" height="10" rx="3" fill="#edf2f6"/><rect x="0" y="15" width="${480 * c}" height="10" rx="3" fill="#94a3b8"/>
        <rect x="0" y="30" width="480" height="10" rx="3" fill="#edf2f6"/><rect x="0" y="30" width="${480 * g}" height="10" rx="3" fill="#7366ba"/>
      </svg><div class="muted" style="font-size:.875rem;margin-top:.3rem">Fine ${pct(a)} · Coarse ${pct(c)} · Guarded fine ${pct(g)}</div></div>`;
  }).join('')}</div>`;
}

function comparisonTable(rows, budget, frozen = false) {
  return `<div style="max-width:100%;overflow-x:auto"><table class="data-table" style="width:100%;min-width:570px"><caption style="text-align:left;margin-bottom:.7rem" class="muted">${frozen ? 'Frozen default report' : 'Current scenario'} · normalized utility, not investment returns</caption>
    <thead><tr><th scope="col">Policy</th><th scope="col">Fitted value</th><th scope="col">Holdout score</th><th scope="col">Holdout usage</th><th scope="col">Budget check</th></tr></thead>
    <tbody>${rows.map(row => `<tr><th scope="row">${E(row.label)}</th><td>${fixed(row.training.value)}</td><td>${fixed(row.holdout.value)}</td><td>${pct(row.holdout.usage)}</td><td>${row.budgetExcess > 1e-10 ? `<span class="badge badge-amber">+${pct(row.budgetExcess)}</span>` : `<span class="badge badge-green">Within ${pct(budget)}</span>`}</td></tr>`).join('')}</tbody></table></div>`;
}

function dualPanel(scenario, options) {
  const gap = scenario.dual.minimumCoarseOptimalJensenGap;
  const interior = scenario.budget > 0 && scenario.budget < 1;
  return `<section class="panel"><div class="panel-header"><div><span class="eyebrow">Economic mechanism</span><h3>Information matters at the decision threshold</h3></div><span class="badge badge-blue">Derived proposition · novelty unverified</span></div>
    <p>Extra predictive detail has value when it changes which states receive scarce reserves. The relevant threshold combines the direct cost <strong>c</strong> and a shadow price <strong>λ</strong> for the budget.</p>
    <div role="math" aria-label="V equals minimum over lambda greater than or equal to zero of lambda b plus expected positive part of posterior minus c minus lambda" style="padding:1rem;background:#f5f8fb;border-radius:.6rem;overflow-wrap:anywhere;font-family:Georgia,serif;font-size:1.15rem">V = min<sub>λ ≥ 0</sub> { λb + E[(p − c − λ)<sub>+</sub>] }</div>
    <div class="section-grid two-column" style="margin-top:1rem">${metric('A coarse-optimal shadow price', fixed(scenario.dual.selectedPrice, 4), `Threshold c + λ = ${fixed(scenario.dual.threshold, 4)}`)}${metric('Minimum Jensen gap at coarse optima', fixed(gap, 6), gap < 1e-9 ? 'A zero-gap coarse optimum exists.' : 'Every coarse optimum has a positive gap.')}</div>
    <p>The Jensen gap is <strong>J(λ) = E[(p<sub>fine</sub> − c − λ)<sub>+</sub>] − E[(p<sub>coarse</sub> − c − λ)<sub>+]</strong>. It is nonnegative because the coarse posterior is a conditional average of the fine posterior.</p>
    <p>${interior ? 'For 0 &lt; b &lt; 1, the fitted values are equal exactly when some coarse-optimal shadow price has zero Jensen gap. Strict improvement requires a within-cell threshold crossing at every coarse optimum.' : 'This setting is at a budget endpoint. The finite optimization still runs; the displayed economic proposition is stated for 0 &lt; b &lt; 1.'} The same prior, available actions, ex ante budget, and payoff rule must be preserved.</p>
    <details><summary>Inspect the finite dual calculation</summary><p class="muted">All kinks are at 0 and nonnegative posterior-minus-cost values. We check the union of fine and coarse kinks, including endpoints of flat optimum intervals. This is a numerical illustration of the proved finite formula.</p><p>Primal–dual residual: <code>${scenario.dual.dualResidual.toExponential(2)}</code>. Coarse-optimal candidate prices: <code style="overflow-wrap:anywhere">${scenario.dual.coarseOptimalCandidates.map(x => fixed(x, 5)).join(', ')}</code>.</p></details>
    ${recordLink('EL-THM-005', 'Read the threshold proposition', options)}</section>`;
}

function guardPanel(scenario, options) {
  const condition = scenario.empiricalRadiusCondition.fine && scenario.empiricalRadiusCondition.coarse;
  return `<section class="panel"><div class="panel-header"><div><span class="eyebrow">Feedback to revision</span><h3>Can the resource budget survive a changed distribution?</h3></div></div>
    <p>A budget fitted under one probability law can drift on another. The candidate guard scales actions by <strong>b / (b + ρ) = ${fixed(scenario.guardScale, 4)}</strong>.</p>
    <p>If target signal total variation is at most ρ, then E<sub>target</sub>[a] ≤ b + ρ; the scaled policy satisfies budget b. That statement needs a valid drift bound.</p>
    <div class="notice ${condition ? '' : 'notice-amber'}"><strong>${condition ? 'Empirical-law condition holds at this chosen radius.' : 'The chosen radius does not cover the empirical holdout law.'}</strong><p>Fine signal TV ${fixed(scenario.empiricalTV.fine, 4)}; coarse TV ${fixed(scenario.empiricalTV.coarse, 4)}; chosen ρ ${fixed(scenario.radius, 2)}. This empirical comparison is not a bound on future population drift.</p></div>
    <p class="muted">Increasing ρ after seeing holdout data is an exploratory revision. A replay with usage below budget does not establish prospective reliability.</p>
    ${recordLink('EL-THM-004', 'Read the guard proof', options)} ${recordLink('EL-REV-001', 'Inspect the candidate revision', options)}</section>`;
}

export function renderEconomicLab(container, empirical, options = {}) {
  const defaults = { cost: empirical.specification.cost, budget: empirical.specification.budget, radius: empirical.revision_demo.radius };
  let parameters = { ...defaults }, hasExplored = false;
  let scenario = computeLabScenario(empirical, parameters);
  container.innerHTML = `<div data-economic-lab style="min-width:0">
    <div class="notice"><strong>A small decision problem with a complete evidence trail.</strong><p>Allocate a limited reserve using coarse or fine macroeconomic signals. Policies are fitted on 1959Q4–1994Q3 and scored on 1995Q1–2009Q3. Payoffs are normalized assumptions; the observations are real historical data.</p></div>
    <section class="panel" style="margin-top:1.25rem"><div class="panel-header"><div><span class="eyebrow">Model controls</span><h3>Cost, scarce resources, and distribution risk</h3></div><span class="badge badge-blue" data-exploration>Frozen default specification</span></div>
      <div class="form-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:1.4rem">
      ${[['cost', 'Reserve cost c', 'A cost paid per unit reserved.'], ['budget', 'Expected resource budget b', 'Constrained under the fitted training law.'], ['radius', 'Guard radius ρ', 'A proposed bound on signal-distribution TV.']].map(([id, label, note]) => `<label class="field" style="display:block"><span style="display:flex;justify-content:space-between;gap:1rem"><strong>${label}</strong><output data-output="${id}" for="el-lab-${id}">${fixed(defaults[id], 2)}</output></span><input id="el-lab-${id}" name="${id}" aria-label="${label}" type="range" min="0" max="1" step="0.01" value="${defaults[id]}" style="width:100%;margin:.8rem 0;accent-color:#137c66"><span class="muted" style="font-size:.875rem">${note}</span></label>`).join('')}
      </div><div style="display:flex;flex-wrap:wrap;gap:.6rem;margin-top:1.2rem"><button type="button" class="button button-quiet" data-reset>Reset defaults</button><button type="button" class="button button-primary" data-export>Export scenario JSON</button>${recordLink('EL-OBJ-002', 'Model assumptions', options)}</div>
      <p class="muted" data-exploration-note>Initial values reproduce the frozen default run. The dataset is revised, so this is a historical predictive illustration.</p>
    </section>
    <div data-results aria-live="polite" aria-atomic="false" style="margin-top:1.25rem"></div>
  </div>`;
  const root = container.querySelector('[data-economic-lab]');
  const results = root.querySelector('[data-results]');
  function update() {
    scenario = computeLabScenario(empirical, parameters);
    for (const name of Object.keys(defaults)) root.querySelector(`[data-output="${name}"]`).value = fixed(parameters[name], 2);
    root.querySelector('[data-exploration]').textContent = hasExplored ? 'Exploratory replay' : 'Frozen default specification';
    root.querySelector('[data-exploration-note]').textContent = hasExplored
      ? 'Parameters have been explored using the visible holdout. These comparisons are retrospective recomputations, including after resetting; they are not independent new evidence.'
      : 'Initial values reproduce the frozen default run. The dataset is revised, so this is a historical predictive illustration.';
    const empiricalFine = scenario.comparisons.find(r => r.id === 'fine');
    results.innerHTML = `<div class="section-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:1rem;margin-bottom:1.25rem">
      ${metric('Fine fitted value', fixed(scenario.fine.value), `Coarse fitted value ${fixed(scenario.coarse.value)}`)}
      ${metric('Fitted value of extra information', fixed(scenario.fittedValueGain), 'Same law, payoff, and resource budget')}
      ${metric('Fine holdout score', fixed(empiricalFine.holdout.value), 'A fixed-policy historical score')}
      ${metric('Fine holdout resource use', pct(empiricalFine.holdout.usage), `Target budget ${pct(parameters.budget)}`)}
    </div>
    <div class="section-grid two-column"><section class="panel"><div class="panel-header"><div><span class="eyebrow">Executable policy</span><h3>Which signal receives the reserve?</h3></div></div><p class="muted">Each bar is an action share in [0,1]. Teal: fine; gray: coarse; violet: guarded fine. Signal risks use the fitted training law.</p>${policyBars(empirical, scenario)}${recordLink('EL-IMP-001', 'Inspect the allocation algorithm', options)}</section>
      <section class="panel"><div class="panel-header"><div><span class="eyebrow">Strict transfer</span><h3>The old decision remains available</h3></div></div><p>The fine signal contains the coarse GDP category. A coarse policy is lifted by ignoring the unemployment bit. Its state–action law, utility, and expected resource use are preserved under the same probability law.</p><p style="font-family:Georgia,serif;font-size:1.25rem">a<sub>fine</sub>(s) = a<sub>coarse</sub>(coarsen(s))</p><p>That transferred policy equals the coarse policy on every observed quarter. The separately optimized fine policy may behave differently.</p><div class="notice notice-amber">The theorem compares feasible choices under one law. It does not guarantee an out-of-sample ranking of estimated policies or carry a training budget across a distribution shift.</div>${recordLink('EL-THM-001', 'Inspect the preserved law', options)} ${recordLink('EL-THM-002', 'Read the value comparison', options)}</section></div>
    <section class="panel" style="margin-top:1.25rem"><div class="panel-header"><div><span class="eyebrow">Compare policies</span><h3>Training guarantees and holdout scores</h3></div></div>${comparisonTable(scenario.comparisons, parameters.budget)}<p class="muted">Budget excess is an observed usage diagnostic. A better normalized score with a larger realized resource use is not an equal-resource welfare comparison.</p></section>
    <div class="section-grid two-column" style="margin-top:1.25rem">${dualPanel(scenario, options)}${guardPanel(scenario, options)}</div>`;
  }
  root.addEventListener('input', event => {
    if (event.target.matches('input[type="range"]')) { parameters[event.target.name] = Number(event.target.value); hasExplored = true; update(); }
  });
  root.querySelector('[data-reset]').addEventListener('click', () => {
    parameters = { ...defaults }; for (const name of Object.keys(defaults)) root.querySelector(`[name="${name}"]`).value = defaults[name]; update();
  });
  root.querySelector('[data-export]').addEventListener('click', () => downloadJSON({
    study_id: empirical.study_id, schema_version: '1.0.0', source_experiment_version: empirical.experiment_version,
    source_sha256: empirical.provenance.sha256, source_script_sha256: empirical.provenance.script_sha256,
    exported_at: new Date().toISOString(), parameters, exploratory_replay: hasExplored,
    evidence_class: 'historical_predictive_illustration', causal_identification: false, real_time_backtest: false,
    training_period: [empirical.specification.train_start, empirical.specification.train_end],
    holdout_period: [empirical.specification.test_start, empirical.specification.test_end],
    model: empirical.specification.utility, scenario,
    caution: 'Changing parameters after viewing the holdout is exploratory. Empirical TV is not a bound on future population drift.',
  }, 'economics-langlands-scenario.json'));
  wireRecords(root, options); update();
}

function reportRows(empirical) {
  return ORDER.map(id => {
    const p = empirical.policies[id];
    return { id, label: POLICY_NAMES[id], training: { value: p.training_law.utility, usage: p.training_law.allocation },
      holdout: { value: p.holdout.utility, usage: p.holdout.allocation }, budgetExcess: p.holdout.budget_excess };
  });
}

function scoreChart(rows) {
  const max = Math.max(...rows.map(r => Math.abs(r.holdout.value)), .001);
  return `<div style="display:grid;gap:1rem">${rows.filter(r => r.id !== 'transferred_coarse').map(row => `<div><div style="display:flex;justify-content:space-between;gap:1rem;margin-bottom:.3rem"><span>${E(row.label)}</span><strong>${fixed(row.holdout.value)}</strong></div><svg role="img" aria-label="${E(row.label)} normalized holdout score ${fixed(row.holdout.value)}" viewBox="0 0 500 16" width="100%" height="16" preserveAspectRatio="none" style="display:block"><rect width="500" height="16" rx="4" fill="#edf2f6"/><rect width="${500 * Math.abs(row.holdout.value) / max}" height="16" rx="4" fill="${row.id.startsWith('guarded') ? '#7366ba' : row.id === 'fine' ? '#137c66' : '#94a3b8'}"/></svg></div>`).join('')}</div>`;
}

export function renderEmpiricalLab(container, empirical, options = {}) {
  const s = empirical.specification, p = empirical.provenance, r = empirical.revision_demo, rows = reportRows(empirical);
  container.innerHTML = `<div data-empirical-lab style="min-width:0">
    <div class="notice"><strong>Real observations. A bounded claim.</strong><p>This frozen historical experiment connects information coarsening with a stylized reserve decision. It is a predictive illustration on revised data, not causal identification, a real-time trading backtest, or an empirical proof of the theorem.</p></div>
    <div class="section-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,175px),1fr));gap:1rem;margin:1.25rem 0">
      ${metric('Public source observations', String(p.raw_rows), `${p.raw_start}–${p.raw_end}`)}${metric('Training targets', String(s.train_n), `${s.train_start}–${s.train_end}`)}${metric('Held-out targets', String(s.test_n), `${s.test_start}–${s.test_end}`)}${metric('One-quarter contractions', String(s.test_contractions), 'In the held-out sample; not NBER recessions')}
    </div>
    <div class="section-grid two-column"><section class="panel"><div class="panel-header"><div><span class="eyebrow">Study protocol</span><h3>A fixed chronology</h3></div><span class="badge badge-blue">Experiment ${E(empirical.experiment_version)}</span></div>
      <ol style="padding-left:1.25rem;display:grid;gap:.7rem"><li>Target quarter q is labeled by whether real GDP declined from q−1.</li><li>Both signal features use q−2 observations; q−3 supplies the differences.</li><li>Fit the growth cutoff, joint probabilities, and base policies using training targets through ${E(s.train_end)}.</li><li>Embargo ${E(s.embargoed_targets.join(', '))}; score the frozen policies on ${E(s.test_start)}–${E(s.test_end)}.</li><li>Diagnose budget drift, then replay a candidate guard. This revision is retrospective.</li></ol>
      <p>Defaults: cost <strong>${s.cost}</strong>, expected budget <strong>${s.budget}</strong>, joint-cell pseudocount <strong>${s.pseudocount_per_state_fine_signal_cell}</strong>. The GDP-growth median is ${fixed(s.growth_cutoff_percent, 4)}% in the training sample.</p>
      <p class="muted">The historical dataset contains revisions. Calendar lags and the embargo reduce timing leakage but do not reconstruct actual release vintages. This was not preregistered.</p>${recordLink('EL-EVI-002', 'Open the evidence record', options)}
    </section><section class="panel"><div class="panel-header"><div><span class="eyebrow">Observed scores</span><h3>Frozen default policy comparison</h3></div></div><p class="muted">Average modeled utility, in normalized units. Longer bars are not investment returns; resource use differs across policies.</p>${scoreChart(rows)}</section></div>
    <section class="panel" style="margin-top:1.25rem"><div class="panel-header"><div><span class="eyebrow">Complete comparison</span><h3>Scores, resource use, and violations</h3></div></div>${comparisonTable(rows, s.budget, true)}<p>Fine and coarse rules have held-out resource usage above the fitted ${(100 * s.budget).toFixed(0)}% budget. The no-information rule is an important benchmark because its constant allocation does not drift with signal frequencies.</p><p class="muted">The transferred coarse rule matches the coarse rule point by point. Optimized training-law information gain: ${fixed(empirical.diagnostics.training_law_fine_minus_coarse, 6)}. Numerical transfer residual: ${empirical.diagnostics.exact_transfer_max_absolute_error.toExponential(2)}.</p></section>
    <div class="section-grid two-column" style="margin-top:1.25rem"><section class="panel"><div class="panel-header"><div><span class="eyebrow">Actual computed feedback</span><h3>Budget drift changes the research question</h3></div><span class="badge badge-amber">Assumption needs review</span></div>
      <p>The held-out signal distribution differs from the fitted training law. A guarantee about an expected budget under the latter does not automatically survive that change.</p><p>The candidate revision multiplies policies by <strong>b/(b+ρ)</strong>, using illustrative ρ=${r.radius.toFixed(2)}. It lowers observed usage in this replay.</p>
      <div class="notice notice-amber"><strong>The proposed 0.10 drift bound is not certified.</strong><p>Empirical signal TV is ${fixed(r.empirical_signal_tv.fine, 6)}, exceeding 0.10. The sufficient condition fails for this empirical comparison. Lower observed guarded usage does not establish the condition or guarantee future performance.</p></div>
      <p class="muted">This is a computed data diagnostic, not outside user feedback. The guard was introduced after inspecting the diagnostic; its replay is not a prospective test.</p>
      ${recordLink('EL-FBK-001', 'Trace the observed feedback', options)} ${recordLink('EL-REV-001', 'Trace the candidate revision', options)} ${options.onFeedback ? '<button type="button" class="button button-primary" data-feedback="EL-EVI-002">Report an evidence concern</button>' : ''}
    </section><section class="panel"><div class="panel-header"><div><span class="eyebrow">Independent reproduction</span><h3>Source, code, and exact bytes</h3></div></div>
      <p><strong>${E(p.version)}</strong>. ${E(p.raw_start)}–${E(p.raw_end)}; original source snapshot accessed ${E(p.original_snapshot_accessed)}; retrieved ${E(p.retrieved_date)}.</p><p>Compiled by Skipper Seabold from FRED and the U.S. Bureau of Labor Statistics. ${E(p.license)}.</p>
      <dl><dt>Dataset SHA-256</dt><dd style="margin:.35rem 0 1rem;overflow-wrap:anywhere"><code>${E(p.sha256)}</code></dd><dt>Source commit</dt><dd style="margin:.35rem 0 1rem;overflow-wrap:anywhere"><code>${E(p.source_commit)}</code></dd><dt>Reproduction</dt><dd style="margin:.35rem 0;overflow-wrap:anywhere"><code>python3 empirical/run_experiment.py</code></dd></dl>
      <div style="display:flex;flex-wrap:wrap;gap:.6rem;margin-top:1rem"><a class="button button-quiet" href="empirical/macrodata.csv" download>Download original CSV</a><a class="button button-quiet" href="empirical/run_experiment.py" download>Download Python</a><a class="button button-quiet" href="data/empirical.json" download>Download full report</a><a class="button button-quiet" href="empirical/methodology.md">Read methodology</a><a class="button button-quiet" href="${safeHref(p.documentation_url)}" target="_blank" rel="noopener noreferrer">Publisher documentation</a></div>
      <p class="muted">Standard-library Python; no network needed to reproduce. The report includes complete holdout predictions, hashes, and the original model specification.</p>
    </section></div>
    <section class="panel" style="margin-top:1.25rem"><div class="panel-header"><div><span class="eyebrow">Interpretation boundaries</span><h3>What the evidence leaves open</h3></div></div><ul style="display:grid;gap:.65rem;padding-left:1.25rem">${empirical.limitations.map(limit => `<li>${E(limit)}</li>`).join('')}</ul><details><summary>Exploratory score uncertainty</summary><p>Fine-minus-coarse holdout score is ${fixed(empirical.diagnostics.holdout_fine_minus_coarse)}. A descriptive 4-quarter circular-block bootstrap gives [${empirical.diagnostics.holdout_difference_exploratory_95pct_block_interval.map(x => fixed(x)).join(', ')}], using ${empirical.diagnostics.bootstrap_draws.toLocaleString()} draws.</p><p class="muted">${E(empirical.diagnostics.interval_scope)}. The interval conditions on the fitted policies and excludes fitting uncertainty; it is not evidence of an equal-resource causal improvement.</p></details></section>
  </div>`;
  wireRecords(container.querySelector('[data-empirical-lab]'), options);
}
