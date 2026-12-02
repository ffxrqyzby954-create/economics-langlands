import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sourceContract,createDossier,reviseDossier,assessDossier,generateObligations,discoverCandidates,verifyFiniteWitness,validateDossier,publicDossier,dossierMarkdown,transferIssueURL,validateTransferLibrary,saveTransferDraft,getSavedDossier,TRANSFER_STORAGE_KEY} from '../src/transfer-core.mjs';
const library=JSON.parse(readFileSync(new URL('../data/transfer-library.json',import.meta.url)));
const seed=()=>createDossier(sourceContract({},library.templates[0]),library.templates[0].targets[0],{id:'transfer-test',now:'2026-12-01T00:00:00Z'});
const example=()=>({E:[[.9,.1],[.2,.8]],F:[[.66,.34],[.38,.62]],G:[[.7,.3],[.3,.7]],policy:[[1,0],[0,1]],prior:[.6,.4],payoff:[[1,0],[0,1]],resource:[[0,1],[0,1]]});

test('source-linked template library has complete source contracts and every economic constraint',()=>{
  assert.deepEqual(validateTransferLibrary(library),[]);
  for(const t of library.templates)for(const target of t.targets){
    const d=createDossier(sourceContract({},t),target);
    for(const kind of ['incentives','welfare','information','resources'])assert.ok(d.obligations.some(o=>o.kind===kind));
    assert.equal(assessDossier(d,library).proved,0);
    assert.ok(t.authors.length);
  }
  const missing=structuredClone(library);delete missing.templates[0].targets[0].mapping.information;
  assert.ok(validateTransferLibrary(missing).some(e=>e.includes('information')));
});

test('finite witness checks an independently specified coarse experiment and preserves common expectations',()=>{
  const result=verifyFiniteWitness(example());
  assert.equal(result.passed,true);assert.ok(result.kernelResidual<1e-12);assert.ok(result.lawResidual<1e-12);
  assert.ok(Math.abs(result.payoff.source-.644)<1e-12);assert.ok(Math.abs(result.resource.source-.452)<1e-12);
  assert.equal(result.provesGeneralTheorem,false);assert.equal(result.kind,'numerical-instance');
});

test('constant policy cannot hide a wrong Blackwell kernel',()=>{
  const x=example();x.F=[[.7,.3],[.3,.7]];x.policy=[[1,0],[1,0]];
  const result=verifyFiniteWitness(x);assert.ok(result.lawResidual<1e-12);assert.ok(result.kernelResidual>.01);assert.equal(result.passed,false);
});

test('zero prior on a state does not let the complete experiment identity escape checking',()=>{
  const x=example();x.prior=[1,0];x.F[1]=[.1,.9];
  const result=verifyFiniteWitness(x);assert.ok(result.lawResidual<1e-12);assert.equal(result.passed,false);
});

test('malformed, nonstochastic, mismatched and nonfinite witness inputs fail explicitly',()=>{
  for(const mutate of [x=>x.G[0][0]=-.1,x=>x.E[0].push(0),x=>x.F.pop(),x=>x.prior=[.5,.3],x=>x.policy[0][0]=Infinity,x=>x.payoff=[[1],[0]],x=>x.resource[1][0]=NaN]){
    const x=example();mutate(x);assert.throws(()=>verifyFiniteWitness(x));
  }
  assert.throws(()=>verifyFiniteWitness(example(),.1));
});

test('unknown source conditions never receive a success or proof state',()=>{
  const d=createDossier(sourceContract({id:'unknown',title:'An abstract'}),{id:'target',title:'New field'});
  const a=assessDossier(d,library);assert.equal(a.status,'needs-specification');assert.equal(a.proved,0);
  assert.ok(d.obligations.some(o=>o.id==='ASM-00'));
  assert.ok(d.obligations.every(o=>o.status==='unknown'));
});

test('proof references are recorded as unreviewed and source edits invalidate their reuse',()=>{
  const d=seed(),evidence=Object.fromEntries(d.obligations.map(o=>[o.id,'proof.pdf Lemma 2']));
  const withRefs=reviseDossier(d,{evidence},'2026-12-01T00:01:00Z');
  assert.ok(withRefs.obligations.every(o=>o.status==='proof-required'));assert.equal(assessDossier(withRefs,library).proved,0);
  const changed=reviseDossier(withRefs,{source:{...withRefs.source,conclusion:'A materially stronger claim'},evidence},'2026-12-01T00:02:00Z');
  assert.ok(changed.obligations.every(o=>o.evidence===''));
  assert.equal(assessDossier(changed,library).sourceEdited,true);assert.equal(assessDossier(changed,library).status,'revalidation-required');
});

test('legacy draft references survive English rendering only when the saved statement matches',()=>{
  const draft=seed();
  const assumption=draft.obligations.find(row=>row.id==='ASM-01');
  assumption.statement=`在目标模型中证明：${draft.source.assumptions[0]}`;
  assumption.evidence='Draft proof, Lemma 1';
  const restored=validateDossier(draft).obligations.find(row=>row.id===assumption.id);
  assert.equal(restored.evidence,assumption.evidence);
  assert.equal(restored.status,'proof-required');
  assert.match(restored.statement,/Prove this in the target model/);
  assumption.statement+=' A different assumption.';
  assert.equal(validateDossier(draft).obligations.find(row=>row.id===assumption.id).evidence,'');
});

test('current template version and exact source content, not imported badges, govern revalidation',()=>{
  const d=seed(),next=structuredClone(library);next.templates[0].version='2.0.0';
  assert.equal(assessDossier(d,next).stale,true);
  const forged=structuredClone(d);forged.source.annotationStatus='curated-contract';forged.source.conclusion='All strategic equilibria transfer';
  const imported=validateDossier(forged);assert.equal(imported.source.annotationStatus,'unreviewed-annotation');
  assert.equal(assessDossier(imported,library).sourceEdited,true);
});

test('import cannot remove mandatory obligations or promote a record to formally verified',()=>{
  const d=seed();d.status='verified';d.obligations=d.obligations.filter(o=>!['incentives','information'].includes(o.kind));d.obligations.forEach(o=>{o.status='proved';o.evidence='a claim';});
  const imported=validateDossier(d);
  assert.equal(imported.status,'proof-required');assert.ok(imported.obligations.some(o=>o.id==='INC-01'));assert.ok(imported.obligations.some(o=>o.id==='INF-01'));
  assert.ok(imported.obligations.every(o=>!['proved','verified'].includes(o.status)));
});

test('known obstruction blocks a proposal immediately',()=>{
  const t=library.templates[1],d=createDossier(sourceContract({},t),t.targets[0]);
  assert.equal(d.status,'blocked');assert.equal(assessDossier(d,library).blocked,true);assert.ok(d.obligations.some(o=>o.id==='OBS-01'&&o.status==='blocked'));
});

test('candidate retrieval supplies leads and excludes closed or resolved questions',()=>{
  const source={tools:['lattice-order']},questions=[{id:'open',title:'A question',toolIds:['lattice-order'],currentOpenStatus:'not_reviewed'},{id:'closed',title:'A closed question',toolIds:['lattice-order'],currentOpenStatus:'resolved'},{id:'archived',title:'History',historical:true,toolIds:['lattice-order']},{id:'text',title:'A named problem',toolIds:[]}];
  const rows=discoverCandidates(source,questions);assert.deepEqual(rows.map(r=>r.question.id),['open']);assert.equal(rows[0].status,'research-lead');assert.equal(rows[0].probability,undefined);
  assert.deepEqual(discoverCandidates(source,questions,{query:'named'}).map(r=>r.question.id),['text']);
});

test('public exports retain original author attribution and exclude raw uploads and unsafe URLs',()=>{
  const d=seed();d.rawText='PRIVATE PAPER FULL TEXT';d.source.text='PRIVATE TEXT';d.source.analysis=[{evidence:['PRIVATE EXCERPT']}];d.source.sourceUrl='javascript:alert(1)';d.target.secret='PRIVATE DATA';d.source.references=[{label:'unsafe',url:'data:text/html,<script>alert(1)</script>'}];
  const p=publicDossier(d),text=JSON.stringify(p);assert.ok(!text.includes('PRIVATE'));assert.ok(!text.includes('javascript:'));assert.ok(!text.includes('data:text/html'));assert.deepEqual(p.source.authors,['David Blackwell']);assert.match(dossierMarkdown(d),/David Blackwell/);
  assert.throws(()=>transferIssueURL('bad/../repo',d));assert.ok(transferIssueURL('owner/repo',d).url.startsWith('https://github.com/owner/repo/issues/new?'));
});

test('local persistence is explicit and retains the selected dossier across a handoff',()=>{
  const map=new Map(),storage={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)};
  const d=saveTransferDraft(seed(),storage),saved=getSavedDossier(d.id,storage);assert.deepEqual(saved.source.authors,['David Blackwell']);assert.equal(saved.obligations.length,14);assert.equal(saved.version,1);
  assert.ok(map.has(TRANSFER_STORAGE_KEY));assert.equal(getSavedDossier('missing',storage),null);
  assert.throws(()=>saveTransferDraft(d,{getItem:()=>null,setItem:()=>{throw new Error('quota');}}),/quota/);
});

test('history increments only on revisions and cannot accept malformed record identities',()=>{
  const d=seed(),r=reviseDossier(d,{target:{...d.target,title:'Revised target'}});
  assert.equal(r.version,2);assert.equal(r.history.length,2);
  assert.throws(()=>createDossier({}, {},{id:'<script>'}));assert.throws(()=>validateDossier({...d,version:0}));
  assert.equal(generateObligations(d.source,d.target).filter(o=>o.kind==='incentives').length,1);
});
