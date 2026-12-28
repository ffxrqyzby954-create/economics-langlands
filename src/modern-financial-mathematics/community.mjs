/** Public finance posts use the submitter's own GitHub identity. */
export const repository = 'ffxrqyzby954-create/economics-langlands';
export const issues = 'https://github.com/' + repository + '/issues';
export const versions = 'https://github.com/' + repository + '/tree/finance-receipts';
const api = 'https://api.github.com/repos/' + repository + '/issues';
export const paths = {
  'test-your-theory': {kind: 'theory', primary: 'theory', name: 'Theories'},
  'ask-your-question': {kind: 'question', primary: 'question', name: 'Questions'},
  'develop-your-tool': {kind: 'tool', primary: 'algorithm', name: 'Tools'}
};
const prefix = /^\[EL:finance-(theory|question|tool)\]\s*/i;
const marker = /^<!-- EL:finance-(theory|question|tool) -->\s*/i;
const string = s => typeof s === 'string' ? s : '';
const positive = n => Number.isSafeInteger(n) && n > 0;
const date = s => /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s) && Number.isFinite(Date.parse(s));

export function category(issue) {
  if (!issue || issue.pull_request) return null;
  const tag = string(issue.body).match(marker) || string(issue.title).match(prefix);
  return tag ? tag[1].toLowerCase() : null;
}

const sections = {
  theory: [['theory', 'Theory'], ['results', 'Empirical results']],
  question: [['question', 'Question'], ['connection', 'Evidence from the real world']],
  tool: [['algorithm', 'Algorithm and forecast'], ['decision', 'Investor decision and limitations'],
    ['repository', 'Source code'], ['license', 'Open-source license']]
};
const steps = [
  ['asked', 'Asked the question'], ['stated', 'Stated it mathematically'],
  ['proved', 'Proved the statement'], ['formalized', 'Formalized the proof'],
  ['validated', 'Validated it in real markets']
];

export function makePost(page, values, headline = '') {
  const {kind, primary} = paths[page];
  const read = key => string(values[key]).trim();
  if (!read(primary)) throw new Error('Write your ' + primary + ' before sharing.');
  const first = read(primary).split(/\r?\n/)[0];
  const subject = Array.from((headline.trim() || first).replace(/\s+/g, ' ')).slice(0, 110).join('');
  const title = '[EL:finance-' + kind + '] ' + subject;
  const body = ['<!-- EL:finance-' + kind + ' -->', 'For editorial review by @' + repository.split('/')[0]];
  for (const [key, label] of sections[kind]) {
    if (read(key)) body.push('## ' + label + '\n\n' + read(key));
  }
  if (kind === 'question') {
    const history = [];
    for (const [key, label] of steps) {
      const name = read(key + '-by'), source = read(key + '-source');
      if (name || source) history.push('- **' + label + '** — ' + [name, source].filter(Boolean).join(' · '));
    }
    if (history.length) body.push('## Reported contributions and dated sources\n\n' + history.join('\n'));
  }
  if (read('credit')) body.push('## Contributor credits and sources\n\n' + read('credit'));
  body.push('[Economics Langlands](https://economicslanglands.com/modern-financial-mathematics/' +
    page + '.html#community) · Community submission, open for discussion.');
  const markdown = body.join('\n\n');
  const url = new URL(issues + '/new');
  url.searchParams.set('title', title);
  url.searchParams.set('body', markdown);
  // Never replace a long contribution with a truncated public copy.
  const paste = url.href.length > 6500;
  if (paste) url.searchParams.delete('body');
  return {title, subject, markdown, paste, href: url.href};
}

export function utc(s) {
  return s.replace('T', ' ').replace('Z', ' UTC');
}

function attribution(item) {
  const login = string(item.user?.login);
  return {
    login: /^[a-zA-Z0-9-]+(?:\[bot\])?$/.test(login) ? login : '',
    userId: positive(item.user?.id) ? item.user.id : null,
    created: item.created_at,
    updated: date(item.updated_at) ? item.updated_at : item.created_at
  };
}

export function publicPost(issue) {
  const kind = category(issue);
  if (!kind || !positive(issue.number) || !date(issue.created_at)) return null;
  if (issue.labels?.some?.(l => ['spam', 'invalid', 'el:hide'].includes(string(l?.name).toLowerCase()))) return null;
  return {
    ...attribution(issue), number: issue.number, kind,
    title: string(issue.title).replace(prefix, '').trim() || 'Untitled ' + kind,
    text: string(issue.body).replace(marker, '').split(/\r?\n/)
      .filter(line => !/^<!-- .* -->$/.test(line) &&
        !(line.startsWith('[Economics Langlands](https://economicslanglands.com/modern-financial-mathematics/') &&
          line.trimEnd().endsWith('#community) · Community submission, open for discussion.')))
      .join('\n').trim(),
    githubTitle: string(issue.title), githubBody: string(issue.body),
    url: issues + '/' + issue.number, closed: issue.state === 'closed',
    replies: positive(issue.comments) ? issue.comments : 0
  };
}

export function publicReply(comment, number) {
  if (!positive(number) || !positive(comment?.id) || !date(comment.created_at) || comment.minimized) return null;
  return {
    ...attribution(comment), id: comment.id, text: string(comment.body),
    url: issues + '/' + number + '#issuecomment-' + comment.id
  };
}

// Preserve the exact API strings. Removing the category tag, changing newlines or
// trimming a final space would make the saved text disagree with the public receipt.
async function digest(text) {
  if (!globalThis.crypto?.subtle) return null;
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}

export async function threadRecord(post, replies) {
  const {githubTitle, githubBody, title, text, ...metadata} = post;
  return {
    versionIndex: versions, recordFolder: 'records/' + post.number + '/',
    post: {...metadata, title: githubTitle, body: githubBody,
      title_sha256: await digest(githubTitle), body_sha256: await digest(githubBody)},
    replies: await Promise.all(Array.from(replies, async ({text, ...meta}) =>
      ({...meta, body: text, body_sha256: await digest(text)})))
  };
}

export async function loadPage({number, page = 1} = {}, request = fetch) {
  if (!positive(page) || (number !== undefined && !positive(number))) throw new Error('Invalid page');
  const url = new URL(number ? api + '/' + number + '/comments' : api);
  if (!number) url.search = 'state=all&sort=updated&direction=desc';
  url.searchParams.set('per_page', '100');
  url.searchParams.set('page', page);
  const response = await request(url.href, {
    credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-cache',
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error('GitHub returned ' + response.status);
  const records = await response.json();
  if (!Array.isArray(records)) throw new Error('Unexpected GitHub response');
  const items = records.map(r => number ? publicReply(r, number) : publicPost(r)).filter(Boolean);
  // GitHub exposes Link through CORS. We compute all request destinations locally.
  const more = /rel="next"/.test(response.headers.get('link') || '');
  return {items, more};
}
