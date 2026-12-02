/** Data-only helpers. Issue activity never authenticates a scientific result. */
import {parseRepositoryURL} from './community-core.mjs';

export const EXCHANGE_DRAFT_KEY = 'el-exchange-drafts-v1';
export const EXCHANGE_CACHE_KEY = 'el-exchange-public-cache-v1';
export const ISSUE_URL_LIMIT = 7500;
export const ROLES = [
  {id:'economic-model',name:'Economic model',person:'Theoretical economist',icon:'axioms'},
  {id:'mathematics',name:'Mathematical proof',person:'Mathematical researcher',icon:'transfer'},
  {id:'formalization',name:'Lean formalization',person:'Formalization contributor',icon:'proof'},
  {id:'software',name:'Algorithms and tools',person:'Software developer',icon:'code'},
  {id:'empirical',name:'Empirical data',person:'Empirical researcher',icon:'empirical'},
  {id:'practice',name:'Institutional feedback',person:'Industry practitioner',icon:'feedback'}
];
export const EVIDENCE_LABELS = {
  'economic-model-and-boundary-examples':'Model and boundary cases',
  'mathematical-proof-or-counterexample':'Mathematical proof or counterexample',
  'scoped-formal-proof':'Scoped formal proof',
  'reproducible-implementation':'Reproducible implementation',
  'empirical-diagnostic':'Empirical diagnostic',
  'institutional-feedback':'Institutional feedback'
};
const text=(value,max=12000)=>typeof value==='string'?value.trim().slice(0,max):'';
const handle=value=>/^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(String(value||''))?String(value):'';
const validTaskID=id=>/^EL-TASK-[A-Z0-9-]+$/.test(String(id||''));
const validDate=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const versionText=value=>Number.isSafeInteger(value)&&value>0?String(value):text(value,30);
const taskIssue=(task,issue)=>issue?.kind==='task'&&issue.taskId===task?.id&&Number.isInteger(task?.issue?.number)&&issue.number===task.issue.number?issue:null;
export function safeEvidenceURL(value) {
  try {const url=new URL(value);return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.href:null;}catch{return null;}
}
function scopedGitHubURL(value,repo,kind) {
  try {const u=new URL(value); const root=`/${parseRepositoryURL(`https://github.com/${repo}`).fullName}/`;
    if(u.origin!=='https://github.com'||u.username||u.password||u.search||!u.pathname.startsWith(root))return false;
    const path=u.pathname.slice(root.length);
    if(kind==='review') return /^pull\/[1-9][0-9]*$/.test(path)&&/^#pullrequestreview-[1-9][0-9]*$/.test(u.hash);
    if(kind==='commit') return /^commit\/[a-f0-9]{40}$/i.test(path)&&!u.hash;
    return false;
  }catch{return false;}
}

/** Validate a published review envelope, not the truth of the underlying claim.
 * Only repository-owned data is eligible. Local drafts use a separate schema.
 */
export function taskAcceptance(task,registry,seen=new Set()) {
  if(seen.has(task?.id))return {accepted:false,reasons:['Upstream dependency cycle'],meaning:'Acceptance requires acyclic dependencies.'};
  const path=new Set(seen);path.add(task?.id);
  const reasons=[]; const review=task?.review;
  if(task?.status!=='accepted')return {accepted:false,reasons:['No repository acceptance record'],meaning:'Acceptance applies to the listed artifacts and versions.'};
  if(review?.recordOrigin!=='repository-maintainer-review')reasons.push('Missing review by a repository maintainer');
  if(!handle(review?.reviewedBy)||!registry?.maintainers?.includes(review.reviewedBy))reasons.push('Reviewer is absent from the published maintainer list');
  if(!scopedGitHubURL(review?.reviewUrl,registry?.repository,'review'))reasons.push('Missing traceable GitHub pull request review');
  if(review?.decision!=='accepted'||review?.taskVersion!==task?.version)reasons.push('Acceptance decision does not match the current task version');
  if(!validDate(review?.reviewedAt))reasons.push('Missing valid review date');
  if(!/^[a-f0-9]{40}$/i.test(review?.artifactCommit||'')||!scopedGitHubURL(review?.artifactUrl,registry?.repository,'commit')||!String(review?.artifactUrl||'').endsWith(review?.artifactCommit||'INVALID'))reasons.push('Missing pinned artifact');
  const expected=(Array.isArray(task?.acceptanceCriteria)?task.acceptanceCriteria:[]).map(x=>x?.id).filter(x=>typeof x==='string'&&x.length);
  if(!expected.length||!Array.isArray(review?.addressedCriteria)||new Set(review.addressedCriteria).size!==expected.length||review.addressedCriteria.length!==expected.length||expected.some(id=>!review.addressedCriteria.includes(id)))reasons.push('Some acceptance criteria are unaddressed');
  const contributions=Array.isArray(task?.contributions)?task.contributions:[];
  if(!contributions.length||contributions.some(c=>!text(c?.name,160)||!text(c?.role,160)||!safeEvidenceURL(c?.artifactUrl)||!text(c?.disclosure,2000)))reasons.push('Missing full credit and artifact links');
  const dependencyVersions=review?.dependencyVersions||{};
  for(const id of Array.isArray(task?.dependencies)?task.dependencies:[]) {
    const dep=registry?.tasks?.find(t=>t.id===id);
    if(!dep||dependencyVersions[id]!==dep.version)reasons.push(`Upstream task ${id} has changed or is unpinned`);
    else if(!taskAcceptance(dep,registry,path).accepted)reasons.push(`Upstream task ${id} awaits acceptance`);
  }
  return {accepted:reasons.length===0,reasons,meaning:'The repository review accepts the specified artifact at the stated version. Each additional claim requires its own proof and review.'};
}

export function validateExchange(registry) {
  const errors=[];
  if(registry?.schemaVersion!=='1.0.0')errors.push('Unsupported exchange schema.');
  try{parseRepositoryURL(`https://github.com/${registry?.repository}`);}catch{errors.push('Invalid repository.');}
  if(!Array.isArray(registry?.projects)||!Array.isArray(registry?.tasks))return [...errors,'Projects and tasks must be arrays.'];
  if(registry.projects.some(p=>!p||typeof p!=='object')||registry.tasks.some(t=>!t||typeof t!=='object'))return [...errors,'Every project and task must be an object.'];
  if(!Array.isArray(registry.maintainers)||registry.maintainers.some(x=>!handle(x)))errors.push('Maintainers must be GitHub handles.');
  const projectIDs=new Set(), taskIDs=new Set();
  for(const p of registry.projects){if(!/^[A-Z][A-Z0-9-]+$/.test(p.id)||projectIDs.has(p.id))errors.push(`Invalid or duplicate project ${p.id}.`);projectIDs.add(p.id);if(!text(p.title)||!text(p.question))errors.push(`Missing project scope ${p.id}.`);}
  for(const task of registry.tasks){
    if(!validTaskID(task.id)||taskIDs.has(task.id))errors.push(`Invalid or duplicate task ${task.id}.`);taskIDs.add(task.id);
    if(!projectIDs.has(task.projectId))errors.push(`Unknown project on ${task.id}.`);
    if(!ROLES.some(r=>r.id===task.role)||!text(task.title)||!text(task.deliverable))errors.push(`Incomplete task ${task.id}.`);
    if(!/^\d+\.\d+\.\d+$/.test(task.version||''))errors.push(`Invalid task version ${task.id}.`);
    if(!Array.isArray(task.dependencies))errors.push(`Missing dependencies ${task.id}.`);
    const criteria=Array.isArray(task.acceptanceCriteria)?task.acceptanceCriteria:[];
    if(!criteria.length||criteria.some(c=>!text(c?.id)||!text(c?.text))||new Set(criteria.map(c=>c?.id)).size!==criteria.length)errors.push(`Invalid criteria ${task.id}.`);
    if(!['open','claimed','in-review','needs-revision','accepted'].includes(task.status))errors.push(`Invalid task status ${task.id}.`);
    if(task.status==='accepted'&&!taskAcceptance(task,registry).accepted)errors.push(`Invalid acceptance ${task.id}.`);
    if(task.issue){const expected=`https://github.com/${registry.repository}/issues/${task.issue.number}`;if(!Number.isInteger(task.issue.number)||task.issue.number<1||task.issue.url!==expected)errors.push(`Invalid issue link ${task.id}.`);}
  }
  const visiting=new Set(),visited=new Set();
  function visit(id){if(visiting.has(id)){errors.push(`Cyclic dependency ${id}.`);return;}if(visited.has(id))return;visiting.add(id);const task=registry.tasks.find(t=>t.id===id);for(const dep of Array.isArray(task?.dependencies)?task.dependencies:[]){if(!taskIDs.has(dep))errors.push(`Unknown dependency ${dep}.`);else visit(dep);}visiting.delete(id);visited.add(id);}
  for(const id of taskIDs)visit(id);
  return [...new Set(errors)];
}

export function taskState(task,registry,issue=null) {
  issue=taskIssue(task,issue);
  const acceptance=taskAcceptance(task,registry);
  const waitingFor=(task.dependencies||[]).filter(id=>{const dep=registry.tasks.find(t=>t.id===id);return !dep||!taskAcceptance(dep,registry).accepted;});
  if(acceptance.accepted) return {id:'accepted',label:'Acceptance recorded',color:'green',waitingFor,acceptance};
  if(task.status==='accepted')return {id:'review-required',label:'Revalidation required',color:'amber',waitingFor,acceptance};
  if(task.status==='in-review')return {id:'in-review',label:'Artifact awaiting review',color:'blue',waitingFor,acceptance};
  if(task.status==='needs-revision')return {id:'needs-revision',label:'Needs revision',color:'amber',waitingFor,acceptance};
  if(issue?.state==='closed')return {id:'discussion-closed',label:'Discussion closed, acceptance pending',color:'amber',waitingFor,acceptance};
  if(issue?.assignees?.length||task.status==='claimed')return {id:'claimed',label:'Claimed',color:'blue',waitingFor,acceptance};
  return {id:'open',label:'Open to contributors',color:'green',waitingFor,acceptance};
}

export function filterTasks(registry,{role='all',query='',project='all',state='all',issues=[]}={}) {
  const search=String(query).trim().toLowerCase();
  return registry.tasks.filter(task=>{
    const issue=issues.find(item=>taskIssue(task,item));
    return (role==='all'||task.role===role)&&(project==='all'||task.projectId===project)&&(state==='all'||taskState(task,registry,issue).id===state)&&(!search||JSON.stringify([task.id,task.title,task.summary,task.skills,task.acceptanceCriteria]).toLowerCase().includes(search));
  });
}

export function normalizeExchangeIssue(raw,repo) {
  if(!raw||raw.pull_request||!Number.isInteger(raw.number)||raw.number<1)return null;
  const match=/^\[EL:(task|contribution|project)\]\s*(.*)$/i.exec(String(raw.title||''));if(!match)return null;
  const fullName=parseRepositoryURL(`https://github.com/${repo}`).fullName;
  const kind=match[1].toLowerCase();
  const taskID=/^(EL-TASK-[A-Z0-9-]+)(?=\s|$)/.exec(match[2])?.[1]||null;
  if(['task','contribution'].includes(kind)&&!taskID)return null;
  return {number:raw.number,url:`https://github.com/${fullName}/issues/${raw.number}`,kind,taskId:taskID,title:text(match[2],240),author:handle(raw.user?.login),assignees:(Array.isArray(raw.assignees)?raw.assignees:[]).map(x=>handle(x.login)).filter(Boolean).slice(0,10),state:raw.state==='closed'?'closed':'open',updatedAt:validDate(raw.updated_at)?raw.updated_at:'',comments:Math.max(0,Math.floor(Number(raw.comments)||0)),reviewStatus:'unverified-discussion'};
}

export function taskIssueMarkdown(task,project) {
  return `# ${task.id} · ${task.title}\n\nProject: ${project.title} (${project.id} v${project.version})\nTask version: ${task.version}\nStatus: ${task.status==='in-review'?'Artifact available for independent review':'Public research task. See the website for current status and scope'}.\n\n## Economic question\n\n${project.question}\n\n## Standalone deliverable\n\n${task.deliverable}\n\n## Scope\n\n${task.summary}\n\n## Acceptance criteria\n\n${task.acceptanceCriteria.map(c=>`- [ ] ${c.id}: ${c.text}`).join('\n')}\n\n## Upstream dependencies\n\n${task.dependencies.length?task.dependencies.map(id=>`- ${id}`).join('\n'):'This task defines the model used by the other tasks.'}\n\nPreparation can begin now. Acceptance requires pinned versions of the model, statement, and code dependencies.\n\n## Contribution and review\n\nCite this task ID. Describe the planned or completed work, your role, sources, how to reproduce it, and any AI use. Multiple contributors can take part. A mathematical proof requires review of the argument.\n\nCredit the contributors to each artifact, including the model, proof, formalization, code, data, and practice review.\n\nThe project owner proposed the research direction. An OpenAI assistant helped define the tasks and criteria. Scientific claims are scoped to the artifacts and their review.\n\n## Existing artifacts\n\n${task.contributions?.length?task.contributions.map(c=>`- ${c.name} · ${c.role}: ${c.artifactUrl}\n  ${c.disclosure}`).join('\n'):'No artifacts registered yet.'}\n`;
}

export function issueDraft(repo,{kind='project',title='',body=''}) {
  const fullName=parseRepositoryURL(`https://github.com/${repo}`).fullName;
  if(!['project','contribution','task','idea','conjecture'].includes(kind))throw new Error('Invalid issue kind.');
  const fullBody=String(body);const url=new URL(`https://github.com/${fullName}/issues/new`);
  url.searchParams.set('title',`[EL:${kind}] ${text(title,200)}`);url.searchParams.set('body',fullBody);
  let truncated=false;
  if(url.href.length>ISSUE_URL_LIMIT){truncated=true;url.searchParams.set('body','Paste the complete draft exported from the website or attach the exported file.\n\nStatus: public proposal awaiting review.\nInclude relevant sources, credit, and AI disclosure.');}
  return {url:url.href,fullBody,truncated};
}

export function contributionMarkdown(task,project,fields={}) {
  const mode=fields.mode==='submit'?'Submit an artifact':'Apply to contribute';
  const criteria=task.acceptanceCriteria.map(c=>`${c.id}: ${c.text}`).join('\n');
  return `# ${mode} · ${task.id}\n\nProject: ${project.title} (${project.id} v${project.version})\nTask: ${task.title} (${task.id} v${task.version})\nRelated task: ${task.issue?.url||'Awaiting a link from a maintainer'}\n\n## Credit\n\nName or GitHub handle: ${text(fields.name,160)||'To be completed'}\nRole: ${ROLES.find(r=>r.id===task.role)?.name||task.role}\n\n## Plan or artifact\n\n${text(fields.summary)||'To be completed'}\n\n## Evidence and reproduction\n\n${text(fields.artifact)||'Artifact pending at the claiming stage'}\n\n## Response to each acceptance criterion\n\n${text(fields.criteria)||criteria}\n\n## Sources and AI disclosure\n\n${text(fields.disclosure)||'To be completed'}\n\n## Scope of review\n\nMaintainers should review the artifact and evidence against the task version and record credit and versions in the repository. Multiple contributors can participate. Preserve attribution for prior work.\n`;
}

export function proposalTasks(title,selected=ROLES.map(r=>r.id)) {
  const templates={
    'economic-model':['Define the economic mechanism and model','Specify actors, timing, states, feasible sets, and economic constraints.','Specify a complete model with quantifiers and boundary cases. Cite traceable original sources.'],
    mathematics:['State a reviewable theorem and its boundary cases','Specify the assumptions and provide a step-by-step proof or counterexample.','Discharge each proof obligation with an argument. Label numerical examples and shared tools as supporting evidence.'],
    formalization:['Check and formalize a precise statement','Compare the natural-language and Lean definitions and formalize the reviewed statement.','Pin the toolchain and sources, pass CI without sorry in scope, and complete the axiom and semantic audits.'],
    software:['Implement a reproducible algorithm','Implement the agreed model and show inputs, policies, constraint residuals, and outputs.','Match a hand-calculated benchmark. Diagnose invalid or infeasible inputs. Supply code, dependencies, commands, and outputs.'],
    empirical:['Connect the model to observed data','Map model variables to data and pin the sample split and evaluation criteria.','Document sources and permissions. Prevent data leakage and report uncertainty and failures. Identify which conclusions are empirical.'],
    practice:['Review institutional fit and practical feedback','Use actual institutional rules and timing to identify missing constraints.','Name the applicable institutions, rule dates, public sources, and proposed model revisions. Label personal experience.']
  };
  return selected.filter(id=>templates[id]).map((role,index)=>({id:`LOCAL-TASK-${index+1}`,role,title:templates[role][0],scope:`For “${text(title,160)}”, ${templates[role][1]}`,acceptance:templates[role][2],obligationIds:[]}));
}

function transferSnapshot(value) {
  if(!value||typeof value!=='object'||!value.source||!value.target)return null;
  const source={},target={mapping:{}};
  for(const key of ['id','title','paperTitle','version','sourceLocation','conclusion','objects','feasibleSet','duality','limitations'])source[key]=text(value.source[key]);
  source.sourceUrl=safeEvidenceURL(value.source.sourceUrl)||'';
  source.authors=(Array.isArray(value.source.authors)?value.source.authors:typeof value.source.authors==='string'?[value.source.authors]:[]).slice(0,30).map(v=>text(v,200)).filter(Boolean);
  for(const key of ['assumptions','invariants'])source[key]=(Array.isArray(value.source[key])?value.source[key]:[]).slice(0,30).map(v=>text(v)).filter(Boolean);
  for(const key of ['id','title','domain','question','statement'])target[key]=text(value.target[key]);
  for(const key of ['objects','operations','incentives','welfare','information','resources','feasibleSet','duality'])target.mapping[key]=text(value.target.mapping?.[key]);
  target.obstructions=(Array.isArray(value.target.obstructions)?value.target.obstructions:[]).slice(0,15).map(v=>text(v)).filter(Boolean);
  return {source,target,status:'unreviewed-transfer-contract'};
}

export function normalizeProposal(value={}) {
  if(!value||typeof value!=='object')value={};
  const tasks=(Array.isArray(value.tasks)?value.tasks:[]).slice(0,12).filter(t=>t&&typeof t==='object'&&ROLES.some(r=>r.id===t.role)).map((t,i)=>({id:text(t.id,100)||`LOCAL-TASK-${i+1}`,role:t.role,title:text(t.title,200),scope:text(t.scope,5000),acceptance:text(t.acceptance,5000),obligationIds:(Array.isArray(t.obligationIds)?t.obligationIds:[]).filter(x=>typeof x==='string').slice(0,100).map(x=>text(x,100))}));
  return {schemaVersion:'1.0.0',kind:'local-research-proposal',id:text(value.id,100),version:Number.isInteger(value.version)&&value.version>0?value.version:0,title:text(value.title,200),question:text(value.question,8000),scope:text(value.scope,8000),domains:text(value.domains,500),sources:text(value.sources,5000),name:text(value.name,160),disclosure:text(value.disclosure,3000),tasks,status:'local-draft',sourceDossierId:text(value.sourceDossierId,150),sourceDossierVersion:versionText(value.sourceDossierVersion),sourceQuestionId:text(value.sourceQuestionId,150),sourceTheoremId:text(value.sourceTheoremId,150),sourceTheoremVersion:versionText(value.sourceTheoremVersion),transferContract:transferSnapshot(value.transferContract),obligations:(Array.isArray(value.obligations)?value.obligations:[]).slice(0,100).filter(o=>o&&typeof o==='object').map(o=>({id:text(o.id,150),title:text(o.title,300),statement:text(o.statement,8000),acceptance:text(o.acceptance,5000),status:['unknown','blocked','proof-required'].includes(o.status)?o.status:'proof-required'})),createdAt:validDate(value.createdAt)?value.createdAt:'',updatedAt:validDate(value.updatedAt)?value.updatedAt:''};
}

export function proposalFromDossier(dossier) {
  const title=dossier.target?.title||'Theorem transfer proposal';const tasks=proposalTasks(title);
  const proofTask=tasks.find(t=>t.role==='mathematics');
  proofTask.obligationIds=(dossier.obligations||[]).map(o=>o.id);
  proofTask.scope=`Provide evidence for each step mapping the source theorem ${dossier.source?.id||''} v${dossier.source?.version||''} to the target model.${dossier.target?.question||dossier.target?.statement||''}`;
  return normalizeProposal({title,question:dossier.target?.question||dossier.target?.statement||dossier.question?.title||'',scope:`Source theorem: ${dossier.source?.title||''}\nTarget field: ${dossier.target?.domain||''}\nThe original dossier retains its unresolved proof obligations.`,sources:[dossier.source?.sourceUrl,dossier.question?.sourceUrl].filter(Boolean).join('\n'),domains:dossier.target?.domain||'',sourceDossierId:dossier.id,sourceDossierVersion:dossier.version,sourceQuestionId:dossier.question?.id,sourceTheoremId:dossier.source?.id,sourceTheoremVersion:dossier.source?.version,transferContract:{source:dossier.source,target:dossier.target},obligations:dossier.obligations||[],tasks});
}

export function proposalMarkdown(value) {
  const p=normalizeProposal(value),contract=p.transferContract;
  const contractMarkdown=contract?`## Transfer contract snapshot awaiting review\n\nSource paper: ${contract.source.paperTitle||contract.source.title||'To be completed'}\n\nOriginal authors: ${contract.source.authors.join(', ')||'To be completed'}\n\nSource link: ${contract.source.sourceUrl||'To be completed'}\n\nSource statement: ${contract.source.conclusion||'To be completed'}\n\nLocation in source: ${contract.source.sourceLocation||'To be completed'}\n\nOriginal assumptions: \n${contract.source.assumptions.map(a=>`- ${a}`).join('\n')}\n\nSource objects: ${contract.source.objects||'To be completed'}\n\nInvariants: ${contract.source.invariants.join(', ')||'To be completed'}\n\nSource feasible set: ${contract.source.feasibleSet||'To be completed'}\n\nSource duality: ${contract.source.duality||'To be completed'}\n\nCandidate target conclusion: ${contract.target.statement||'To be completed'}\n\n${Object.entries(contract.target.mapping).map(([k,v])=>`- ${k}: ${v||'To be completed'}`).join('\n')}\n\nKnown obstructions: ${contract.target.obstructions.join(', ')||'None recorded yet'}\n\n`:'';
  return `# ${p.title||'Research proposal'}\n\nStatus: ${p.status}. Community review follows publication.\nLocal version: ${p.version}\n\n## Economic question\n\n${p.question}\n\n## Model scope and constraints\n\n${p.scope}\n\n## Fields\n\n${p.domains}\n\n## Sources\n\n${p.sources||'To be completed'}\n\n## Credit and AI disclosure\n\n${p.name||'To be completed'}\n${p.disclosure||'To be completed'}\n\n${p.sourceDossierId?`## Transfer dossier dependency\n\n${p.sourceDossierId} v${p.sourceDossierVersion}\nSource statement: ${p.sourceTheoremId} v${p.sourceTheoremVersion}\nOriginal question: ${p.sourceQuestionId||'No linked question'}\n\n`:''}${contractMarkdown}## Standalone tasks\n\n${p.tasks.map(t=>`### ${t.id} · ${t.title}\n\nRole: ${ROLES.find(r=>r.id===t.role)?.name}\n\nScope: ${t.scope}\n\nAcceptance: ${t.acceptance}\n\nLinked proof obligations: ${t.obligationIds.join(', ')||'None linked yet'}`).join('\n\n')}\n\n${p.obligations.length?`## Outstanding proof obligations\n\n${p.obligations.map(o=>`### ${o.id} · ${o.title}\n\nStatus: ${o.status}\n\n${o.statement}\n\nAcceptance: ${o.acceptance}`).join('\n\n')}\n\n`:''}Credit contributors and cite sources. GitHub issues record requests and discussions. Document acceptance and proof status separately.\n`;
}

export function readExchangeDrafts(storage=globalThis.localStorage) {
  try{const raw=JSON.parse(storage?.getItem(EXCHANGE_DRAFT_KEY)||'{}');return {working:raw.working?normalizeProposal(raw.working):null,saved:(Array.isArray(raw.saved)?raw.saved:[]).slice(0,30).map(normalizeProposal)};}catch{return {working:null,saved:[]};}
}
export function saveWorkingProposal(value,storage=globalThis.localStorage) {
  const current=readExchangeDrafts(storage), working=normalizeProposal(value);
  storage.setItem(EXCHANGE_DRAFT_KEY,JSON.stringify({schemaVersion:'1.0.0',working,saved:current.saved}));return working;
}
export function saveProposalVersion(value,storage=globalThis.localStorage,now=new Date().toISOString()) {
  const current=readExchangeDrafts(storage), normalized=normalizeProposal(value);
  const id=normalized.id||`LOCAL-PROJECT-${globalThis.crypto?.randomUUID?.()||Date.now()}`;
  const previous=current.saved.filter(p=>p.id===id);
  const version=Math.max(0,...previous.map(p=>p.version),normalized.version)+1;
  const next=normalizeProposal({...normalized,id,version,createdAt:normalized.createdAt||now,updatedAt:now});
  storage.setItem(EXCHANGE_DRAFT_KEY,JSON.stringify({schemaVersion:'1.0.0',working:next,saved:[next,...current.saved].slice(0,30)}));return next;
}
