// Pure, auditable operations. A matching score is not a proof or a probability.
const normalize = value => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[‐‑–—_-]/g, ' ').replace(/\s+/g, ' ').trim();
const strings = value => Array.isArray(value) ? value.filter(x => typeof x === 'string' && x.trim()) : [];
const unique = values => [...new Set(values)];
const isMissing = value => /^(?:|na|n\/a|null|nan|none|\.)$/i.test(String(value ?? '').trim());
const numberPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
function numberValue(value) {
  const text = String(value ?? '').trim();
  return !isMissing(text) && numberPattern.test(text) && Number.isFinite(Number(text)) ? Number(text) : null;
}

const DEFAULT_KEYWORDS = {
  'lattice-order': ['supermodular', 'supermodularity', 'increasing differences', 'single crossing', 'lattice', 'monotone comparative statics', '超模', '递增差分', '单交叉', '格序', '单调比较静态'],
  'fixed-point': ['fixed point', 'kakutani', 'brouwer', 'tarski', '不动点', '均衡存在'],
  'convex-duality': ['convex duality', 'lagrangian', 'lagrange multiplier', 'fenchel', 'strong duality', '凸对偶', '拉格朗日', '强对偶'],
  'optimal-transport': ['optimal transport', 'kantorovich', 'monge', 'wasserstein', '最优输运', '最优运输'],
  'cyclic-monotonicity': ['cyclic monotonicity', 'cyclically monotone', '循环单调'],
  'envelope': ['envelope theorem', 'envelope formula', 'envelope condition', '包络定理', '包络公式', '包络条件'],
  'bayes-plausibility': ['bayes plausibility', 'bayesian persuasion', 'concavification', '贝叶斯可行', '贝叶斯说服', '凹化'],
  'incentive-constraints': ['incentive compatibility', 'incentive compatible', 'incentive constraint', 'revelation principle', '激励相容', '激励约束', '显示原理'],
  'partial-identification': ['partial identification', 'identified set', 'moment inequalities', '部分识别', '识别集', '矩不等式'],
  'dynamic-programming': ['dynamic programming', 'bellman', 'contraction mapping', 'value iteration', '动态规划', '贝尔曼', '压缩映射', '价值迭代'],
};

/** Returns keyword evidence, never an assertion that a proof uses the tool. */
export function analyzeText(text, tools = []) {
  const input = String(text ?? '');
  if (input.length > 2_000_000) throw new Error('This text exceeds the 2 million character limit. Split it into smaller files to analyze it.');
  const haystack = normalize(input);
  if (!haystack) return [];
  return tools.filter(tool => tool && typeof tool.id === 'string').map(tool => {
    const keywords = unique([...strings(tool.keywords), ...strings(tool.aliases), ...strings([tool.name, tool.nameEn, tool.nameZh]), ...(DEFAULT_KEYWORDS[tool.id] || [])].map(normalize).filter(x => x.length > 1));
    const matchedKeywords = [], evidence = [];
    let count = 0;
    for (const keyword of keywords) {
      const latin = /^[a-z0-9\s.,()]+$/i.test(keyword);
      let position = haystack.indexOf(keyword), first = -1;
      while (position !== -1) {
        const before = haystack[position - 1] || '', after = haystack[position + keyword.length] || '';
        if (!latin || (!/[a-z0-9]/i.test(before) && !/[a-z0-9]/i.test(after))) {
          count++;
          if (first === -1) first = position;
        }
        position = haystack.indexOf(keyword, position + keyword.length);
      }
      if (first !== -1) {
        matchedKeywords.push(keyword);
        if (evidence.length < 3) evidence.push(haystack.slice(Math.max(0, first - 65), Math.min(haystack.length, first + keyword.length + 95)));
      }
    }
    return { id: tool.id, score: Math.min(100, Math.round(20 * matchedKeywords.length + 10 * Math.log2(1 + count))), evidence, matchedKeywords, method: 'keyword-rules' };
  }).filter(x => x.matchedKeywords.length).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

function overlap(a, b) {
  const first = new Set(strings(a).map(normalize)), second = new Set(strings(b).map(normalize));
  if (!first.size || !second.size) return null;
  return [...first].filter(x => second.has(x)).length / new Set([...first, ...second]).size;
}

/** Fixed 70/20/10 weights, exact normalized tags; no inferred equivalence. */
export function comparePapers(a = {}, b = {}, tools = []) {
  const aTools = unique(strings(a.tools)), bTools = unique(strings(b.tools));
  const sharedTools = aTools.filter(x => bTools.includes(x)), onlyA = aTools.filter(x => !bTools.includes(x)), onlyB = bTools.filter(x => !aTools.includes(x));
  const raw = [overlap(aTools, bTools), overlap(a.assumptions, b.assumptions), overlap(a.domains, b.domains)];
  const fields = ['tools', 'assumptions', 'domains'];
  const missingData = fields.filter((_, i) => raw[i] === null);
  const knownIds = new Set(tools.map(x => x.id));
  const unknownTools = tools.length ? unique([...aTools, ...bTools]).filter(x => !knownIds.has(x)) : [];
  const percent = x => x === null ? null : Math.round(x * 1000) / 10;
  return {
    overall: raw.every(x => x === null) ? null : Math.round(raw.reduce((v, x, i) => v + (x ?? 0) * [70, 20, 10][i], 0) * 10) / 10,
    toolSimilarity: percent(raw[0]), assumptionSimilarity: percent(raw[1]), domainSimilarity: percent(raw[2]),
    sharedTools, onlyA, onlyB, missingData, unknownTools,
    explanation: raw.every(x => x === null) ? 'Add tools, assumptions, or domain tags for both records to compare them.' : 'The score uses Jaccard similarity for the tag sets, weighted 70% tools, 20% assumptions, and 10% domains. Missing dimensions score zero and are flagged. Align synonymous tags by hand. A theorem transfer requires checking the mathematical assumptions separately.',
  };
}

function delimiterFor(text) {
  let quoted = false, commas = 0, tabs = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') { if (quoted && text[i + 1] === '"') i++; else quoted = !quoted; }
    else if (!quoted) {
      if (c === '\n' || c === '\r') break;
      if (c === ',') commas++;
      if (c === '\t') tabs++;
    }
  }
  return tabs > commas ? '\t' : ',';
}

/** RFC-style quoted CSV/TSV parsing; invalid input is never a partial dataset. */
export function parseCSV(text, { maxRows = 50000, maxColumns = 100 } = {}) {
  if (!Number.isInteger(maxRows) || maxRows < 1 || !Number.isInteger(maxColumns) || maxColumns < 1) throw new Error('CSV limits must be positive integers.');
  if (typeof text !== 'string') return { headers: [], rows: [], errors: ['CSV input must be text.'], delimiter: ',' };
  if (text.length > 25_000_000) return { headers: [], rows: [], errors: ['This file exceeds the 25 MB limit. Split it into smaller files.'], delimiter: ',' };
  text = text.replace(/^\uFEFF/, '');
  const delimiter = delimiterFor(text), parsed = [], errors = [];
  let field = '', row = [], quoted = false, afterQuote = false, rowTouched = false, line = 1;
  const fail = message => { if (errors.length < 20) errors.push(message); };
  function finishField() { row.push(field); field = ''; afterQuote = false; }
  function finishRow() {
    finishField();
    if (rowTouched || row.some(x => x.trim())) parsed.push(row);
    row = []; rowTouched = false;
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else { quoted = false; afterQuote = true; }
      } else { field += c; if (c === '\n') line++; }
      continue;
    }
    if (c === delimiter) { finishField(); rowTouched = true; }
    else if (c === '\n' || c === '\r') {
      finishRow(); if (c === '\r' && text[i + 1] === '\n') i++; line++;
      if (parsed.length > maxRows + 1) return { headers: parsed[0] || [], rows: [], errors: [`The file exceeds the ${maxRows} row limit. No data was imported.`], delimiter };
    } else if (afterQuote) {
      if (!/\s/.test(c)) fail(`Row ${line} has a closing quote that must be followed by a delimiter or line break.`);
    } else if (c === '"') {
      if (field.length) { fail(`Row ${line} has a quote inside an unquoted field.`); field += c; }
      else { quoted = true; rowTouched = true; }
    } else { field += c; if (c.trim()) rowTouched = true; }
    if (row.length >= maxColumns) return { headers: parsed[0] || [], rows: [], errors: [`The file exceeds the ${maxColumns} columns allowed.`], delimiter };
  }
  if (quoted) fail('A quoted field is missing its closing quote. No rows were imported.');
  if (field.length || row.length || rowTouched || afterQuote) finishRow();
  if (!parsed.length) fail('The CSV is empty. Add a header row.');
  const headers = (parsed.shift() || []).map(x => x.trim());
  if (headers.some(x => !x)) fail('A column name is empty.');
  if (new Set(headers.map(normalize)).size !== headers.length) fail('Column names must be unique after trimming whitespace and ignoring case.');
  if (headers.length > maxColumns) fail(`The file exceeds the ${maxColumns} columns allowed.`);
  if (parsed.length > maxRows) fail(`The file exceeds the ${maxRows} row limit. No data was imported.`);
  parsed.forEach((values, i) => {
    if (values.length !== headers.length) fail(`Data row ${i + 1} has ${values.length} columns. Expected ${headers.length}.`);
    values.forEach((value, j) => {
      const v = value.trim();
      if (/^[+-]?(?:infinity|inf|∞)$/i.test(v) || (numberPattern.test(v) && !Number.isFinite(Number(v)))) fail(`Data row ${i + 1} at column ${j + 1} contains infinity or a value outside the numeric range.`);
    });
  });
  return { headers, rows: errors.length ? [] : parsed, errors: unique(errors), delimiter };
}

function validDataset(parsed) {
  if (!parsed || !Array.isArray(parsed.headers) || !Array.isArray(parsed.rows) || parsed.errors?.length) throw new Error('Resolve the parsing errors before analyzing the data.');
  if (!parsed.headers.length || new Set(parsed.headers.map(normalize)).size !== parsed.headers.length || parsed.headers.some(x => !String(x).trim())) throw new Error('Column names must be unique and nonempty.');
  if (parsed.rows.some(row => !Array.isArray(row) || row.length !== parsed.headers.length)) throw new Error('Every data row must have the same number of columns.');
}

function sum(values) {
  let s = 0, correction = 0;
  for (const value of values) { const adjusted = value - correction, next = s + adjusted; correction = (next - s) - adjusted; s = next; }
  return s;
}
function mean(values) {
  if (!values.length) return null;
  const reference = values[0];
  return reference + sum(values.map(x => (x - reference) / values.length));
}

export function summarizeDataset(parsed) {
  validDataset(parsed);
  return { rowCount: parsed.rows.length, columns: parsed.headers.map((name, j) => {
    const raw = parsed.rows.map(row => row[j]), present = raw.filter(x => !isMissing(x));
    const numbers = present.map(numberValue), numeric = present.length > 0 && numbers.every(x => x !== null);
    return { name, numeric, missing: raw.length - present.length, min: numeric ? numbers.reduce((a, b) => Math.min(a, b), Infinity) : null, max: numeric ? numbers.reduce((a, b) => Math.max(a, b), -Infinity) : null, mean: numeric ? mean(numbers) : null };
  }) };
}

function norm(values) {
  let scale = 0, ss = 1;
  for (const value of values) { const a = Math.abs(value); if (!a) continue; if (scale < a) { ss = 1 + ss * (scale / a) ** 2; scale = a; } else ss += (a / scale) ** 2; }
  return scale ? scale * Math.sqrt(ss) : 0;
}
const dot = (a, b) => sum(a.map((x, i) => x * b[i]));

/** Centered/scaled, pivoted, twice-reorthogonalized QR; no normal-equation fit. */
function qrSolve(columns, y) {
  const p = columns.length, v = columns.map(x => [...x]), permutation = columns.map((_, i) => i);
  const R = columns.map(() => Array(p).fill(0)), Q = [];
  const referenceNorm = Math.max(...v.map(norm));
  for (let k = 0; k < p; k++) {
    let best = k;
    for (let j = k + 1; j < p; j++) if (norm(v[j]) > norm(v[best])) best = j;
    if (best !== k) {
      [v[k], v[best]] = [v[best], v[k]]; [permutation[k], permutation[best]] = [permutation[best], permutation[k]];
      for (let r = 0; r < k; r++) [R[r][k], R[r][best]] = [R[r][best], R[r][k]];
    }
    R[k][k] = norm(v[k]);
    if (!Number.isFinite(R[k][k]) || R[k][k] <= referenceNorm * 1e-10) throw new Error('The design matrix is collinear or nearly singular. Remove redundant or constant predictors, or revise the model.');
    Q[k] = v[k].map(x => x / R[k][k]);
    for (let j = k + 1; j < p; j++) {
      R[k][j] = dot(Q[k], v[j]);
      v[j] = v[j].map((x, i) => x - R[k][j] * Q[k][i]);
      const correction = dot(Q[k], v[j]);
      R[k][j] += correction;
      v[j] = v[j].map((x, i) => x - correction * Q[k][i]);
    }
  }
  const solve = rhs => {
    const answer = Array(p).fill(0);
    for (let i = p - 1; i >= 0; i--) answer[i] = (rhs[i] - sum(answer.slice(i + 1).map((x, j) => x * R[i][i + j + 1]))) / R[i][i];
    return answer;
  };
  const ordered = solve(Q.map(q => dot(q, y))), beta = Array(p).fill(0);
  permutation.forEach((original, pivot) => { beta[original] = ordered[pivot]; });
  const Rinv = Array.from({ length: p }, () => Array(p).fill(0));
  for (let j = 0; j < p; j++) { const column = solve(Array.from({ length: p }, (_, i) => +(i === j))); for (let i = 0; i < p; i++) Rinv[i][j] = column[i]; }
  const coefficientMap = Array.from({ length: p }, () => Array(p).fill(0));
  permutation.forEach((original, pivot) => { coefficientMap[original] = Rinv[pivot]; });
  return { beta, Q, coefficientMap };
}

export function ordinaryLeastSquares(parsed, { outcome, predictors = [], intercept = true, standardErrors = 'HC1' } = {}) {
  validDataset(parsed);
  if (!Array.isArray(predictors) || predictors.length > 20 || new Set(predictors).size !== predictors.length) throw new Error('Select up to 20 distinct predictor columns.');
  if (predictors.includes(outcome)) throw new Error('The outcome cannot also be a predictor.');
  if (!['HC1', 'classical'].includes(standardErrors)) throw new Error('Choose HC1 or classical standard errors.');
  if (![outcome, ...predictors].every(name => typeof name === 'string' && parsed.headers.includes(name))) throw new Error('A selected variable is missing from the header.');
  if (typeof intercept !== 'boolean') throw new Error('The intercept setting must be true or false.');
  const indices = [outcome, ...predictors].map(name => parsed.headers.indexOf(name)), complete = [];
  let dropped = 0;
  parsed.rows.forEach((row, i) => {
    const values = indices.map(j => row[j]);
    if (values.some(isMissing)) { dropped++; return; }
    const numeric = values.map(numberValue);
    if (numeric.some(x => x === null)) throw new Error(`Data row ${i + 1} has a nonnumeric value in a selected variable. Clean the data or encode categorical variables.`);
    complete.push(numeric);
  });
  const n = complete.length, p = predictors.length + +intercept;
  if (!p) throw new Error('Include at least one predictor or an intercept.');
  if (n <= p) throw new Error(`There are ${n} complete observations and ${p} parameters. The model requires positive residual degrees of freedom.`);
  const y = complete.map(row => row[0]), yMean = intercept ? mean(y) : 0, yWork = y.map(v => v - yMean);
  const originalColumns = predictors.map((_, j) => complete.map(row => row[j + 1]));
  const centers = originalColumns.map(values => intercept ? mean(values) : 0);
  const centered = originalColumns.map((values, j) => values.map(x => x - centers[j]));
  const scales = centered.map(values => norm(values) / Math.sqrt(n));
  if (scales.some(x => !Number.isFinite(x) || x === 0)) throw new Error('A predictor is constant, all zero, or outside the usable numeric range. Remove that predictor.');
  const columns = [...(intercept ? [Array(n).fill(1)] : []), ...centered.map((values, j) => values.map(x => x / scales[j]))];
  const { beta, Q, coefficientMap } = qrSolve(columns, yWork);
  const residuals = yWork.map((value, i) => value - sum(columns.map((column, j) => column[i] * beta[j])));
  const residualDf = n - p, sse = dot(residuals, residuals), sst = dot(yWork, yWork);
  if (!Number.isFinite(sse) || !Number.isFinite(sst)) throw new Error('Values are too large for reliable regression. Rescale the variables.');
  const offset = +intercept, estimates = [...beta], coefficientRows = coefficientMap.map(row => [...row]);
  predictors.forEach((_, j) => { estimates[j + offset] /= scales[j]; coefficientRows[j + offset] = coefficientMap[j + offset].map(v => v / scales[j]); });
  if (intercept) {
    estimates[0] = yMean + beta[0] - sum(estimates.slice(1).map((b, j) => b * centers[j]));
    coefficientRows[0] = coefficientMap[0].map((v, k) => v - sum(predictors.map((_, j) => centers[j] * coefficientRows[j + 1][k])));
  }
  const names = [...(intercept ? ['Intercept'] : []), ...predictors];
  const coefficients = names.map((name, j) => {
    const influence = y.map((_, i) => sum(Q.map((q, k) => q[i] * coefficientRows[j][k])));
    const variance = standardErrors === 'HC1' ? n / residualDf * sum(influence.map((v, i) => v * v * residuals[i] * residuals[i])) : sse / residualDf * dot(influence, influence);
    const se = Math.sqrt(Math.max(0, variance));
    if (!Number.isFinite(estimates[j]) || !Number.isFinite(se)) throw new Error('A coefficient or standard error overflowed. Rescale the variables.');
    const t = se > 0 ? estimates[j] / se : null;
    return { name, estimate: estimates[j], se, t: t !== null && Number.isFinite(t) ? t : null };
  });
  const warnings = ['This regression is descriptive. Causal interpretation requires a separate identification argument.'];
  if (standardErrors === 'HC1') warnings.push('HC1 adjusts for heteroskedasticity. Clustering, serial correlation, and panel dependence require separate treatment.');
  if (dropped) warnings.push(`${dropped} observations were dropped because selected variables were missing. The missingness mechanism is unknown.`);
  if (!intercept) warnings.push('The no-intercept model uses uncentered R². Compare it only with models using the same definition.');
  if (residualDf < 10) warnings.push('There are fewer than 10 residual degrees of freedom. Interpret small-sample inference with care.');
  if (!sst) warnings.push('The outcome has no usable variation. R² and adjusted R² are undefined.');
  return { n, dropped, coefficients, r2: sst ? 1 - sse / sst : null, adjustedR2: sst ? 1 - (sse / residualDf) / (sst / (n - offset)) : null, residualDf, method: `OLS · pivoted QR · ${standardErrors}`, warnings, standardErrors, intercept, outcome, predictors: [...predictors] };
}

/** Tracks declared obligations; checked assumptions still require proof review. */
export function assessTransfer(gap = {}, tool = {}) {
  const required = unique([...strings(gap.requiredAssumptions), ...strings(tool.requiredAssumptions), ...strings(tool.conditions)].map(normalize));
  const checked = new Set(strings(gap.checkedAssumptions).map(normalize)), rejectedSet = new Set(strings(gap.rejectedAssumptions).map(normalize));
  const rejected = required.filter(x => rejectedSet.has(x)), covered = required.filter(x => checked.has(x) && !rejectedSet.has(x));
  const unresolved = required.filter(x => !checked.has(x) && !rejectedSet.has(x));
  return { total: required.length, covered: covered.length, unresolved, rejected, coverage: required.length ? covered.length / required.length : null, status: !required.length ? 'needs-specification' : rejected.length ? 'blocked' : unresolved.length ? 'needs-review' : 'assumptions-recorded', checks: required.map(assumption => ({ assumption, state: rejectedSet.has(assumption) ? 'rejected' : checked.has(assumption) ? 'declared-checked' : 'unresolved' })), note: 'Coverage counts conditions marked as checked. It measures neither proof progress nor the probability of success.' };
}

export function safeExternalURL(value) {
  if (typeof value !== 'string' || /[\u0000-\u001f\u007f]/.test(value)) return null;
  try { const url = new URL(value.trim()); return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : null; } catch { return null; }
}

export function buildContributionIssueURL(repo, { kind, title, body = '', record = null } = {}) {
  if (!/^[a-z0-9](?:[a-z0-9-]{0,38})\/[a-z0-9_.-]{1,100}$/i.test(repo) || repo.endsWith('/.') || repo.endsWith('/..')) throw new Error('Enter a GitHub repository as owner/name.');
  if (!['paper', 'gap', 'formal', 'tool'].includes(kind)) throw new Error('Unsupported contribution type.');
  const headline = `[EL:${kind}] ${String(title || 'Research contribution').slice(0, 160)}`;
  const fullBody = `${String(body).trim()}${record === null ? '' : `\n\n<!-- EL-CONTRIBUTION:v1 -->\n\n\`\`\`json\n${JSON.stringify(record, null, 2)}\n\`\`\``}`.trim();
  const make = content => `https://github.com/${repo}/issues/new?title=${encodeURIComponent(headline)}&body=${encodeURIComponent(content)}`;
  let url = make(fullBody), truncated = url.length > 7500;
  if (truncated) url = make(`Contribution type: ${kind}\n\n${String(body).slice(0, 600)}\n\nThis draft exceeds the URL limit. Attach the downloaded contribution JSON or paste the full text into the issue before submitting.`);
  return { url, fullBody, truncated };
}

export function canShareAttachment({ rights, license } = {}) {
  const r = normalize(rights), l = normalize(license);
  if (l === 'metadata only' || ['metadata only', 'unknown', 'restricted', 'no redistribution', 'publisher only', 'copyrighted'].includes(r)) return false;
  const accepted = new Set(['public domain', 'cc by', 'cc by 4.0', 'cc by 3.0', 'cc by sa', 'cc by sa 4.0', 'cc by sa 3.0', 'cc0', 'cc0 1.0', 'own work']);
  if (accepted.has(r) || accepted.has(l)) return true;
  const link = safeExternalURL(license);
  if (!link) return false;
  const url = new URL(link);
  return ['creativecommons.org', 'www.creativecommons.org'].includes(url.hostname) && /^\/(?:licenses\/(?:by|by-sa)\/(?:3\.0|4\.0)\/?|publicdomain\/(?:zero|mark)\/1\.0\/?)$/.test(url.pathname);
}
