import {loadPage, paths, threadRecord, utc} from './community.mjs';

// Contributor content is text. All external links are built from validated GitHub IDs.
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function link(label, url) {
  const a = element('a', label);
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

function time(value) {
  const node = element('time', utc(value));
  node.dateTime = value;
  return node;
}

function byline(record) {
  const line = element('div', '', 'byline');
  line.append(record.login ? link('@' + record.login, 'https://github.com/' + record.login)
    : element('span', 'Account unavailable'), time(record.created));
  if (record.updated !== record.created) {
    const activity = element('span', record.number ? 'Last activity ' : 'Updated ');
    activity.append(time(record.updated));
    line.append(activity);
  }
  return line;
}

function discussion(post, parent, refreshAfterVisit) {
  const notes = element('div', '', 'replies');
  const status = element('div', '', 'feed-info');
  status.setAttribute('role', 'status');
  const more = element('button', 'Load more replies');
  more.type = 'button';
  const reply = link('Add a contribution on GitHub ↗', post.url);
  reply.addEventListener('click', refreshAfterVisit);
  const download = element('button', 'Download record');
  download.type = 'button';
  const controls = element('div', '', 'thread-actions');
  controls.append(reply, download);
  parent.append(notes, status, more, controls);
  const replies = new Map();
  let page = 1;
  more.hidden = true;
  download.hidden = post.replies > 0;

  async function read() {
    more.disabled = true;
    status.textContent = 'Reading replies from GitHub…';
    try {
      const result = await loadPage({number: post.number, page});
      for (const item of result.items) {
        if (replies.has(item.id)) continue;
        replies.set(item.id, item);
        const note = element('article');
        note.append(byline(item), element('div', item.text, 'post-text'), link('Original reply ↗', item.url));
        notes.append(note);
      }
      page++;
      status.textContent = '';
      more.textContent = 'Load more replies';
      more.hidden = !result.more;
      download.hidden = result.more;
    } catch {
      status.textContent = 'Replies could not be loaded. The original thread is available on GitHub.';
      more.hidden = false;
      more.textContent = 'Retry replies';
    } finally {
      more.disabled = false;
    }
  }
  more.addEventListener('click', read);
  download.addEventListener('click', async () => {
    download.disabled = true;
    try {
      const record = await threadRecord(post, replies.values());
      const file = new Blob([JSON.stringify(record, null, 2) + '\n'], {type: 'application/json'});
      const a = element('a');
      a.href = URL.createObjectURL(file);
      a.download = 'finance-issue-' + post.number + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      status.textContent = 'Find the fingerprints for this thread in Version records → records/' + post.number + '/';
    } catch {
      status.textContent = 'Could not save this discussion. Open the original on GitHub to keep a copy.';
    } finally {
      download.disabled = false;
    }
  });
  if (post.replies) read();
}

export function renderPost(post, returningFromGitHub) {
  const card = element('article', '', 'post');
  const top = element('div', '', 'post-top');
  top.append(element('span', post.kind + (post.closed ? ' · Closed' : '')), link('#' + post.number + ' ↗', post.url));
  const title = element('h3');
  title.append(link(post.title, post.url));
  const details = element('details');
  const count = post.replies === 1 ? '1 reply' : post.replies + ' replies';
  details.append(element('summary', 'Read contribution · ' + count));
  const body = element('div', '', 'post-text');
  for (const section of post.text.split(/(?:^|\n)(?=## )/)) {
    const heading = section.match(/^## ([^\n]{1,100})(?:\n|$)/);
    if (heading) body.append(element('h4', heading[1]));
    body.append(document.createTextNode(section.slice(heading?.[0].length || 0).trim()));
  }
  details.append(body);
  details.addEventListener('toggle', () => {
    if (details.open && !details.dataset.loaded) {
      details.dataset.loaded = 'true';
      discussion(post, details, returningFromGitHub);
    }
  });
  card.append(top, title, byline(post), details);
  return card;
}

export function startFeed(pageId) {
  const community = document.querySelector('#community');
  const list = community.querySelector('.posts');
  const status = community.querySelector('.feed-info');
  const controls = community.querySelector('.feed-controls');
  const refresh = controls.querySelector('.refresh');
  const earlier = community.querySelector('.earlier');
  const filters = [...controls.querySelectorAll('[data-kind]')];
  const pages = new Map();
  let kind = paths[pageId].kind;
  let busy = false, lastCheck = 0, more = false, pending = false, error = false;
  const returningFromGitHub = () => { pending = true; };
  controls.hidden = false;

  function render() {
    const all = new Map();
    for (const page of pages.values()) {
      for (const record of page) {
        if (!all.has(record.number)) all.set(record.number, record);
      }
    }
    const posts = [...all.values()].filter(p => kind === 'all' || p.kind === kind);
    // Leave open discussions and focus alone on background checks with no changes.
    const previous = new Map([...list.children].map(card => [card.record.number, card]));
    const cards = posts.map(post => {
      const old = previous.get(post.number);
      if (old && JSON.stringify(old.record) === JSON.stringify(post)) return old;
      const card = renderPost(post, returningFromGitHub);
      card.record = post;
      if (old?.querySelector('details').open) card.querySelector('details').open = true;
      return card;
    });
    if (cards.length !== list.children.length || cards.some((c,i) => list.children[i] !== c)) {
      list.replaceChildren(...cards);
    }
    earlier.hidden = !more;
    if (error) {
      status.textContent = 'GitHub could not refresh this list. Open GitHub Issues for the latest posts.';
    } else if (pages.size) {
      const name = kind === 'all' ? 'contributions' : paths[pageId].name.toLowerCase();
      status.textContent = posts.length ? 'Latest activity first · Times in UTC' :
        more ? 'No matching posts on these pages. Load earlier activity to look further.' :
        'No ' + name + ' yet. Share the first one using the form above.';
    }
  }

  async function check(older = false) {
    if (busy) return;
    busy = refresh.disabled = earlier.disabled = true;
    lastCheck = Date.now();
    if (!pages.size) status.textContent = 'Checking GitHub for public posts…';
    const page = older ? pages.size + 1 : 1;
    try {
      const result = await loadPage({page});
      if (page === 1 && !result.more) pages.clear();
      pages.set(page, result.items);
      if (page === pages.size) more = result.more;
      error = false;
    } catch {
      error = true;
    } finally {
      busy = refresh.disabled = earlier.disabled = false;
      render();
    }
  }

  for (const button of filters) {
    button.addEventListener('click', () => {
      kind = button.dataset.kind;
      for (const b of filters) b.setAttribute('aria-pressed', String(b === button));
      render();
    });
  }
  refresh.addEventListener('click', () => check());
  earlier.addEventListener('click', () => check(true));
  function resume() {
    if (document.hidden || busy) return;
    if (pending || Date.now() - lastCheck >= 120000) {
      pending = false;
      check();
    }
  }
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('focus', resume);
  window.addEventListener('pageshow', resume);
  window.setInterval(resume, 30000);
  check();
  return {returningFromGitHub};
}
