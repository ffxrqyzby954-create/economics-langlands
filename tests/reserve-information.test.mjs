import test from 'node:test';
import assert from 'node:assert/strict';
import {
  capitalForResidualRisk,solveFiniteReserveInformation,binarySymmetricExperiment,
  binaryResidualRisk,evaluateReserveInformation,reserveInformationSeries,
  conditionalRiskBoundary,compareFiniteReserveExperiments,
  RESERVE_MODEL_VERSION,RESERVE_CODE_VERSION
} from '../src/reserve-information-core.mjs';
import {enumerateMitigationVertices,finiteVerificationInputs,buildReserveInformationReport} from '../scripts/reproduce-reserve-information.mjs';

const near=(actual,expected,tolerance=1e-10)=>assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} differs from ${expected}`);
const baseline={p:0.2,H:100,b:0.2,epsilon:5};

test('the published baseline has a reproducible capital and risk interpretation',()=>{
  const fixtures=[[0.5,0.16,68.75],[0.8,0.1,50],[0.9,4/65,18.75],[0.95,4/115,0],[1,0,0]];
  for(const [q,R,k] of fixtures){
    const result=evaluateReserveInformation({...baseline,q});
    near(result.residualRisk,R);near(result.capital,k);
    near(result.expectedUncoveredLoss,(baseline.H-result.capital)*result.residualRisk);
    assert.ok(result.expectedUncoveredLoss<=baseline.epsilon+1e-10);
    assert.equal(result.modelVersion,RESERVE_MODEL_VERSION);
    assert.equal(result.codeVersion,RESERVE_CODE_VERSION);
    near(result.primalDualGap,0);
  }
  const r=evaluateReserveInformation({...baseline,q:0.8});
  near(r.policy[1],0.625);near(r.policy[0],0);
  near(r.shadowPrice,0.5);near(r.preventedRisk,0.1);near(r.dualBound,0.1);
});

test('positive rare-event probabilities are not silently zeroed when epsilon is zero',()=>{
  assert.equal(capitalForResidualRisk(1e-14,100,0),100);
  assert.equal(capitalForResidualRisk(Number.MIN_VALUE,100,0),100);
  assert.equal(capitalForResidualRisk(0,100,0),0);
  const rare=evaluateReserveInformation({...baseline,p:1e-14,b:0,epsilon:0,q:1});
  assert.ok(rare.residualRisk>0);assert.equal(rare.capital,100);
  const almostPerfect=evaluateReserveInformation({...baseline,b:0.4,epsilon:0,q:1-1e-14});
  assert.ok(almostPerfect.residualRisk>0);assert.equal(almostPerfect.capital,100);
  const perfect=evaluateReserveInformation({...baseline,b:0.4,epsilon:0,q:1});
  assert.equal(perfect.residualRisk,0);assert.equal(perfect.capital,0);
});

test('probability endpoints, zero loss and slack risk bounds have explicit semantics',()=>{
  for(const q of [0.5,0.8,1])for(const b of [0,0.25,1]){
    const zero=evaluateReserveInformation({...baseline,p:0,b,epsilon:0,q});
    assert.equal(zero.residualRisk,0);assert.equal(zero.capital,0);
    const certain=evaluateReserveInformation({...baseline,p:1,b,epsilon:0,q});
    near(certain.residualRisk,1-b);assert.equal(certain.capital,b===1?0:100);
  }
  assert.equal(evaluateReserveInformation({...baseline,H:0,epsilon:0,q:0.8}).capital,0);
  assert.equal(evaluateReserveInformation({...baseline,epsilon:100,q:0.8}).capital,0);
  assert.equal(evaluateReserveInformation({...baseline,b:1,epsilon:0,q:0.8}).residualRisk,0);
});

test('zero-mass signals are ignored and signal labels do not determine the risk ranking',()=>{
  const experiment=[[1,0,0],[0.5,0,0.5]];
  const result=solveFiniteReserveInformation({...baseline,p:0.4,experiment});
  assert.equal(result.posterior[1],null);assert.equal(result.policy[1],0);
  near(result.policy[2],1);near(result.residualRisk,0.2);
  const permuted=solveFiniteReserveInformation({...baseline,p:0.4,experiment:experiment.map(r=>[r[2],r[0],r[1]])});
  near(permuted.residualRisk,result.residualRisk);near(permuted.capital,result.capital);
  near(permuted.policy[0],1);
  assert.deepEqual(experiment,[[1,0,0],[0.5,0,0.5]],'solver must not mutate caller input');
});

test('nonuniform finite experiments agree with independent LP vertex enumeration',()=>{
  for(const input of finiteVerificationInputs()){
    const result=solveFiniteReserveInformation(input),brute=enumerateMitigationVertices(input);
    near(result.residualRisk,brute.residualRisk);
    assert.ok(result.diagnostics.budgetViolation<=1e-10);
    assert.ok(result.diagnostics.riskViolation<=1e-10);
    near(result.primalDualGap,0);
    assert.ok(result.shadowPrice>=0&&result.shadowPrice<=1);
  }
});

test('the analytic binary formula agrees at both budget branches and the boundary',()=>{
  for(const p of [0,0.01,0.2,0.5,0.99,1])for(const q of [0.5,0.67,0.8,0.99,1]){
    const t=p*q+(1-p)*(1-q);
    for(const b of [0,t,Math.min(1,t+0.05),Math.max(0,t-0.05),1]){
      const result=evaluateReserveInformation({...baseline,p,q,b});
      near(binaryResidualRisk({p,b,q}),result.residualRisk);
      near(result.residualRisk,enumerateMitigationVertices({experiment:binarySymmetricExperiment(q),p,b}).residualRisk);
    }
  }
});

test('costly information can increase capital because acquisition reduces mitigation capacity',()=>{
  const low=evaluateReserveInformation({...baseline,q:0.5,c:0.18});
  const high=evaluateReserveInformation({...baseline,q:1,c:0.18});
  near(low.capital,68.75);near(high.effectiveBudget,0.02);near(high.residualRisk,0.18);
  near(high.capital,100-5/0.18);
  assert.ok(high.capital>low.capital);
  assert.equal(high.theoremScope.fixedMitigationBudget,false);
  assert.equal(evaluateReserveInformation({...baseline,q:1,c:0}).theoremScope.fixedMitigationBudget,true);
  near(high.budgetUsed+high.acquisitionCost,baseline.b);
});

test('infeasible information purchases are rejected and plotted as gaps, never clipped',()=>{
  assert.throws(()=>evaluateReserveInformation({...baseline,q:1,c:0.3}),error=>error.code==='INFEASIBLE_ACQUISITION');
  const points=reserveInformationSeries({...baseline,c:0.3,steps:11});
  assert.equal(points.length,11);assert.equal(points[0].q,0.5);assert.equal(points.at(-1).q,1);
  assert.equal(points[0].feasible,true);assert.equal(points.at(-1).feasible,false);
  assert.equal(points.at(-1).capital,null);assert.ok(points.at(-1).effectiveBudget<0);
  assert.throws(()=>reserveInformationSeries({...baseline,steps:1}),/steps/);
});

test('conditioning the regulatory constraint on public information is a separate boundary',()=>{
  const result=conditionalRiskBoundary({p:0.2,H:100,epsilon:5});
  near(result.coarseCapital,75);near(result.publicFineCapital,95);near(result.difference,20);
  near(result.coarseExpectedUncoveredLoss,5);near(result.fineHighStateConditionalLoss,5);
  const absent=conditionalRiskBoundary({p:0,H:100,epsilon:0});
  assert.equal(absent.publicFineCapital,0);assert.equal(absent.fineHighStateConditionalLoss,null);
  const certain=conditionalRiskBoundary({p:1,H:100,epsilon:5});
  assert.equal(certain.coarseCapital,certain.publicFineCapital);
});

test('an explicit garbling reproduces the coarse policy and checks the independent F',()=>{
  const input={...baseline,fine:binarySymmetricExperiment(0.8),coarse:binarySymmetricExperiment(0.5),garbling:[[0.5,0.5],[0.5,0.5]]};
  const result=compareFiniteReserveExperiments(input);
  near(result.kernelResidual,0);near(result.liftedBudgetGap,0);near(result.liftedRiskGap,0);
  near(result.residualImprovement,0.06);near(result.capitalImprovement,18.75);
  near(result.jensenGapAtSelectedCoarsePrice,0.096);
  assert.throws(()=>compareFiniteReserveExperiments({...input,coarse:[[1,0],[0,1]]}),/not simulated/);
});

test('one positive selected-cutoff Jensen gap does not falsely establish strict improvement',()=>{
  const result=compareFiniteReserveExperiments({...baseline,p:0.5,b:0.5,
    fine:[[0.2,0.3,0.5],[0.8,0.2,0]],coarse:[[0.2,0.8],[0.8,0.2]],garbling:[[1,0],[0,1],[0,1]]});
  near(result.residualImprovement,0);near(result.capitalImprovement,0);
  near(result.coarseShadowPrice,0.2);near(result.jensenGapAtSelectedCoarsePrice,0.05);
  assert.match(result.interpretation,/every coarse-optimal cutoff/);
});

test('invalid matrices and non-finite or out-of-domain parameters fail before optimization',()=>{
  for(const experiment of [[],[[1]],[[1,0],[1]],[[0.4,0.4],[0.3,0.7]],[[1.1,-0.1],[0.2,0.8]],[[NaN,0],[0,1]],[[1,0],[Infinity,0]],[[1,0],['0',1]],[[1,,],[0,1]]]) {
    assert.throws(()=>solveFiniteReserveInformation({...baseline,experiment}));
  }
  for(const [key,value] of [['p',-1],['p',1.01],['p','0.2'],['H',-1],['H',Infinity],['b',1.1],['b',NaN],['epsilon',-1],['q',0.4],['q',1.1],['c',-0.1]]) {
    assert.throws(()=>evaluateReserveInformation({...baseline,q:0.8,[key]:value}),undefined,`${key}=${value}`);
  }
  const withinTolerance=solveFiniteReserveInformation({...baseline,experiment:[[0.8+1e-14,0.2],[0.2,0.8]]});
  assert.ok(withinTolerance.diagnostics.stochasticNormalizationAdjustment>0);
  near(withinTolerance.experiment[0].reduce((a,b)=>a+b,0),1,1e-14);
});

test('the deterministic report counts its finite tests and carries source provenance without claiming a general proof',async()=>{
  const report=await buildReserveInformationReport();
  assert.match(report.sourceSHA256,/^[0-9a-f]{64}$/);
  assert.match(report.reproductionSHA256,/^[0-9a-f]{64}$/);
  assert.equal(report.verification.binaryGrid.instances,8*8*21);
  assert.equal(report.verification.binaryGrid.adjacentComparisons,8*8*20);
  assert.equal(report.verification.arbitraryFiniteExperiments.instances,96);
  assert.ok(report.verification.verticesEvaluated>1440);
  assert.ok(report.verification.maxVertexGap<=report.verification.tolerance);
  near(report.strictnessBoundary.coarseShadowPrice,0.2);
  near(report.strictnessBoundary.jensenGapAtSelectedCoarsePrice,0.025);
  near(report.strictnessBoundary.residualImprovement,0);
  near(report.strictnessBoundary.alternativeCoarseOptimalCutoff.lambda,0.8);
  near(report.strictnessBoundary.alternativeCoarseOptimalCutoff.jensenGap,0);
  assert.match(report.interpretation,/does not prove the general theorem/);
});
