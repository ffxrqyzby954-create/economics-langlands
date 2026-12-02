import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ROLES,validateExchange,taskAcceptance,taskState,filterTasks,normalizeExchangeIssue,issueDraft,taskIssueMarkdown,contributionMarkdown,proposalTasks,normalizeProposal,proposalMarkdown,readExchangeDrafts,saveWorkingProposal,saveProposalVersion,safeEvidenceURL} from '../src/exchange-core.mjs';
const registry=JSON.parse(readFileSync(new URL('../data/research-exchange.json',import.meta.url)));
const clone=()=>structuredClone(registry);
const storage=()=>{const m=new Map();return {getItem:key=>m.get(key)||null,setItem:(key,value)=>m.set(key,value)};};

test('published exchange has six distinct roles, canonical issues and concrete acceptance criteria',()=>{
  assert.deepEqual(validateExchange(registry),[]);
  assert.equal(registry.tasks.length,6);
  assert.deepEqual(new Set(registry.tasks.map(t=>t.role)),new Set(ROLES.map(r=>r.id)));
  for(const task of registry.tasks){
    assert.equal(task.acceptanceCriteria.length,4);
    assert.ok(['open','in-review'].includes(task.status));
    assert.equal(task.review,null);
    assert.equal(taskAcceptance(task,registry).accepted,false);
    if(task.status==='in-review'){
      assert.ok(task.contributions.length>0,'a delivery requires actual attributed artifacts');
      for(const contribution of task.contributions){
        assert.ok(safeEvidenceURL(contribution.artifactUrl));
        assert.match(contribution.disclosure,/AI/);
        assert.deepEqual(new Set(contribution.addressedCriteria),new Set(task.acceptanceCriteria.map(c=>c.id)));
      }
    }else assert.deepEqual(task.contributions,[]);
    assert.equal(task.issue.url,`https://github.com/${registry.repository}/issues/${task.issue.number}`);
  }
});
test('unknown and cyclic dependencies fail validation',()=>{
  const broken=clone();broken.tasks[0].dependencies=['missing'];assert.match(validateExchange(broken).join(' '),/Unknown dependency/);
  broken.tasks[0].dependencies=[broken.tasks[1].id];assert.match(validateExchange(broken).join(' '),/Cyclic dependency/);
});
test('an idea prepares an editable issue in the connected repository',()=>{
  const body='## Economic limitation\n\nPotential outcomes are observed separately.\n\n## Proposed mathematical tool\n\nOptimal transport';
  const draft=issueDraft(registry.repository,{kind:'idea',title:'Effects above a threshold',body});
  const url=new URL(draft.url);
  assert.equal(url.origin,'https://github.com');
  assert.equal(url.pathname,`/${registry.repository}/issues/new`);
  assert.equal(url.searchParams.get('title'),'[EL:idea] Effects above a threshold');
  assert.equal(url.searchParams.get('body'),body);
  assert.equal(draft.truncated,false);
});
test('a closed GitHub task is never a verified or accepted mathematical result',()=>{
  const task={...registry.tasks[0],status:'open'};const issue={number:task.issue.number,kind:'task',taskId:task.id,state:'closed',assignees:[]};
  const state=taskState(task,registry,issue);assert.equal(state.id,'discussion-closed');assert.equal(state.acceptance.accepted,false);
  issue.assignees=['a-contributor'];issue.state='open';assert.equal(taskState(task,registry,issue).id,'claimed');assert.equal(taskAcceptance(task,registry).accepted,false);
});
test('typing accepted and a reviewer name cannot create an acceptance record',()=>{
  const data=clone();const task=data.tasks[0];task.status='accepted';task.review={reviewedBy:data.maintainers[0],decision:'accepted'};
  assert.equal(taskAcceptance(task,data).accepted,false);assert.match(validateExchange(data).join(' '),/Invalid acceptance/);assert.equal(taskState(task,data).id,'review-required');
});
test('a versioned review envelope is scoped and invalidated by version or evidence changes',()=>{
  const data=clone(),task=data.tasks[0],sha='abc1234567890123456789012345678901234567';
  task.status='accepted';task.contributions=[{name:'A contributor',role:'economic model',artifactUrl:`https://github.com/${data.repository}/commit/${sha}`,disclosure:'Authored the model, reviewed AI-assisted editing.'}];
  task.review={recordOrigin:'repository-maintainer-review',reviewedBy:data.maintainers[0],reviewUrl:`https://github.com/${data.repository}/pull/12#pullrequestreview-34`,decision:'accepted',taskVersion:task.version,reviewedAt:'2026-12-01T01:00:00Z',artifactCommit:sha,artifactUrl:`https://github.com/${data.repository}/commit/${sha}`,addressedCriteria:task.acceptanceCriteria.map(c=>c.id),dependencyVersions:{}};
  assert.equal(taskAcceptance(task,data).accepted,true);
  const acceptedVersion=task.version;
  task.version=acceptedVersion.replace(/\d+$/,value=>String(Number(value)+1));assert.equal(taskAcceptance(task,data).accepted,false);task.version=acceptedVersion;
  task.review.reviewedBy='outside-person';assert.equal(taskAcceptance(task,data).accepted,false);task.review.reviewedBy=data.maintainers[0];
  task.review.artifactUrl='javascript:alert(1)';assert.equal(taskAcceptance(task,data).accepted,false);
});
test('public metadata is bounded, canonical and excludes PRs and unrecognized titles',()=>{
  const raw={number:1,title:'[EL:task] EL-TASK-001 — <img onerror=x>',html_url:'javascript:alert(1)',user:{login:'real-user'},assignees:[{login:'<script>'},{login:'contributor'}],state:'closed',comments:'NaN',updated_at:'bad'};
  const normalized=normalizeExchangeIssue(raw,registry.repository);assert.equal(normalized.url,`https://github.com/${registry.repository}/issues/1`);assert.equal(normalized.reviewStatus,'unverified-discussion');assert.deepEqual(normalized.assignees,['contributor']);assert.equal(normalized.comments,0);assert.equal(normalized.updatedAt,'');
  assert.equal(normalizeExchangeIssue({...raw,pull_request:{}},registry.repository),null);
  assert.equal(normalizeExchangeIssue({...raw,title:'Not a research task'},registry.repository),null);
  assert.equal(normalizeExchangeIssue({...raw,title:'[EL:task] no task ID'},registry.repository),null);
});
test('role and text filters retain precise task membership',()=>{
  assert.equal(filterTasks(registry,{role:'empirical'}).length,1);
  assert.equal(filterTasks(registry,{query:'Lean'}).some(t=>t.id==='EL-TASK-003'),true);
  assert.equal(filterTasks(registry,{query:'there-is-no-such-task'}).length,0);
});
test('public issue URLs encode text and degrade to downloadable body without silent truncation',()=>{
  const small=issueDraft(registry.repository,{kind:'project',title:'经济 & 信息',body:'<script>alert(1)</script>\nline 2'});const u=new URL(small.url);assert.equal(u.searchParams.get('body'),small.fullBody);assert.equal(small.truncated,false);
  const large=issueDraft(registry.repository,{kind:'project',title:'Long',body:'经济问题'.repeat(5000)});assert.equal(large.truncated,true);assert.ok(large.fullBody.length>7000);assert.ok(large.url.length<7500);
  assert.throws(()=>issueDraft('evil.example/a?x=1',{kind:'project'}));
  assert.equal(safeEvidenceURL('javascript:alert(1)'),null);assert.equal(safeEvidenceURL('https://name:secret@example.com'),null);
});
test('task and contribution exports preserve acceptance boundaries and attribution',()=>{
  const task=registry.tasks[2],project=registry.projects[0];const taskBody=taskIssueMarkdown(task,project);assert.match(taskBody,/LEAN-1/);assert.match(taskBody,/AI/);assert.match(taskBody,/A mathematical proof requires review/);
  const body=contributionMarkdown(task,project,{mode:'submit',name:'Researcher',summary:'Scope',artifact:'https://example.org/a',disclosure:'AI assisted',criteria:'LEAN-1 through LEAN-4'});assert.match(body,/Researcher/);assert.match(body,/Maintainers should review the artifact and evidence/);assert.ok(body.includes(`${task.id} v${task.version}`));
});
test('local proposals remain local drafts and keep actual version snapshots',()=>{
  const s=storage();const proposal={title:'新经济洞见',question:'何种条件下可迁移？',tasks:proposalTasks('新经济洞见'),status:'accepted',review:{decision:'accepted'}};
  const normalized=saveWorkingProposal(proposal,s);assert.equal(normalized.status,'local-draft');assert.equal(normalized.review,undefined);
  const v1=saveProposalVersion(normalized,s,'2026-12-01T00:00:00Z');const v2=saveProposalVersion({...v1,title:'修订的经济洞见'},s,'2026-12-01T01:00:00Z');
  assert.equal(v1.version,1);assert.equal(v2.version,2);assert.equal(v1.id,v2.id);const saved=readExchangeDrafts(s).saved;assert.equal(saved[1].title,'新经济洞见');assert.equal(saved[0].title,'修订的经济洞见');
  const older=saveProposalVersion(saved[1],s,'2026-12-01T02:00:00Z');assert.equal(older.version,3);
  assert.match(proposalMarkdown(older),/Status: local-draft/);
});
test('malformed or denied browser storage cannot become a public contribution',()=>{
  assert.deepEqual(readExchangeDrafts({getItem:()=>'{broken'}),{working:null,saved:[]});
  assert.deepEqual(readExchangeDrafts({getItem:()=>{throw new Error('denied');}}),{working:null,saved:[]});
  assert.throws(()=>saveWorkingProposal({title:'Draft'},{getItem:()=>null,setItem:()=>{throw new Error('quota');}}),/quota/);
  assert.deepEqual(normalizeProposal({tasks:[null,{role:'unknown'}]}).tasks,[]);
});
