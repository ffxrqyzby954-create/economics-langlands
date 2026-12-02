import {escapeHTML as e} from './core.mjs';
import {issueDraft} from './exchange-core.mjs';

const examples = [
  {
    question: 'Who benefits from a policy?',
    limit: 'A randomized trial can estimate each outcome distribution. It cannot observe both potential outcomes for the same person.',
    tool: 'Optimal transport',
    test: 'Compute sharp bounds on the share of people who gain more than a policy threshold by optimizing over joint laws with the observed marginals. Identify which additional assumptions tighten the bounds.',
    source: 'Firpo and Ridder (2019)',
    url: 'https://doi.org/10.1016/j.jeconom.2019.04.012'
  },
  {
    question: 'Can separate datasets support one economic model?',
    limit: 'Datasets can agree on the distributions of their shared variables and still be incompatible with a single joint distribution.',
    tool: 'Sheaf theory and marginal consistency',
    test: 'Treat each dataset as a marginal distribution from a common population. Start with three binary variables whose individual marginals agree but whose observed pairs each always disagree. Find a certificate of this conflict and test whether the same approach can localize inconsistencies in larger models.',
    source: 'Abramsky and Brandenburger (2011)',
    url: 'https://arxiv.org/abs/1102.0264'
  },
  {
    question: 'Can market networks flag stress earlier?',
    limit: 'Average correlation can hide structure in how groups of assets move together at different correlation thresholds.',
    tool: 'Persistent homology',
    test: 'Track components and loops across thresholds. Test whether these features improve stress forecasts over volatility and correlation baselines on held-out periods.',
    source: 'Gidea and Katz (2018)',
    url: 'https://doi.org/10.1016/j.physa.2017.09.028'
  }
];

function exampleMarkup(example) {
  return `
    <li class="gap-example">
      <h3>${e(example.question)}</h3>
      <p>${e(example.limit)}</p>
      <p class="gap-tool">${e(example.tool)}</p>
      <details>
        <summary>Proposed test</summary>
        <p>${e(example.test)}</p>
        <a class="text-link" href="${e(example.url)}" target="_blank" rel="noopener noreferrer">${e(example.source)}</a>
      </details>
    </li>`;
}

function draftMarkup(draft) {
  return `
    <p>${draft.truncated
      ? 'Copy the full draft and paste it into the GitHub issue.'
      : 'Your draft is ready to review and publish on GitHub.'}</p>
    <div class="button-row">
      <a class="button button-primary" href="${e(draft.url)}" target="_blank" rel="noopener noreferrer">Review on GitHub</a>
      <button class="button" type="button" data-copy-draft>Copy draft</button>
      <button class="button" type="button" data-download-draft>Download Markdown</button>
    </div>
    <details>
      <summary>Preview draft</summary>
      <pre>${e(draft.fullBody)}</pre>
    </details>`;
}

export function renderResearchGaps(main, ctx) {
  const discussions = new URL(`https://github.com/${ctx.repo}/issues`);
  discussions.searchParams.set('q', 'is:issue in:title "[EL:idea]"');
  main.innerHTML = `
    <article class="space-overview gap-overview">
      <header class="space-heading">
        <h1>Research Gaps &amp; New Tools</h1>
        <p>Start with a limit of an economic model or empirical method. Ask what a mathematical tool could prove, bound, or test.</p>
      </header>
      <section aria-labelledby="gap-examples-title">
        <h2 id="gap-examples-title">Research directions</h2>
        <ul class="gap-examples">${examples.map(exampleMarkup).join('')}</ul>
      </section>
      <section class="gap-contribute" aria-labelledby="gap-contribute-title">
        <div class="gap-contribute-header">
          <h2 id="gap-contribute-title">Contribute</h2>
          <a class="text-link" href="${e(discussions.href)}" target="_blank" rel="noopener noreferrer">Read submitted ideas</a>
        </div>
        <details>
          <summary>Propose an idea</summary>
          <p>Draft your proposal here, then sign in to GitHub to post it for public discussion.</p>
          <form class="gap-form">
            <label>Proposal title
              <input class="field" name="title" maxlength="120" required>
            </label>
            <label>Economic limitation
              <textarea class="field" name="gap" rows="2" maxlength="600" required placeholder="What does the current model or method leave unresolved?"></textarea>
            </label>
            <label>Proposed mathematical tool
              <textarea class="field" name="tool" rows="2" maxlength="600" required placeholder="What structure would the tool use, and under what assumptions?"></textarea>
            </label>
            <label>First result or test
              <textarea class="field" name="test" rows="2" maxlength="600" required placeholder="State a result to prove, a counterexample to find, or a test to run."></textarea>
            </label>
            <label>References (optional)
              <input class="field" name="references" maxlength="350" placeholder="Paper title, DOI, or URL">
            </label>
            <button class="button button-primary" type="submit">Prepare proposal</button>
          </form>
          <div id="gap-draft" class="gap-draft" tabindex="-1" hidden></div>
        </details>
      </section>
    </article>`;

  const form = main.querySelector('.gap-form');
  const result = main.querySelector('#gap-draft');
  form.addEventListener('input', event => {
    event.target.setCustomValidity('');
    result.hidden = true;
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const values = new FormData(form);
    const read = name => String(values.get(name) ?? '').trim();
    const empty = ['title', 'gap', 'tool', 'test'].find(name => !read(name));
    if (empty) {
      const field = form.elements.namedItem(empty);
      field.setCustomValidity('Please fill in this field.');
      field.reportValidity();
      return;
    }

    const sections = [
      ['Economic limitation', read('gap')],
      ['Proposed mathematical tool', read('tool')],
      ['First result or test', read('test')]
    ];
    if (read('references')) sections.push(['References', read('references')]);
    const body = sections.map(([heading, content]) => `## ${heading}\n\n${content}`).join('\n\n');
    const draft = issueDraft(ctx.repo, {kind: 'idea', title: read('title'), body});
    result.innerHTML = draftMarkup(draft);
    result.hidden = false;
    result.focus();
    result.querySelector('[data-copy-draft]').onclick = async () => {
      try {
        await navigator.clipboard.writeText(draft.fullBody);
        ctx.notify('Draft copied.');
      } catch {
        result.querySelector('details').open = true;
        ctx.notify('Select and copy the text in the draft preview.');
      }
    };
    result.querySelector('[data-download-draft]').onclick = () =>
      ctx.download('research-idea.md', draft.fullBody, 'text/markdown');
  });
}
