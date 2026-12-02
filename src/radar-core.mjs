import {parseRepositoryURL} from './community-core.mjs';

const strings=value=>Array.isArray(value)?value.filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim()):[];
const text=value=>typeof value==='string'?value.trim():'';
const dateValue=value=>Number.isFinite(Date.parse(value))?Date.parse(value):0;
// Older cached snapshots used Chinese labels for automatically collected records.
const legacyRadarLabels = new Map([
  ['NBER（Crossref 登记）', 'NBER (Crossref metadata)'],
  ['SSRN（Crossref 登记）', 'SSRN (Crossref metadata)'],
  ['经济学（NBER 来源）', 'Economics (NBER)'],
  ['宏观与公共经济', 'Macroeconomics and public economics'],
  ['金融经济学', 'Financial economics'],
  ['劳动与发展经济', 'Labor and development economics'],
  ['微观与市场设计', 'Microeconomics and market design'],
  ['计量与因果推断方法', 'Econometrics and causal inference']
]);
const radarLabel = value => legacyRadarLabels.get(value) || value;
const defaultLead = 'The public abstract identifies future work. Check its precise objects, assumptions, and goals and review subsequent literature.';
export const RADAR_LIMITATION='This is a question raised in the source. Its present status requires checking subsequent literature.';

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
  if(!data||typeof data!=='object'||!Array.isArray(data.papers)||!Array.isArray(data.questions)||!Array.isArray(data.sourceStatuses))throw new Error('The radar data is incomplete and cannot be displayed.');
  const seenPapers=new Set(),seenQuestions=new Set();
  const papers=data.papers.filter(p=>p&&text(p.id)&&!seenPapers.has(text(p.id))&&seenPapers.add(text(p.id))).map(p=>({
    ...p,kind:'paper',id:text(p.id),title:text(p.title)||'Untitled paper',authors:strings(p.authors),
    sourceId:text(p.sourceId).toLowerCase(),sourceName:radarLabel(text(p.sourceName))||text(p.sourceId).toUpperCase(),
    sourceUrl:radarURL(p.sourceUrl),metadataUrl:radarURL(p.metadataUrl),domains:strings(p.domains).map(radarLabel),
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
    const genericTitle=!curated&&['Future direction identified by the authors','Open question raised by the authors','作者指出的后续研究方向','作者提出的开放问题',''].includes(text(q.title));
    const title=genericTitle&&paper?.title?`${paper.title} — follow-up research lead`:text(q.title)||text(q.statement)||'Research lead awaiting review';
    return {...q,kind:'question',id:text(q.id),paperId:text(q.paperId),title,originalTitle:text(q.title),genericTitle,statement:text(q.statement)==='作者在公开摘要中明确留下一个研究方向。需要人工核对具体对象、假设、可验收目标，以及后续文献是否已经解决。'?defaultLead:text(q.statement),
      sourceId,sourceName:paper?.sourceName||sourceId.toUpperCase(),sourceUrl:radarURL(q.sourceUrl)||paper?.sourceUrl||null,
      relatedSources:(Array.isArray(data.exclusions)?data.exclusions:[]).filter(record=>record.kind==='duplicate_record'&&record.duplicateOf===q.id).map(record=>radarURL(record.evidenceUrl)).filter(Boolean),
      evidenceUrl:radarURL(q.evidenceUrl),reviewNote:text(q.reviewNote),evidenceVersion:text(q.evidenceVersion),evidenceAccess:text(q.evidenceAccess),
      sourceQuote:boundedQuote(q.sourceQuote).text,sourceQuoteTruncated:boundedQuote(q.sourceQuote).truncated,sourceLocation:text(q.sourceLocation),
      domains:strings(q.domains).length?strings(q.domains).map(radarLabel):paper?.domains||[],toolIds:strings(q.toolIds),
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
  return ({source_checked:'Original source checked',needs_review:'Candidate awaiting review',metadata_only:'Public metadata only',abstract_examined:'Abstract examined',source_excerpt:'Source excerpt available',curated_source:'Curated source',author_open_statement:'Open question raised by the authors',curated_seed:'Curated',automatic:'Automatically extracted',ok:'Up to date',partial:'Partially available',error:'Latest sync failed'})[status]||'Status pending review';
}

export function queryRadar(records,{query='',source='',domain='',status='',origin='',onlySaved=false,sort='newest',page=1,pageSize=12}={},favorites=new Set()) {
  const saved=favorites instanceof Set?favorites:new Set(favorites),needle=String(query).normalize('NFKC').toLowerCase().trim();
  const filtered=records.filter(r=>(!source||r.sourceId===source)&&(!domain||r.domains.includes(domain))&&(!status||r.filterStatus===status)&&(!origin||r.origin===origin)&&(!onlySaved||saved.has(r.favouriteKey))&&(!needle||[r.title,r.paper?.title,r.statement,r.sourceName,r.sourceQuote,r.sourceLocation,r.id,...r.domains,...(r.toolIds||[]),...(r.toolNames||[]),...(r.authors||r.paper?.authors||[])].join(' ').normalize('NFKC').toLowerCase().includes(needle)));
  const evidenceRank=record=>record.reviewStatus==='source_checked'?0:record.origin==='curated_seed'?1:2;
  filtered.sort((a,b)=>sort==='evidence'?evidenceRank(a)-evidenceRank(b)||dateValue(b.discoveredAt)-dateValue(a.discoveredAt)||a.id.localeCompare(b.id):sort==='title'?a.title.localeCompare(b.title,'en',{numeric:true}):sort==='source'?a.sourceName.localeCompare(b.sourceName)||dateValue(b.discoveredAt)-dateValue(a.discoveredAt)||a.id.localeCompare(b.id):sort==='oldest'?dateValue(a.discoveredAt)-dateValue(b.discoveredAt)||a.id.localeCompare(b.id):sort==='updated'?dateValue(b.lastSeenAt)-dateValue(a.lastSeenAt)||a.id.localeCompare(b.id):dateValue(b.discoveredAt)-dateValue(a.discoveredAt)||a.id.localeCompare(b.id));
  const size=[12,24,48].includes(Number(pageSize))?Number(pageSize):12,totalPages=Math.max(1,Math.ceil(filtered.length/size)),current=Math.max(1,Math.min(totalPages,Number.isInteger(Number(page))?Number(page):1));
  return {items:filtered.slice((current-1)*size,current*size),all:filtered,total:filtered.length,page:current,pageSize:size,totalPages,start:filtered.length?(current-1)*size+1:0,end:Math.min(current*size,filtered.length)};
}

export function formatRadarDate(value,{time=false}={}) {
  if(!value||!Number.isFinite(Date.parse(value)))return 'No date recorded';
  return new Intl.DateTimeFormat('en',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',...(time?{hour:'2-digit',minute:'2-digit',hour12:false}:{})}).format(new Date(value))+(time?' KST':'');
}

export function researchTask(record,repo) {
  const repository=parseRepositoryURL(`https://github.com/${repo}`),paper=record.paper||record;
  const question=record.kind==='question'?record.statement||record.title:'Read the paper and locate a specific question, future direction, or limitation. The radar indexes papers independently of whether they contain an open question.';
  const quote=boundedQuote(record.sourceQuote),source=radarURL(record.sourceUrl)||radarURL(paper.sourceUrl);
  const body=[`# Research task: ${record.title}`,'',`Radar record: ${record.id}`,`Type: ${record.kind==='question'?'Question raised by the authors, pending literature review':'Paper discovery, question to be located'}`,'','## Exact question or scope to locate','',question,'','## Original source','',`Paper: ${paper.title||record.title}`,`Publication year: ${paper.year||paper.publishedAt?.slice(0,4)||'Pending review'}`,`Authors: ${(paper.authors||[]).join(', ')||'Check the original source'}`,`Source: ${record.sourceName||record.sourceId||'Pending review'}`,`Link: ${source||'Add the original source'}`,`Location: ${record.sourceLocation||'Locate the relevant passage in the source'}`,
    ...(radarURL(record.evidenceUrl)?[`Source excerpt for review: ${radarURL(record.evidenceUrl)}`]:[]),
    ...(record.evidenceVersion?[`Evidence version: ${record.evidenceVersion}`]:[]),
    ...(record.reviewNote?[`Review scope: ${record.reviewNote}`]:[]),
    ...(quote.text?['',`Short source excerpt (${quote.wordCount} words${quote.truncated||record.sourceQuoteTruncated?', shortened':''}):`,`> ${quote.text}`]:[]),
    '',`First discovered: ${record.discoveredAt||'No date recorded'}`,`Last seen: ${record.lastSeenAt||'No date recorded'}`,'','## Status of the open question','',RADAR_LIMITATION,'','## Candidate tools and proof obligations','',record.toolNames?.length?`Candidate tools: ${record.toolNames.join(', ')}`:'Specify the question, objects, and assumptions, then check the theorem library for applicable tools.','Record the required assumptions, those already checked, any missing conditions, and the specific step the tool could address.','','## Claiming and review','', '- [ ] Check where the authors raise the question in the original source.','- [ ] Check subsequent literature and state the date and assumptions under which the question remains open.','- [ ] Specify the objects, assumptions, target, and possible counterexamples.','- [ ] State the intended subtask, work so far, and expected deliverable.','- [ ] Document the scope and evidence of the argument, reproduction, or formal verification.','- [ ] Credit the authors and contributors and document data and attachment permissions and AI use.'].join('\n');
  const url=new URL(`${repository.url}/issues/new`);url.searchParams.set('title',`[EL:gap] ${record.title}`.slice(0,220));url.searchParams.set('body',body);
  const needsAttachment=url.href.length>7500;
  if(needsAttachment)url.searchParams.set('body',`Radar record: ${record.id}\n\nPaste the complete task from the Open Problem Radar or attach the exported file.\n\n${RADAR_LIMITATION}\n\nOriginal source: ${source||'Add a source'}`);
  return {url:url.href,body,needsAttachment};
}

export function radarExport(records,dataset,{label='Reading list'}={}) {
  return {schemaVersion:'1.0.0',type:'economics-problem-radar-reading-list',label,exportedAt:new Date().toISOString(),snapshotUpdatedAt:dataset.updatedAt,lastSuccessfulAt:dataset.lastSuccessfulAt,limitation:RADAR_LIMITATION,records:records.map(record=>{const {paper,...rest}=record;return {...rest,...(paper?{paper:{id:paper.id,title:paper.title,authors:paper.authors,year:paper.year,sourceUrl:paper.sourceUrl,publishedAt:paper.publishedAt}}:{})};})};
}
