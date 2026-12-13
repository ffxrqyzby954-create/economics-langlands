import test from 'node:test';
import assert from 'node:assert/strict';
import {maps, allWorks} from '../src/question-maps.mjs';
import {renderBigQuestions} from '../src/big-questions.mjs';
import {cleanNote, noteDraft, discussionLinks, catalogPage} from '../src/question-notes.mjs';
import {ISSUE_URL_LIMIT} from '../src/exchange-core.mjs';
import {parseWorkspaceHash} from '../src/route-core.mjs';
import {conjectureNavigation, renderDiscover, spaceFor} from '../src/workspace-navigation.mjs';

const ctx = {repo:'owner/repo',pagesUrl:'https://owner.github.io/repo/',params:{}};
const first = maps[0];

test('the home links and the conjecture subnavigation reach exactly five economic maps', () => {
  assert.equal(spaceFor('big-questions')?.id,'collaborate');
  const host = {};
  renderDiscover(host,{icon:()=>'',release:''});
  assert.match(host.innerHTML,/href="#big-questions"/);
  for (const view of ['math-conjectures','economic-relevance','conjecture-submissions']) {
    assert.match(conjectureNavigation(view),/href="#big-questions"/);
  }
  renderBigQuestions(host,ctx);
  assert.equal(new Set(maps.map(m=>m.id)).size,5);
  const entries = [...host.innerHTML.matchAll(/href="#big-questions\?map=([a-z-]+)"/g)];
  assert.deepEqual(entries.map(e=>e[1]),maps.map(m=>m.id));
  renderBigQuestions(host,{...ctx,params:{map:'<script>alert(1)</script>'}});
  assert.doesNotMatch(host.innerHTML,/<script>/);
});

test('each dated work has one source, an independent node link and a node-specific discussion', () => {
  const keys = new Set(), sources = new Set();
  for (const map of maps) {
    assert.ok(map.scope && map.theory && map.evidence);
    assert.equal(map.branches.length,2);
    for (const b of map.branches) {
      assert.equal(b.works.length,3);
      const years = b.works.map(w=>w.year);
      assert.deepEqual(years,[...years].sort((a,b)=>a-b));
      assert.ok(years[0] >= map.root.year);
    }
    for (const w of allWorks(map)) {
      assert.ok(w.title && w.authors && w.venue && w.finding);
      assert.match(w.id,/^[a-z-]+$/);
      for (const url of [w.url,w.companion?.url].filter(Boolean)) {
        assert.equal(new URL(url).protocol,'https:');
        assert.ok(!sources.has(url));
        sources.add(url);
      }
      const draft = noteDraft(ctx,map,w,{source:'Contributor reference'});
      const github = new URL(draft.url);
      assert.equal(github.pathname,'/owner/repo/issues/new');
      assert.equal(github.searchParams.get('body'),draft.fullBody);
      const link = new URL(draft.fullBody.match(/\]\((https:[^)]+)\)/)[1]);
      assert.equal(link.pathname,'/repo/');
      const {route,params} = parseWorkspaceHash(link.hash);
      assert.equal(route,'big-questions');
      assert.deepEqual({...params},{map:map.id,node:w.id});
      const {api,browse} = discussionLinks(ctx.repo,map,w);
      const q = new URL(browse).searchParams.get('q');
      const key = q.match(/"(ELMAP-[A-Z-]+)"/)[1];
      assert.equal(new URL(api).searchParams.get('q'),'repo:owner/repo '+q);
      assert.ok(github.searchParams.get('title').includes(key));
      assert.ok(!keys.has(key));
      keys.add(key);
    }
  }
  assert.equal(keys.size,35);
  assert.equal(sources.size,36);
});

test('a paper, idea or assessment can stand alone and no conjecture is implied', () => {
  const draft = v => noteDraft(ctx,first,first.root,v);
  assert.throws(()=>draft({idea:'   '}),/Enter a note/);
  for (const input of [{source:'A paper'},{idea:'Check a subsample'}]) {
    const out = draft(input);
    assert.ok(out.fullBody.includes(Object.values(input)[0]));
    assert.doesNotMatch(out.fullBody,/Left to Solve|Contributor’s assessment/);
  }
  for (const relation of ['Related','Unrelated','Unsure']) {
    assert.ok(draft({relation}).fullBody.includes(relation));
  }
  assert.equal(cleanNote({relation:'maybe'}).relation,'');
  assert.equal(cleanNote({record:{id:'../other',title:'not a catalog record'}}).record,null);
  const note = draft({record:{id:'Known.record',title:'Known statement'},relation:'Unrelated'});
  assert.match(note.fullBody,/https:\/\/lefttosolve.com\/p\/Known.record/);
  assert.match(note.fullBody,/Unrelated/);
});

test('long submissions keep the full Markdown and a bounded GitHub link', () => {
  const idea = '研究补充'.repeat(1100);
  const draft = noteDraft(ctx,first,first.root,{idea});
  assert.ok(draft.truncated && draft.url.length<=ISSUE_URL_LIMIT);
  assert.ok(draft.fullBody.includes(idea));
  assert.match(new URL(draft.url).searchParams.get('title'),/ELMAP-RISK-PREMIUM/);
});

test('an explicit query retries a temporary error once, without sending notes or credentials', async () => {
  let attempts = 0, retries = 0;
  const result = await catalogPage('first & second',6,new AbortController().signal,()=>retries++,
    async (url,options)=>{
      assert.equal(url.origin,'https://lefttosolve.com');
      assert.deepEqual(Object.fromEntries(url.searchParams),{q:'first & second',offset:'6',limit:'6'});
      assert.equal(options.credentials,'omit');
      assert.equal(options.referrerPolicy,'no-referrer');
      if (++attempts===1) return {ok:false,status:503};
      return {ok:true,json:async()=>({items:[{id:'Record.1',title:'A result',kind:'known'}],total:7})};
    });
  assert.equal(attempts,2);
  assert.equal(retries,1);
  assert.equal(result.items[0].id,'Record.1');
});

test('rate limits and closed notebooks do not trigger repeated queries', async () => {
  const controller = new AbortController();
  let calls = 0;
  const run = () => catalogPage('term',0,controller.signal,()=>assert.fail('unexpected retry'),
    async ()=>{ calls++; return {ok:false,status:429}; });
  await assert.rejects(run(),/unavailable/);
  controller.abort();
  await assert.rejects(run(),{name:'AbortError'});
  assert.equal(calls,1);
});
