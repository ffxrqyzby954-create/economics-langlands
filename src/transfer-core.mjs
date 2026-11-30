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

export function generateObligations(source, target, prior = []) {
  const rows=[];
  const add=(id,kind,title,statement,acceptance)=>rows.push({id,kind,title,statement,acceptance,status:'unknown',evidence:''});
  add('SRC-01','source','固定原命题及量词',`为“${source.title||'源命题'}”给出原文命题编号、版本、完整量词和结论；核对这里的概括没有加强原结论。`,'可定位的原文 + 逐项量词核对；摘要或工具标签不满足此项。');
  source.assumptions.forEach((a,i)=>add(`ASM-${String(i+1).padStart(2,'0')}`,'assumption',`迁移原假设 ${i+1}`,`在目标模型中证明：${a}`,'明确目标对象、参数域和完整推导；指出是否增加了限制。'));
  if(!source.assumptions.length) add('ASM-00','assumption','补齐原始假设','当前源命题尚无假设清单；先定位原文并逐项提取必要假设。','假设可定位到原命题；无法仅凭题名判断适用性。');
  add('MAP-01','mapping','定义对象对应及适用方向',`构造源对象到“${target.title||'目标模型'}”的映射 T，证明定义域、陪域和参数识别正确；明确只需可行性嵌入还是需要双向等价。`,'写出 T 的公式及量词；存在性转移需可行映射，最优值相等还需反向覆盖或等价证书。');
  add('OPS-01','operations','保留允许的操作与复合','列出信息处理、策略偏离、随机化和模型组合操作，并证明 T(f∘g)=T(f)∘T(g) 在所声明的操作类上成立。','逐类给出可执行操作与等式；换变量或工具标签不构成复合证明。');
  add('FEAS-01','feasibleSet','证明可行域包含或等价','证明每个被迁移的源可行对象仍满足目标全部约束；若声称相同最优值，另外证明目标可行对象能够回传。','集合包含的完整证明；所有新约束均被列明，不可用已检查的一部分代替。');
  add('INC-01','incentives','保留激励与真实偏离','对每个玩家、私有类型、可观察历史和允许偏离，证明目标的收益差与原激励不等式相容；单人决策的“无需战略激励”也须说明对象为何确实是单个决策者。','明确偏离集和条件信息；联合状态—行动分布相同本身不证明私有信息下的激励相容。');
  add('WEL-01','welfare','保留福利及比较方向','证明目标福利/损失与源目标的对应关系，例如 W_target(Tx)=W_source(x)，或足以保持所需比较方向的单调关系。','核对效用、聚合权重、风险偏好与转移支付；不能从信息增加直接跳到社会福利改善。');
  add('INF-01','information','保留信息、先验和时序','证明共同状态与先验、可测性、信号可获得性和决策时序相容；映射不允许使用决策时尚未观察的信息。','完整信息结构与实现方案；对私人信号、承诺和信息成本单独给出条件。');
  add('RES-01','resources','保留资源与预算约束','对每条预算、资本、参与或容量约束，证明映射后的资源使用仍可行；区分事前期望、逐状态与中期条件约束。','逐条写出目标约束及其与源约束的关系；不能以相同期望替代逐信号或路径约束。');
  add('DUAL-01','duality','核对对偶与最优性证书的角色','若迁移依赖对偶，写出原始/对偶可行映射并证明弱对偶、所需强对偶与达到性；不需要对偶时说明原证明哪一步可完全避免它。','明确证书与接触条件，或给出“不依赖对偶”的证明路径说明。');
  add('CLM-01','conclusion','推出目标命题并限定范围',`在前述义务下，严格推出候选结论：${(target.statement||'待填写目标命题').replace(/[。.]+$/,'')}。说明映射是否引入了新假设或改变结论强度。`,'写出从源定理到目标结论的逐步演绎；新颖性和当前未解状态分别进行文献复核。');
  const old=new Map(prior.map(o=>[o.id,o]));
  for(const row of rows){const o=old.get(row.id);if(o&&o.statement===row.statement&&o.evidence){row.evidence=bounded(o.evidence);row.status=o.status==='blocked'?'blocked':'proof-required';}}
  if(target.obstructions.length) rows.push({id:'OBS-01',kind:'obstruction',title:'处理已知阻碍',statement:target.obstructions.join('\n'),acceptance:'修正目标或给出解决阻碍的论证；在此之前不能宣称迁移成立。',status:'blocked',evidence:''});
  return rows;
}

export function createDossier(source, target, {id, question=null, now=new Date().toISOString()} = {}) {
  const s=sourceContract(source),t=targetContract(target);
  const dossierId=id||`transfer-${globalThis.crypto?.randomUUID?.()||Date.now().toString(36)}`;
  if(!idPattern.test(dossierId))throw new Error('迁移记录 ID 无效。');
  const q=question?{id:plain(question.id),title:bounded(question.title),sourceUrl:safeExternalURL(question.sourceUrl)||'',status:plain(question.status),currentOpenStatus:plain(question.currentOpenStatus)||'not_reviewed'}:null;
  return {schemaVersion:TRANSFER_SCHEMA_VERSION,id:dossierId,version:1,source:s,target:t,question:q,obligations:generateObligations(s,t),status:t.obstructions.length?'blocked':'proof-required',createdAt:now,updatedAt:now,history:[{version:1,at:now,action:'创建迁移契约；全部义务待证明。'}]};
}

export function reviseDossier(dossier,{source=dossier.source,target=dossier.target,evidence={}}={},now=new Date().toISOString()) {
  const next=copy(dossier),s=sourceContract(source),t=targetContract(target);
  const contractChanged=JSON.stringify(s)!==JSON.stringify(dossier.source)||JSON.stringify(t)!==JSON.stringify(dossier.target);
  next.source=s;next.target=t;next.version=Number(dossier.version||0)+1;next.updatedAt=now;
  next.obligations=generateObligations(s,t,contractChanged?[]:dossier.obligations);
  for(const o of next.obligations){if(!contractChanged&&evidence[o.id]!==undefined){o.evidence=bounded(evidence[o.id]);if(o.status!=='blocked')o.status=o.evidence?'proof-required':'unknown';}}
  next.status=t.obstructions.length?'blocked':'proof-required';
  next.history=[...(dossier.history||[]),{version:next.version,at:now,action:contractChanged?'修订源/目标契约；全部旧证明引用须重新审查。':'保存证明引用；引用已记录，尚未经过学术审查。'}].slice(-30);
  return next;
}

export function assessDossier(dossier, library=null) {
  const missing=[];
  for(const [key,label] of [['conclusion','源命题结论'],['sourceLocation','原文命题位置'],['objects','源对象'],['feasibleSet','源可行域']])if(!plain(dossier.source?.[key]))missing.push(label);
  if(!dossier.source?.assumptions?.length)missing.push('原假设清单');
  if(!dossier.source?.invariants?.length)missing.push('不变量');
  for(const key of ['objects','operations','feasibleSet',...CONSTRAINT_KINDS])if(!plain(dossier.target?.mapping?.[key]))missing.push(`目标对应：${key}`);
  if(!plain(dossier.target?.statement))missing.push('目标候选命题');
  const obligations=dossier.obligations||[];
  for(const kind of CONSTRAINT_KINDS)if(!obligations.some(o=>o.kind===kind))missing.push(`必需证明义务：${kind}`);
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
    return {question:x,sharedTools:overlap,retrievalScore:overlap.length,reason:overlap.length?'共享已标注工具；原假设与模型结构尚待逐项核对。':'文字检索命中；尚无结构匹配证据。',status:'research-lead'};
  }).filter(x=>(q?`${x.question.title} ${x.question.statement} ${(x.question.domains||[]).join(' ')}`.toLowerCase().includes(q):x.sharedTools.length>0)&&(!domain||(x.question.domains||[]).some(d=>d.includes(domain))))
    .sort((a,b)=>b.retrievalScore-a.retrievalScore||a.question.id.localeCompare(b.question.id)).slice(0,Math.max(0,Math.min(limit,50)));
}

export function verifyFiniteWitness({E,F,G,policy,prior,payoff=null,resource=null}, tolerance=1e-10) {
  if(!Number.isFinite(tolerance)||tolerance<=0||tolerance>1e-6)throw new Error('数值容差无效。');
  for(const [name,value] of Object.entries({E,F,G,policy}))if(!isStochastic(value,tolerance))throw new Error(`${name} 必须是有限、非负的行随机矩阵。`);
  if(E.length>100||E[0].length>100||F.length>100||F[0].length>100||G.length>100||G[0].length>100||policy.length>100||policy[0].length>100)throw new Error('诊断仅支持每个维度不超过 100 的矩阵。');
  if(E.length!==F.length||E[0].length!==G.length||G[0].length!==F[0].length||F[0].length!==policy.length)throw new Error('E、F、G 与策略的维度不匹配。');
  if(!Array.isArray(prior)||prior.length!==E.length||prior.some(v=>!Number.isFinite(v)||v<0)||Math.abs(prior.reduce((a,b)=>a+b,0)-1)>tolerance)throw new Error('先验必须是与状态数一致的概率向量。');
  const generated=multiply(E,G),lift=multiply(G,policy),source=multiply(F,policy),target=multiply(E,lift);
  const kernelResidual=Math.max(...F.flatMap((row,i)=>row.map((v,j)=>Math.abs(v-generated[i][j]))));
  const sourceLaw=source.map((row,i)=>row.map(v=>v*prior[i])),targetLaw=target.map((row,i)=>row.map(v=>v*prior[i]));
  const lawResidual=Math.max(...sourceLaw.flatMap((row,i)=>row.map((v,j)=>Math.abs(v-targetLaw[i][j]))));
  const evaluate=(values,name)=>{
    if(values===null)return null;
    if(!Array.isArray(values)||values.length!==E.length||values.some(row=>!Array.isArray(row)||row.length!==policy[0].length||row.some(v=>!Number.isFinite(v))))throw new Error(`${name} 必须是状态数 × 行动数的有限数值矩阵。`);
    const value=law=>law.reduce((sum,row,i)=>sum+row.reduce((s,v,j)=>s+v*values[i][j],0),0);
    const a=value(sourceLaw),b=value(targetLaw);if(!Number.isFinite(a)||!Number.isFinite(b))throw new Error(`${name} 的期望溢出，请缩放数值。`);
    return {source:a,target:b,residual:Math.abs(a-b)};
  };
  return {kind:'numerical-instance',passed:kernelResidual<=tolerance&&lawResidual<=tolerance,kernelResidual,lawResidual,tolerance,F:copy(F),generatedF:generated,lift,sourceLaw,targetLaw,payoff:evaluate(payoff,'福利'),resource:evaluate(resource,'资源'),provesGeneralTheorem:false,note:'仅核验所给有限矩阵及共同状态—行动函数。未核验私有激励、事后/中期约束、信息成本或目标领域建模正确性。'};
}

export function validateDossier(value) {
  if(!value||value.schemaVersion!==TRANSFER_SCHEMA_VERSION||!idPattern.test(value.id||''))throw new Error('迁移记录格式或 ID 无效。');
  if(!Number.isInteger(value.version)||value.version<1||!value.source||!value.target||!Array.isArray(value.obligations)||value.obligations.length>80)throw new Error('迁移记录缺少版本、源、目标或证明义务。');
  if(!Array.isArray(value.history)||value.history.length>30)throw new Error('迁移版本历史无效。');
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
export function saveTransferDraft(dossier,storage=globalThis.localStorage){const value=validateDossier(dossier);if(!storage?.setItem)throw new Error('浏览器存储不可用，请导出记录。');const items=[value,...readTransferDrafts(storage).filter(x=>x.id!==value.id)].slice(0,30);storage.setItem(TRANSFER_STORAGE_KEY,JSON.stringify({schemaVersion:TRANSFER_SCHEMA_VERSION,items}));return value;}

export function publicDossier(dossier) {
  const d=validateDossier(dossier);
  // Explicit allowlist: no uploaded files, full text, analysis excerpts, or browser metadata.
  return {schemaVersion:d.schemaVersion,id:d.id,version:d.version,source:d.source,target:d.target,question:d.question,obligations:d.obligations.map(o=>({id:o.id,kind:o.kind,title:o.title,statement:o.statement,acceptance:o.acceptance,status:o.status,evidence:o.evidence})),status:d.status,createdAt:plain(d.createdAt),updatedAt:plain(d.updatedAt),history:d.history.map(h=>({version:Number(h.version),at:plain(h.at),action:bounded(h.action)})),interpretation:'Candidate transfer and unreviewed proof obligations. No proof certification; source text and uploaded files excluded.'};
}
export function dossierMarkdown(dossier) {
  const d=publicDossier(dossier);
  return `# 迁移提案：${d.source.title} / ${d.target.title}\n\n记录 ${d.id} · v${d.version}\n\n状态：候选迁移，尚未证明。\n\n## 源命题\n\n${d.source.paperTitle}\n\n原作者：${d.source.authors.join('；')||'待补充'}\n\n来源：${d.source.sourceUrl||'待补充'}\n\n位置：${d.source.sourceLocation||'待补充'}\n\n命题：${d.source.conclusion||'待补充'}\n\n### 原始假设\n\n${d.source.assumptions.map(x=>`- ${x}`).join('\n')}\n\n### 数学结构\n\n对象：${d.source.objects}\n\n不变量：${d.source.invariants.join('；')}\n\n可行域：${d.source.feasibleSet}\n\n对偶：${d.source.duality}\n\n## 目标候选\n\n${d.target.question}\n\n${d.target.statement}\n\n${Object.entries(d.target.mapping).map(([k,v])=>`- ${k}：${v||'待明确'}`).join('\n')}\n\n## 必须完成的证明义务\n\n${d.obligations.map(o=>`### ${o.id} · ${o.title}\n\n${o.statement}\n\n验收：${o.acceptance}\n\n状态：${o.status}\n\n证明引用：${o.evidence||'尚无'}`).join('\n\n')}\n\n## 贡献声明\n\n提案人：待填写\n\nAI 参与及具体贡献：待填写\n\n原文与上传文件不包含在此提案中；这里的结构标注须由贡献者核对。\n`;
}

export function transferIssueURL(repo,dossier) {
  if(!/^[\w.-]+\/[\w.-]+$/.test(repo)||repo.includes('..'))throw new Error('无效的 GitHub 仓库。');
  const body=dossierMarkdown(dossier),title=`[EL:transfer] ${dossier.source.title} / ${dossier.target.title}`.slice(0,180);
  const base=`https://github.com/${repo}/issues/new?title=${encodeURIComponent(title)}`;
  const full=`${base}&body=${encodeURIComponent(body)}`;
  const truncated=full.length>7000;
  return {url:truncated?`${base}&body=${encodeURIComponent(`迁移提案 ${dossier.id} · v${dossier.version}\n\n完整契约较长，请将已下载的 Markdown 或 JSON 附在此议题中。\n\n候选迁移尚未证明。请填写贡献署名与 AI 参与声明。`)}`:full,fullBody:body,truncated};
}

export function validateTransferLibrary(library) {
  if(!library||library.schemaVersion!==TRANSFER_SCHEMA_VERSION||!Array.isArray(library.templates))return ['迁移模板库格式无效。'];
  const errors=[],ids=new Set();
  for(const t of library.templates){
    if(!t||!idPattern.test(t.id||'')){errors.push('迁移模板 ID 无效。');continue;}
    if(ids.has(t.id))errors.push(`${t.id}: 模板 ID 重复。`);ids.add(t.id);
    if(!/^\d+\.\d+\.\d+$/.test(t.version||''))errors.push(`${t.id}: 缺少有效版本。`);
    for(const key of ['title','paperTitle','sourceLocation','conclusion','objects','duality','feasibleSet','limitations'])if(!plain(t[key]))errors.push(`${t.id}: 缺少 ${key}。`);
    if(!safeExternalURL(t.sourceUrl))errors.push(`${t.id}: 来源 URL 无效。`);
    for(const key of ['assumptions','invariants','tools'])if(!Array.isArray(t[key])||!t[key].length||t[key].some(v=>!plain(v)))errors.push(`${t.id}: ${key} 无效。`);
    if(!Array.isArray(t.targets)||!t.targets.length){errors.push(`${t.id}: 缺少目标契约。`);continue;}
    const targetIds=new Set();
    for(const target of t.targets){
      if(!idPattern.test(target.id||'')||targetIds.has(target.id))errors.push(`${t.id}: 目标 ID 无效或重复。`);targetIds.add(target.id);
      for(const key of ['title','domain','question','statement'])if(!plain(target[key]))errors.push(`${t.id}/${target.id}: 缺少 ${key}。`);
      for(const key of ['objects','operations','feasibleSet','duality',...CONSTRAINT_KINDS])if(!plain(target.mapping?.[key]))errors.push(`${t.id}/${target.id}: 缺少 ${key} 对应。`);
      if(!Array.isArray(target.obstructions))errors.push(`${t.id}/${target.id}: 缺少阻碍清单。`);
    }
  }
  return errors;
}
