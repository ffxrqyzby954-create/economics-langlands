import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {assetFingerprint,versionModuleImports,versionHtmlEntry} from '../scripts/asset-version.mjs';

test('a leaf-only change reaches an unchanged importer despite the existing ESM module cache',async()=>{
  const directory=await mkdtemp(join(tmpdir(),'economics-assets-'));
  try {
    await mkdir(join(directory,'nested'));
    const importer="import {lossScale} from './nested/bridge.mjs';\nexport const capital=lossScale-50;\n";
    const bridge="import {H} from '../route-core.mjs';\nexport const lossScale=H;\n";
    const first=new Map([['app.mjs',importer],['nested/bridge.mjs',bridge],['route-core.mjs','export const H=100;\n']]);
    const writeGraph=async graph=>{
      const version=assetFingerprint(graph);
      for(const [path,source] of graph)await writeFile(join(directory,path),versionModuleImports(source,version));
      return {version,url:pathToFileURL(join(directory,'app.mjs')).href+'?v='+version};
    };
    const oldBuild=await writeGraph(first);
    assert.equal((await import(oldBuild.url)).capital,50);
    const second=new Map(first);second.set('route-core.mjs','export const H=200;\n');
    assert.equal(second.get('app.mjs'),first.get('app.mjs'));
    assert.equal(second.get('nested/bridge.mjs'),first.get('nested/bridge.mjs'));
    const newBuild=await writeGraph(second);
    assert.notEqual(newBuild.version,oldBuild.version);
    assert.equal((await import(newBuild.url)).capital,150);
    assert.equal((await import(oldBuild.url)).capital,50,'the old graph remains cached under its own identity');
    const html='<script type="module" src="app.mjs"></script>';
    assert.notEqual(versionHtmlEntry(html,oldBuild.version),versionHtmlEntry(html,newBuild.version));
  } finally {await rm(directory,{recursive:true,force:true});}
});

test('asset versions and rewritten outputs are deterministic and retain relative subpath resolution',()=>{
  const graph=new Map([['app.mjs',"import {H} from './route-core.mjs';"],['route-core.mjs','export const H=200;']]);
  const version=assetFingerprint(graph);
  assert.equal(assetFingerprint([...graph].reverse()),version);
  const source=graph.get('app.mjs');
  const output=versionModuleImports(source,version);
  assert.equal(versionModuleImports(source,version),output);
  assert.equal(versionModuleImports(output,version),output);
  const specifier=output.match(/from '([^']+)'/)[1];
  assert.equal(new URL(specifier,`https://example.org/economics-langlands/app.mjs?v=${version}`).href,`https://example.org/economics-langlands/route-core.mjs?v=${version}`);
  const html='<script defer src="vendor/katex/katex.min.js"></script><script type="module" src="app.mjs"></script>';
  assert.equal(versionHtmlEntry(html,version),`<script defer src="vendor/katex/katex.min.js"></script><script type="module" src="app.mjs?v=${version}"></script>`);
});

test('the pinned PDF module and worker share the graph version while provenance keys remain raw',()=>{
  const version='0123456789abcdef0123';
  const source="const pdf=await import('./vendor/pdfjs/pdf.mjs');\nconst worker=new URL('./vendor/pdfjs/pdf.worker.mjs',import.meta.url);\nconst key='src/reserve-information-core.mjs';\nconst external='https://example.org/file.mjs';";
  const output=versionModuleImports(source,version);
  assert.ok(output.includes(`import('./vendor/pdfjs/pdf.mjs?v=${version}')`));
  assert.ok(output.includes(`new URL('./vendor/pdfjs/pdf.worker.mjs?v=${version}',import.meta.url)`));
  assert.ok(output.includes("const key='src/reserve-information-core.mjs'"));
  assert.ok(output.includes("const external='https://example.org/file.mjs'"));
});
