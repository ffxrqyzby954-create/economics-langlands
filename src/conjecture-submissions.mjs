import {escapeHTML as e} from './core.mjs';
import {ISSUE_URL_LIMIT, issueDraft, safeEvidenceURL} from './exchange-core.mjs';
import {CONJECTURE_TITLE, conjectureNavigation} from './workspace-navigation.mjs';

const template = 'math-conjecture-solution.yml';
const issueFields = {
  conjecture: 'Mathematical conjecture',
  proof: 'Proof or proof reference',
  economic_application: 'Economic application',
  math_source: 'Original conjecture source',
  github_url: 'GitHub repository or Pages URL',
  lean_url: 'Lean proof URL'
};

export function conjectureDraft(repo, fields) {
  const entries = Object.entries(issueFields).flatMap(([id, label]) => {
    const value = String(fields[id] ?? '').trim();
    return value ? [{id, label, value}] : [];
  });
  const body = ['Submitted for independent mathematical and economic review.',
    ...entries.map(({label, value}) => '## ' + label + '\n\n' + value)].join('\n\n');
  const draft = issueDraft(repo, {kind: 'conjecture', title: fields.title, body});
  const url = new URL(draft.url);
  const title = url.searchParams.get('title');
  url.search = '';
  url.searchParams.set('template', template);
  url.searchParams.set('title', title);
  for (const {id, value} of entries) url.searchParams.set(id, value);
  return url.href.length <= ISSUE_URL_LIMIT
    ? {...draft, url: url.href, truncated: false, usesTemplate: true}
    : {...draft, usesTemplate: false};
}

export function prepareLeanAttachment(file) {
  if (!/\.lean$/i.test(file.name) || file.size === 0 || file.size > 25_000_000) {
    throw new Error('Choose a nonempty .lean source file up to 25 MB.');
  }
  return {name: file.name + '.txt', blob: new Blob([file], {type: 'text/plain'})};
}

export function renderConjectureSubmission(main, ctx) {
  const browse = new URL('https://github.com/' + ctx.repo + '/issues');
  browse.searchParams.set('q', 'is:issue in:title "[EL:conjecture]"');
  const params = ctx.params || {};
  const originalSource = safeEvidenceURL(params.math_source) || '';
  main.innerHTML = `
    <article class="space-overview conjecture-overview">
      ${conjectureNavigation('conjecture-submissions')}
      <header class="space-heading">
        <h1>${e(CONJECTURE_TITLE)}</h1>
        <p>Submit a proof and explain exactly how its conclusion answers an economic question.</p>
      </header>
      <div class="conjecture-actions">
        <h2>Submit a proof</h2>
        <a class="text-link" href="${e(browse.href)}" target="_blank" rel="noopener noreferrer">Read submissions</a>
      </div>
      <form class="conjecture-form">
        <label>Submission title
          <input class="field" name="title" maxlength="140" required value="${e(params.title || '')}">
        </label>
        ${originalSource ? `<p class="conjecture-origin"><a class="text-link" href="${e(originalSource)}" target="_blank" rel="noopener noreferrer">View original problem</a></p>` : ''}
        <label>Mathematical conjecture
          <textarea class="field" name="conjecture" rows="3" maxlength="5000" required placeholder="State the conjecture, including its hypotheses and quantifiers."></textarea>
        </label>
        <label>Proof or proof reference
          <textarea class="field" name="proof" rows="3" maxlength="12000" required placeholder="Give an argument, link to the full proof, or describe the proof document you will attach."></textarea>
        </label>
        <label>Economic application
          <textarea class="field" name="economic_application" rows="3" maxlength="5000" required placeholder="Identify the economic problem, assumptions, and exact consequence of the proof.">${e(params.economic_application || '')}</textarea>
        </label>
        <details class="conjecture-artifacts">
          <summary>GitHub and Lean materials</summary>
          <div class="conjecture-artifact-fields">
            <label>Original conjecture source
              <input class="field" name="math_source" inputmode="url" maxlength="1500" value="${e(originalSource)}" placeholder="https://lefttosolve.com/p/…">
            </label>
            <label>GitHub repository or Pages URL
              <input class="field" name="github_url" inputmode="url" maxlength="1500" placeholder="https://github.com/owner/repository">
            </label>
            <label>Lean proof URL
              <input class="field" name="lean_url" inputmode="url" maxlength="12000" placeholder="Lean Playground or a link to a .lean file">
            </label>
            <label>Prepare a Lean file for upload
              <input class="field" name="lean_file" type="file" accept=".lean" aria-describedby="lean-file-help">
            </label>
            <p class="muted" id="lean-file-help">Choose a .lean file to prepare a text attachment that GitHub can accept.</p>
          </div>
        </details>
        <p class="muted">Sign in to GitHub to submit publicly and upload proof documents, a GitHub project ZIP, or Lean files.</p>
        <button class="button button-primary" type="submit">Prepare submission</button>
      </form>
      <section class="conjecture-draft" id="conjecture-draft" tabindex="-1" hidden></section>
    </article>`;

  const form = main.querySelector('.conjecture-form');
  const result = main.querySelector('#conjecture-draft');
  form.addEventListener('input', event => {
    event.target.setCustomValidity('');
    result.hidden = true;
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(form));
    const invalid = (name, message) => {
      const field = form.elements.namedItem(name);
      const section = field.closest('details');
      if (section) section.open = true;
      field.setCustomValidity(message);
      field.reportValidity();
    };
    const empty = ['title', 'conjecture', 'proof', 'economic_application'].find(id => !fields[id]?.trim());
    if (empty) return invalid(empty, 'Please fill in this field.');
    for (const id of ['math_source', 'github_url', 'lean_url']) {
      if (!fields[id].trim()) continue;
      const url = safeEvidenceURL(fields[id].trim());
      if (!url) return invalid(id, 'Enter a valid HTTP or HTTPS link without credentials.');
      fields[id] = url;
    }
    let leanAttachment;
    if (fields.lean_file?.name) {
      try { leanAttachment = prepareLeanAttachment(fields.lean_file); }
      catch (error) { return invalid('lean_file', error.message); }
    }
    const draft = conjectureDraft(ctx.repo, fields);
    result.innerHTML = `
      <h2>Review your submission</h2>
      <p>${draft.truncated ? 'Copy the full draft or download it and attach it to the GitHub issue.' :
        draft.usesTemplate ? 'Your entries are ready in the GitHub form. Add files in the corresponding upload fields.' :
        'Your draft is ready in the GitHub issue. Attach files in its editor.'}</p>
      ${leanAttachment ? '<p>Download the prepared Lean text file and attach it on GitHub.</p>' : ''}
      <div class="button-row">
        <a class="button button-primary" href="${e(draft.url)}" target="_blank" rel="noopener noreferrer">Review and upload on GitHub</a>
        <button class="button" type="button" data-copy>Copy draft</button>
        <button class="button" type="button" data-download>Download Markdown</button>
        ${leanAttachment ? '<button class="button" type="button" data-lean>Download Lean attachment</button>' : ''}
      </div>
      <details>
        <summary>Preview text</summary>
        <pre>${e(draft.fullBody)}</pre>
      </details>`;
    result.hidden = false;
    result.focus();
    result.querySelector('[data-download]').onclick = () =>
      ctx.download('conjecture-submission.md', draft.fullBody, 'text/markdown');
    if (leanAttachment) result.querySelector('[data-lean]').onclick = () =>
      ctx.download(leanAttachment.name, leanAttachment.blob);
    result.querySelector('[data-copy]').onclick = async () => {
      try {
        await navigator.clipboard.writeText(draft.fullBody);
        ctx.notify('Draft copied.');
      } catch {
        result.querySelector('details').open = true;
        ctx.notify('Select and copy the text from the preview.');
      }
    };
  });
}
