import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseRepositoryURL,evidenceCompleteness,createLeanScaffold,formalIssueURL,normalizePublicIssue,formalEvidenceLabel,publicGitHubJSON,COMMUNITY_FIELDS} from '../src/community-core.mjs';

test('external tool registration accepts only a canonical public GitHub repository URL',()=>{
  assert.equal(parseRepositoryURL('https://github.com/QuantEcon/QuantEcon.py/').fullName,'QuantEcon/QuantEcon.py');
  assert.equal(parseRepositoryURL('https://github.com/leanprover/lean4.git').url,'https://github.com/leanprover/lean4');
  for(const url of ['https://github.com.evil.test/a/b','https://evil.test/a/b','http://github.com/a/b','https://name:password@github.com/a/b','https://github.com/a/b/tree/main','https://github.com/a/b?token=secret','javascript:alert(1)','https://github.com:444/a/b']) assert.throws(()=>parseRepositoryURL(url));
});

test('completeness measures disclosed field presence, not proof success',()=>{
  assert.equal(evidenceCompleteness({}).completed,0);
  const filled=Object.fromEntries(COMMUNITY_FIELDS.map(([key])=>[key,'完整但尚未验证的研究说明']));
  const score=evidenceCompleteness(filled);
  assert.equal(score.completed,8);
  assert.equal(score.percent,100);
  assert.match(score.meaning,/proofs require review/);
  assert.equal(evidenceCompleteness({...filled,assumptions:'   '}).completed,7);
});

test('a Lean scaffold is openly incomplete and input cannot inject active Lean lines',()=>{
  const source=createLeanScaffold({statement:'a statement\naxiom forged : False',objects:'economic models',identifier:'a\nend Dangerous'});
  assert.match(source,/INCOMPLETE INTERFACE DRAFT/);
  assert.match(source,/by\n  sorry/);
  assert.match(source,/-- axiom forged : False/);
  assert.doesNotMatch(source,/\naxiom forged/);
  assert.doesNotMatch(source,/theorem a\n/);
  assert.match(source,/#print axioms/);
});

test('issue links retain attribution and use an explicit attachment path when the draft is large',()=>{
  const simple=formalIssueURL('ffxrqyzby954-create/economics-langlands',{title:'有限模型的命题',statement:'待核验经济命题',disclosure:'Original author and AI roles'});
  const url=new URL(simple.url);
  assert.equal(url.hostname,'github.com');
  assert.match(url.searchParams.get('title'),/^\[EL:formal\]/);
  assert.match(url.searchParams.get('body'),/Original author and AI roles/);
  const large=formalIssueURL('ffxrqyzby954-create/economics-langlands',{statement:'很长的原创论证'.repeat(5000)});
  assert.equal(large.truncated,true);
  assert.ok(large.url.length<7500);
  assert.ok(large.fullBody.length>10000);
  assert.match(decodeURIComponent(large.url),/formal-proposal.md/);
});

test('the community board uses real issue reactions and never infers proof status',()=>{
  const issue={number:13,title:'[EL:formal] Claim',reactions:{'+1':7},assignees:[{login:'researcher'}],comments:2,state:'open',html_url:'https://evil.test/'};
  const normalized=normalizePublicIssue(issue,'owner/repository');
  assert.equal(normalized.votes,7);
  assert.equal(normalized.stage,'Claimed');
  assert.equal(normalized.url,'https://github.com/owner/repository/issues/13');
  assert.equal(normalized.formalStatus,'Unverified from issue data');
  assert.equal(normalizePublicIssue({...issue,pull_request:{}},'owner/repository'),null);
  assert.equal(normalizePublicIssue({...issue,title:'Random issue'},'owner/repository'),null);
  assert.equal(normalizePublicIssue({...issue,number:-1},'owner/repository'),null);
});

const completeFormalEvidence={
  compiled:true,status:'scoped_evidence',compile_status:'passed',axioms_status:'passed',
  ci_run_url:'https://github.com/owner/repo/actions/runs/12345',
  source_commit:'0123456789abcdef0123456789abcdef01234567',
  scope:['Economics.Transfer.exact_policy_simulation'],
  axioms_observed:[],axioms_allowed:[],audited_theorem_count:1
};

test('a source file, homepage or compilation boolean does not establish scoped formal evidence',()=>{
  for(const value of [{},{compiled:true,status:'not_compiled'},{compiled:true,status:'verified'},
    {compiled:true,status:'verified',ci_run_url:'https://github.com/owner/repo/actions/runs/1'},
    {...completeFormalEvidence,ci_run_url:'https://github.com/owner/repo'},
    {...completeFormalEvidence,ci_run_url:'https://github.com/owner/repo/actions'},
    {...completeFormalEvidence,ci_run_url:'https://github.com/owner/repo/actions/runs/abc'},
    {...completeFormalEvidence,ci_run_url:'https://github.com.evil.test/owner/repo/actions/runs/1'},
    {...completeFormalEvidence,ci_run_url:'https://token@github.com/owner/repo/actions/runs/1'},
    {...completeFormalEvidence,ci_run_url:'https://github.com/owner/repo/actions/runs/1?pretend=success'},
    {...completeFormalEvidence,ci_run_url:'javascript:alert(1)'}]){
    const evidence=formalEvidenceLabel(value);
    assert.equal(evidence.hasScopedEvidence,false);
    assert.equal(evidence.label,'Compilation and verification pending');
  }
});

test('scoped evidence requires a full source SHA, explicit scope and successful compile plus axiom audit',()=>{
  for(const field of ['source_commit','scope','compile_status','axioms_status','axioms_observed','axioms_allowed','audited_theorem_count']){
    const missing={...completeFormalEvidence};delete missing[field];
    assert.equal(formalEvidenceLabel(missing).hasScopedEvidence,false,field);
  }
  for(const changes of [{source_commit:'0123456'},{scope:[]},{scope:['']},{compiled:false},{status:'not_compiled'},
    {compile_status:'failed'},{axioms_status:'failed'},{axioms_observed:['sorryAx'],axioms_allowed:['sorryAx']},
    {axioms_observed:['unapproved']},{audited_theorem_count:0},{commit_sha:'f'.repeat(40)}]){
    assert.equal(formalEvidenceLabel({...completeFormalEvidence,...changes}).hasScopedEvidence,false,JSON.stringify(changes));
  }
  assert.deepEqual(formalEvidenceLabel(completeFormalEvidence),{label:'Scoped compilation evidence',hasScopedEvidence:true,verified:true});
  assert.equal(formalEvidenceLabel({...completeFormalEvidence,ci_run_url:'https://github.com/owner/repo/actions/runs/12345/attempts/2'}).hasScopedEvidence,true);
  assert.equal(formalEvidenceLabel({...completeFormalEvidence,axioms_observed:['propext'],axioms_allowed:['propext']}).hasScopedEvidence,true);
});

test('legacy formal records retain pending status',async()=>{
  const legacy=JSON.parse(await readFile(new URL('../data/formal-status.json',import.meta.url),'utf8'));
  assert.equal(formalEvidenceLabel(legacy).hasScopedEvidence,false);
});

test('public GitHub metadata reads reject arbitrary destinations before performing fetch',async()=>{
  await assert.rejects(()=>publicGitHubJSON('https://example.com/repos/a/b'),/GitHub/);
  await assert.rejects(()=>publicGitHubJSON('https://api.github.com/user'),/GitHub/);
});

test('formal CI is read-only and keeps contributed proofs separate from publication',async()=>{
  const source=await readFile(new URL('../.github/workflows/community-lean.yml',import.meta.url),'utf8');
  assert.match(source,/\n  pull_request:/);
  assert.doesNotMatch(source,/\n  pull_request_target:/);
  assert.match(source,/contents: read/);
  assert.match(source,/persist-credentials: false/);
  assert.doesNotMatch(source,/\$\{\{\s*secrets\./);
  assert.match(source,/timeout-minutes:/);
  assert.match(source,/unlink\(missing_ok=True\)/);
  const actions=[...source.matchAll(/uses:\s*[^@\s]+@([^\s]+)/g)].map(x=>x[1]);
  assert.ok(actions.length>=2);
  for(const sha of actions)assert.match(sha,/^[a-f0-9]{40}$/);
});
