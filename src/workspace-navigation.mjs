import {escapeHTML as e} from './core.mjs';

export const CONJECTURE_TITLE = 'Math Conjecture Solutions for Economics';
const MWG_TITLE = 'MWG Exercise Solutions';
const conjectureRoutes = [
  ['math-conjectures', 'Conjectures'],
  ['economic-relevance', 'Economic Relevance'],
  ['big-questions', 'Big Questions'],
  ['conjecture-submissions', 'Submit a proof']
];

export const SPACES = [
  {
    id: 'knowledge', title: 'Literature & Theorem Transfer', name: 'Knowledge', icon: 'file',
    description: 'Compare papers and see where their results might apply.',
    introduction: 'Choose a result, find a candidate problem, and check which assumptions and mathematical structures the transfer requires.',
    pages: [
      ['literature', 'Compare Papers & Tools', 'Import papers and compare their tools, assumptions, and scope.'],
      ['discovery', 'Theorem Transfer', 'Map objects across models and record what must be proved for the result to carry over.'],
      ['theorems', 'Theorem Library', 'Find results, their mathematical mechanisms, and citations.'],
      ['brainstorm', 'Research Canvas', 'Connect papers, tools, and questions to develop a research idea.'],
      ['mwg-exercises', MWG_TITLE, 'Study the exercises with AI solutions, proof maps, and economic interpretations.']
    ],
    secondary: [
      ['atlas', 'Research Atlas', 'Browse research records and their dependencies.'],
      ['axioms', 'Axioms & Assumptions', 'Inspect definitions, assumptions, and their dependencies.'],
      ['transfer', 'Cross-Field Correspondences', 'Examine transfer conditions and supporting evidence.']
    ]
  },
  {
    id: 'questions', title: 'Questions & Evidence', name: 'Questions', icon: 'problems',
    description: 'Find research questions and test ideas against data.',
    introduction: 'Find leads in the literature, run models, and record evidence for your own research.',
    pages: [
      ['research-gaps', 'Research Gaps & New Tools', 'Explore limits of current methods and propose a mathematical approach.'],
      ['radar', 'Open Problem Radar', 'Follow NBER and SSRN for research leads linked to their sources.'],
      ['gaps', 'Research Questions & Empirical Evidence', 'Record literature gaps, tool requirements, datasets, and regression results.'],
      ['economic', 'Economic Model Lab', 'Change parameters and see how decisions and constraints respond.'],
      ['empirical', 'Empirical Replication', 'Inspect data, results, and reproducible diagnostics.']
    ],
    secondary: [
      ['feedback', 'Feedback & Revisions', 'Link new evidence, questions, and revisions to research records.']
    ]
  },
  {
    id: 'collaborate', title: 'Open Research Collaboration', name: 'Collaboration', icon: 'community',
    description: 'Contribute proofs, code, or evidence to a research task.',
    introduction: 'Find independently reviewable tasks with clear acceptance criteria, credit, and version history.',
    pages: [
      ['conjecture-submissions', CONJECTURE_TITLE, 'Submit a conjecture, its proof, and the economic result it supports.'],
      ['exchange', 'Research Exchange', 'Find tasks in modeling, proofs, data, and institutional review.'],
      ['reserve-info', 'Capital & Information Case Study', 'Read the proof, reproduce the optimum, and see when substitution fails.'],
      ['formalize', 'Community Formalization', 'Turn an economic question into a Lean proposal and collaborate on a proof.'],
      ['proof', 'Proof Lab', 'Inspect proof obligations, arguments, and formal verification status.'],
      ['community', 'Contributions & Governance', 'Read the contribution process, credit policy, and review rules.']
    ],
    secondary: [
      ['big-questions', 'Big Questions', 'Trace five foundational problems through the literature and contribute at any node.'],
      ['math-conjectures', 'Conjectures', 'Search the Left to Solve problem catalog.'],
      ['economic-relevance', 'Economic Relevance', 'See which economic questions selected conjectures could answer.']
    ]
  }
];

export function spaceFor(route) {
  return SPACES.find(space => space.id === route || [...space.pages, ...space.secondary].some(page => page[0] === route));
}

export const ROUTES = [
  ['discover', 'Home'],
  ...SPACES.map(space => [space.id, space.name]),
  ...SPACES.flatMap(space => [...space.pages, ...space.secondary].map(([id, title]) => [id, title])),
  ['about', 'About']
];

const routeLink = (id, label, className = '') => `<a class="${className}" href="#${id}" data-route="${id}">${e(label)}</a>`;

export function conjectureNavigation(active) {
  return `<nav class="conjecture-nav" aria-label="Conjectures and applications">
    ${conjectureRoutes.map(([id, title]) => `<a href="#${id}" data-route="${id}"${id === active ? ' aria-current="page"' : ''}>${e(title)}</a>`).join('')}
  </nav>`;
}

export function renderDiscover(main, ctx) {
  main.innerHTML = `
    <section class="home-intro" aria-labelledby="home-title">
      <h1 id="home-title">Open research in economics</h1>
      <p class="home-description">Find results across fields, explore open questions, and contribute to research.</p>
    </section>
    <a class="prologue-cover" href="modern-financial-mathematics/">
      <span class="prologue-subject">Financial mathematics</span>
      <h2>After the Answers</h2>
      <span class="prologue-link">Read the prologue
        <svg aria-hidden="true" viewBox="0 0 38 16"><path d="M1 8h35m-7-7 7 7-7 7"/></svg>
      </span>
    </a>
    <nav class="home-spaces" aria-label="Research spaces">
      ${SPACES.map(space => `
        <a class="home-space" href="#${space.id}" data-route="${space.id}">
          <span class="home-space-icon">${ctx.icon(space.icon)}</span>
          <h2>${e(space.title)}</h2>
          <p>${e(space.description)}</p>
        </a>
      `).join('')}
    </nav>
    <section class="home-topics" aria-label="Research topics">
      <a class="home-topic" href="#research-gaps" data-route="research-gaps">
        <strong>Research Gaps &amp; New Tools</strong>
        <span>Explore where current methods fall short and propose a mathematical approach.</span>
      </a>
      <div class="home-topic-row">
        <a class="home-topic" href="#conjecture-submissions" data-route="conjecture-submissions">
          <strong>${e(CONJECTURE_TITLE)}</strong>
        </a>
        <nav class="home-topic-links" aria-label="Conjecture catalog">
          ${routeLink('math-conjectures', 'Conjectures')}
          ${routeLink('economic-relevance', 'Economic Relevance')}
          ${routeLink('big-questions', 'Big Questions')}
        </nav>
      </div>
      <a class="home-topic home-topic-row" href="#mwg-exercises" data-route="mwg-exercises">
        <strong>${e(MWG_TITLE)}</strong>
      </a>
    </section>
    <footer class="home-footer"><span>Economics Langlands</span><span>v${e(ctx.release)}</span></footer>`;
}

export function renderSpace(main, spaceId, ctx) {
  const space = SPACES.find(item => item.id === spaceId);
  const more = {knowledge: 'Foundations and correspondences', questions: 'Feedback and revisions', collaborate: 'Conjecture catalog'};
  const entry = ([id, title, description]) => `
    <a class="space-entry" href="#${id}" data-route="${id}">
      <span class="space-entry-icon">${ctx.icon(id)}</span>
      <span class="space-entry-copy"><h2>${e(title)}</h2><p>${e(description)}</p></span>
    </a>`;
  main.innerHTML = `
    <section class="space-overview" aria-labelledby="space-title">
      <header class="space-heading"><h1 id="space-title">${e(space.title)}</h1><p>${e(space.introduction)}</p></header>
      <nav class="space-entries" aria-label="${e(space.name)} resources">${space.pages.map(entry).join('')}</nav>
      ${space.secondary.length ? `<details class="space-additional"><summary>${e(more[space.id])}</summary><nav aria-label="More ${e(space.name.toLowerCase())} resources">${space.secondary.map(entry).join('')}</nav></details>` : ''}
      <div class="space-return">${routeLink('discover', 'Back to home', 'text-link')}</div>
    </section>`;
}

export function renderAbout(main, ctx) {
  const c = ctx.catalogue;
  main.innerHTML = `
    <article class="space-overview about-overview">
      <header class="space-heading"><h1>About Economics Langlands</h1><p>The project studies how a mathematical result from one part of economics can help answer a question in another.</p></header>
      <section class="about-section"><h2>Browse the research</h2><p>Each result lists its source, assumptions, and scope. Contributions are credited through GitHub. Paper analysis runs in your browser.</p><div class="about-inventory"><span><strong>${c.theorems.length}</strong> source-linked results</span><span><strong>${c.tools.length}</strong> mathematical tools</span><span><strong>${c.gaps.length}</strong> research directions</span></div></section>
      <section class="about-section"><h2>From a shared tool to a proof</h2><p>Monotone comparative statics and market design can use the same order structure. A transfer requires checking the assumptions in both models and proving the target result.</p><div class="about-links">${routeLink('theorems', 'Browse theorems')}${routeLink('brainstorm', 'Open the research canvas')}</div></section>
      <section class="about-section"><h2>Contributing and sources</h2><div class="about-links"><a href="docs/community-workflow.md">Contribution process</a><a href="docs/content-policy.md">Content and sources</a><a href="docs/licenses.md">Licenses</a><a href="https://github.com/${e(ctx.repo)}" target="_blank" rel="noopener noreferrer">Source on GitHub</a></div></section>
      <div class="space-return">${routeLink('discover', 'Back to home', 'text-link')}</div>
    </article>`;
}
