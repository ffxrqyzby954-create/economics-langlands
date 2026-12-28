import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {category, issues, loadPage, makePost, paths, publicPost, publicReply, utc}
  from '../src/modern-financial-mathematics/community.mjs';

const first = '2026-01-03T04:05:06Z', later = '2026-01-04T04:05:06Z';
const sample = {
  number: 105, user: {login:'writer', id:41}, created_at:first, updated_at:later,
  title: '[EL:finance-question] How?', body:'An open question', comments:1
};

test('all paths prefill only GitHub title and body and survive a title edit', async () => {
  for (const [id, {kind, primary}] of Object.entries(paths)) {
    const text = '银行 & Markets?\n\nWhen A + B > C, what about 5%? #42';
    const values = {[primary]: text, credit: 'Name · role · 2025', unrelated: 'DO NOT EXPORT'};
    const post = makePost(id,values);
    const url = new URL(post.href);
    assert.equal(url.origin+url.pathname,issues+'/new');
    assert.deepEqual([...url.searchParams.keys()],['title','body']);
    assert.equal(url.searchParams.get('body'),post.markdown);
    assert.ok(post.markdown.includes(text));
    assert.ok(post.markdown.includes(values.credit));
    assert.ok(!post.markdown.includes(values.unrelated));
    assert.equal(category({title:post.title}), kind);
    assert.equal(category({title:'Renamed',body:post.markdown}),kind);
    assert.throws(()=>makePost(id,{[primary]:'  ',credit:'only a name'}));
    const template = await readFile(new URL('../.github/ISSUE_TEMPLATE/finance-'+kind+'.md',import.meta.url),'utf8');
    assert.ok(template.includes('[EL:finance-'+kind+']'));
    assert.ok(template.includes(id+'.html#community'));
    assert.ok(template.includes('finance-receipts'));
    const page=await readFile(new URL('../src/modern-financial-mathematics/'+id+'.html',import.meta.url),'utf8');
    assert.ok(page.includes('https://github.com/ffxrqyzby954-create/economics-langlands/tree/finance-receipts'));
    assert.ok(page.includes('a fingerprint of the text'));
  }
});

test('all five historical roles retain their own author and source separately from the submitter', () => {
  const stages=['asked','stated','proved','formalized','validated'];
  const values={question:'Q?',connection:'Market interpretation'};
  for (const key of stages) {
    values[key+'-by']=key+' author';
    values[key+'-source']=key+' DOI';
  }
  const draft=makePost('ask-your-question',values,'A custom title');
  assert.equal(draft.title,'[EL:finance-question] A custom title');
  for (const s of Object.values(values)) assert.ok(draft.markdown.includes(s));
  const item=publicPost({...sample,body:draft.markdown});
  assert.equal(item.login,'writer');
  assert.equal(item.userId,41);
  assert.equal(item.created,first);
  assert.equal(item.updated,later);
  assert.equal(utc(item.created),'2026-01-03 04:05:06 UTC');
});

test('long drafts keep the entire copy, including theory, data, tool and license fields', () => {
  const t=makePost('test-your-theory',{theory:'风险'.repeat(1800),results:'estimate at the end'});
  assert.ok(t.paste);
  assert.equal(new URL(t.href).searchParams.get('body'),null);
  assert.ok(t.markdown.includes('风险'.repeat(1800)));
  assert.match(t.markdown,/estimate at the end/);
  const tool={algorithm:'a method',decision:'risk limit',repository:'https://example.org/code',license:'MIT'};
  const u=makePost('develop-your-tool',tool);
  for (const value of Object.values(tool)) assert.ok(u.markdown.includes(value));
});

test('unrelated issues, PRs, hidden records and hostile links do not enter the feed', () => {
  for(const patch of [{pull_request:{}},{number:0},{title:'[EL:tool] Elsewhere'}, {created_at:'fake'},
      {labels:[{name:'spam'}]}, {labels:[{name:'EL:hide'}]}]) assert.equal(publicPost({...sample,...patch}),null);
  const item=publicPost({...sample,html_url:'javascript:alert(0)',state:'closed',user:{login:'not/a/user'}});
  assert.equal(item.url,issues+'/105');
  assert.ok(item.closed);
  assert.equal(item.login,'');
  assert.equal(publicReply({id:1,created_at:first,minimized:true},105),null);
});

test('a real-shaped discussion keeps contributor identities, timestamps and permalink targets distinct',async()=>{
  const reply = {id:201, user:{login:'reviewer',id:82},created_at:later,updated_at:later,
    body:'A counterexample',html_url:'https://example.com'};
  const fetcher=async (s,options)=>{
    const url=new URL(s);
    assert.equal(url.origin,'https://api.github.com');
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'no-referrer');
    assert.equal(options.body,undefined);
    assert.equal(url.searchParams.get('per_page'),'100');
    if (url.pathname.endsWith('/105/comments')) {
      assert.equal(url.searchParams.get('page'),'2');
      return Response.json([reply]);
    }
    assert.equal(url.searchParams.get('state'),'all');
    return Response.json([sample,{...sample,pull_request:{}}],{headers:{link:'<next>; rel="next"'}});
  };
  const posts=await loadPage({},fetcher);
  assert.equal(posts.items.length,1);
  assert.equal(posts.more,true);
  const comments=await loadPage({number:105,page:2},fetcher);
  assert.equal(comments.more,false);
  assert.equal(comments.items[0].url,issues+'/105#issuecomment-201');
  assert.equal(comments.items[0].login,'reviewer');
  assert.equal(comments.items[0].created,later);
  await assert.rejects(loadPage({number:'../another'},fetcher));
  await assert.rejects(loadPage({},async()=>new Response('',{status:403})));
});
