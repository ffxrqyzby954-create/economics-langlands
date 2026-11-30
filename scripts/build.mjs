import {cp,mkdir,rm,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
const root=resolve(import.meta.dirname,'..'), out=resolve(root,'dist');
await rm(out,{recursive:true,force:true}); await mkdir(out,{recursive:true});
await cp(resolve(root,'src'),out,{recursive:true});
await cp(resolve(root,'data'),resolve(out,'data'),{recursive:true});
for(const directory of ['docs','research','empirical','formal']) {
  try {await cp(resolve(root,directory),resolve(out,directory),{recursive:true,filter:p=>!p.includes('__pycache__')});} catch(e) {if(e.code!=='ENOENT')throw e;}
}
for(const file of ['README.md','CONTRIBUTING.md','CITATION.cff','LICENSE']) await cp(resolve(root,file),resolve(out,file));
const sourceHashes={};
for(const file of ['src/core.mjs','src/app.mjs','src/lab.mjs','data/knowledge.json','empirical/run_experiment.py','empirical/macrodata.csv','src/research-workspace.mjs','src/explorer-core.mjs','src/formal-hub.mjs','src/community-core.mjs','src/workspace-store.mjs','src/workspace-navigation.mjs','src/workspace-navigation.css','data/research-catalogue.json','src/problem-radar.mjs','src/problem-radar.css','src/radar-core.mjs','data/problem-radar.json','data/radar-curated.json','data/radar-sources.json','src/route-core.mjs','src/transfer-core.mjs','src/transfer-lab.mjs','src/transfer-lab.css','data/transfer-library.json','src/exchange-core.mjs','src/research-exchange.mjs','src/research-exchange.css','data/research-exchange.json','src/reserve-information-core.mjs','src/reserve-information.mjs','src/reserve-information.css','docs/reserve-information-case.md','data/reserve-information-results.json','scripts/reproduce-reserve-information.mjs']) sourceHashes[file]=createHash('sha256').update(await readFile(resolve(root,file))).digest('hex');
await writeFile(resolve(out,'data/build-info.json'),JSON.stringify({release:JSON.parse(await readFile(resolve(root,'package.json'),'utf8')).version,sourceHashes},null,2)+'\n');
await writeFile(resolve(out,'.nojekyll'),'');
const db=JSON.parse(await readFile(resolve(root,'data/knowledge.json'),'utf8'));
console.log(`Built static site: ${db.records.length} linked records; all routes use relative assets.`);
