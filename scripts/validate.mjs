import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {validateDatabase} from '../src/core.mjs';
const db=JSON.parse(await readFile(resolve(import.meta.dirname,'../data/knowledge.json'),'utf8'));
const errors=validateDatabase(db);
if(errors.length){console.error(errors.join('\n'));process.exit(1);}
console.log(`Validated ${db.records.length} research records, version pins, citations and acyclic dependencies.`);
