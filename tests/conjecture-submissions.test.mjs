import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {conjectureDraft, prepareLeanAttachment} from '../src/conjecture-submissions.mjs';
import {leftToSolveSearchURL, readLeftToSolveResults} from '../src/conjecture-catalog.mjs';
import {ISSUE_URL_LIMIT} from '../src/exchange-core.mjs';

const repo = 'owner/repository';
const submission = {
  title: 'Orthogonal policy designs',
  conjecture: 'A conjecture with assumptions and ∀ n',
  proof: 'The argument is at https://example.org/proof?id=2&v=1.',
  economic_application: 'A two-level experiment for main effects',
  math_source: 'https://lefttosolve.com/p/Hadamard.HadamardConjecture',
  github_url: 'https://owner.github.io/project/',
  lean_url: 'https://github.com/owner/project/blob/main/Result.lean'
};

test('the submission prefills the open GitHub form with matching public upload fields', () => {
  const draft = conjectureDraft(repo, submission);
  const url = new URL(draft.url);
  assert.equal(url.origin, 'https://github.com');
  assert.equal(url.pathname, '/owner/repository/issues/new');
  assert.equal(url.searchParams.get('title'), '[EL:conjecture] ' + submission.title);
  assert.equal(url.searchParams.get('template'), 'math-conjecture-solution.yml');
  assert.equal(draft.usesTemplate, true);
  assert.equal(draft.truncated, false);
  const schema = readFileSync(new URL('../.github/ISSUE_TEMPLATE/math-conjecture-solution.yml', import.meta.url), 'utf8');
  for (const [key, value] of Object.entries(submission)) {
    if (key === 'title') continue;
    assert.equal(url.searchParams.get(key), value);
    assert.match(schema, new RegExp('id: ' + key + '\\b'));
  }
  assert.match(schema, /type: upload\s+id: proof_files/);
  assert.match(schema, /type: upload\s+id: github_upload/);
  assert.match(schema, /type: upload\s+id: lean_upload/);
});

test('long proofs keep their full text when the link falls back to a plain issue', () => {
  const proof = 'A detailed step. ∀ n, n + 0 = n.\n'.repeat(300);
  const draft = conjectureDraft(repo, {...submission, proof});
  assert.equal(draft.usesTemplate, false);
  assert.equal(draft.truncated, true);
  assert.ok(draft.url.length <= ISSUE_URL_LIMIT);
  assert.ok(draft.fullBody.includes(proof.trim()));
  assert.ok(draft.fullBody.includes(submission.lean_url));
});

test('Lean attachment packaging preserves the exact bytes with a supported extension', async () => {
  const source = new File(['theorem identity (n : ℕ) : n = n := rfl\r\n'], 'Proof.lean');
  const attachment = prepareLeanAttachment(source);
  assert.equal(attachment.name, 'Proof.lean.txt');
  assert.equal(attachment.blob.type, 'text/plain');
  assert.deepEqual(await attachment.blob.arrayBuffer(), await source.arrayBuffer());
  assert.throws(() => prepareLeanAttachment(new File(['text'], 'Proof.pdf')), /\.lean/);
  assert.throws(() => prepareLeanAttachment(new File([], 'Proof.lean')), /nonempty/);
});

test('Left to Solve search uses bounded query fields and retains upstream status distinctions', () => {
  const url = leftToSolveSearchURL(' Hadamard & proof #2 ', 12);
  assert.equal(url.origin, 'https://lefttosolve.com');
  assert.equal(url.pathname, '/api/problems');
  assert.equal(url.searchParams.get('q'), 'Hadamard & proof #2');
  assert.equal(url.searchParams.get('limit'), '12');
  assert.equal(url.searchParams.get('offset'), '12');
  const result = readLeftToSolveResults({
    total: 3,
    items: [
      {id:'Open.problem', title:'Open conjecture', kind:'open', fields:['Algebra'], excerpt:'Source text'},
      {id:'Known.result', title:'Formalized result', kind:'known', solved:true},
      {id:'../../redirect', title:'Invalid record'}
    ]
  });
  assert.equal(result.total, 3);
  assert.deepEqual(result.items, [
    {id:'Open.problem', title:'Open conjecture', topic:'Algebra', status:'Open problem'},
    {id:'Known.result', title:'Formalized result', topic:'', status:'Known result · Proof record at source'}
  ]);
  assert.throws(() => readLeftToSolveResults({total:3}), /unexpected/);
});
