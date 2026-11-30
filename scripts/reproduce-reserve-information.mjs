import {readFile,writeFile,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {
  RESERVE_MODEL_VERSION,RESERVE_CODE_VERSION,solveFiniteReserveInformation,
  evaluateReserveInformation,binaryResidualRisk,binarySymmetricExperiment,
  conditionalRiskBoundary,compareFiniteReserveExperiments
} from '../src/reserve-information-core.mjs';

const ROOT=resolve(import.meta.dirname,'..');
const OUTPUT=resolve(ROOT,'data/reserve-information-results.json');
const CHECK_TOLERANCE=1e-10;

/**
 * Independent LP verification by enumerating box vertices and intersections of
 * the budget hyperplane with box edges. It does not use posterior ordering or
 * the analytic binary-channel formula. Intended for small verification cases.
 */
export function enumerateMitigationVertices({experiment,p,b}) {
  const n=experiment?.[0]?.length;
  if(!Number.isInteger(n)||n<1||n>10||experiment.length!==2||experiment.some(row=>!Array.isArray(row)||row.length!==n))throw new RangeError('Vertex enumeration needs a two-row experiment with at most 10 signals.');
  if(!Number.isFinite(p)||p<0||p>1||!Number.isFinite(b)||b<0||b>1)throw new RangeError('Invalid prior or quota.');
  if(experiment.some(row=>Array.from(row).some(x=>!Number.isFinite(x)||x<0||x>1)||Math.abs(row.reduce((s,x)=>s+x,0)-1)>1e-12))throw new RangeError('Invalid experiment probabilities.');
  const mass=experiment[0].map((x,i)=>(1-p)*x+p*experiment[1][i]);
  const risk=experiment[1].map(x=>p*x);
  let bestRisk=Infinity,bestPolicy=null,evaluated=0;
  const consider=policy=>{
    const usage=mass.reduce((s,m,i)=>s+m*policy[i],0);
    if(usage>b+1e-12)return;
    const residual=risk.reduce((s,v,i)=>s+v*(1-policy[i]),0);
    evaluated++;
    if(residual<bestRisk){bestRisk=residual;bestPolicy=policy.slice();}
  };
  for(let bits=0;bits<2**n;bits++)consider(Array.from({length:n},(_,i)=>(bits>>i)&1));
  for(let pivot=0;pivot<n;pivot++) {
    if(mass[pivot]===0)continue;
    const others=Array.from({length:n},(_,i)=>i).filter(i=>i!==pivot);
    for(let bits=0;bits<2**(n-1);bits++) {
      const policy=Array(n).fill(0);
      for(let j=0;j<others.length;j++)policy[others[j]]=(bits>>j)&1;
      const fixed=mass.reduce((s,m,i)=>s+m*policy[i],0);
      const fraction=(b-fixed)/mass[pivot];
      if(fraction < -1e-12||fraction > 1+1e-12)continue;
      policy[pivot]=Math.max(0,Math.min(1,fraction));consider(policy);
    }
  }
  if(bestPolicy===null)throw new Error('The zero policy must be feasible.');
  return {residualRisk:bestRisk,policy:bestPolicy,verticesEvaluated:evaluated};
}

function rng(seed) {
  let state=seed>>>0;
  return ()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/2**32;};
}
export function finiteVerificationInputs(count=96) {
  const random=rng(20261201);
  return Array.from({length:count},(_,index)=>{
    const n=1+index%6;
    const row=()=>{
      const weights=Array.from({length:n},()=>Math.floor(random()*10));
      if(index%7===0&&n>1)weights[n-1]=0;
      if(weights.every(x=>x===0))weights[0]=1;
      const sum=weights.reduce((a,b)=>a+b,0);return weights.map(x=>x/sum);
    };
    return {experiment:[row(),row()],p:(index%9)/8,b:((index*5)%11)/10,H:100,epsilon:5};
  });
}

export async function buildReserveInformationReport() {
  const priors=[0,0.01,0.1,0.2,0.5,0.8,0.99,1];
  const quotas=[0,0.02,0.1,0.2,0.4,0.6,0.9,1];
  const accuracies=Array.from({length:21},(_,i)=>0.5+i/40);
  let binaryCount=0,vertexCount=0,monotonicityComparisons=0;
  let maxClosedFormGap=0,maxVertexGap=0,maxDualGap=0,maxBudgetViolation=0,maxRiskViolation=0;
  let maxResidualIncrease=0,maxCapitalIncrease=0;
  const observe=(result,vertex)=>{
    maxVertexGap=Math.max(maxVertexGap,Math.abs(result.residualRisk-vertex.residualRisk));
    maxDualGap=Math.max(maxDualGap,Math.abs(result.primalDualGap));
    maxBudgetViolation=Math.max(maxBudgetViolation,result.diagnostics.budgetViolation);
    maxRiskViolation=Math.max(maxRiskViolation,result.diagnostics.riskViolation);
    vertexCount+=vertex.verticesEvaluated;
  };
  for(const p of priors)for(const b of quotas) {
    let previous=null;
    for(const q of accuracies) {
      const result=evaluateReserveInformation({p,b,q,H:100,epsilon:5,c:0});
      const vertex=enumerateMitigationVertices({experiment:binarySymmetricExperiment(q),p,b});
      observe(result,vertex);binaryCount++;
      maxClosedFormGap=Math.max(maxClosedFormGap,Math.abs(result.residualRisk-binaryResidualRisk({p,b,q})));
      if(previous){monotonicityComparisons++;maxResidualIncrease=Math.max(maxResidualIncrease,result.residualRisk-previous.residualRisk);maxCapitalIncrease=Math.max(maxCapitalIncrease,result.capital-previous.capital);}
      previous=result;
    }
  }
  const general=finiteVerificationInputs();
  for(const input of general)observe(solveFiniteReserveInformation(input),enumerateMitigationVertices(input));
  const fixed={p:0.2,H:100,b:0.2,epsilon:5,c:0};
  const baseline=[0.5,0.8,0.9,0.95,1].map(q=>evaluateReserveInformation({...fixed,q}));
  const cost={coefficient:0.18,unrevealing:evaluateReserveInformation({...fixed,q:0.5,c:0.18}),
    perfect:evaluateReserveInformation({...fixed,q:1,c:0.18})};
  cost.capitalIncrease=cost.perfect.capital-cost.unrevealing.capital;
  const conditional=conditionalRiskBoundary({p:0.2,H:100,epsilon:5});
  const witness=compareFiniteReserveExperiments({fine:binarySymmetricExperiment(0.8),coarse:binarySymmetricExperiment(0.5),garbling:[[0.5,0.5],[0.5,0.5]],...fixed});
  const strictnessBoundary=compareFiniteReserveExperiments({...fixed,p:0.5,b:0.5,
    fine:[[0.45,0.35,0.2],[0.05,0.15,0.8]],coarse:[[0.8,0.2],[0.2,0.8]],garbling:[[1,0],[1,0],[0,1]]});
  const alternateLambda=0.8;
  const dualAt=(result,lambda)=>lambda*result.effectiveBudget+result.lossJointMass.reduce((sum,v,i)=>sum+Math.max(0,v-lambda*result.signalMass[i]),0);
  const coarseDualBound=dualAt(strictnessBoundary.coarse,alternateLambda);
  const fineDualBound=dualAt(strictnessBoundary.fine,alternateLambda);
  strictnessBoundary.alternativeCoarseOptimalCutoff={lambda:alternateLambda,coarseDualBound,fineDualBound,jensenGap:fineDualBound-coarseDualBound};
  const edgeInputs=[
    {p:0,H:100,b:0,epsilon:0,q:1},
    {p:1,H:100,b:0,epsilon:0,q:1},
    {p:1,H:100,b:1,epsilon:0,q:1},
    {p:1e-14,H:100,b:0,epsilon:0,q:1},
    {p:0.2,H:0,b:0.2,epsilon:0,q:0.8},
    {p:0.2,H:100,b:0.2,epsilon:100,q:0.8}
  ];
  const edgeCases=edgeInputs.map(evaluateReserveInformation);
  const checks={maxClosedFormGap,maxVertexGap,maxDualGap,maxBudgetViolation,maxRiskViolation,maxResidualIncrease,maxCapitalIncrease};
  const pass=Object.values(checks).every(value=>value<=CHECK_TOLERANCE)&&cost.capitalIncrease>0&&conditional.difference>0
    &&strictnessBoundary.jensenGapAtSelectedCoarsePrice>0
    &&Math.abs(strictnessBoundary.residualImprovement)<=CHECK_TOLERANCE
    &&Math.abs(strictnessBoundary.alternativeCoarseOptimalCutoff.jensenGap)<=CHECK_TOLERANCE
    &&Math.abs(coarseDualBound-strictnessBoundary.coarse.preventedRisk)<=CHECK_TOLERANCE;
  if(!pass)throw new Error(`Reserve-information reproduction failed: ${JSON.stringify(checks)}`);
  const source=await readFile(resolve(ROOT,'src/reserve-information-core.mjs'));
  const reproduction=await readFile(resolve(ROOT,'scripts/reproduce-reserve-information.mjs'));
  return {schemaVersion:'1.0.0',modelVersion:RESERVE_MODEL_VERSION,codeVersion:RESERVE_CODE_VERSION,
    sourceSHA256:createHash('sha256').update(source).digest('hex'),
    reproductionSHA256:createHash('sha256').update(reproduction).digest('hex'),
    command:'npm run reproduce:reserve-info',verificationCommand:'node scripts/reproduce-reserve-information.mjs --check',
    status:'numerical-reproduction-passed',deterministic:true,
    interpretation:'Enumerated finite instances and floating-point primal–dual diagnostics. This report does not prove the general theorem, certify novelty, or provide empirical evidence.',
    verification:{tolerance:CHECK_TOLERANCE,binaryGrid:{priors,quotas,accuracies,instances:binaryCount,adjacentComparisons:monotonicityComparisons},
      arbitraryFiniteExperiments:{instances:general.length,signalCounts:[1,2,3,4,5,6],seed:20261201,method:'Independent box/budget-intersection vertex enumeration'},
      verticesEvaluated:vertexCount,...checks},
    baseline,costBoundary:cost,conditionalBoundary:conditional,garblingWitness:witness,strictnessBoundary,edgeCases};
}

function canonical(value) {
  if(Array.isArray(value))return value.map(canonical);
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]));
  return value;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const args=process.argv.slice(2);
    if(args.some(arg=>arg!=='--check'))throw new Error('Usage: node scripts/reproduce-reserve-information.mjs [--check]');
    const report=await buildReserveInformationReport();
    if(args.includes('--check')) {
      const existing=JSON.parse(await readFile(OUTPUT,'utf8'));
      if(JSON.stringify(canonical(existing))!==JSON.stringify(canonical(report)))throw new Error('The checked-in reserve-information results are stale or modified. Run npm run reproduce:reserve-info and review the changes.');
      console.log(`Reserve-information reproduction matches: ${report.verification.binaryGrid.instances+report.verification.arbitraryFiniteExperiments.instances} finite instances; ${report.verification.verticesEvaluated} enumerated vertices.`);
    } else {
      await writeFile(OUTPUT+'.tmp',JSON.stringify(report,null,2)+'\n');await rename(OUTPUT+'.tmp',OUTPUT);
      console.log(`Saved data/reserve-information-results.json: ${report.verification.binaryGrid.instances+report.verification.arbitraryFiniteExperiments.instances} finite instances, source hash ${report.sourceSHA256.slice(0,12)}.`);
    }
  } catch(error) {console.error(error.message);process.exitCode=1;}
}
