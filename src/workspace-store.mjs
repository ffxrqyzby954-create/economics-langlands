// Browser-owned research drafts. Public contributions are submitted through GitHub.
const KEY='el-workspace-v2';
const EMPTY={papers:[],gaps:[],evidence:[],map:null};
export function readWorkspace(){
  try{const value=JSON.parse(localStorage.getItem(KEY)||'{}');return {...EMPTY,...value,papers:Array.isArray(value.papers)?value.papers:[],gaps:Array.isArray(value.gaps)?value.gaps:[],evidence:Array.isArray(value.evidence)?value.evidence:[]};}
  catch{return {...EMPTY};}
}
export function writeWorkspace(value){localStorage.setItem(KEY,JSON.stringify(value));return value;}
export function putDraft(collection,value){const s=readWorkspace();if(!['papers','gaps','evidence'].includes(collection))throw new Error('Unknown collection');s[collection]=[value,...s[collection].filter(x=>x.id!==value.id)];writeWorkspace(s);return value;}
export function removeDraft(collection,id){const s=readWorkspace();s[collection]=s[collection].filter(x=>x.id!==id);writeWorkspace(s);}
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open('economics-langlands-files',1);r.onupgradeneeded=()=>r.result.createObjectStore('files',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(new Error('浏览器文件存储不可用。请保留原文件并导出研究记录。'));});}
export async function saveLocalFile(id,file){const db=await openDB();try{await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').put({id,file,name:file.name,storedAt:new Date().toISOString()});tx.oncomplete=resolve;tx.onerror=()=>reject(new Error('浏览器存储空间不足；原文件没有保存。'));tx.onabort=()=>reject(new Error('文件保存已中断。'));});}finally{db.close();}}
export async function getLocalFile(id){const db=await openDB();try{return await new Promise((resolve,reject)=>{const r=db.transaction('files').objectStore('files').get(id);r.onsuccess=()=>resolve(r.result?.file);r.onerror=()=>reject(r.error);});}finally{db.close();}}
export async function deleteLocalFile(id){const db=await openDB();try{await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}finally{db.close();}}
export async function fileFingerprint(file){const buffer=await file.arrayBuffer();const hash=await crypto.subtle.digest('SHA-256',buffer);return [...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('');}
export async function extractPaperText(file,onProgress=()=>{}){
  if(file.size>25*1024*1024)throw new Error('每份论文最多 25 MB。请使用较小的 PDF 或导入文字。');
  if(/\.pdf$/i.test(file.name)||file.type==='application/pdf'){
    const pdfjs=await import('./vendor/pdfjs/pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdfjs/pdf.worker.mjs',import.meta.url).href;
    const task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,disableFontFace:true,stopAtErrors:false});
    task.onPassword=()=>{task.destroy();};
    let doc;
    try{doc=await task.promise;let text='',pagesRead=0;const limit=Math.min(doc.numPages,150);
      for(let n=1;n<=limit;n++){onProgress(`读取 ${file.name}：${n} / ${doc.numPages} 页`);const page=await doc.getPage(n);const content=await page.getTextContent();text+=content.items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('')+'\n';pagesRead=n;page.cleanup();if(text.length>350000)break;}
      if(text.trim().length<30)throw new Error('此 PDF 没有可提取的文字，可能是扫描件。请粘贴 OCR 后的文字；此页面不会自动识别扫描图片。');
      return {text:text.slice(0,350000),pages:doc.numPages,pagesRead,truncated:pagesRead<doc.numPages||text.length>350000,method:'PDF.js 本地文字提取'};
    }catch(error){if(/password|destroy/i.test(error.message))throw new Error('PDF 受密码保护。请导入已解锁且有权使用的文件。');throw error;}finally{await task.destroy();}
  }
  if(!/\.(txt|md|tex)$/i.test(file.name))throw new Error('支持 PDF、TXT、Markdown 和 LaTeX 文字文件。');
  const text=await file.text();return {text:text.slice(0,350000),truncated:text.length>350000,method:'本地文字读取'};
}
export function publicRecord(record){
  if(!record||typeof record!=='object')return {};
  const scalar=['id','title','paperTitle','venue','sourceUrl','openUrl','summary','conclusion','mechanism','limitations','formalStatus','question','gap','acceptance','license','rights','attribution','aiDisclosure','baseline','potentialGain','remainingObligation','evaluation','ledgerNote'];
  const arrays=['assumptions','tools','domains','requiredAssumptions','checkedAssumptions','rejectedAssumptions','unknownAssumptions','candidateTools','dataNeeds'];
  const result={};
  for(const key of scalar)if(typeof record[key]==='string')result[key]=record[key];
  for(const key of arrays)if(Array.isArray(record[key]))result[key]=record[key].filter(value=>typeof value==='string');
  if(typeof record.authors==='string')result.authors=record.authors;
  else if(Array.isArray(record.authors))result.authors=record.authors.filter(v=>typeof v==='string');
  if(typeof record.year==='number'&&Number.isFinite(record.year)||typeof record.year==='string')result.year=record.year;
  return result;
}

export async function fetchCommunity(repo,kind){
  if(!/^[\w.-]+\/[\w.-]+$/.test(repo))throw new Error('Invalid repository');
  const query=`repo:${repo} is:issue "[EL:${kind}]" in:title`;
  const response=await fetch(`https://api.github.com/search/issues?q=${encodeURIComponent(query)}&sort=updated&order=desc&per_page=20`,{headers:{Accept:'application/vnd.github+json'}});
  if(!response.ok)throw new Error(response.status===403||response.status===429?'GitHub 公开 API 暂时达到频率限制。可直接到仓库查看。':`GitHub 返回 ${response.status}。可直接到仓库查看。`);
  const data=await response.json();return {total:data.total_count,items:(data.items||[]).filter(x=>x.title?.startsWith(`[EL:${kind}]`)).map(x=>({number:x.number,title:x.title,url:x.html_url,state:x.state,author:x.user?.login,votes:x.reactions?.['+1']||0,updated:x.updated_at}))};
}
