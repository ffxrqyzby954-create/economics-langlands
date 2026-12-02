import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeRadar,queryRadar,boundedQuote,radarURL,researchTask,radarExport,formatRadarDate,statusLabel,RADAR_LIMITATION} from '../src/radar-core.mjs';

const sample=()=>({
  schemaVersion:'1.0.0',updatedAt:'2026-11-30T15:00:00Z',lastSuccessfulAt:'2026-11-29T23:17:00Z',
  sourceStatuses:[{id:'nber',name:'NBER',status:'ok',papersSeen:1,questionsExtracted:1},{id:'ssrn',name:'SSRN',status:'error',message:'Could not read this time; retained previous data.'}],
  papers:[{id:'paper-1',title:'Information Design and Open Questions',authors:['Economist A'],year:2013,sourceId:'nber',sourceName:'NBER',sourceUrl:'https://www.nber.org/papers/w1234',evidenceAccess:'abstract_examined',domains:['Information economics'],discoveredAt:'2026-11-30T00:00:00Z',lastSeenAt:'2026-11-30T15:00:00Z'},
    {id:'paper-2',title:'Recent Matching Research',authors:['Economist B'],sourceId:'ssrn',sourceName:'SSRN',sourceUrl:'https://papers.ssrn.com/sol3/papers.cfm?abstract_id=1234',evidenceAccess:'metadata_only',domains:['Matching'],discoveredAt:'2026-11-28T00:00:00Z',lastSeenAt:'2026-11-29T00:00:00Z'}],
  questions:[{id:'question-1',paperId:'paper-1',sourceId:'nber',title:'Which information structures preserve incentives?',statement:'Study a precise change to the information design assumptions.',status:'author_open_statement',origin:'curated_seed',reviewStatus:'source_checked',sourceQuote:'A characterization of optimal information in more general games remains an open question.',sourceLocation:'Conclusion, paragraph 2',sourceUrl:'https://www.nber.org/papers/w1234',domains:['Information economics'],toolIds:['information-order'],discoveredAt:'2026-11-30T00:00:00Z',lastSeenAt:'2026-11-30T15:00:00Z'}],
  counts:{papers:999999,questions:999999},schedule:{cron:'17 23 * * *',timezone:'UTC',displayTimezone:'Asia/Seoul',displayTime:'08:17 KST',workflow:'update-radar.yml'}
});

test('radar statistics come from actual distinct records and preserve metadata-only classification',()=>{
  const raw=sample();raw.papers.push({...raw.papers[0]},{...raw.papers[0],id:' paper-1 '});
  const data=normalizeRadar(raw);
  assert.equal(data.counts.papers,2);
  assert.equal(data.counts.questions,1);
  assert.equal(data.counts.sourceCheckedQuestions,1);
  assert.equal(data.counts.metadataOnlyPapers,1);
  assert.equal(data.counts.healthySources,1);
  assert.equal(data.counts.totalSources,2);
  assert.equal(data.papers[1].filterStatus,'metadata_only');
  assert.equal(data.questions[0].paper.year,2013);
  assert.equal(data.questions[0].notGloballyVerified,true);
});

test('an empty radar stays empty and source failure does not erase previously available records',()=>{
  const empty=normalizeRadar({schemaVersion:'1.0.0',papers:[],questions:[],sourceStatuses:[]});
  assert.equal(empty.counts.papers,0);
  assert.equal(empty.counts.questions,0);
  const raw=sample();raw.sourceStatuses.forEach(source=>source.status='error');
  const failed=normalizeRadar(raw);
  assert.equal(failed.counts.healthySources,0);
  assert.equal(failed.counts.papers,2);
  assert.equal(failed.counts.questions,1);
  assert.equal(failed.lastSuccessfulAt,raw.lastSuccessfulAt);
});

test('a source-checked label needs an actual locator, excerpt and safe source URL',()=>{
  const raw=sample();raw.questions[0].sourceQuote='';
  const data=normalizeRadar(raw);
  assert.equal(data.questions[0].reviewStatus,'needs_review');
  assert.equal(data.counts.sourceCheckedQuestions,0);
  assert.equal(data.counts.curatedQuestions,1);
  assert.equal(data.questions[0].notGloballyVerified,true);
});

test('curated parent papers retain linked excerpt evidence without claiming abstract review',()=>{
  const raw=sample();raw.papers[0].evidenceAccess='curated_source';
  const withExcerpt=normalizeRadar(raw);
  assert.equal(withExcerpt.papers[0].evidenceAccess,'source_excerpt');
  assert.equal(withExcerpt.papers[0].filterStatus,'source_excerpt');
  assert.equal(withExcerpt.counts.metadataOnlyPapers,1);
  raw.questions=[];
  const withoutExcerpt=normalizeRadar(raw);
  assert.equal(withoutExcerpt.papers[0].evidenceAccess,'metadata_only');
  assert.equal(withoutExcerpt.counts.metadataOnlyPapers,2);
});

test('automatic generic titles identify the paper and question search includes its original title',()=>{
  const raw=sample();Object.assign(raw.questions[0],{title:'作者指出的后续研究方向',origin:'automatic',reviewStatus:'needs_review'});
  const data=normalizeRadar(raw);
  assert.match(data.questions[0].title,/Information Design and Open Questions/);
  assert.match(data.questions[0].title,/follow-up research lead/);
  const curated=normalizeRadar(sample());
  assert.equal(queryRadar(curated.questions,{query:'Information Design and Open Questions'}).total,1);
  curated.questions[0].toolNames=['贝叶斯可行性与后验几何'];
  assert.equal(queryRadar(curated.questions,{query:'后验几何'}).total,1);
  assert.match(researchTask(curated.questions[0],'owner/repository').body,/贝叶斯可行性与后验几何/);
});

test('direct evidence and indexed-excerpt limitations remain available to research tasks',()=>{
  const raw=sample();Object.assign(raw.questions[0],{reviewStatus:'needs_review',evidenceUrl:'https://authors.example.org/paper.pdf',evidenceVersion:'2013 working paper',evidenceAccess:'search_indexed',reviewNote:'Only an indexed excerpt was available; direct source review is pending.'});
  const question=normalizeRadar(raw).questions[0];
  assert.equal(question.reviewStatus,'needs_review');
  assert.equal(question.evidenceUrl,'https://authors.example.org/paper.pdf');
  assert.match(researchTask(question,'owner/repository').body,/Only an indexed excerpt/);
  raw.questions[0].evidenceUrl='javascript:alert(1)';assert.equal(normalizeRadar(raw).questions[0].evidenceUrl,null);
});

test('every displayed excerpt is capped at 25 words and links cannot execute script',()=>{
  const excerpt=boundedQuote(Array.from({length:40},(_,index)=>`word${index+1}`).join(' '));
  assert.equal(excerpt.wordCount,25);
  assert.equal(excerpt.truncated,true);
  assert.equal(excerpt.text.split(' ').length,25);
  assert.equal(boundedQuote('A short source excerpt.').text,'A short source excerpt.');
  for(const value of ['javascript:alert(1)','data:text/html,test','https://password@example.org/private','not a URL'])assert.equal(radarURL(value),null);
  assert.equal(radarURL('https://www.nber.org/papers/w1'),'https://www.nber.org/papers/w1');
});

test('search, source, domain, review status and saved filters compose without promoting paper metadata to a question',()=>{
  const data=normalizeRadar(sample());
  assert.equal(queryRadar(data.questions,{query:'economist a',source:'nber',domain:'Information economics',status:'source_checked'}).total,1);
  assert.equal(queryRadar(data.questions,{source:'ssrn'}).total,0);
  assert.equal(queryRadar(data.questions,{onlySaved:true},new Set()).total,0);
  const saved=new Set([data.questions[0].favouriteKey]);
  assert.equal(queryRadar(data.questions,{onlySaved:true},saved).total,1);
  assert.equal(queryRadar(data.papers,{onlySaved:true},saved).total,0);
  assert.equal(queryRadar(data.papers,{status:'metadata_only'}).items[0].id,'paper-2');
});

test('pagination bounds hundreds of records and sorts deterministically by source or discovery date',()=>{
  const base=normalizeRadar(sample()).papers[0];
  const records=Array.from({length:205},(_,index)=>({...base,id:`p-${index}`,favouriteKey:`paper:p-${index}`,title:`Paper ${index}`,discoveredAt:new Date(Date.UTC(2026,0,1+index)).toISOString()}));
  const first=queryRadar(records,{pageSize:48,page:1});assert.equal(first.items.length,48);assert.equal(first.items[0].id,'p-204');
  const last=queryRadar(records,{pageSize:48,page:500});assert.equal(last.page,5);assert.equal(last.items.length,13);assert.equal(last.start,193);assert.equal(last.end,205);
  assert.equal(queryRadar(records,{pageSize:5000}).items.length,12);
  assert.equal(queryRadar(records,{sort:'oldest'}).items[0].id,'p-0');
  assert.equal(queryRadar(normalizeRadar(sample()).papers,{sort:'source'}).items[0].sourceId,'nber');
});

test('a research-task draft preserves the historical claim, precise source and current-open qualification',()=>{
  const data=normalizeRadar(sample()),task=researchTask(data.questions[0],'owner/repository'),url=new URL(task.url);
  assert.equal(url.hostname,'github.com');assert.equal(url.pathname,'/owner/repository/issues/new');
  assert.match(url.searchParams.get('title'),/^\[EL:gap\]/);
  assert.match(task.body,/Conclusion, paragraph 2/);
  assert.match(task.body,/https:\/\/www\.nber\.org\/papers\/w1234/);
  assert.ok(task.body.includes(RADAR_LIMITATION));
  assert.match(task.body,/subsequent literature/);
  assert.match(researchTask(data.papers[1],'owner/repository').body,/indexes papers independently/);
  const longTask=researchTask({...data.questions[0],statement:'Long original research task. '.repeat(2000)},'owner/repository');
  assert.equal(longTask.needsAttachment,true);assert.ok(longTask.url.length<7500);assert.ok(longTask.body.length>10000);
});

test('an exported reading list carries provenance and never silently upgrades the claim',()=>{
  const data=normalizeRadar(sample()),exported=radarExport(data.questions,data,{label:'Saved research'});
  assert.equal(exported.records.length,1);assert.equal(exported.records[0].paper.year,2013);
  assert.equal(exported.records[0].paper.title,'Information Design and Open Questions');
  assert.equal(exported.records[0].notGloballyVerified,true);
  assert.equal(exported.lastSuccessfulAt,data.lastSuccessfulAt);assert.ok(exported.limitation.includes('checking subsequent literature'));
  assert.equal(formatRadarDate('2026-11-30T23:17:00Z',{time:true}),'12/01/2026, 08:17 KST');
  assert.equal(formatRadarDate('not a date'),'No date recorded');
  assert.equal(statusLabel('source_checked'),'Original source checked');
});
