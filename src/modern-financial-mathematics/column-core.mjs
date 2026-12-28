import {loadPage, makePost} from './community.mjs';

export const editorialIssue = 7;
// Only decisions posted in the designated editorial thread by the owner count.
const owner = 325878942;
const identifier = /^(?:I\.[1-5]|II\.(?:[1-9]|1[0-9]|20))$/;
export const roles = new Map([
  ['first','Formalizer · earliest documented formulation'],
  ['elegance','Formalizer · mathematical elegance'],
  ['realism','Formalizer · fidelity to real markets'],
  ['proof','Proof giver · proof or counterexample'],
  ['test','Empirical tester · study or replication'],
  ['precedent','Proposer · earlier work or correction'],
  ['discussion','Discussion or revision']
]);

export function columnDraft(id, title, values) {
  const role = roles.get(values.role);
  if (!identifier.test(id) || !role) throw Error('Unknown question or role');
  const code = 'EL25-' + id.replace('.', '-');
  const name = values.names.trim(), text = values.submission.trim();
  const url = 'https://economicslanglands.com/modern-financial-mathematics/column.html#' + id;
  const question = [
    '<!-- ' + code + ' -->', '[' + id + ' · ' + title + '](' + url + ')',
    '## ' + role, text, '## Credit', name,
    values.sources.trim() && '## Dated sources and supporting material\n\n' + values.sources.trim()
  ].filter(Boolean).join('\n\n');
  return makePost('ask-your-question', {question}, code + ' · ' + role + ' · ' + name);
}

export function questionId(post) {
  if (post.kind !== 'question' || post.number === editorialIssue) return;
  const inBody = post.githubBody.match(/^<!-- EL25-(II?)-(\d+) -->\r?$/m);
  const inTitle = post.title.match(/^EL25-(II?)-(\d+)(?=\s|$)/);
  const match = inBody || inTitle;
  if (!match) return;
  const id = match[1] + '.' + match[2];
  return identifier.test(id) ? id : undefined;
}

// Format the first line as "EL25 II.4 test | Name (year)".
// Supporting evidence and the review rationale follow in the same public comment.
// Use GitHub's numeric IDs, never a screen name, a self-reported role or a URL in prose.
export function creditFrom(reply) {
  if (reply.userId !== owner || !Number.isSafeInteger(reply.id) || reply.id < 1) return;
  const match = reply.text.split(/\r?\n/, 1)[0].trim().match(/^EL25 (II?\.\d+) ([a-z]+) \| (.{1,200})$/u);
  if (!match || !identifier.test(match[1]) || !roles.has(match[2]) || match[2] === 'discussion') return;
  if (!match[3].trim() || !reply.text.split('\n').slice(1).join('\n').trim()) return;
  return {question:match[1], key:match[2], name:match[3].trim(), comment:reply.id};
}

export async function collection(number, request) {
  const rows = new Map();
  let page = 1;
  while (true) {
    const result = await loadPage({number,page},request);
    for (const item of result.items) rows.set(number ? item.id : item.number,item);
    if (!result.more) return [...rows.values()];
    page++;
  }
}
