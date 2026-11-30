// Pure research operations shared by the browser and the Node test suite.
export const TYPES = ['Economic Insight','Economic Object','Assumption','Axiom','Definition','Theorem','Correspondence','Counterexample','Implementation','Evidence','Feedback','Revision'];
export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function indexRecords(records) { return new Map(records.map(r => [r.id, r])); }

export function ancestors(records, id) {
  const index = indexRecords(records), seen = new Set();
  function walk(key) {
    for (const dep of index.get(key)?.requires ?? []) {
      if (!seen.has(dep.id)) { seen.add(dep.id); walk(dep.id); }
    }
  }
  walk(id); seen.delete(id); return records.filter(r => seen.has(r.id));
}

export function impact(records, changedIds) {
  const roots = new Set(changedIds), queue = [...roots], paths = new Map();
  for (const id of roots) paths.set(id, [id]);
  while (queue.length) {
    const changed = queue.shift();
    for (const record of records) {
      if (!paths.has(record.id) && record.requires.some(dep => dep.id === changed)) {
        paths.set(record.id, [...paths.get(changed), record.id]); queue.push(record.id);
      }
    }
  }
  return records.filter(r => paths.has(r.id) && !roots.has(r.id)).map(r => ({ ...r, path: paths.get(r.id), reviewStatus: 'revalidation-required' }));
}

export function validateDatabase(db) {
  if (!db || !Array.isArray(db.records)) return ['records must be an array'];
  if(db.records.some(r=>!r || typeof r!=='object')) return ['Every record must be an object'];
  const errors = [], index = indexRecords(db.records);
  if (index.size !== db.records.length) errors.push('Duplicate record IDs');
  const sources = new Set((db.sources ?? []).map(s => s.id));
  for (const r of db.records) {
    if (!/^EL-[A-Z]{3}-\d{3}$/.test(r.id)) errors.push(`${r.id}: invalid stable ID`);
    if (!TYPES.includes(r.type)) errors.push(`${r.id}: unknown type`);
    for (const field of ['title','summary','version','status','claimOrigin']) if (typeof r[field] !== 'string' || !r[field].trim()) errors.push(`${r.id}: missing ${field}`);
    if (!/^\d+\.\d+\.\d+$/.test(r.version)) errors.push(`${r.id}: invalid version`);
    if (!Array.isArray(r.requires) || !Array.isArray(r.contributions) || !Array.isArray(r.history)) { errors.push(`${r.id}: missing provenance arrays`); continue; }
    if (!r.contributions.length || !r.history.length) errors.push(`${r.id}: empty provenance`);
    for (const dep of r.requires) {
      if (!index.has(dep.id)) errors.push(`${r.id}: missing dependency ${dep.id}`);
      else if (dep.version !== index.get(dep.id).version) errors.push(`${r.id}: stale version pin for ${dep.id}`);
      if (!['mathematical','model','implementation','data','evidence','workflow'].includes(dep.role)) errors.push(`${r.id}: invalid dependency role`);
      if (dep.role === 'mathematical' && index.has(dep.id) && !['Axiom','Assumption','Definition','Theorem','Economic Object','Correspondence','Counterexample'].includes(index.get(dep.id).type)) errors.push(`${r.id}: ${index.get(dep.id).type} cannot be a mathematical proof input`);
    }
    for (const source of r.sources ?? []) if (!sources.has(source)) errors.push(`${r.id}: unknown source ${source}`);
    if (r.formal?.status === 'verified' && (!r.formal.runUrl || !r.formal.commit || r.formal.openObligations?.length || !r.formal.axiomAudit)) errors.push(`${r.id}: verified formal claim lacks an audited run`);
  }
  const visiting = new Set(), visited = new Set();
  function dfs(id) {
    if (visiting.has(id)) { errors.push(`Dependency cycle at ${id}`); return; }
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dep of index.get(id)?.requires ?? []) if (index.has(dep.id)) dfs(dep.id);
    visiting.delete(id); visited.add(id);
  }
  for (const r of db.records) dfs(r.id);
  return [...new Set(errors)];
}

export function multiply(A, B) {
  if (!A.length || !B.length || A[0].length !== B.length) throw new Error('Matrix dimensions do not match');
  if (!A.every(r => r.length === A[0].length) || !B.every(r => r.length === B[0].length)) throw new Error('Ragged matrix');
  return A.map(row => B[0].map((_, j) => row.reduce((sum, x, k) => sum + x * B[k][j], 0)));
}

export function isStochastic(matrix, tolerance = 1e-10) {
  return Array.isArray(matrix) && matrix.length > 0 && Array.isArray(matrix[0]) && matrix.every(row => Array.isArray(row) && row.length === matrix[0].length && row.length > 0 && row.every(x => Number.isFinite(x) && x >= 0) && Math.abs(row.reduce((a,b) => a+b, 0)-1) <= tolerance);
}

export function verifyTransfer(E, G, policy, prior) {
  if (![E,G,policy].every(x => isStochastic(x))) throw new Error('Every matrix must be row stochastic');
  if (prior.length !== E.length || prior.some(x => !Number.isFinite(x) || x < 0) || Math.abs(prior.reduce((a,b)=>a+b,0)-1)>1e-10) throw new Error('Invalid prior');
  const F = multiply(E,G), lift = multiply(G,policy);
  const sourceLaw = multiply(F,policy).map((r,i)=>r.map(x=>x*prior[i]));
  const targetLaw = multiply(E,lift).map((r,i)=>r.map(x=>x*prior[i]));
  const residual = Math.max(...sourceLaw.flatMap((r,i)=>r.map((x,j)=>Math.abs(x-targetLaw[i][j]))));
  return {F,lift,sourceLaw,targetLaw,residual,exactAlgebra:'(E G) π = E (G π)',numericOnly:true};
}

// Fractional knapsack: the single constraint is expected reserve usage.
// joint[s] = [P(signal=s, theta=0), P(signal=s, theta=1)].
export function optimizeReserve(joint, cost, budget) {
  if (!Number.isFinite(cost) || cost<0 || cost>1 || !Number.isFinite(budget) || budget<0 || budget>1) throw new Error('cost and budget must be in [0,1]');
  const total = joint.flat().reduce((a,b)=>a+b,0);
  if (!joint.length || joint.some(r=>r.length!==2 || r.some(x=>!Number.isFinite(x)||x<0)) || Math.abs(total-1)>1e-8) throw new Error('Invalid joint distribution');
  const p = joint.map(r=>r[0]+r[1]);
  const gains = joint.map((r,i)=>p[i]>0?r[1]/p[i]-cost:0);
  const order = p.map((_,i)=>i).sort((a,b)=>gains[b]-gains[a] || a-b);
  const policy=p.map(()=>0); let remaining=budget;
  for (const i of order) {
    if (p[i]===0 || gains[i]<=0 || remaining<=0) continue;
    policy[i]=Math.min(1,remaining/p[i]); remaining=Math.max(0,remaining-p[i]*policy[i]);
  }
  return {...evaluateReserve(joint,policy,cost),policy,posterior:joint.map((r,i)=>p[i]?r[1]/p[i]:0),signalMass:p};
}

export function evaluateReserve(joint,policy,cost) {
  if (joint.length!==policy.length) throw new Error('Policy length mismatch');
  return {value:joint.reduce((v,r,i)=>v+policy[i]*(r[1]-cost*(r[0]+r[1])),0),usage:joint.reduce((v,r,i)=>v+policy[i]*(r[0]+r[1]),0)};
}

export function coarseJoint(joint, mapping) {
  if (joint.length !== mapping.length) throw new Error('Mapping length mismatch');
  const result=Array.from({length:Math.max(...mapping)+1},()=>[0,0]);
  joint.forEach((row,i)=>row.forEach((p,j)=>result[mapping[i]][j]+=p)); return result;
}

export function guardPolicy(policy,budget,radius) {
  if (!Number.isFinite(budget)||!Number.isFinite(radius)||budget<0||budget>1||radius<0||radius>1||!Array.isArray(policy)||!policy.length||policy.some(x=>!Number.isFinite(x)||x<0||x>1)) throw new Error('Invalid guard parameters');
  const scale=budget+radius>0?budget/(budget+radius):0;
  return policy.map(x=>x*scale);
}

export function totalVariation(a,b) { if(a.length!==b.length) throw new Error('Dimension mismatch'); return .5*a.reduce((sum,x,i)=>sum+Math.abs(x-b[i]),0); }
