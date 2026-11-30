// This audit checks version continuity, not the truth of a research claim.
const META = new Set(['version','history','updatedAt']);
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]));
  return value;
}
const stable = value => JSON.stringify(canonical(value));
const payload = value => Object.fromEntries(Object.entries(value).filter(([key])=>!META.has(key)));
function newer(next, previous) {
  if (!/^\d+\.\d+\.\d+$/.test(next||'') || !/^\d+\.\d+\.\d+$/.test(previous||'')) return false;
  const a=next.split('.').map(BigInt),b=previous.split('.').map(BigInt);
  for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]>b[i];
  return false;
}
export function auditDiscoveryRevisions(before, after, collection) {
  if (!before) return {ok:true,changed:[],errors:[],mode:'first-registration'};
  const prior=new Map((before[collection]||[]).map(record=>[record.id,record]));
  const errors=[],changed=[];
  for (const record of after[collection]||[]) {
    const old=prior.get(record.id);
    if (!old) continue;
    if(record.version!==old.version&&!newer(record.version,old.version))errors.push(`${record.id}: versions cannot be downgraded or malformed.`);
    const history=Array.isArray(record.history)?record.history:[];
    for(const entry of old.history||[])if(!history.some(h=>stable(h)===stable(entry))) errors.push(`${record.id}: preserve previous version-history entries.`);
    if (stable(payload(old))===stable(payload(record))) continue;
    changed.push(record.id);
    if (!newer(record.version,old.version)) errors.push(`${record.id}: substantive changes must increase version beyond ${old.version}.`);
    if (!history.some(h=>h.version===record.version && typeof h.summary==='string' && h.summary.trim())) errors.push(`${record.id}: add a version-history entry describing this change.`);
  }
  return {ok:!errors.length,changed,errors,mode:'version-audit'};
}
