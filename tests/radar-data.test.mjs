import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {normalizeRadar} from '../src/radar-core.mjs';

const dataset=JSON.parse(await readFile(new URL('../data/problem-radar.json',import.meta.url),'utf8'));
const curated=JSON.parse(await readFile(new URL('../data/radar-curated.json',import.meta.url),'utf8'));

test('published radar preserves distinct paper identities and evidence attribution',()=>{
  const papers=new Map(dataset.papers.map(p=>[p.id,p]));
  const questions=new Map(dataset.questions.map(q=>[q.id,q]));
  assert.equal(papers.size,dataset.papers.length,'duplicate paper id');
  assert.equal(questions.size,dataset.questions.length,'duplicate question id');
  assert.ok(!papers.has('doi:'),'an empty DOI must never become an identity');
  for(const q of questions.values()){
    assert.ok(papers.has(q.paperId),`missing parent for ${q.id}`);
    assert.ok(q.authorClaimOnly&&q.notGloballyVerified,`missing scope limitation for ${q.id}`);
    if(q.evidenceRef){
      assert.ok(questions.has(q.evidenceRef),`missing evidence reference for ${q.id}`);
      assert.equal(questions.get(q.evidenceRef).paperId,q.paperId,'shared evidence must belong to the same paper');
    }
  }
  for(const q of curated.questions){
    assert.ok(questions.has(q.id),`curated question omitted: ${q.id}`);
    const parent=papers.get(questions.get(q.id).paperId);
    if(q.parent.doi)assert.equal(parent.doi?.toLowerCase(),q.parent.doi.toLowerCase(),`wrong DOI parent for ${q.id}`);
    else assert.equal(parent.sourceUrl,q.parent.sourceUrl,`wrong URL parent for ${q.id}`);
  }
});

test('public radar contains bounded evidence and does not re-import rejected questions',()=>{
  const wordCount=new Map();
  for(const q of dataset.questions){
    const words=(q.sourceQuote||'').match(/\b[A-Za-z]+(?:['’][A-Za-z]+)?\b/g)||[];
    wordCount.set(q.paperId,(wordCount.get(q.paperId)||0)+words.length);
  }
  for(const [id,count] of wordCount)assert.ok(count<=25,`quotation budget exceeded for ${id}: ${count}`);
  const forbidden=new Set(['abstract','rawAbstract','fullText','rawText','rawMetadata','html','pdfText']);
  const inspect=value=>{
    if(!value||typeof value!=='object')return;
    for(const [key,child] of Object.entries(value)){
      assert.ok(!forbidden.has(key),`full source field leaked: ${key}`);
      inspect(child);
    }
  };
  inspect(dataset);
  for(const rejected of curated.excludedQuestions||[])assert.ok(!dataset.questions.some(q=>q.id===rejected.id),`rejected question reappeared: ${rejected.id}`);
  const rendered=normalizeRadar(dataset);
  assert.equal(rendered.counts.papers,dataset.papers.length);
  assert.equal(rendered.counts.questions,dataset.questions.length);
  assert.equal(rendered.counts.sourceCheckedQuestions,curated.questions.filter(q=>q.reviewStatus==='source_checked').length);
});
