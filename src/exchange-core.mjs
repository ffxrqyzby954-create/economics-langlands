/** Data-only helpers. Issue activity never authenticates a scientific result. */
import {parseRepositoryURL} from './community-core.mjs';

export const EXCHANGE_DRAFT_KEY = 'el-exchange-drafts-v1';
export const EXCHANGE_CACHE_KEY = 'el-exchange-public-cache-v1';
export const ROLES = [
  {id:'economic-model',name:'经济模型',person:'理论经济学家',icon:'axioms'},
  {id:'mathematics',name:'数学证明',person:'数学研究者',icon:'transfer'},
  {id:'formalization',name:'Lean 形式化',person:'形式化贡献者',icon:'proof'},
  {id:'software',name:'算法与工具',person:'软件开发者',icon:'code'},
  {id:'empirical',name:'真实数据',person:'实证研究者',icon:'empirical'},
  {id:'practice',name:'制度反馈',person:'行业实践者',icon:'feedback'}
];
export const EVIDENCE_LABELS = {
  'economic-model-and-boundary-examples':'模型与边界例',
  'mathematical-proof-or-counterexample':'数学证明或反例',
  'scoped-formal-proof':'有范围的形式化证明',
  'reproducible-implementation':'可复现实现',
  'empirical-diagnostic':'经验诊断',
  'institutional-feedback':'制度反馈'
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
  if(seen.has(task?.id))return {accepted:false,reasons:['上游依赖存在循环'],meaning:'验收需要无环依赖。'};
  const path=new Set(seen);path.add(task?.id);
  const reasons=[]; const review=task?.review;
  if(task?.status!=='accepted')return {accepted:false,reasons:['尚无仓库验收记录'],meaning:'验收只针对列出的交付物和版本。'};
  if(review?.recordOrigin!=='repository-maintainer-review')reasons.push('缺少仓库维护者审阅记录');
  if(!handle(review?.reviewedBy)||!registry?.maintainers?.includes(review.reviewedBy))reasons.push('复核者不在已发布维护者名单中');
  if(!scopedGitHubURL(review?.reviewUrl,registry?.repository,'review'))reasons.push('缺少可追溯的 GitHub PR review 链接');
  if(review?.decision!=='accepted'||review?.taskVersion!==task?.version)reasons.push('验收决定与当前任务版本不一致');
  if(!validDate(review?.reviewedAt))reasons.push('缺少有效审阅时间');
  if(!/^[a-f0-9]{40}$/i.test(review?.artifactCommit||'')||!scopedGitHubURL(review?.artifactUrl,registry?.repository,'commit')||!String(review?.artifactUrl||'').endsWith(review?.artifactCommit||'INVALID'))reasons.push('缺少固定版本的交付物');
  const expected=(Array.isArray(task?.acceptanceCriteria)?task.acceptanceCriteria:[]).map(x=>x?.id).filter(x=>typeof x==='string'&&x.length);
  if(!expected.length||!Array.isArray(review?.addressedCriteria)||new Set(review.addressedCriteria).size!==expected.length||review.addressedCriteria.length!==expected.length||expected.some(id=>!review.addressedCriteria.includes(id)))reasons.push('验收条件未全部逐项覆盖');
  const contributions=Array.isArray(task?.contributions)?task.contributions:[];
  if(!contributions.length||contributions.some(c=>!text(c?.name,160)||!text(c?.role,160)||!safeEvidenceURL(c?.artifactUrl)||!text(c?.disclosure,2000)))reasons.push('缺少完整贡献归属与交付物链接');
  const dependencyVersions=review?.dependencyVersions||{};
  for(const id of Array.isArray(task?.dependencies)?task.dependencies:[]) {
    const dep=registry?.tasks?.find(t=>t.id===id);
    if(!dep||dependencyVersions[id]!==dep.version)reasons.push(`上游 ${id} 版本未固定或已变化`);
    else if(!taskAcceptance(dep,registry,path).accepted)reasons.push(`上游 ${id} 尚未验收`);
  }
  return {accepted:reasons.length===0,reasons,meaning:'仓库审阅记录对指定版本交付物的验收；不代表任何未列明经济命题已被证明。'};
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
  if(acceptance.accepted) return {id:'accepted',label:'已记录验收',color:'green',waitingFor,acceptance};
  if(task.status==='accepted')return {id:'review-required',label:'需要重新验收',color:'amber',waitingFor,acceptance};
  if(task.status==='in-review')return {id:'in-review',label:'交付物待审阅',color:'blue',waitingFor,acceptance};
  if(task.status==='needs-revision')return {id:'needs-revision',label:'待修订',color:'amber',waitingFor,acceptance};
  if(issue?.state==='closed')return {id:'discussion-closed',label:'讨论已关闭 · 未验收',color:'amber',waitingFor,acceptance};
  if(issue?.assignees?.length||task.status==='claimed')return {id:'claimed',label:'已有参与者',color:'blue',waitingFor,acceptance};
  return {id:'open',label:'开放参与',color:'green',waitingFor,acceptance};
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
  return `# ${task.id} · ${task.title}\n\n项目：${project.title} (${project.id} v${project.version})\n任务版本：${task.version}\n状态：${task.status==='in-review'?'已有交付物，等待独立审阅':'公开研究任务；请查看网站中的当前状态与验收范围'}。\n\n## 经济问题\n\n${project.question}\n\n## 独立交付物\n\n${task.deliverable}\n\n## 工作范围\n\n${task.summary}\n\n## 验收条件\n\n${task.acceptanceCriteria.map(c=>`- [ ] ${c.id}: ${c.text}`).join('\n')}\n\n## 上游接口\n\n${task.dependencies.length?task.dependencies.map(id=>`- ${id}`).join('\n'):'无；本任务确定其他任务使用的模型接口。'}\n\n可先准备材料；正式验收须固定所依赖的模型、命题或代码版本。\n\n## 贡献与复核\n\n请引用本任务 ID，说明计划或提交成果、贡献角色、来源、复现路径及 AI 使用情况。认领不授予独占权，议题关闭不代表数学证明成立。\n\n贡献署名随实际交付物记录；模型、证明、形式化、代码、数据和实践反馈分别归属。\n\n原始方向：用户提出。任务拆解与验收接口：OpenAI assistant 辅助整理。科学成果以实际交付物及审阅范围为准。\n\n## 现有交付物\n\n${task.contributions?.length?task.contributions.map(c=>`- ${c.name} · ${c.role}: ${c.artifactUrl}\n  ${c.disclosure}`).join('\n'):'尚无已登记交付物。'}\n`;
}

export function issueDraft(repo,{kind='project',title='',body=''}) {
  const fullName=parseRepositoryURL(`https://github.com/${repo}`).fullName;
  if(!['project','contribution','task'].includes(kind))throw new Error('Invalid issue kind.');
  const fullBody=String(body);const url=new URL(`https://github.com/${fullName}/issues/new`);
  url.searchParams.set('title',`[EL:${kind}] ${text(title,200)}`);url.searchParams.set('body',fullBody);
  let truncated=false;
  if(url.href.length>7500){truncated=true;url.searchParams.set('body','请将网站导出的完整研究草稿粘贴到这里，或附上导出的文件。\n\n状态：公开提案，尚未验收。\n请保留任务 ID、贡献归属、验收条件、来源和 AI 披露。');}
  return {url:url.href,fullBody,truncated};
}

export function contributionMarkdown(task,project,fields={}) {
  const mode=fields.mode==='submit'?'提交交付物':'申请参与 / 认领';
  const criteria=task.acceptanceCriteria.map(c=>`${c.id}: ${c.text}`).join('\n');
  return `# ${mode} · ${task.id}\n\n项目：${project.title} (${project.id} v${project.version})\n任务：${task.title} (${task.id} v${task.version})\n关联任务：${task.issue?.url||'待维护者关联任务议题'}\n\n## 贡献归属\n\n姓名 / GitHub：${text(fields.name,160)||'待填写'}\n角色：${ROLES.find(r=>r.id===task.role)?.name||task.role}\n\n## 计划或交付物\n\n${text(fields.summary)||'待填写'}\n\n## 证据与复现路径\n\n${text(fields.artifact)||'认领阶段尚无交付物'}\n\n## 验收条件逐项回应\n\n${text(fields.criteria)||criteria}\n\n## 来源与 AI 使用披露\n\n${text(fields.disclosure)||'待填写'}\n\n## 审阅边界\n\n本议题是贡献请求，不是验收记录。请维护者按任务版本核对交付物和证据范围，并在合并后的仓库记录中署名与记录版本。共同贡献允许多人参与；任何既有成果的原始归属应保留。\n`;
}

export function proposalTasks(title,selected=ROLES.map(r=>r.id)) {
  const templates={
    'economic-model':['定义经济机制与模型','写清参与者、时序、状态、可行域与全部经济约束。','模型定义完整，包含全部量词和边界例；原始来源可追溯。'],
    mathematics:['提出可审阅的定理与反例边界','把经济洞见转成含完整条件的命题，并提供逐步证明或反例。','证明义务逐项偿付；不能以数值例或共同工具标签替代证明。'],
    formalization:['核对并形式化一个明确命题','对照自然语言与 Lean 定义，形式化已经审阅的命题。','固定工具链和源码版本；CI 成功，验收范围无 sorry，公理审计与语义复核完整。'],
    software:['实现可复现算法与工具','实现已约定的模型，并展示输入、策略、约束残差与输出。','手算基准一致，异常与不可行输入有诊断；代码、依赖、命令及输出可复现。'],
    empirical:['将模型接到真实数据','定义模型变量到数据的映射，固定样本划分与评估标准。','数据来源和许可清楚；无信息泄漏，报告不确定性及失效情形；经验结果与数学结论分开。'],
    practice:['检查制度适用性与实践反馈','从真实制度与业务时序出发，找出模型遗漏的约束。','标明适用对象、规则日期、公开来源及具体模型修订建议；个人经验单独标记。']
  };
  return selected.filter(id=>templates[id]).map((role,index)=>({id:`LOCAL-TASK-${index+1}`,role,title:templates[role][0],scope:`围绕“${text(title,160)}”：${templates[role][1]}`,acceptance:templates[role][2],obligationIds:[]}));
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
  const title=dossier.target?.title||'定理迁移研究提案';const tasks=proposalTasks(title);
  const proofTask=tasks.find(t=>t.role==='mathematics');
  proofTask.obligationIds=(dossier.obligations||[]).map(o=>o.id);
  proofTask.scope=`对源定理 ${dossier.source?.id||''} v${dossier.source?.version||''} 到目标模型的映射逐项给出证据。${dossier.target?.question||dossier.target?.statement||''}`;
  return normalizeProposal({title,question:dossier.target?.question||dossier.target?.statement||dossier.question?.title||'',scope:`源定理：${dossier.source?.title||''}\n目标领域：${dossier.target?.domain||''}\n来源档案保持原有的未解决证明义务。`,sources:[dossier.source?.sourceUrl,dossier.question?.sourceUrl].filter(Boolean).join('\n'),domains:dossier.target?.domain||'',sourceDossierId:dossier.id,sourceDossierVersion:dossier.version,sourceQuestionId:dossier.question?.id,sourceTheoremId:dossier.source?.id,sourceTheoremVersion:dossier.source?.version,transferContract:{source:dossier.source,target:dossier.target},obligations:dossier.obligations||[],tasks});
}

export function proposalMarkdown(value) {
  const p=normalizeProposal(value),contract=p.transferContract;
  const contractMarkdown=contract?`## 迁移契约快照（未审阅）\n\n源论文：${contract.source.paperTitle||contract.source.title||'待补充'}\n\n原始作者：${contract.source.authors.join('；')||'待补充'}\n\n来源链接：${contract.source.sourceUrl||'待补充'}\n\n源命题：${contract.source.conclusion||'待补充'}\n\n原文位置：${contract.source.sourceLocation||'待补充'}\n\n原始假设：\n${contract.source.assumptions.map(a=>`- ${a}`).join('\n')}\n\n源对象：${contract.source.objects||'待补充'}\n\n不变量：${contract.source.invariants.join('；')||'待补充'}\n\n源可行域：${contract.source.feasibleSet||'待补充'}\n\n源对偶关系：${contract.source.duality||'待补充'}\n\n目标候选结论：${contract.target.statement||'待补充'}\n\n${Object.entries(contract.target.mapping).map(([k,v])=>`- ${k}：${v||'待补充'}`).join('\n')}\n\n已知阻碍：${contract.target.obstructions.join('；')||'尚未列出；不等于没有阻碍'}\n\n`:'';
  return `# ${p.title||'研究提案'}\n\n状态：${p.status}；公开后仍需社区复核。\n本地版本：${p.version}\n\n## 经济问题\n\n${p.question}\n\n## 模型范围与约束\n\n${p.scope}\n\n## 领域\n\n${p.domains}\n\n## 来源\n\n${p.sources||'待补充'}\n\n## 贡献归属与 AI 披露\n\n${p.name||'待填写'}\n${p.disclosure||'待填写'}\n\n${p.sourceDossierId?`## 迁移档案依赖\n\n${p.sourceDossierId} v${p.sourceDossierVersion}\n源命题：${p.sourceTheoremId} v${p.sourceTheoremVersion}\n原问题：${p.sourceQuestionId||'无关联问题'}\n\n`:''}${contractMarkdown}## 可独立贡献的任务\n\n${p.tasks.map(t=>`### ${t.id} · ${t.title}\n\n角色：${ROLES.find(r=>r.id===t.role)?.name}\n\n范围：${t.scope}\n\n验收：${t.acceptance}\n\n关联证明义务：${t.obligationIds.join(', ')||'尚未关联'}`).join('\n\n')}\n\n${p.obligations.length?`## 保留的证明义务\n\n${p.obligations.map(o=>`### ${o.id} · ${o.title}\n\n状态：${o.status}\n\n${o.statement}\n\n验收：${o.acceptance}`).join('\n\n')}\n\n`:''}任何贡献都保留来源与署名。GitHub 议题只登记请求与讨论，验收与数学证明状态须另行记录。\n`;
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
