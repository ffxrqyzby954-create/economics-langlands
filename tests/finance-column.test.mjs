import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {issues, makePost, paths, publicPost, publicReply} from '../src/modern-financial-mathematics/community.mjs';
import {columnDraft, collection, creditFrom, editorialIssue, questionId, roles} from '../src/modern-financial-mathematics/column-core.mjs';
import {receipt} from '../scripts/finance-receipts.mjs';

const file = path => readFile(new URL('../src/modern-financial-mathematics/' + path,import.meta.url),'utf8');
const ids = ['I','II'].flatMap((part,i) => Array.from({length:i?20:5},(_,j)=>part+'.'+(j+1)));
const repo = {full_name:'ffxrqyzby954-create/economics-langlands'};
const reader = {login:'researcher', id:61};
const created_at = '2026-12-28T11:28:42Z';
const issue = {number:72, user:reader, created_at, updated_at:created_at};
const example = {role:'test', names:'A & B', submission:'Independent replication • an unexpected null',sources:'Data, 2025'};

test('all four entrances reach an English column with 25 complete static entries and working fallbacks',async()=>{
  for (const page of ['index',...Object.keys(paths)]) {
    assert.match(await file(page+'.html'),/href="column\.html"/);
  }
  const page = await file('column.html');
  const entries = [...page.matchAll(/<details class="problem" id="([^"]+)">([\s\S]*?)<\/details>/g)];
  assert.deepEqual(entries.map(m=>m[1]),ids);
  for (const [,id,html] of entries) {
    assert.deepEqual([...html.matchAll(/<dt>(.*?)<\/dt>/g)].map(x=>x[1]),['Proposer','Formalizer','Proof giver','Empirical tester']);
    assert.match(html,/Zhouding Liu/);
    assert.match(html,/Earlier work[\s\S]+<a href="https:/);
    for (const key of roles.keys()) if(key!=='discussion') assert.ok(html.includes('data-credit="'+key+'"'));
    const fallback = new URL(html.match(/class="primary contribute" href="([^"]+)"/)[1].replaceAll('&amp;','&'));
    assert.equal(fallback.origin+fallback.pathname,issues+'/new');
    assert.equal(questionId(publicPost({...issue,...Object.fromEntries(fallback.searchParams)})),id);
  }
  assert.ok(page.includes('mathfinlib/blob/main/docs/research-problems/README.md#catalogue'));
  assert.ok(page.includes('mathfinlib/blob/main/docs/research-problems/audit-2026-12-25.md'));
  assert.ok(page.includes(issues + '/' + editorialIssue));
});

test('every role and question routes to the same inbox, survives title edits and yields a version receipt',()=>{
  for (const id of ids) for (const role of roles.keys()) {
    const draft = columnDraft(id,'A title?',{...example,role});
    const url = new URL(draft.href);
    const raw = {...issue,...Object.fromEntries(url.searchParams)};
    assert.equal(url.origin+url.pathname,issues+'/new');
    assert.ok(raw.body.includes('@ffxrqyzby954-create'));
    assert.ok(raw.body.includes('column.html#'+id+')'));
    for (const v of [roles.get(role),example.names,example.submission,example.sources]) assert.ok(raw.body.includes(v));
    for (const edited of [raw,{...raw, title:'Title changed'},{...raw,body:'Corrected text'}]) {
      assert.equal(questionId(publicPost(edited)),id);
      assert.equal(receipt('issues',{repository:repo,issue:edited,action:'opened'},'712').issue,72);
    }
  }
  assert.equal(questionId(publicPost({...issue,title:'[EL:finance-question] EL25-II-21 · Outside'})),undefined);
  assert.equal(questionId(publicPost({...issue,title:'[EL:finance-tool] EL25-I-2 · Unrelated'})),undefined);
  for (const [page,path] of Object.entries(paths)) {
    assert.ok(makePost(page,{[path.primary]:'work'}).markdown.includes('@ffxrqyzby954-create'));
  }
});

test('long drafts omit the URL body and retain the complete draft for pasting',()=>{
  const submission='金融'.repeat(4000)+' last line';
  const d = columnDraft('II.17','Research',{...example, submission});
  assert.ok(d.paste);
  assert.equal(new URL(d.href).searchParams.has('body'),false);
  assert.ok(d.markdown.includes(submission));
  assert.equal(questionId(publicPost({...issue,title:d.title})), 'II.17');
});

test('reviewed credit belongs to the editor, separately from submissions and requests for correction',()=>{
  const owner={id:325878942,login:'ffxrqyzby954-create'};
  const note={id:22,created_at,user:owner,body:'EL25 II.14 test | A. Researcher (2025)\n\nCitation and scope'};
  const decision=raw=>creditFrom(publicReply(raw,editorialIssue));
  assert.deepEqual(decision(note),{question:'II.14',key:'test',name:'A. Researcher (2025)',comment:22});
  assert.equal(decision({...note,user:{...owner,id:3}}),undefined);
  assert.equal(decision({...note,body:'EL25 II.14 test | A. Researcher'}),undefined);
  assert.equal(decision({...note,body:note.body.replace('test','discussion')}),undefined);
  assert.equal(decision({...note,body:note.body.replace('II.14','I.14')}),undefined);
  assert.equal(decision({...note,body:'Revised decision\n'+note.body}),undefined);
});

test('replies can be revised and credited from a later page, and API outages are explicit',async()=>{
  const base={id:10,created_at,user:reader,body:'First version'};
  const fake=async url=>{
    assert.equal(new URL(url).pathname,'/repos/'+repo.full_name+'/issues/7/comments');
    if(new URL(url).searchParams.get('page')==='1')return Response.json([base],{headers:{link:'<next>; rel="next"'}});
    return Response.json([{...base,body:'Revised version'},{...base,id:11,body:'Other response'}]);
  };
  const records=await collection(editorialIssue,fake);
  assert.deepEqual(records.map(x=>x.text),['Revised version','Other response']);
  await assert.rejects(collection(undefined, async()=>Response.json(null,{status:403})));
});
