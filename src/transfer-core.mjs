import {isStochastic, multiply} from './core.mjs';
import {safeExternalURL} from './explorer-core.mjs';

// Candidate discovery is retrieval. A transfer contract records proof obligations.
// Neither source annotations nor numerical diagnostics can discharge them.
export const TRANSFER_STORAGE_KEY = 'el-transfer-dossiers-v1';
export const TRANSFER_SCHEMA_VERSION = '1.0';
export const OBLIGATION_STATES = ['unknown','proof-required','blocked'];
export const CONSTRAINT_KINDS = ['incentives','welfare','information','resources'];
const plain = value => typeof value === 'string' ? value.trim() : '';
const lines = value => Array.isArray(value) ? value.filter(x=>typeof x==='string').map(plain).filter(Boolean) : plain(value).split(/\n/).map(plain).filter(Boolean);
const copy = value => JSON.parse(JSON.stringify(value));
const bounded = value => plain(value).slice(0,12000);
const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,160}$/;

export function sourceContract(paper = {}, template = null) {
  const p=template || paper;
  return {
    id:plain(p.id)||'custom-source', version:plain(p.version)||'1.0.0',
    title:bounded(p.title),paperTitle:bounded(p.paperTitle||p.title),venue:plain(p.venue),authors:lines(p.authors).slice(0,30),
    sourceUrl:safeExternalURL(p.sourceUrl)||'', sourceLocation:bounded(p.sourceLocation),
    conclusion:bounded(p.conclusion), assumptions:lines(p.assumptions).slice(0,30),
    objects:bounded(p.objects),invariants:lines(p.invariants).slice(0,20),
    duality:bounded(p.duality),feasibleSet:bounded(p.feasibleSet),
    tools:lines(p.tools).slice(0,20),domains:lines(p.domains).slice(0,20),
    templateId:template?.id||plain(p.templateId)||null, annotationStatus:template?'curated-contract':'unreviewed-annotation',
    limitations:bounded(p.limitations),
    references:(p.references||[]).filter(r=>safeExternalURL(r.url)).map(r=>({label:bounded(r.label),url:safeExternalURL(r.url)})).slice(0,8)
  };
}

export function targetContract(target = {}) {
  const mapping={};
  for(const key of ['objects','operations','incentives','welfare','information','resources','feasibleSet','duality']) mapping[key]=bounded(target.mapping?.[key]);
  return {id:plain(target.id)||'custom-target',title:bounded(target.title),domain:bounded(target.domain),question:bounded(target.question),statement:bounded(target.statement),mapping,obstructions:lines(target.obstructions).slice(0,15)};
}

// Match pre-English drafts against the exact statement they originally saved.
function legacyObligationStatement(row, source, target) {
  const {id, kind} = row;
  if (kind === 'assumption' && id !== 'ASM-00') return `在目标模型中证明：${source.assumptions[Number(id.slice(4)) - 1]}`;
  return {
    'SRC-01': `为“${source.title || '源命题'}”给出原文命题编号、版本、完整量词和结论；核对这里的概括没有加强原结论。`,
    'ASM-00': '当前源命题尚无假设清单；先定位原文并逐项提取必要假设。',
    'MAP-01': `构造源对象到“${target.title || '目标模型'}”的映射 T，证明定义域、陪域和参数识别正确；明确只需可行性嵌入还是需要双向等价。`,
    'OPS-01': '列出信息处理、策略偏离、随机化和模型组合操作，并证明 T(f∘g)=T(f)∘T(g) 在所声明的操作类上成立。',
    'FEAS-01': '证明每个被迁移的源可行对象仍满足目标全部约束；若声称相同最优值，另外证明目标可行对象能够回传。',
    'INC-01': '对每个玩家、私有类型、可观察历史和允许偏离，证明目标的收益差与原激励不等式相容；单人决策的“无需战略激励”也须说明对象为何确实是单个决策者。',
    'WEL-01': '证明目标福利/损失与源目标的对应关系，例如 W_target(Tx)=W_source(x)，或足以保持所需比较方向的单调关系。',
    'INF-01': '证明共同状态与先验、可测性、信号可获得性和决策时序相容；映射不允许使用决策时尚未观察的信息。',
    'RES-01': '对每条预算、资本、参与或容量约束，证明映射后的资源使用仍可行；区分事前期望、逐状态与中期条件约束。',
    'DUAL-01': '若迁移依赖对偶，写出原始/对偶可行映射并证明弱对偶、所需强对偶与达到性；不需要对偶时说明原证明哪一步可完全避免它。',
    'CLM-01': `在前述义务下，严格推出候选结论：${(target.statement || '待填写目标命题').replace(/[。.]+$/, '')}。说明映射是否引入了新假设或改变结论强度。`
  }[id];
}

export function generateObligations(source, target, prior = []) {
  const rows=[];
  const add=(id,kind,title,statement,acceptance)=>rows.push({id,kind,title,statement,acceptance,status:'unknown',evidence:''});
  add('SRC-01','source','Pin the source statement and quantifiers',`For “${source.title||'source theorem'}”, cite the exact statement and version and give the full quantifiers and conclusion. Check that the summary preserves the strength of the source result.`,'Give a traceable citation and check each quantifier against the original theorem.');
  source.assumptions.forEach((a,i)=>add(`ASM-${String(i+1).padStart(2,'0')}`,'assumption',`Transfer source assumption ${i+1}`,`Prove this in the target model: ${a}`,'Specify target objects, parameter ranges, and derivation. State any added restrictions.'));
  if(!source.assumptions.length) add('ASM-00','assumption','Recover the original assumptions','Locate the source theorem and list its assumptions.','Cite where each assumption enters the original statement.');
  add('MAP-01','mapping','Define the object map and its direction',`Construct a map T from the source objects to “${target.title||'target model'}”. Verify its domain, codomain, and parameter correspondence. Specify whether it gives an embedding or an equivalence.`,'Give the formula for T and its quantifiers. An existence result needs a feasible map. Equality of optima also needs a reverse map or an equivalent certificate.');
  add('OPS-01','operations','Preserve allowed operations and composition','List the information treatments, strategy deviations, randomizations, and model compositions. Prove T(f∘g)=T(f)∘T(g) on the stated class.','Specify implementable operations and verify the equality for each class.');
  add('FEAS-01','feasibleSet','Prove feasible set inclusion or equivalence','Show that each mapped feasible source object satisfies every target constraint. To claim equal optima, also prove that feasible target objects can be mapped back.','Prove set inclusion against all target constraints, including newly added ones.');
  add('INC-01','incentives','Preserve incentives and feasible deviations','For every player, private type, observed history, and feasible deviation, show how the target payoff difference relates to the original incentive inequality. Explain why single-agent cases have only one decision-maker.','Specify deviations and conditional information. Verify incentive compatibility under private information explicitly.');
  add('WEL-01','welfare','Preserve welfare comparisons','Relate target welfare or loss to the source objective, for example by W_target(Tx)=W_source(x) or an order-preserving relation strong enough for the comparison.','Check preferences, aggregation weights, risk attitudes, and transfers. Establish the welfare comparison under the stated information change.');
  add('INF-01','information','Preserve information, priors, and timing','Verify the common state and prior, measurability, available signals, and timing. Use only information available when each decision is made.','Specify the full information structure and implementation. State separate conditions for private signals, commitment, and information costs.');
  add('RES-01','resources','Preserve resource and budget constraints','Check feasibility under each budget, capital, participation, and capacity constraint. Distinguish ex ante expectations, statewise bounds, and interim conditional constraints.','Relate each target constraint to its source counterpart, with a separate argument for per-signal and path constraints.');
  add('DUAL-01','duality','Check duality and optimality certificates','If the transfer uses duality, provide feasible primal and dual maps and prove the required forms of duality and attainment. Otherwise identify the proof step that avoids duality.','Provide the certificate and contact conditions or a direct proof.');
  add('CLM-01','conclusion','Derive the target statement and specify its scope',`Discharge the obligations and derive the candidate conclusion: ${(target.statement||'Target statement to be specified').replace(/[。.]+$/,'')}. State any new assumptions or changes in the strength of the conclusion.`,'Give the deduction from source theorem to target. Check novelty and open status with separate literature reviews.');
  const old=new Map(prior.map(o=>[o.id,o]));
  for (const row of rows) {
    const saved = old.get(row.id);
    if (saved?.evidence && typeof saved.statement === 'string' &&
        (saved.statement === row.statement || saved.statement === legacyObligationStatement(row, source, target))) {
      row.evidence = bounded(saved.evidence);
      row.status = saved.status === 'blocked' ? 'blocked' : 'proof-required';
    }
  }
  if(target.obstructions.length) rows.push({id:'OBS-01',kind:'obstruction',title:'Address known obstructions',statement:target.obstructions.join('\n'),acceptance:'Revise the target or prove how to overcome the obstruction before claiming transfer.',status:'blocked',evidence:''});
  return rows;
}

export function createDossier(source, target, {id, question=null, now=new Date().toISOString()} = {}) {
  const s=sourceContract(source),t=targetContract(target);
  const dossierId=id||`transfer-${globalThis.crypto?.randomUUID?.()||Date.now().toString(36)}`;
  if(!idPattern.test(dossierId))throw new Error('Invalid transfer dossier ID.');
  const q=question?{id:plain(question.id),title:bounded(question.title),sourceUrl:safeExternalURL(question.sourceUrl)||'',status:plain(question.status),currentOpenStatus:plain(question.currentOpenStatus)||'not_reviewed'}:null;
  return {schemaVersion:TRANSFER_SCHEMA_VERSION,id:dossierId,version:1,source:s,target:t,question:q,obligations:generateObligations(s,t),status:t.obstructions.length?'blocked':'proof-required',createdAt:now,updatedAt:now,history:[{version:1,at:now,action:'Transfer contract created. Proof obligations are open.'}]};
}

export function reviseDossier(dossier,{source=dossier.source,target=dossier.target,evidence={}}={},now=new Date().toISOString()) {
  const next=copy(dossier),s=sourceContract(source),t=targetContract(target);
  const contractChanged=JSON.stringify(s)!==JSON.stringify(dossier.source)||JSON.stringify(t)!==JSON.stringify(dossier.target);
  next.source=s;next.target=t;next.version=Number(dossier.version||0)+1;next.updatedAt=now;
  next.obligations=generateObligations(s,t,contractChanged?[]:dossier.obligations);
  for(const o of next.obligations){if(!contractChanged&&evidence[o.id]!==undefined){o.evidence=bounded(evidence[o.id]);if(o.status!=='blocked')o.status=o.evidence?'proof-required':'unknown';}}
  next.status=t.obstructions.length?'blocked':'proof-required';
  next.history=[...(dossier.history||[]),{version:next.version,at:now,action:contractChanged?'Source or target contract revised. Recheck the previous proof references.':'Proof references recorded and awaiting review.'}].slice(-30);
  return next;
}

export function assessDossier(dossier, library=null) {
  const missing=[];
  for(const [key,label] of [['conclusion','Source conclusion'],['sourceLocation','Location in the original source'],['objects','Source objects'],['feasibleSet','Source feasible set']])if(!plain(dossier.source?.[key]))missing.push(label);
  if(!dossier.source?.assumptions?.length)missing.push('Source assumptions');
  if(!dossier.source?.invariants?.length)missing.push('Invariants');
  for(const key of ['objects','operations','feasibleSet',...CONSTRAINT_KINDS])if(!plain(dossier.target?.mapping?.[key]))missing.push(`Target mapping ${key}`);
  if(!plain(dossier.target?.statement))missing.push('Candidate target statement');
  const obligations=dossier.obligations||[];
  for(const kind of CONSTRAINT_KINDS)if(!obligations.some(o=>o.kind===kind))missing.push(`Required proof obligation ${kind}`);
  const template=library?.templates?.find(t=>t.id===dossier.source?.templateId);
  const stale=Boolean(dossier.source?.templateId&&library&&(!template||template.version!==dossier.source.version));
  const comparable=s=>{const x=sourceContract(s);delete x.annotationStatus;delete x.templateId;return x;};
  const sourceEdited=Boolean(template&&JSON.stringify(comparable(template))!==JSON.stringify(comparable(dossier.source)));
  const blocked=obligations.some(o=>o.status==='blocked')||Boolean(dossier.target?.obstructions?.length);
  return {status:stale||sourceEdited?'revalidation-required':blocked?'blocked':missing.length?'needs-specification':'proof-required',missing,stale,sourceEdited,blocked,total:obligations.length,references:obligations.filter(o=>plain(o.evidence)).length,proved:0};
}

export function discoverCandidates(source, questions, {query='',domain='',limit=12}={}) {
  const tools=new Set(source.tools||[]), q=plain(query).toLowerCase();
  return (questions||[]).filter(x=>x&&x.historical!==true&&!['excluded','resolved','closed'].includes(x.status)&&!['resolved','closed','no-longer-open'].includes(x.currentOpenStatus)).map(x=>{
    const overlap=(x.toolIds||[]).filter(t=>tools.has(t));
    const haystack=[x.title,x.statement,...(x.domains||[])].join(' ').toLowerCase();
    return {question:x,sharedTools:overlap,retrievalScore:overlap.length,reason:overlap.length?'A shared tool was found. Check the hypotheses and model structure before transferring a result.':'Text match awaiting structural review.',status:'research-lead'};
  }).filter(x=>(q?`${x.question.title} ${x.question.statement} ${(x.question.domains||[]).join(' ')}`.toLowerCase().includes(q):x.sharedTools.length>0)&&(!domain||(x.question.domains||[]).some(d=>d.includes(domain))))
    .sort((a,b)=>b.retrievalScore-a.retrievalScore||a.question.id.localeCompare(b.question.id)).slice(0,Math.max(0,Math.min(limit,50)));
}

export function verifyFiniteWitness({E,F,G,policy,prior,payoff=null,resource=null}, tolerance=1e-10) {
  if(!Number.isFinite(tolerance)||tolerance<=0||tolerance>1e-6)throw new Error('Invalid numerical tolerance.');
  for(const [name,value] of Object.entries({E,F,G,policy}))if(!isStochastic(value,tolerance))throw new Error(`${name} must be a finite nonnegative row-stochastic matrix.`);
  if(E.length>100||E[0].length>100||F.length>100||F[0].length>100||G.length>100||G[0].length>100||policy.length>100||policy[0].length>100)throw new Error('Each matrix dimension must be at most 100.');
  if(E.length!==F.length||E[0].length!==G.length||G[0].length!==F[0].length||F[0].length!==policy.length)throw new Error('The dimensions of E, F, G, and the policy are incompatible.');
  if(!Array.isArray(prior)||prior.length!==E.length||prior.some(v=>!Number.isFinite(v)||v<0)||Math.abs(prior.reduce((a,b)=>a+b,0)-1)>tolerance)throw new Error('The prior must be a probability vector with one entry per state.');
  const generated=multiply(E,G),lift=multiply(G,policy),source=multiply(F,policy),target=multiply(E,lift);
  const kernelResidual=Math.max(...F.flatMap((row,i)=>row.map((v,j)=>Math.abs(v-generated[i][j]))));
  const sourceLaw=source.map((row,i)=>row.map(v=>v*prior[i])),targetLaw=target.map((row,i)=>row.map(v=>v*prior[i]));
  const lawResidual=Math.max(...sourceLaw.flatMap((row,i)=>row.map((v,j)=>Math.abs(v-targetLaw[i][j]))));
  const evaluate=(values,name)=>{
    if(values===null)return null;
    if(!Array.isArray(values)||values.length!==E.length||values.some(row=>!Array.isArray(row)||row.length!==policy[0].length||row.some(v=>!Number.isFinite(v))))throw new Error(`${name} must be a finite state-by-action matrix.`);
    const value=law=>law.reduce((sum,row,i)=>sum+row.reduce((s,v,j)=>s+v*values[i][j],0),0);
    const a=value(sourceLaw),b=value(targetLaw);if(!Number.isFinite(a)||!Number.isFinite(b))throw new Error(`${name} has an expectation outside the numeric range. Rescale the input.`);
    return {source:a,target:b,residual:Math.abs(a-b)};
  };
  return {kind:'numerical-instance',passed:kernelResidual<=tolerance&&lawResidual<=tolerance,kernelResidual,lawResidual,tolerance,F:copy(F),generatedF:generated,lift,sourceLaw,targetLaw,payoff:evaluate(payoff,'Welfare'),resource:evaluate(resource,'Resources'),provesGeneralTheorem:false,note:'This diagnostic checks the given finite matrices and shared state–action functions. Private incentives, conditional constraints, information costs, and economic interpretation require separate review.'};
}

export function validateDossier(value) {
  if(!value||value.schemaVersion!==TRANSFER_SCHEMA_VERSION||!idPattern.test(value.id||''))throw new Error('Invalid transfer dossier format or ID.');
  if(!Number.isInteger(value.version)||value.version<1||!value.source||!value.target||!Array.isArray(value.obligations)||value.obligations.length>80)throw new Error('The dossier needs a version, source, target, and proof obligations.');
  if(!Array.isArray(value.history)||value.history.length>30)throw new Error('Invalid transfer version history.');
  const source=sourceContract(value.source),target=targetContract(value.target);
  const canonical=generateObligations(source,target,value.obligations);
  // Rebuild the mandatory ledger; imported status strings cannot certify a proof.
  return {...copy(value),source,target,obligations:canonical,status:target.obstructions.length?'blocked':'proof-required',question:value.question?{id:plain(value.question.id),title:bounded(value.question.title),sourceUrl:safeExternalURL(value.question.sourceUrl)||'',status:plain(value.question.status),currentOpenStatus:plain(value.question.currentOpenStatus)||'not_reviewed'}:null};
}

export function readTransferDrafts(storage=globalThis.localStorage) {
  try{const data=JSON.parse(storage?.getItem(TRANSFER_STORAGE_KEY)||'{}');if(data.schemaVersion!==TRANSFER_SCHEMA_VERSION||!Array.isArray(data.items))return [];
    return data.items.slice(0,30).flatMap(x=>{try{return [validateDossier(x)];}catch{return [];}});
  }catch{return [];}
}
export function getSavedDossier(id,storage=globalThis.localStorage){return readTransferDrafts(storage).find(x=>x.id===id)||null;}
export function saveTransferDraft(dossier,storage=globalThis.localStorage){const value=validateDossier(dossier);if(!storage?.setItem)throw new Error('Browser storage is unavailable. Export the dossier.');const items=[value,...readTransferDrafts(storage).filter(x=>x.id!==value.id)].slice(0,30);storage.setItem(TRANSFER_STORAGE_KEY,JSON.stringify({schemaVersion:TRANSFER_SCHEMA_VERSION,items}));return value;}

export function publicDossier(dossier) {
  const d=validateDossier(dossier);
  // Explicit allowlist: no uploaded files, full text, analysis excerpts, or browser metadata.
  return {schemaVersion:d.schemaVersion,id:d.id,version:d.version,source:d.source,target:d.target,question:d.question,obligations:d.obligations.map(o=>({id:o.id,kind:o.kind,title:o.title,statement:o.statement,acceptance:o.acceptance,status:o.status,evidence:o.evidence})),status:d.status,createdAt:plain(d.createdAt),updatedAt:plain(d.updatedAt),history:d.history.map(h=>({version:Number(h.version),at:plain(h.at),action:bounded(h.action)})),interpretation:'Candidate transfer and unreviewed proof obligations. No proof certification; source text and uploaded files excluded.'};
}
export function dossierMarkdown(dossier) {
  const d=publicDossier(dossier);
  return `# Transfer proposal: ${d.source.title} / ${d.target.title}\n\nDossier ${d.id} · v${d.version}\n\nStatus: candidate transfer awaiting proof.\n\n## Source statement\n\n${d.source.paperTitle}\n\nOriginal authors: ${d.source.authors.join(', ')||'To be completed'}\n\nSource: ${d.source.sourceUrl||'To be completed'}\n\nLocation: ${d.source.sourceLocation||'To be completed'}\n\nStatement: ${d.source.conclusion||'To be completed'}\n\n### Original assumptions\n\n${d.source.assumptions.map(x=>`- ${x}`).join('\n')}\n\n### Mathematical structure\n\nObjects: ${d.source.objects}\n\nInvariants: ${d.source.invariants.join(', ')}\n\nFeasible set: ${d.source.feasibleSet}\n\nDuality: ${d.source.duality}\n\n## Candidate target\n\n${d.target.question}\n\n${d.target.statement}\n\n${Object.entries(d.target.mapping).map(([k,v])=>`- ${k}: ${v||'To be specified'}`).join('\n')}\n\n## Proof obligations\n\n${d.obligations.map(o=>`### ${o.id} · ${o.title}\n\n${o.statement}\n\nAcceptance: ${o.acceptance}\n\nStatus: ${o.status}\n\nProof reference: ${o.evidence||'None recorded'}`).join('\n\n')}\n\n## Credit and disclosure\n\nProposer: to be completed\n\nAI use and contributions: to be completed\n\nThe draft contains the contributor’s annotations. Review them against the original paper before publication.\n`;
}

export function transferIssueURL(repo,dossier) {
  if(!/^[\w.-]+\/[\w.-]+$/.test(repo)||repo.includes('..'))throw new Error('Invalid GitHub repository.');
  const body=dossierMarkdown(dossier),title=`[EL:transfer] ${dossier.source.title} / ${dossier.target.title}`.slice(0,180);
  const base=`https://github.com/${repo}/issues/new?title=${encodeURIComponent(title)}`;
  const full=`${base}&body=${encodeURIComponent(body)}`;
  const truncated=full.length>7000;
  return {url:truncated?`${base}&body=${encodeURIComponent(`Transfer proposal ${dossier.id} · v${dossier.version}\n\nAttach the exported Markdown or JSON to this issue or paste in the complete transfer contract.\n\nThe candidate transfer awaits proof. Credit contributors and disclose AI use.`)}`:full,fullBody:body,truncated};
}

export function validateTransferLibrary(library) {
  if(!library||library.schemaVersion!==TRANSFER_SCHEMA_VERSION||!Array.isArray(library.templates))return ['Invalid transfer template library.'];
  const errors=[],ids=new Set();
  for(const t of library.templates){
    if(!t||!idPattern.test(t.id||'')){errors.push('Invalid transfer template ID.');continue;}
    if(ids.has(t.id))errors.push(`${t.id}: duplicate template ID.`);ids.add(t.id);
    if(!/^\d+\.\d+\.\d+$/.test(t.version||''))errors.push(`${t.id}: missing valid version.`);
    for(const key of ['title','paperTitle','sourceLocation','conclusion','objects','duality','feasibleSet','limitations'])if(!plain(t[key]))errors.push(`${t.id}: missing ${key}.`);
    if(!safeExternalURL(t.sourceUrl))errors.push(`${t.id}: invalid source URL.`);
    for(const key of ['assumptions','invariants','tools'])if(!Array.isArray(t[key])||!t[key].length||t[key].some(v=>!plain(v)))errors.push(`${t.id}: ${key} is invalid.`);
    if(!Array.isArray(t.targets)||!t.targets.length){errors.push(`${t.id}: missing target contract.`);continue;}
    const targetIds=new Set();
    for(const target of t.targets){
      if(!idPattern.test(target.id||'')||targetIds.has(target.id))errors.push(`${t.id}: invalid or duplicate target ID.`);targetIds.add(target.id);
      for(const key of ['title','domain','question','statement'])if(!plain(target[key]))errors.push(`${t.id}/${target.id}: missing ${key}.`);
      for(const key of ['objects','operations','feasibleSet','duality',...CONSTRAINT_KINDS])if(!plain(target.mapping?.[key]))errors.push(`${t.id}/${target.id}: missing ${key} mapping.`);
      if(!Array.isArray(target.obstructions))errors.push(`${t.id}/${target.id}: missing obstruction list.`);
    }
  }
  return errors;
}
