import {parseRepositoryURL} from './community-core.mjs';

const strings=value=>Array.isArray(value)?value.filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim()):[];
const text=value=>typeof value==='string'?value.trim():'';
const dateValue=value=>Number.isFinite(Date.parse(value))?Date.parse(value):0;
export const RADAR_LIMITATION='作者在原文中提出的问题线索；尚未核验它在今天是否仍未解决。来源核对不等于全球未解状态核验。';

export function radarURL(value) {
  try {const url=new URL(String(value));return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.href:null;} catch{return null;}
}

export function boundedQuote(value,maxWords=25) {
  const original=text(value),parts=original.split(/\s+/).filter(Boolean),limit=Math.min(25,Math.max(0,Number(maxWords)||0));
  if(!original||!limit)return {text:'',wordCount:0,truncated:false};
  if(parts.length<=limit)return {text:original,wordCount:parts.length,truncated:false};
  return {text:parts.slice(0,limit).join(' '),wordCount:limit,truncated:true};
}

export function normalizeRadar(data) {
  if(!data||typeof data!=='object'||!Array.isArray(data.papers)||!Array.isArray(data.questions)||!Array.isArray(data.sourceStatuses))throw new Error('雷达数据格式不完整，无法可靠展示。');
  const seenPapers=new Set(),seenQuestions=new Set();
  const papers=data.papers.filter(p=>p&&text(p.id)&&!seenPapers.has(text(p.id))&&seenPapers.add(text(p.id))).map(p=>({
    ...p,kind:'paper',id:text(p.id),title:text(p.title)||'未填写论文标题',authors:strings(p.authors),
    sourceId:text(p.sourceId).toLowerCase(),sourceName:text(p.sourceName)||text(p.sourceId).toUpperCase(),
    sourceUrl:radarURL(p.sourceUrl),metadataUrl:radarURL(p.metadataUrl),domains:strings(p.domains),
    discoveredAt:text(p.discoveredAt),lastSeenAt:text(p.lastSeenAt),publishedAt:text(p.publishedAt),
    evidenceAccess:['abstract_examined','curated_source','source_excerpt'].includes(p.evidenceAccess)?p.evidenceAccess:'metadata_only',
    filterStatus:['abstract_examined','curated_source','source_excerpt'].includes(p.evidenceAccess)?p.evidenceAccess:'metadata_only',
    classification:'discovered_paper',favouriteKey:`paper:${text(p.id)}`
  }));
  const paperIndex=new Map(papers.map(p=>[p.id,p]));
  const questions=data.questions.filter(q=>q&&text(q.id)&&!seenQuestions.has(text(q.id))&&seenQuestions.add(text(q.id))).map(q=>{
    const paper=paperIndex.get(q.paperId),sourceId=text(q.sourceId).toLowerCase()||paper?.sourceId||'';
    const curated=q.origin==='curated_seed'||q.classification==='curated_question';
    const reviewStatus=q.reviewStatus==='source_checked'&&text(q.sourceQuote)&&text(q.sourceLocation)&&(radarURL(q.sourceUrl)||paper?.sourceUrl)?'source_checked':'needs_review';
    const genericTitle=!curated&&['作者指出的后续研究方向','作者提出的开放问题',''].includes(text(q.title));
    const title=genericTitle&&paper?.title?`${paper.title}：后续研究线索`:text(q.title)||text(q.statement)||'待核对的问题线索';
    return {...q,kind:'question',id:text(q.id),paperId:text(q.paperId),title,originalTitle:text(q.title),genericTitle,statement:text(q.statement),
      sourceId,sourceName:paper?.sourceName||sourceId.toUpperCase(),sourceUrl:radarURL(q.sourceUrl)||paper?.sourceUrl||null,
      relatedSources:(Array.isArray(data.exclusions)?data.exclusions:[]).filter(record=>record.kind==='duplicate_record'&&record.duplicateOf===q.id).map(record=>radarURL(record.evidenceUrl)).filter(Boolean),
      evidenceUrl:radarURL(q.evidenceUrl),reviewNote:text(q.reviewNote),evidenceVersion:text(q.evidenceVersion),evidenceAccess:text(q.evidenceAccess),
      sourceQuote:boundedQuote(q.sourceQuote).text,sourceQuoteTruncated:boundedQuote(q.sourceQuote).truncated,sourceLocation:text(q.sourceLocation),
      domains:strings(q.domains).length?strings(q.domains):paper?.domains||[],toolIds:strings(q.toolIds),
      discoveredAt:text(q.discoveredAt),lastSeenAt:text(q.lastSeenAt),origin:curated?'curated_seed':'automatic',reviewStatus,
      status:text(q.status)||'author_open_statement',filterStatus:reviewStatus,
      authorClaimOnly:true,notGloballyVerified:true,paper,favouriteKey:`question:${text(q.id)}`};
  });
  const linkedEvidence=new Set(questions.filter(q=>q.sourceQuote&&q.sourceLocation&&q.sourceUrl).map(q=>q.paperId));
  for(const paper of papers){if(['curated_source','source_excerpt'].includes(paper.evidenceAccess)){paper.evidenceAccess=linkedEvidence.has(paper.id)?'source_excerpt':'metadata_only';paper.filterStatus=paper.evidenceAccess;}}
  const sourceStatuses=data.sourceStatuses.filter(s=>s&&text(s.id)).map(s=>({...s,id:text(s.id).toLowerCase(),name:text(s.name)||text(s.id).toUpperCase(),status:['ok','partial','error'].includes(s.status)?s.status:'error',message:text(s.message),error:text(s.error),checkedAt:text(s.checkedAt),lastSuccessfulAt:text(s.lastSuccessfulAt),endpointsUsed:strings(s.endpointsUsed).map(radarURL).filter(Boolean)}));
  return {...data,schemaVersion:text(data.schemaVersion)||'unknown',updatedAt:text(data.updatedAt),lastSuccessfulAt:text(data.lastSuccessfulAt),papers,questions,sourceStatuses,
    counts:{papers:papers.length,questions:questions.length,curatedQuestions:questions.filter(q=>q.origin==='curated_seed').length,sourceCheckedQuestions:questions.filter(q=>q.reviewStatus==='source_checked').length,autoQuestions:questions.filter(q=>q.origin==='automatic').length,metadataOnlyPapers:papers.filter(p=>p.evidenceAccess==='metadata_only').length,healthySources:sourceStatuses.filter(s=>s.status==='ok').length,totalSources:sourceStatuses.length},
    schedule:data.schedule&&typeof data.schedule==='object'?data.schedule:null};
}

export function statusLabel(status) {
  return ({source_checked:'原始出处已核对',needs_review:'候选待核对',metadata_only:'仅公开元数据',abstract_examined:'摘要已检查',source_excerpt:'已有原文线索',curated_source:'原文线索整理',author_open_statement:'作者开放问题陈述',curated_seed:'编辑精选',automatic:'自动摘录',ok:'正常',partial:'部分可用',error:'本次同步失败'})[status]||'状态待核对';
}

export function queryRadar(records,{query='',source='',domain='',status='',origin='',onlySaved=false,sort='newest',page=1,pageSize=12}={},favorites=new Set()) {
  const saved=favorites instanceof Set?favorites:new Set(favorites),needle=String(query).normalize('NFKC').toLowerCase().trim();
  const filtered=records.filter(r=>(!source||r.sourceId===source)&&(!domain||r.domains.includes(domain))&&(!status||r.filterStatus===status)&&(!origin||r.origin===origin)&&(!onlySaved||saved.has(r.favouriteKey))&&(!needle||[r.title,r.paper?.title,r.statement,r.sourceName,r.sourceQuote,r.sourceLocation,r.id,...r.domains,...(r.toolIds||[]),...(r.toolNames||[]),...(r.authors||r.paper?.authors||[])].join(' ').normalize('NFKC').toLowerCase().includes(needle)));
  const evidenceRank=record=>record.reviewStatus==='source_checked'?0:record.origin==='curated_seed'?1:2;
  filtered.sort((a,b)=>sort==='evidence'?evidenceRank(a)-evidenceRank(b)||dateValue(b.discoveredAt)-dateValue(a.discoveredAt)||a.id.localeCompare(b.id):sort==='title'?a.title.localeCompare(b.title,'zh-CN',{numeric:true}):sort==='source'?a.sourceName.localeCompare(b.sourceName)||dateValue(b.discoveredAt)-dateValue(a.discoveredAt)||a.id.localeCompare(b.id):sort==='oldest'?dateValue(a.discoveredAt)-dateValue(b.discoveredAt)||a.id.localeCompare(b.id):sort==='updated'?dateValue(b.lastSeenAt)-dateValue(a.lastSeenAt)||a.id.localeCompare(b.id):dateValue(b.discoveredAt)-dateValue(a.discoveredAt)||a.id.localeCompare(b.id));
  const size=[12,24,48].includes(Number(pageSize))?Number(pageSize):12,totalPages=Math.max(1,Math.ceil(filtered.length/size)),current=Math.max(1,Math.min(totalPages,Number.isInteger(Number(page))?Number(page):1));
  return {items:filtered.slice((current-1)*size,current*size),all:filtered,total:filtered.length,page:current,pageSize:size,totalPages,start:filtered.length?(current-1)*size+1:0,end:Math.min(current*size,filtered.length)};
}

export function formatRadarDate(value,{time=false}={}) {
  if(!value||!Number.isFinite(Date.parse(value)))return '尚未记录';
  return new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',...(time?{hour:'2-digit',minute:'2-digit',hour12:false}:{})}).format(new Date(value))+(time?' KST':'');
}

export function researchTask(record,repo) {
  const repository=parseRepositoryURL(`https://github.com/${repo}`),paper=record.paper||record;
  const question=record.kind==='question'?record.statement||record.title:'请先阅读原文，定位作者提出的具体问题、未来研究方向或限制。论文被雷达发现，不代表论文包含未解问题。';
  const quote=boundedQuote(record.sourceQuote),source=radarURL(record.sourceUrl)||radarURL(paper.sourceUrl);
  const body=[`# 研究任务：${record.title}`,'',`雷达条目：${record.id}`,`类型：${record.kind==='question'?'作者问题线索 / 待检索核验':'论文发现 / 需先定位问题'}`,'','## 精确问题或需要定位的对象','',question,'','## 原始出处','',`论文：${paper.title||record.title}`,`论文年份：${paper.year||paper.publishedAt?.slice(0,4)||'待核对'}`,`作者：${(paper.authors||[]).join(', ')||'请核对原文'}`,`来源：${record.sourceName||record.sourceId||'待核对'}`,`链接：${source||'待补充原始来源'}`,`定位：${record.sourceLocation||'尚未定位到原文段落；请先补全'}`,
    ...(radarURL(record.evidenceUrl)?[`核对原文摘段：${radarURL(record.evidenceUrl)}`]:[]),
    ...(record.evidenceVersion?[`证据版本：${record.evidenceVersion}`]:[]),
    ...(record.reviewNote?[`核对范围：${record.reviewNote}`]:[]),
    ...(quote.text?['',`原文短摘（${quote.wordCount} words${quote.truncated||record.sourceQuoteTruncated?'，已截短':''}）：`,`> ${quote.text}`]:[]),
    '',`首次发现：${record.discoveredAt||'尚未记录'}`,`最近发现：${record.lastSeenAt||'尚未记录'}`,'','## 未解状态的限定','',RADAR_LIMITATION,'','## 候选工具与证明义务','',record.toolNames?.length?`候选工具：${record.toolNames.join('、')}`:'候选工具待核对；先写清楚问题、对象和全部假设，并查看定理库中的适用条件。','工具匹配不是可解性证明。逐项记录需要的假设、已确认条件、缺失条件，以及工具能够偿付的具体步骤。','','## 认领与验收','', '- [ ] 检查原文与问题定位，避免把论文结果误当开放问题。','- [ ] 检索后续文献，说明截至何日、在哪些条件下仍开放。','- [ ] 写出精确对象、假设、目标和可能反例。','- [ ] 登记准备认领的子任务、已有工作与预计交付。','- [ ] 提供论证、复现或形式核验的准确范围与证据。','- [ ] 保留原作者署名、数据与附件许可、个人贡献和 AI 披露。'].join('\n');
  const url=new URL(`${repository.url}/issues/new`);url.searchParams.set('title',`[EL:gap] ${record.title}`.slice(0,220));url.searchParams.set('body',body);
  const needsAttachment=url.href.length>7500;
  if(needsAttachment)url.searchParams.set('body',`雷达条目：${record.id}\n\n请粘贴从开放问题雷达下载的完整研究任务，或添加该文件。\n\n${RADAR_LIMITATION}\n\n原始来源：${source||'待补充'}`);
  return {url:url.href,body,needsAttachment};
}

export function radarExport(records,dataset,{label='研究清单'}={}) {
  return {schemaVersion:'1.0.0',type:'economics-problem-radar-reading-list',label,exportedAt:new Date().toISOString(),snapshotUpdatedAt:dataset.updatedAt,lastSuccessfulAt:dataset.lastSuccessfulAt,limitation:RADAR_LIMITATION,records:records.map(record=>{const {paper,...rest}=record;return {...rest,...(paper?{paper:{id:paper.id,title:paper.title,authors:paper.authors,year:paper.year,sourceUrl:paper.sourceUrl,publishedAt:paper.publishedAt}}:{})};})};
}
