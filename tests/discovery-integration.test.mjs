import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseWorkspaceHash,workspaceHref} from '../src/route-core.mjs';
import {SPACES,ROUTES,spaceFor,renderDiscover,renderSpace} from '../src/workspace-navigation.mjs';
import {sourceContract,createDossier,reviseDossier,publicDossier,CONSTRAINT_KINDS} from '../src/transfer-core.mjs';
import {proposalFromDossier,proposalMarkdown,normalizeProposal,normalizeExchangeIssue,taskState,filterTasks} from '../src/exchange-core.mjs';
import {evaluateReserveInformation} from '../src/reserve-information-core.mjs';

test('paper, radar question and dossier IDs survive shareable workspace navigation',()=>{
  const source='LOCAL-PAPER-信息 & incentives / 1';
  const question='doi:10.3386/w34318#network';
  const target=workspaceHref('discovery',{source,question});
  const parsed=parseWorkspaceHash(target);
  assert.equal(parsed.route,'discovery');
  assert.equal(parsed.params.source,source);
  assert.equal(parsed.params.question,question);
  assert.equal(Object.getPrototypeOf(parsed.params),null);
  const exchange=parseWorkspaceHash(workspaceHref('exchange',{project:'reserve-information',task:'MODEL-001',dossier:'D-2026-01'}));
  assert.deepEqual({...exchange.params},{project:'reserve-information',task:'MODEL-001',dossier:'D-2026-01'});
  assert.equal(parseWorkspaceHash('#radar').route,'radar');
  assert.equal(parseWorkspaceHash('').route,'discover');
});

test('capital experiment links preserve all inputs, including the uppercase loss scale',()=>{
  for(const input of [
    {p:.2,H:200,b:.2,epsilon:5,q:.8,c:0},
    {p:.37,H:237.5,b:.23,epsilon:0,q:.91,c:.07},
    {p:0,H:0,b:0,epsilon:0,q:1,c:0}
  ]) {
    const link=workspaceHref('reserve-info',{tab:'experiment',...input});
    const parsed=parseWorkspaceHash(link);
    assert.equal(parsed.route,'reserve-info');
    assert.equal(parsed.params.tab,'experiment');
    const restored=Object.fromEntries(Object.keys(input).map(key=>[key,Number(parsed.params[key])]));
    assert.deepEqual(restored,input);
    assert.equal(workspaceHref(parsed.route,parsed.params),link);
  }
  const parsed=parseWorkspaceHash('#reserve-info?tab=experiment&p=0.2&H=200&b=0.2&epsilon=5&q=0.8&c=0');
  const parameters=Object.fromEntries(Object.entries(parsed.params).filter(([key])=>key!=='tab').map(([key,value])=>[key,Number(value)]));
  assert.equal(evaluateReserveInformation(parameters).capital,150);
});

test('routing cannot become an external redirect or mutate the parameter object prototype',()=>{
  for(const bad of ['https://evil.example/','javascript:alert(1)','../exchange','discovery<script>']){
    assert.equal(parseWorkspaceHash('#'+bad).route,'discover');
    assert.throws(()=>workspaceHref(bad),/route/i);
  }
  const parsed=parseWorkspaceHash('#discovery?__proto__=pollution&constructor=bad&prototype=bad&source=valid');
  assert.deepEqual(Object.keys(parsed.params),['source']);
  assert.equal(parsed.params.source,'valid');
  assert.equal({}.pollution,undefined);
  const large=parseWorkspaceHash('#exchange?task='+'x'.repeat(5000));
  assert.equal(large.params.task.length,1000);
  const roundTrip=parseWorkspaceHash(workspaceHref('exchange',{task:'x'.repeat(5000),secret:{token:'do-not-serialize'}}));
  assert.equal(roundTrip.params.task.length,1000);
  assert.equal(roundTrip.params.secret,undefined);
});

test('the new research path stays inside existing subspaces and keeps the homepage compact',()=>{
  const ctx={icon:()=>'',release:'test'};
  assert.equal(spaceFor('discovery')?.id,'knowledge');
  assert.equal(spaceFor('exchange')?.id,'collaborate');
  assert.equal(spaceFor('research-gaps')?.id,'questions');
  for(const route of ['conjecture-submissions','math-conjectures','economic-relevance']){
    assert.equal(spaceFor(route)?.id,'collaborate');
  }
  assert.equal(ROUTES.filter(([id])=>id==='discovery').length,1);
  assert.equal(ROUTES.filter(([id])=>id==='exchange').length,1);
  const host={innerHTML:''};
  renderDiscover(host,ctx);
  assert.equal((host.innerHTML.match(/class="home-space"/g)||[]).length,SPACES.length);
  assert.equal(SPACES.length,3);
  assert.match(host.innerHTML,/href="#research-gaps"/);
  for(const route of ['conjecture-submissions','math-conjectures','economic-relevance']){
    assert.ok(host.innerHTML.includes('href="#'+route+'"'));
  }
  renderSpace(host,'knowledge',ctx);
  assert.match(host.innerHTML,/href="#discovery"/);
  renderSpace(host,'collaborate',ctx);
  assert.match(host.innerHTML,/href="#exchange"/);
});

test('application loads both workspaces and provides navigation plus decoded context',async()=>{
  const [app,html]=await Promise.all([
    readFile(new URL('../src/app.mjs',import.meta.url),'utf8'),
    readFile(new URL('../src/index.html',import.meta.url),'utf8')
  ]);
  assert.match(app,/import\s*\{renderTransferLab\}\s*from\s*['"]\.\/transfer-lab\.mjs/);
  assert.match(app,/import\s*\{renderResearchExchange\}\s*from\s*['"]\.\/research-exchange\.mjs/);
  assert.match(app,/discovery\s*:\s*renderTransferLab/);
  assert.match(app,/exchange\s*:\s*renderResearchExchange/);
  assert.match(app,/params\s*:\s*/);
  assert.match(app,/navigate\s*:\s*/);
  assert.match(html,/href="transfer-lab\.css"/);
  assert.match(html,/href="research-exchange\.css"/);
  assert.match(html,/<html lang="en">/);
});

test('turning a transfer into collaborative tasks preserves exact statements, versions and every unresolved obligation',async()=>{
  const library=JSON.parse(await readFile(new URL('../data/transfer-library.json',import.meta.url),'utf8'));
  const template=library.templates.find(t=>t.id==='blackwell-finite');
  const target=template.targets.find(t=>t.id==='organization-delegation');
  const original=createDossier(sourceContract({},template),target,{id:'transfer-integration',now:'2026-12-01T00:00:00Z'});
  const revised=reviseDossier(original,{evidence:{'INC-01':'An unreviewed draft requiring independent scrutiny.'}},'2026-12-01T01:00:00Z');
  revised.privateFile={text:'PRIVATE_PAPER_BYTES'};
  revised.source.rawText='PRIVATE_SOURCE_FULL_TEXT';
  const draft=proposalFromDossier(publicDossier(revised));
  assert.equal(draft.sourceDossierId,revised.id);
  assert.equal(draft.sourceDossierVersion,String(revised.version));
  assert.equal(draft.sourceTheoremId,template.id);
  assert.equal(draft.sourceTheoremVersion,template.version);
  assert.deepEqual(draft.transferContract.source.authors,template.authors);
  assert.equal(draft.transferContract.source.conclusion,template.conclusion);
  assert.equal(draft.transferContract.target.statement,target.statement);
  const proofTask=draft.tasks.find(t=>t.role==='mathematics');
  assert.deepEqual(proofTask.obligationIds,revised.obligations.map(o=>o.id));
  for(const kind of CONSTRAINT_KINDS){
    const originalObligation=revised.obligations.find(o=>o.kind===kind);
    assert.ok(draft.obligations.some(o=>o.id===originalObligation.id&&o.statement===originalObligation.statement));
  }
  const markdown=proposalMarkdown(draft);
  assert.ok(markdown.includes(template.conclusion));
  for(const author of template.authors)assert.ok(markdown.includes(author));
  assert.ok(markdown.includes(target.statement));
  assert.ok(markdown.includes(`${revised.id} v${revised.version}`));
  assert.doesNotMatch(markdown,/PRIVATE_/);
  assert.equal(draft.status,'local-draft');
  assert.equal(draft.tasks.length,6);
  assert.equal(normalizeProposal({...draft,status:'accepted'}).status,'local-draft');
  assert.ok(draft.obligations.some(o=>o.status==='blocked'));
});

test('a public issue reusing a task ID cannot change the pinned task, and closing the real discussion never means acceptance',async()=>{
  const registry=JSON.parse(await readFile(new URL('../data/research-exchange.json',import.meta.url),'utf8'));
  const task=registry.tasks[0];
  // Isolate issue activity from later repository-backed artifact deliveries.
  task.status='open';
  assert.ok(task.issue?.number>0,'seed task must point to its real public issue');
  const raw={number:task.issue.number+100000,title:`[EL:task] ${task.id} A duplicate title`,state:'closed',user:{login:'someone'},assignees:[{login:'someone'}]};
  const duplicate=normalizeExchangeIssue(raw,registry.repository);
  assert.equal(taskState(task,registry,duplicate).id,'open');
  const matching=normalizeExchangeIssue({...raw,number:task.issue.number},registry.repository);
  const closed=taskState(task,registry,matching);
  assert.equal(closed.id,'discussion-closed');
  assert.equal(closed.acceptance.accepted,false);
  const openMatches=filterTasks(registry,{state:'open',issues:[duplicate]});
  assert.ok(openMatches.some(t=>t.id===task.id));
  const closedMatches=filterTasks(registry,{state:'discussion-closed',issues:[duplicate,matching]});
  assert.deepEqual(closedMatches.map(t=>t.id),[task.id]);
});
