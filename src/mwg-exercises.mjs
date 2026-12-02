import {escapeHTML as e} from './core.mjs';
import {workspaceHref} from './route-core.mjs';

const route = 'mwg-exercises';
const bookRecord = 'https://tind.wipo.int/record/13160';
const books = 'data/mwg-exercises.json';
const solutions = 'data/mwg-solutions.json';
const illustrations = {
  '3.B.3': {
    file: 'mwg-upper-contour.svg',
    alt: 'For utility x₁ minus twice x₂, the upper contour through (1, 0) lies below and to the right of the upward-sloping indifference line.'
  },
  '3.F.2': {
    file: 'mwg-nonconvex-gap.svg',
    alt: 'The feasible endpoints at zero and two belong to K. The infeasible midpoint at one belongs to every half-space containing both endpoints.'
  }
};
let library;

async function readJSON(path) {
  const response = await fetch(path, {cache: 'no-cache'});
  if (!response.ok) throw new Error('The MWG exercise library is temporarily unavailable.');
  return response.json();
}

function loadLibrary() {
  library ??= Promise.all([readJSON(books), readJSON(solutions)]).catch(error => {
    library = undefined;
    throw error;
  });
  return library;
}

export function normalizeMWGQuery(value) {
  return String(value ?? '').trim().toUpperCase().replace(/^MWG\s*/, '').replace(/\s*\.\s*/g, '.');
}

function proofMap(map) {
  return `<ol class="mwg-proof-map" aria-label="Proof dependencies">
    ${map.map(stage => `<li class="mwg-map-stage">
      <ul class="mwg-map-nodes" data-branches="${stage.length}">${stage.map(node => `<li class="mwg-map-node"><span>${e(node)}</span></li>`).join('')}</ul>
    </li>`).join('')}
  </ol>`;
}

function exerciseContents(exercise, solution) {
  const title = solution ? `${exercise.id} · ${solution.title}` : exercise.id;
  const illustration = illustrations[exercise.id];
  return `<header class="mwg-exercise-header">
    <h2 id="mwg-exercise-title">${e(title)}</h2>
    <p class="muted">Listed on p. ${exercise.page} of MWG (1995)</p>
  </header>
  ${solution ? `<section class="mwg-section" aria-labelledby="mwg-solution-heading">
    <h3 id="mwg-solution-heading">AI Solution</h3>
    ${solution.steps.map(step => `<div class="mwg-step">
      ${step.label ? `<h4>${e(step.label)}</h4>` : ''}
      ${step.body.map(paragraph => `<p>${e(paragraph)}</p>`).join('')}
    </div>`).join('')}
  </section>
  <section class="mwg-section" aria-labelledby="mwg-map-heading">
    <h3 id="mwg-map-heading">Proof Map &amp; Economic Meaning</h3>
    <figure class="mwg-figure">
      ${proofMap(solution.map)}
      ${illustration ? `<img class="mwg-illustration" src="${illustration.file}" alt="${e(illustration.alt)}">` : ''}
      <figcaption class="mwg-meaning">
        <h4>Economic interpretation</h4>
        ${solution.meaning.map(paragraph => `<p>${e(paragraph)}</p>`).join('')}
      </figcaption>
    </figure>
  </section>` : '<p class="mwg-unavailable">The solution and proof map for this exercise are awaiting publication.</p>'}`;
}

export async function renderMWGExercises(main, ctx) {
  main.innerHTML = '<p class="muted" role="status">Loading MWG exercises…</p>';
  const [chapters, answers] = await loadLibrary();
  if (!main.isConnected) return;

  const allExercises = chapters.flatMap(chapter => chapter.exercises);
  const requested = normalizeMWGQuery(ctx.params.exercise);
  const selected = allExercises.find(item => item.id === requested);
  const selectedChapter = chapters.find(chapter => chapter.exercises.includes(selected));
  const initialChapter = selectedChapter ??
    chapters.find(chapter => String(chapter.number) === ctx.params.chapter) ?? chapters[0];
  const active = selected ?? (requested ? undefined : initialChapter.exercises.find(item => answers[item.id]) ??
    initialChapter.exercises[0]);
  const totalWithAnswers = allExercises.filter(item => answers[item.id]).length;

  main.innerHTML = `<article class="space-overview mwg-overview">
    <header class="space-heading mwg-heading">
      <h1>MWG Exercise Solutions</h1>
      <p>AI-written solutions, proof maps, and economic interpretations for <em>Microeconomic Theory</em>.</p>
      <div class="mwg-coverage">
        <strong>${totalWithAnswers} of ${allExercises.length} solutions published</strong>
        <span>${chapters.length} chapters · 1995 edition</span>
        <a href="${bookRecord}" target="_blank" rel="noopener noreferrer">Textbook record</a>
      </div>
      <p class="mwg-count-note">The index counts each chapter-end exercise number once, including when the statement appears within the chapter.</p>
    </header>
    <div class="mwg-layout">
      <section class="mwg-index" aria-labelledby="mwg-index-heading">
        <h2 id="mwg-index-heading">Exercise Index</h2>
        <label for="mwg-chapter">Chapter</label>
        <select class="field" id="mwg-chapter">
          ${chapters.map(chapter => `<option value="${chapter.number}"${chapter === initialChapter ? ' selected' : ''}>${chapter.number}. ${e(chapter.title)} (${chapter.exercises.length})</option>`).join('')}
        </select>
        <label for="mwg-search">Search all chapters</label>
        <input class="field" id="mwg-search" type="search" maxlength="80" placeholder="Exercise number or topic">
        <label class="mwg-checkbox"><input type="checkbox" id="mwg-published"${ctx.params.published === '1' ? ' checked' : ''}> Published solutions only</label>
        <p class="mwg-result-count muted" role="status"></p>
        <ul class="mwg-exercise-list" aria-label="Matching exercises"></ul>
      </section>
      <article class="mwg-exercise" aria-labelledby="mwg-exercise-title">
        ${active ? exerciseContents(active, answers[active.id]) :
    '<h2 id="mwg-exercise-title">Exercise not found</h2><p>Find an exercise in the index.</p>'}
      </article>
    </div>
  </article>`;

  const search = main.querySelector('#mwg-search');
  const chapterSelect = main.querySelector('#mwg-chapter');
  const published = main.querySelector('#mwg-published');
  const results = main.querySelector('.mwg-exercise-list');
  const count = main.querySelector('.mwg-result-count');

  function updateIndex() {
    const query = normalizeMWGQuery(search.value);
    const chapter = chapters.find(item => String(item.number) === chapterSelect.value);
    const candidates = query ? allExercises : chapter.exercises;
    const matches = candidates.filter(item => {
      const answer = answers[item.id];
      return (!published.checked || answer) &&
        (!query || item.id.includes(query) || answer?.title.toUpperCase().includes(query));
    });
    count.textContent = matches.length ? `${matches.length} ${matches.length === 1 ? 'exercise' : 'exercises'}` : 'No matching exercises';
    results.innerHTML = matches.map(item => {
      const answer = answers[item.id];
      const href = workspaceHref(route, {exercise: item.id, published: published.checked ? '1' : ''});
      return `<li><a href="${href}" data-route="${route}"${item === active ? ' aria-current="page"' : ''}>
        <strong>${e(item.id)}</strong><span>${answer ? e(answer.title) : 'Awaiting solution'}</span>
      </a></li>`;
    }).join('');
  }

  chapterSelect.addEventListener('change', () => {
    ctx.navigate(route, {chapter: chapterSelect.value, published: published.checked ? '1' : ''});
  });
  search.addEventListener('input', updateIndex);
  published.addEventListener('change', updateIndex);
  updateIndex();
  ctx.math(main);
}
