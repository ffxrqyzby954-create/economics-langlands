import {escapeHTML as e} from './core.mjs';
import {workspaceHref} from './route-core.mjs';
import {conjectureNavigation} from './workspace-navigation.mjs';

const upstream = 'https://lefttosolve.com';
const pageSize = 12;
const featured = [
  {
    id: 'ComplexityTheory.P_ne_NP',
    title: 'P ≠ NP',
    topic: 'Computer science',
    status: 'Open problem',
    question: 'Can a package auction always find the best winners efficiently?',
    bridge: 'With explicit bids for bundles of indivisible items, the winner problem maximizes reported value over disjoint bundles. Its decision version is NP-complete. P ≠ NP would rule out a general exact polynomial-time algorithm. P = NP would give one through decision queries and recovery of a winning set.',
    scope: 'The result concerns worst-case computation in an explicitly encoded bidding model. Truthful bidding and fast algorithms on a specific market require separate arguments.',
    reference: ['Sandholm on winner determination', 'https://ijcai.org/proceedings/1999/78']
  },
  {
    id: 'Hadamard.HadamardConjecture',
    title: 'Hadamard’s conjecture',
    topic: 'Linear algebra',
    status: 'Open problem',
    question: 'Can we design a balanced, small policy experiment?',
    bridge: 'A Hadamard matrix of order n can be normalized so its first column is the intercept and any remaining columns code two-level interventions. The columns are orthogonal. The conjecture would guarantee a design of this kind at every positive run count divisible by four.',
    scope: 'Estimate main effects in an additive model. Interactions and spillovers require additional design work. Using every column leaves no residual degrees of freedom for estimating noise.',
    reference: ['NIST on screening designs', 'https://www.itl.nist.gov/div898/handbook/pri/section3/pri335.htm']
  },
  {
    id: 'wp-unique-games-conjecture',
    title: 'Unique Games Conjecture',
    topic: 'Computational complexity',
    status: 'Solution claim awaiting verification',
    question: 'How closely can two-group allocation approximate maximum network welfare?',
    bridge: 'If each pair creates nonnegative surplus only when assigned to different groups, total welfare is the weighted cut. Under the Unique Games Conjecture, beating the Goemans–Williamson ratio of about 0.879 in polynomial time would imply P = NP.',
    scope: 'Prove the cut representation for the welfare model. Group-size, incentive, or capacity constraints change the feasible set and may need a different reduction.',
    reference: ['Khot, Kindler, Mossel, and O’Donnell on Max-Cut', 'https://doi.org/10.1137/S0097539705447372']
  },
  {
    id: 'wpc-komlos-conjecture',
    title: 'Komlós conjecture',
    topic: 'Discrepancy theory',
    status: 'Lean formalization listed at source',
    question: 'Can two policy arms balance many exposures at once?',
    bridge: 'Encode each unit’s exposure weights as a vector and assign it to one of two policy arms with a sign. If each weight vector has Euclidean norm at most one, the conjecture gives a bound on the largest imbalance independent of the number of units and exposures.',
    scope: 'Check the common norm scale and the meaning of every exposure. A procedure to find the assignment, fixed arm sizes, and exact budget constraints need separate results.',
    reference: ['Guo, Fang, and Lu on vector balancing', 'https://arxiv.org/abs/2609.11189']
  }
];

const kindLabels = new Map([
  ['open', 'Open problem'],
  ['formalize', 'Open problem awaiting a Lean statement'],
  ['unformalized', 'Open problem awaiting a Lean statement'],
  ['known', 'Known result'],
  ['warmup', 'Exercise'],
  ['exercise', 'Exercise']
]);

export function problemURL(id) {
  return upstream + '/p/' + encodeURIComponent(id);
}

export function leftToSolveSearchURL(query, offset = 0) {
  const url = new URL('/api/problems', upstream);
  const term = String(query).trim().slice(0, 120);
  if (term) url.searchParams.set('q', term);
  url.searchParams.set('limit', String(pageSize));
  url.searchParams.set('offset', String(offset));
  return url;
}

export function readLeftToSolveResults(payload) {
  if (!Array.isArray(payload?.items) || !Number.isSafeInteger(payload.total) || payload.total < 0) {
    throw new Error('The catalog returned an unexpected result.');
  }
  const items = [];
  const seen = new Set();
  for (const record of payload.items.slice(0, pageSize)) {
    const {id, title} = record || {};
    if (typeof id !== 'string' || !id || id.length > 200 || /[\s/\\?#]/.test(id) ||
        id === '.' || id === '..' || seen.has(id) || typeof title !== 'string' || !title.trim()) continue;
    seen.add(id);
    const fields = Array.isArray(record.fields) ? record.fields.filter(x => typeof x === 'string').slice(0, 2) : [];
    const category = kindLabels.get(record.kind) || 'Catalog entry';
    const status = record.solved === true ? category + ' · Proof record at source' : category;
    items.push({id, title: title.trim().slice(0, 240), topic: fields.join(' · '), status});
  }
  return {items, total: payload.total};
}

function sourceLink(record) {
  return `<a href="${e(problemURL(record.id))}" target="_blank" rel="noopener noreferrer">Original problem</a>`;
}

function submissionLink(record) {
  const href = workspaceHref('conjecture-submissions', {
    title: record.title,
    math_source: problemURL(record.id),
    economic_application: record.question
  });
  return `<a href="${e(href)}" data-route="conjecture-submissions">Submit a proof</a>`;
}

function resultItems(records) {
  return records.map(record => `
    <li class="conjecture-item">
      <div class="conjecture-actions">
        <h2>${e(record.title)}</h2>
        <span class="conjecture-status">${e(record.status)}</span>
      </div>
      ${record.topic ? `<p class="muted">${e(record.topic)}</p>` : ''}
      <div class="conjecture-links">${sourceLink(record)}${submissionLink(record)}</div>
    </li>`).join('');
}

export function renderMathConjectures(main) {
  main.innerHTML = `
    <article class="space-overview conjecture-overview">
      ${conjectureNavigation('math-conjectures')}
      <header class="space-heading">
        <h1>Conjectures</h1>
        <p>Search the live Left to Solve catalog or browse the selection with economic applications. Open the original record for the full statement and review status.</p>
      </header>
      <form class="conjecture-search">
        <label>Search Left to Solve
          <input class="field" type="search" name="query" maxlength="120" placeholder="Try Hadamard, matching, or discrepancy">
        </label>
        <button class="button button-primary" type="submit">Search</button>
      </form>
      <p class="muted" id="conjecture-search-status" role="status">Selected records from Left to Solve, checked December 2, 2026.</p>
      <ul class="conjecture-list" id="conjecture-results">${resultItems(featured)}</ul>
      <div class="conjecture-pager" hidden>
        <button class="button" type="button" data-previous>Previous results</button>
        <button class="button" type="button" data-next>Next results</button>
      </div>
    </article>`;

  const form = main.querySelector('form');
  const results = main.querySelector('#conjecture-results');
  const status = main.querySelector('#conjecture-search-status');
  const pager = main.querySelector('.conjecture-pager');
  const prev = pager.querySelector('[data-previous]');
  const next = pager.querySelector('[data-next]');
  let controller;
  let query = '';
  let offset = 0;

  async function search(term, start) {
    controller?.abort();
    const request = new AbortController();
    controller = request;
    pager.hidden = true;
    results.setAttribute('aria-busy', 'true');
    status.textContent = 'Searching Left to Solve…';
    try {
      const signal = AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]);
      const response = await fetch(leftToSolveSearchURL(term, start), {signal, credentials: 'omit'});
      if (!response.ok) throw new Error('Catalog request failed.');
      const {items, total} = readLeftToSolveResults(await response.json());
      if (request.signal.aborted || !main.isConnected) return;
      query = term;
      offset = start;
      results.innerHTML = resultItems(items);
      status.textContent = items.length
        ? 'Left to Solve results ' + (offset + 1) + '–' + (offset + items.length) + ' of ' + total.toLocaleString('en') + '.'
        : 'No matching problems found.';
      prev.disabled = offset === 0;
      next.disabled = offset + pageSize >= total;
      pager.hidden = prev.disabled && next.disabled;
    } catch {
      if (request.signal.aborted || !main.isConnected) return;
      status.textContent = 'Live search is temporarily unavailable. Showing the selected records below.';
      results.innerHTML = resultItems(featured);
    } finally {
      if (controller === request) results.removeAttribute('aria-busy');
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    search(form.elements.namedItem('query').value, 0);
  });
  prev.onclick = () => search(query, offset - pageSize);
  next.onclick = () => search(query, offset + pageSize);
}

export function renderEconomicRelevance(main) {
  main.innerHTML = `
    <article class="space-overview conjecture-overview">
      ${conjectureNavigation('economic-relevance')}
      <header class="space-heading">
        <h1>Economic Relevance</h1>
        <p>See what a solution to a conjecture would imply in a specific economic model and which assumptions the application needs.</p>
      </header>
      <ul class="conjecture-list">
        ${featured.map(record => `
          <li class="conjecture-item">
            <h2>${e(record.question)}</h2>
            <p class="conjecture-math-title">${e(record.title)}</p>
            <p>${e(record.bridge)}</p>
            <details>
              <summary>Model assumptions and scope</summary>
              <p>${e(record.scope)}</p>
              <a class="text-link" href="${e(record.reference[1])}" target="_blank" rel="noopener noreferrer">${e(record.reference[0])}</a>
            </details>
            <div class="conjecture-links">${sourceLink(record)}${submissionLink(record)}</div>
          </li>`).join('')}
      </ul>
    </article>`;
}
