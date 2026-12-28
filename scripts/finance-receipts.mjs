import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {setTimeout as wait} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import {category, repository, issues} from '../src/modern-financial-mathematics/community.mjs';

const branch = 'finance-receipts';
const numeric = value => Number.isSafeInteger(value) && value > 0;
const account = user => user ? {id: user.id, login: user.login} : null;
const sha256 = s => createHash('sha256').update(s ?? '', 'utf8').digest('hex');

// Never run, quote in a shell, or permanently mirror a contributor's text.
export function receipt(event, payload, run) {
  const {issue, comment, action, sender, changes} = payload;
  if (payload.repository?.full_name !== repository || !numeric(issue?.number) || issue.pull_request) return;
  if (event !== 'issues' && event !== 'issue_comment') return;
  const reply = event === 'issue_comment';
  const type = category(issue) || (!reply && category({
    title: changes?.title?.from, body: changes?.body?.from
  }));
  if (!type || !/^\d+$/.test(run)) return;
  if (reply && (!numeric(comment?.id) || !['created','edited','deleted'].includes(action))) return;
  if (!reply && !['opened','edited','closed','reopened','deleted'].includes(action)) return;
  const item = reply ? comment : issue;
  return {
    run, kind:type, issue:issue.number, comment:reply ? item.id : null, event, action,
    source:issues + '/' + issue.number + (reply ? '#issuecomment-' + item.id : ''),
    author:account(item.user), actor:account(sender),
    created_at:item.created_at, updated_at:item.updated_at,
    body_sha256:sha256(item.body), title_sha256:reply ? null : sha256(item.title),
    previous_body_sha256:action === 'edited' && typeof changes?.body?.from === 'string' ? sha256(changes.body.from) : null,
    previous_title_sha256:!reply && action === 'edited' && typeof changes?.title?.from === 'string' ? sha256(changes.title.from) : null
  };
}

export async function writeReceipt(record, request) {
  const ref = 'git/ref/heads/' + branch;
  const head = await request(ref);
  if (head.status === 404) {
    const content = await readFile(new URL('../docs/finance-contributions.md',import.meta.url),'utf8');
    const tree = await request('git/trees',{tree:[{path:'README.md',mode:'100644',type:'blob',content}]});
    const commit = await request('git/commits',{message:'Start the public finance contribution index',tree:tree.sha,parents:[]});
    const made = await request('git/refs',{ref:'refs/heads/'+branch,sha:commit.sha});
    if (!made.object && !(await request(ref)).object) throw new Error('Cannot initialize receipt branch');
  } else if (!head.object) throw new Error('Cannot read receipt branch');
  if (!record) return;

  // Distinct filenames per event, including edits. No force pushes or replacements.
  const path = 'contents/records/' + record.issue + '/' + record.run + '.json';
  const content = Buffer.from(JSON.stringify(record,null,2)+'\n').toString('base64');
  for (let attempt=0; attempt<5; attempt++) {
    const result = await request(path, {
      message:'Record finance ' + (record.comment ? 'reply' : 'post') + ' #' + record.issue + ' · ' + record.action,
      branch, content
    }, 'PUT');
    if (result.commit) return;
    if (![409,422].includes(result.status)) break;
    const existing = await request(path+'?ref='+branch);
    if (existing.content?.replace(/\s/g,'') === content) return;
    if (existing.content) throw new Error('A different receipt already exists');
    await wait((attempt+1) * 1200);
  }
  throw new Error('Unable to append receipt');
}

async function main() {
  const {GITHUB_TOKEN, GITHUB_EVENT_NAME, GITHUB_EVENT_PATH, GITHUB_REPOSITORY, GITHUB_RUN_ID} = process.env;
  if (GITHUB_REPOSITORY !== repository || !GITHUB_TOKEN) throw new Error('Unexpected repository or token missing');
  const event = JSON.parse(await readFile(GITHUB_EVENT_PATH,'utf8'));
  const record = receipt(GITHUB_EVENT_NAME, event, GITHUB_RUN_ID);
  if (!record && GITHUB_EVENT_NAME !== 'push') return;
  await writeReceipt(record, async (path, body, method = body ? 'POST' : 'GET') => {
    const response = await fetch('https://api.github.com/repos/' + repository + '/' + path, {
      method, redirect:'error', signal:AbortSignal.timeout(20000),
      headers:{Authorization:'Bearer ' + GITHUB_TOKEN, Accept:'application/vnd.github+json','Content-Type':'application/json'},
      body:JSON.stringify(body)
    });
    if (!response.ok) {
      if ([404,409,422].includes(response.status)) return {status:response.status};
      throw new Error('GitHub returned HTTP ' + response.status);
    }
    return response.json();
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
