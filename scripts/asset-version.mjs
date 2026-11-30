import {createHash} from 'node:crypto';

// One version for the whole module graph: a leaf edit also changes its entry URL.
export function assetFingerprint(entries) {
  const hash=createHash('sha256');
  for(const [path,value] of [...entries].sort(([a],[b])=>a<b?-1:a>b?1:0)) {
    const bytes=Buffer.isBuffer(value)?value:Buffer.from(value);
    hash.update(`${Buffer.byteLength(path)}:${path}:${bytes.length}:`);
    hash.update(bytes);
  }
  return hash.digest('hex').slice(0,20);
}

function versionURL(path,version) {
  const hashIndex=path.indexOf('#'),fragment=hashIndex<0?'':path.slice(hashIndex);
  const withoutFragment=hashIndex<0?path:path.slice(0,hashIndex);
  const queryIndex=withoutFragment.indexOf('?');
  const pathname=queryIndex<0?withoutFragment:withoutFragment.slice(0,queryIndex);
  const query=new URLSearchParams(queryIndex<0?'':withoutFragment.slice(queryIndex+1));
  query.set('v',version);
  return `${pathname}?${query}${fragment}`;
}

export function versionModuleImports(source,version) {
  // The first-party graph uses single-line static imports. Do not replace source
  // filenames in provenance keys, download links, or arbitrary quoted strings.
  let output=source.replace(/^([ \t]*import\b[^\r\n;]*?\bfrom\s*)(['"])(\.{1,2}\/[^'"\r\n]*\.mjs(?:[?#][^'"\r\n]*)?)\2/gm,
    (_all,prefix,quote,path)=>`${prefix}${quote}${versionURL(path,version)}${quote}`);
  // These are the sole lazy import and worker in the current graph. Vendored
  // module bytes are copied unchanged; only their first-party URLs are versioned.
  output=output.replace(/(\bimport\(\s*)(['"])(\.\/vendor\/pdfjs\/pdf\.mjs(?:[?#][^'"\r\n]*)?)\2(\s*\))/g,
    (_all,prefix,quote,path,suffix)=>`${prefix}${quote}${versionURL(path,version)}${quote}${suffix}`);
  return output.replace(/(\bnew URL\(\s*)(['"])(\.\/vendor\/pdfjs\/pdf\.worker\.mjs(?:[?#][^'"\r\n]*)?)\2(\s*,\s*import\.meta\.url\s*\))/g,
    (_all,prefix,quote,path,suffix)=>`${prefix}${quote}${versionURL(path,version)}${quote}${suffix}`);
}

export function versionHtmlEntry(html,version) {
  return html.replace(/<script\b[^>]*>/gi,tag=>{
    if(!/\btype\s*=\s*(['"])module\1/i.test(tag))return tag;
    return tag.replace(/(\bsrc\s*=\s*)(['"])(app\.mjs(?:[?#][^'"]*)?)\2/i,
      (_all,prefix,quote,path)=>`${prefix}${quote}${versionURL(path,version)}${quote}`);
  });
}
