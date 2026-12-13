import {escapeHTML as e} from './core.mjs';
import {workspaceHref} from './route-core.mjs';
import {issueDraft} from './exchange-core.mjs';
import {leftToSolveSearchURL, readLeftToSolveResults, problemURL} from './conjecture-catalog.mjs';

const origin = 'https://lefttosolve.com/#problems';
const batch = 6;
const choices = ['Related', 'Unrelated', 'Unsure'];
const session = new Map();
const external = 'target="_blank" rel="noopener noreferrer"';
const keyOf = (m,w) => 'ELMAP-' + m.id.toUpperCase() + '-' + w.id.toUpperCase();
const nodeHref = (m,w) => workspaceHref('big-questions',{map:m.id,node:w.id});

export function cleanNote(input) {
  const text = (key,n) => typeof input?.[key] === 'string' ? input[key].slice(0,n) : '';
  const selected = input?.record;
  // Validate stored selections just as we validate a fresh catalog response.
  const record = selected && readLeftToSolveResults({items:[selected],total:1}).items[0];
  return {
    idea:text('idea',8000), source:text('source',1500), conjecture:text('conjecture',500),
    relation:choices.includes(input?.relation) ? input.relation : '',
    record:record ? {id:record.id,title:record.title} : null
  };
}

const filled = note => !!(note.idea.trim() || note.source.trim() || note.conjecture.trim() || note.relation || note.record);

function loadNote(key) {
  if (session.has(key)) return session.get(key);
  try { return cleanNote(JSON.parse(sessionStorage.getItem(key))); }
  catch { return cleanNote(null); }
}

export const hasNote = (m,w) => filled(loadNote(keyOf(m,w)));

function saveNote(key,note) {
  session.set(key,note);
  try {
    if (filled(note)) sessionStorage.setItem(key,JSON.stringify(note));
    else sessionStorage.removeItem(key);
    return filled(note) ? 'Draft saved in this tab.' : 'Drafts stay in this tab.';
  } catch {
    return 'Storage unavailable. Download your note before leaving.';
  }
}

export function noteDraft(ctx,m,w,input) {
  const note = cleanNote(input);
  if (!filled(note)) throw new Error('Enter a note, reference or assessment first.');
  const link = new URL(nodeHref(m,w),ctx.pagesUrl).href;
  const body = [
    `[Question map · ${m.name}](${link}) — ${w.label} (${w.year})`,
    `${w.authors} · [${w.title}](<${w.url}>)`,
    note.idea.trim() && '## Contribution\n\n'+note.idea.trim(),
    note.source.trim() && '## Additional literature or evidence\n\n'+note.source.trim(),
    note.conjecture.trim() && '## Mathematical statement or reference\n\n'+note.conjecture.trim(),
    note.record && `## Left to Solve\n\n${note.record.title}\n\n${problemURL(note.record.id)}`,
    note.relation && '## Contributor’s assessment\n\n'+note.relation,
    '_Reader submission for discussion. This map does not certify a mathematical connection._'
  ].filter(Boolean).join('\n\n');
  const headline = (note.idea.trim() || note.conjecture.trim() || note.record?.title || note.source.trim() || note.relation)
    .split(/\r?\n/)[0].slice(0,85);
  return issueDraft(ctx.repo, {kind:'idea',title:`${keyOf(m,w)} · ${w.label} — ${headline}`,body});
}

export function discussionLinks(repo,m,w) {
  const query = `is:issue in:title "${keyOf(m,w)}"`;
  const browse = new URL(`https://github.com/${repo}/issues`);
  browse.searchParams.set('q',query);
  const api = new URL('https://api.github.com/search/issues');
  api.searchParams.set('q',`repo:${repo} ${query}`);
  api.searchParams.set('per_page','8');
  return {browse:browse.href,api:api.href};
}

// Small result sets fit the notebook. One retry covers a slow or overloaded catalog.
export async function catalogPage(query,start,signal,retry,request = fetch) {
  const url = leftToSolveSearchURL(query,start);
  url.searchParams.set('limit',String(batch));
  for (let attempt = 0; attempt < 2; attempt++) {
    signal.throwIfAborted();
    let response;
    try {
      response = await request(url,{credentials:'omit',referrerPolicy:'no-referrer',
        signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])});
    } catch (err) {
      if (attempt || signal.aborted || err.name !== 'TimeoutError') throw err;
    }
    if (response?.ok) return readLeftToSolveResults(await response.json());
    if (attempt || (response && ![502,503,504].includes(response.status))) {
      throw new Error('Catalog unavailable');
    }
    signal.throwIfAborted();
    retry();
    await new Promise(resolve => setTimeout(resolve,600));
  }
}

function setupSearch(dialog,attach) {
  const form = dialog.querySelector('.bq-search');
  const input = form.elements.query;
  const status = dialog.querySelector('.bq-search-status');
  const results = dialog.querySelector('.bq-results');
  let request;
  const reset = () => {
    request?.abort();
    status.textContent = '';
    results.replaceChildren();
  };
  input.oninput = () => { input.setCustomValidity(''); reset(); };
  dialog.addEventListener('close',reset,{once:true});

  async function search(query,start) {
    reset();
    const active = new AbortController();
    request = active;
    status.textContent = 'Searching Left to Solve…';
    try {
      const {items,total} = await catalogPage(query,start,active.signal,() => {
        status.textContent = 'Searching Left to Solve again. You can keep writing below.';
      });
      if (active.signal.aborted || !dialog.open) return;
      status.textContent = items.length ? `${start+1}–${start+items.length} of ${total.toLocaleString('en')} results`
        : 'No matches. You can enter a statement or a source below.';
      results.innerHTML = items.map((item,i) => `<div class="bq-hit">
        <div><a href="${e(problemURL(item.id))}" ${external}>${e(item.title)} ↗</a>
          <small>${e(item.status.endsWith('Proof record at source') ? 'Proof record at source' : item.status)}</small>
        </div><button class="button" type="button" data-attach="${i}" aria-label="Attach ${e(item.title)}">Attach</button>
      </div>`).join('') + `<div class="bq-paging">
        ${start ? '<button type="button" data-offset="'+(start-batch)+'">Previous</button>' : ''}
        ${start+batch<total ? '<button type="button" data-offset="'+(start+batch)+'">Next</button>' : ''}
        <button type="button" data-hide>Hide results</button></div>`;
      results.scrollTop = 0;
      results.onclick = event => {
        const b = event.target.closest('button');
        if (!b) return;
        if (b.hasAttribute('data-offset')) return search(query,Number(b.dataset.offset));
        if (b.hasAttribute('data-attach')) {
          attach(items[Number(b.dataset.attach)]);
          reset();
          dialog.querySelector('[data-detach]').focus();
        } else { reset(); input.focus(); }
      };
    } catch {
      if (!active.signal.aborted && dialog.open) status.textContent =
        'Live search is unavailable. Open Left to Solve directly or enter a reference below.';
    }
  }
  form.onsubmit = event => {
    event.preventDefault();
    const term = input.value.trim();
    if (term) search(term,0);
    else {input.setCustomValidity('Enter your own search terms.'); input.reportValidity();}
  };
}

function setupDiscussion(dialog,ctx,m,w) {
  const section = dialog.querySelector('.bq-discussion');
  const area = section.querySelector('[role="status"]');
  const key = keyOf(m,w);
  const {api} = discussionLinks(ctx.repo,m,w);
  section.ontoggle = async () => {
    if (!section.open || area.childElementCount) return;
    area.textContent = 'Checking public GitHub issues…';
    try {
      const response = await fetch(api,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
      if (!response.ok) throw new Error();
      const payload = await response.json();
      const items = payload.items.filter(item => Number.isSafeInteger(item?.number) && item.number > 0 &&
        typeof item.title === 'string' && item.title.includes(key) && !item.pull_request);
      if (!dialog.open) return;
      // Generate links against this repository. Never render issue HTML supplied by others.
      area.innerHTML = items.length ? items.map(item =>
        `<a href="https://github.com/${e(ctx.repo)}/issues/${item.number}" ${external}>#${item.number} · ${e(item.title.split(key).pop().replace(/^ · /,'').slice(0,180))} ↗</a>`
      ).join('') : 'No public notes found for this node yet.';
    } catch {
      area.textContent = 'Could not load public notes. You can still read them on GitHub.';
    }
  };
}

function content(m,w,browse) {
  return `<header class="bq-notebook-top">
      <div><span class="bq-kicker">${e(m.field)} &nbsp; / &nbsp; ${w.year}</span>
        <h2 id="bq-node-heading">${e(w.label)}</h2></div>
      <button type="button" class="bq-close" aria-label="Close notebook" autofocus>×</button>
    </header>
    <div class="bq-body">
      <p class="bq-finding">${e(w.finding)}</p>
      <div class="bq-bibliography">
        <a href="${e(w.url)}" ${external}>${e(w.title)} ↗</a>
        <small>${e(w.authors)} · ${e(w.venue)}</small>
        ${w.companion ? `<a href="${e(w.companion.url)}" ${external}>${e(w.companion.title)} ↗</a>` : ''}
      </div>
      <div class="bq-section-head">
        <h3><label for="bq-query">Search Left to Solve</label></h3>
        <a href="${origin}" ${external}>Open catalog ↗</a>
      </div>
      <form class="bq-search" role="search" aria-label="Left to Solve" autocomplete="off">
        <input class="field" type="search" name="query" id="bq-query" maxlength="120" required>
        <button class="button button-primary" type="submit">Search</button>
      </form>
      <div class="bq-search-status" role="status"></div>
      <div class="bq-results"></div>
      <div class="bq-section-head"><h3>Your contribution</h3>
        <button type="button" data-link>Copy node link</button>
      </div>
      <div class="bq-attached" hidden></div>
      <form class="bq-form" autocomplete="off">
        <label>Your note<textarea class="field" name="idea" rows="3" maxlength="8000"></textarea></label>
        <label>Additional paper or evidence <span>· optional</span>
          <input class="field" name="source" maxlength="1500" placeholder="Citation or link"></label>
        <div class="bq-math-row">
          <label>Mathematical statement <span>· optional</span>
            <input class="field" name="conjecture" maxlength="500" placeholder="Name, statement or link"></label>
          <label>Related to this node?
            <select name="relation" class="field"><option value="">No assessment</option>
              ${choices.map(c=>`<option>${c}</option>`).join('')}</select></label>
        </div>
        <small>Any proof status is welcome. You can contribute a paper or an idea on its own.</small>
        <div class="bq-actions">
          <button class="button button-primary" type="submit">Review note</button>
          <button type="button" data-clear>Clear draft</button>
          <small data-save></small>
        </div>
      </form>
      <div role="status" class="bq-message"></div>
      <section class="bq-review" hidden tabindex="-1"></section>
      <details class="bq-discussion">
        <summary>Public notes on this node</summary>
        <div role="status"></div>
        <a href="${e(browse)}" ${external}>Read or reply on GitHub ↗</a>
      </details>
    </div>`;
}

export function openNotebook(main,ctx,m,w,mark) {
  const key = keyOf(m,w);
  const dialog = document.createElement('dialog');
  dialog.className = 'bq-notebook';
  dialog.setAttribute('aria-labelledby','bq-node-heading');
  dialog.innerHTML = content(m,w,discussionLinks(ctx.repo,m,w).browse);
  main.querySelector('.bq').append(dialog);
  const $ = selector => dialog.querySelector(selector);
  const form = $('.bq-form'), review = $('.bq-review'), status = $('.bq-message');
  const attached = $('.bq-attached');
  let note = loadNote(key);
  const sync = () => {
    review.hidden = true;
    status.textContent = '';
    note = cleanNote({...Object.fromEntries(new FormData(form)),record:note.record});
    $('[data-save]').textContent = saveNote(key,note);
    $('[data-clear]').disabled = !filled(note);
    mark();
  };
  const attach = record => {
    note.record = record;
    attached.hidden = !record;
    attached.innerHTML = record ? `<a href="${e(problemURL(record.id))}" ${external}>${e(record.title)} ↗</a>
      <button type="button" data-detach>Remove</button>` : '';
    if (record) $('[data-detach]').onclick = () => { attach(null); form.elements.idea.focus(); };
    sync();
  };
  for (const name of ['idea','source','conjecture','relation']) form.elements[name].value = note[name];
  attach(note.record);
  setupSearch(dialog,attach);
  setupDiscussion(dialog,ctx,m,w);

  form.oninput = sync;
  $('[data-clear]').onclick = () => {
    if (!window.confirm('Clear the draft for this node in this tab?')) return;
    form.reset();
    attach(null);
    form.elements.idea.focus();
  };
  $('[data-link]').onclick = async event => {
    const button = event.currentTarget;
    const link = new URL(nodeHref(m,w),ctx.pagesUrl).href;
    try {
      await navigator.clipboard.writeText(link);
      button.textContent = 'Link copied';
      setTimeout(() => {button.textContent = 'Copy node link';},2200);
    } catch {
      window.prompt('Copy the link to this node',link);
    }
  };
  form.onsubmit = event => {
    event.preventDefault();
    sync();
    if (!filled(note)) {
      status.textContent = 'Enter a note, reference or assessment first.';
      form.elements.idea.focus();
      return;
    }
    const draft = noteDraft(ctx,m,w,note);
    review.innerHTML = `<h3>Review your note</h3>
      <pre>${e(draft.fullBody)}</pre>
      <p>${draft.truncated ? 'This note is too long for a link. Paste the full text or attach the download on GitHub. ' : ''}Opening GitHub sends the draft there. It becomes public only when you submit the issue. Credit sources and disclose any AI assistance.</p>
      <div class="bq-actions">
        <a class="button button-primary" href="${e(draft.url)}" ${external}>Continue to GitHub ↗</a>
        <button class="button" type="button" data-download>Download Markdown</button>
      </div>`;
    review.hidden = false;
    $('[data-download]').onclick = () => ctx.download(key+'.md',draft.fullBody,'text/markdown');
    review.focus();
  };
  const base = {map:m.id,view:ctx.params?.view === 'timeline' ? 'timeline' : ''};
  const current = workspaceHref('big-questions',{...base,node:w.id});
  history.replaceState(history.state,'',current);
  dialog.onclose = () => {
    if (main.isConnected && location.hash === current) {
      history.replaceState(history.state,'',workspaceHref('big-questions',base));
    }
    dialog.remove();
  };
  $('.bq-close').onclick = () => dialog.close();
  dialog.onclick = event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  };
  dialog.showModal();
}
