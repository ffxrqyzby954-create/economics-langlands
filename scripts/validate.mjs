import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {validateDatabase} from '../src/core.mjs';
import {validateTransferLibrary} from '../src/transfer-core.mjs';
import {validateExchange} from '../src/exchange-core.mjs';
const db=JSON.parse(await readFile(resolve(import.meta.dirname,'../data/knowledge.json'),'utf8'));
const errors=validateDatabase(db);
if(errors.length){console.error(errors.join('\n'));process.exit(1);}
console.log(`Validated ${db.records.length} research records, version pins, citations and acyclic dependencies.`);

const catalogue=JSON.parse(await readFile(resolve(import.meta.dirname,'../data/research-catalogue.json'),'utf8'));
const seen=new Set(),tools=new Set(catalogue.tools.map(t=>t.id));
for(const tool of catalogue.tools){
  if(!tool.id||seen.has(tool.id)||!tool.mechanism||!Array.isArray(tool.conditions)||!tool.conditions.length)throw new Error('Invalid tool: '+tool.id);
  seen.add(tool.id);
}
seen.clear();
for(const record of catalogue.theorems){
  if(!record.id||seen.has(record.id))throw new Error('Duplicate theorem identifier: '+record.id);
  seen.add(record.id);
  for(const key of ['title','paperTitle','summary','conclusion','mechanism','limitations','sourceUrl','venue','sourceStatus'])if(typeof record[key]!=='string'||!record[key])throw new Error(`${record.id}: missing ${key}`);
  for(const key of ['tools','assumptions','domains','authors'])if(!Array.isArray(record[key])||!record[key].length||record[key].some(x=>typeof x!=='string'))throw new Error(`${record.id}: invalid ${key}`);
  if(record.tools.some(id=>!tools.has(id)))throw new Error(`${record.id}: unknown mathematical tool`);
  for(const key of ['sourceUrl','openUrl'])if(record[key]&&!/^https:\/\//.test(record[key]))throw new Error(`${record.id}: source must be HTTPS`);
  if(record.formalStatus!=='not_formalized')throw new Error(`${record.id}: new formal claims require a scoped audit and validator extension`);
  if(record.rights!=='metadata_and_original_summary_only')throw new Error(`${record.id}: missing original-summary rights scope`);
}
for(const gap of catalogue.gaps){
  if(gap.status!=='research_direction_needs_literature_review')throw new Error(`${gap.id}: unsupported claim of open-problem status`);
  if(gap.candidateTools.some(id=>!tools.has(id)))throw new Error(`${gap.id}: unknown proposed tool`);
  if(gap.relatedTheorems.some(id=>!seen.has(id)))throw new Error(`${gap.id}: unknown source theorem`);
}
console.log(`Validated ${catalogue.theorems.length} source-linked digests, ${tools.size} tools, and ${catalogue.gaps.length} research directions.`);

const transferLibrary=JSON.parse(await readFile(resolve(import.meta.dirname,'../data/transfer-library.json'),'utf8'));
const exchange=JSON.parse(await readFile(resolve(import.meta.dirname,'../data/research-exchange.json'),'utf8'));
const discoveryErrors=[...validateTransferLibrary(transferLibrary),...validateExchange(exchange)];
if(discoveryErrors.length){console.error(discoveryErrors.join('\n'));process.exit(1);}
console.log(`Validated ${transferLibrary.templates.length} transfer contracts and ${exchange.tasks.length} versioned research tasks.`);
