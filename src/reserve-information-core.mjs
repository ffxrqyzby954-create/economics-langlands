/**
 * Finite reserve/information model. Policies randomize a binary mitigation action;
 * they are not fractional reductions of a realized loss. These computations are
 * numerical certificates for stated inputs, not formal or empirical validation.
 */
export const RESERVE_MODEL_VERSION = '1.0.0';
export const RESERVE_CODE_VERSION = '1.0.0';
export const RESERVE_NUMERICAL_TOLERANCE = 1e-12;
export const DEFAULT_RESERVE_PARAMETERS = Object.freeze({p:0.2,H:100,b:0.2,epsilon:5,q:0.8,c:0});
const MAX_SIGNALS = 64;

function finite(value,name,min=0,max=Infinity) {
  if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max) {
    throw new RangeError(`${name} must be a finite number in [${min}, ${max}].`);
  }
  return value;
}
function parameters({p,H,b,epsilon}) {
  return {p:finite(p,'p',0,1),H:finite(H,'H'),b:finite(b,'b',0,1),epsilon:finite(epsilon,'epsilon')};
}
function experimentMatrix(value,name='experiment') {
  if(!Array.isArray(value)||value.length!==2||!Array.isArray(value[0])||!value[0].length||value[0].length>MAX_SIGNALS) {
    throw new RangeError(`${name} must have two state rows and 1–${MAX_SIGNALS} signal columns.`);
  }
  const width=value[0].length;
  let normalizationAdjustment=0;
  const matrix=value.map(row=>{
    if(!Array.isArray(row)||row.length!==width||Array.from(row).some(v=>typeof v!=='number'||!Number.isFinite(v)||v<0||v>1)) {
      throw new RangeError(`${name} must be a rectangular matrix of probabilities in [0, 1].`);
    }
    const total=row.reduce((sum,x)=>sum+x,0);
    if(Math.abs(total-1)>RESERVE_NUMERICAL_TOLERANCE)throw new RangeError(`${name} rows must sum to one.`);
    normalizationAdjustment=Math.max(normalizationAdjustment,Math.abs(total-1));
    // Only remove a disclosed floating-point normalization residual.
    return row.map(x=>x/total);
  });
  return {matrix,normalizationAdjustment};
}

/** Minimal pre-signal capital for a residual loss-event probability R. */
export function capitalForResidualRisk(R,H,epsilon) {
  finite(R,'residualRisk',0,1);finite(H,'H');finite(epsilon,'epsilon');
  if(R===0||H===0)return 0;
  // Preserve the discontinuity at R=0 when the tolerated risk is zero.
  if(epsilon===0)return H;
  if(epsilon>=H*R)return 0;
  return Math.max(0,Math.min(H,H-epsilon/R));
}

/**
 * experiment[theta][signal] = P(signal | theta), with theta ordered 0,1.
 * a(signal) is the probability of a binary action that eliminates the loss.
 * E[a] <= b, L=H*theta*(1-a_realized), E[(L-k)+] <= epsilon.
 */
export function solveFiniteReserveInformation(input) {
  const {p,H,b,epsilon}=parameters(input||{});
  const checked=experimentMatrix(input.experiment);
  const experiment=checked.matrix;
  const signalMass=experiment[0].map((x,i)=>(1-p)*x+p*experiment[1][i]);
  const lossJointMass=experiment[1].map(x=>p*x);
  // Zero-probability signals impose no policy, posterior, or conditional constraint.
  const posterior=signalMass.map((mass,i)=>mass>0?lossJointMass[i]/mass:null);
  const order=signalMass.map((_,i)=>i).filter(i=>signalMass[i]>0)
    .sort((i,j)=>posterior[j]-posterior[i]||i-j);
  const policy=signalMass.map(()=>0);
  let remaining=b;
  if(b===1) {
    // Full ex ante capacity permits mitigation on every positive-risk signal.
    // This exact endpoint avoids inventing a tiny residual by subtraction of
    // floating-point masses, without deleting any genuinely positive risk.
    for(const i of order)if(lossJointMass[i]>0)policy[i]=1;
  } else {
    for(const i of order) {
      if(remaining<=0||posterior[i]<=0)break;
      policy[i]=Math.min(1,remaining/signalMass[i]);
      remaining=Math.max(0,remaining-signalMass[i]*policy[i]);
    }
  }
  const budgetUsed=signalMass.reduce((sum,m,i)=>sum+m*policy[i],0);
  const preventedRisk=lossJointMass.reduce((sum,v,i)=>sum+v*policy[i],0);
  const rawResidual=lossJointMass.reduce((sum,v,i)=>sum+v*(1-policy[i]),0);
  const residualRisk=Math.max(0,Math.min(p,rawResidual));
  const capital=capitalForResidualRisk(residualRisk,H,epsilon);
  const expectedUncoveredLoss=(H-capital)*residualRisk;
  const partial=order.find(i=>policy[i]>0&&policy[i]<1);
  const unmitigated=order.filter(i=>policy[i]<1);
  const shadowPrice=partial!==undefined?posterior[partial]:unmitigated.length?posterior[unmitigated[0]]:0;
  const dualBound=shadowPrice*b+lossJointMass.reduce((sum,v,i)=>sum+Math.max(0,v-shadowPrice*signalMass[i]),0);
  const primalDualGap=dualBound-preventedRisk;
  return {
    modelVersion:RESERVE_MODEL_VERSION,codeVersion:RESERVE_CODE_VERSION,
    parameters:{p,H,b,epsilon},feasible:true,experiment,
    effectiveBudget:b,acquisitionCost:0,
    signalMass,lossJointMass,posterior,policy,ranking:order,
    budgetUsed,preventedRisk,residualRisk,capital,expectedUncoveredLoss,
    lossBeforeCapital:H*residualRisk,shadowPrice,dualBound,primalDualGap,
    diagnostics:{
      tolerance:RESERVE_NUMERICAL_TOLERANCE,
      stochasticNormalizationAdjustment:checked.normalizationAdjustment,
      residualRiskRoundingAdjustment:Math.abs(residualRisk-rawResidual),
      budgetViolation:Math.max(0,budgetUsed-b),budgetSlack:b-budgetUsed,
      riskViolation:Math.max(0,expectedUncoveredLoss-epsilon),riskSlack:epsilon-expectedUncoveredLoss,
      capitalBoundsViolation:Math.max(0,-capital,capital-H),
      primalDualGap,
      claim:'Floating-point diagnostics for this finite instance; not a formal proof.'
    },
    theoremScope:{fixedMitigationBudget:true,exAnteRiskConstraint:true,
      interpretation:'A common state, prior, action menu, mitigation quota, and ex ante loss constraint are required for the Blackwell comparison.'}
  };
}

export function binarySymmetricExperiment(q) {
  finite(q,'q',0.5,1);
  return [[q,1-q],[1-q,q]];
}

/** Closed-form risk for the binary symmetric channel, independent of the sorter. */
export function binaryResidualRisk({p,b,q}) {
  finite(p,'p',0,1);finite(b,'b',0,1);finite(q,'q',0.5,1);
  if(p===0||b===1)return 0;
  if(p===1)return 1-b;
  if(q===1)return Math.max(0,p-b);
  if(q===0.5)return p*(1-b);
  const highMass=p*q+(1-p)*(1-q);
  const value=b<=highMass
    ?p*(1-q)+p*q*(1-b/highMass)
    :p*(1-q)*(1-b)/(1-highMass);
  return Math.max(0,Math.min(p,value));
}

/** Acquisition cost is paid from the same mitigation quota, not from capital. */
export function evaluateReserveInformation(input) {
  const {p,H,b,epsilon}=parameters(input||{});
  const q=finite(input.q,'q',0.5,1),c=finite(input.c??0,'c');
  const acquisitionCost=c*(2*q-1)**2;
  const effectiveBudget=b-acquisitionCost;
  if(effectiveBudget<0) {
    const error=new RangeError('The information purchase exceeds the mitigation endowment: b − c(2q−1)² < 0.');
    error.code='INFEASIBLE_ACQUISITION';
    throw error;
  }
  const result=solveFiniteReserveInformation({experiment:binarySymmetricExperiment(q),p,H,b:effectiveBudget,epsilon});
  const closedFormResidualRisk=binaryResidualRisk({p,b:effectiveBudget,q});
  return {...result,parameters:{p,H,b,epsilon,q,c},q,acquisitionCost,effectiveBudget,
    closedFormResidualRisk,
    diagnostics:{...result.diagnostics,closedFormGap:Math.abs(result.residualRisk-closedFormResidualRisk),
      endowmentViolation:Math.max(0,result.budgetUsed+acquisitionCost-b)},
    theoremScope:{...result.theoremScope,fixedMitigationBudget:c===0,
      interpretation:c===0?result.theoremScope.interpretation:
        'Changing q changes the post-purchase mitigation quota. The fixed-feasible-set Blackwell conclusion does not order these purchased-information scenarios.'}
  };
}

/** Infeasible purchases remain explicit gaps in a plot, rather than being clipped. */
export function reserveInformationSeries(input) {
  const basic=parameters(input||{}),c=finite(input.c??0,'c');
  const steps=input.steps??51;
  if(!Number.isInteger(steps)||steps<2||steps>501)throw new RangeError('steps must be an integer between 2 and 501.');
  return Array.from({length:steps},(_,i)=>{
    const q=0.5+0.5*i/(steps-1);
    try{return evaluateReserveInformation({...basic,q,c});}
    catch(error){if(error.code!=='INFEASIBLE_ACQUISITION')throw error;
      return {q,feasible:false,capital:null,residualRisk:null,effectiveBudget:basic.b-c*(2*q-1)**2,
        acquisitionCost:c*(2*q-1)**2,reason:error.message};}
  });
}

/**
 * A boundary comparison, not a counterexample to the fixed ex ante theorem.
 * b=0 and the regulator conditions on a public signal; more public information
 * changes the family of conditional constraints and cannot be hidden by the bank.
 */
export function conditionalRiskBoundary({p,H,epsilon}) {
  finite(p,'p',0,1);finite(H,'H');finite(epsilon,'epsilon');
  const coarseCapital=capitalForResidualRisk(p,H,epsilon);
  const publicFineCapital=p>0?capitalForResidualRisk(1,H,epsilon):0;
  return {modelVersion:RESERVE_MODEL_VERSION,codeVersion:RESERVE_CODE_VERSION,
    parameters:{p,H,b:0,epsilon},coarseCapital,publicFineCapital,
    difference:publicFineCapital-coarseCapital,
    coarseExpectedUncoveredLoss:(H-coarseCapital)*p,
    fineHighStateConditionalLoss:p>0?H-publicFineCapital:null,
    zeroProbabilityStatesExcluded:true,
    interpretation:'The regulator observes the fine public signal. Per-signal risk bounds change the feasible constraint family; this is outside the common ex ante constraint theorem.'};
}

/** Check an explicitly supplied finite Blackwell witness and its lifted policy. */
export function compareFiniteReserveExperiments({fine,coarse,garbling,p,H,b,epsilon}) {
  const fineResult=solveFiniteReserveInformation({experiment:fine,p,H,b,epsilon});
  const coarseResult=solveFiniteReserveInformation({experiment:coarse,p,H,b,epsilon});
  const E=fineResult.experiment,F=coarseResult.experiment,n=E[0].length,m=F[0].length;
  if(!Array.isArray(garbling)||garbling.length!==n)throw new RangeError('Garbling has the wrong number of rows.');
  const G=garbling.map(row=>{
    if(!Array.isArray(row)||row.length!==m||Array.from(row).some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0||x>1)||Math.abs(row.reduce((s,x)=>s+x,0)-1)>RESERVE_NUMERICAL_TOLERANCE)throw new RangeError('Garbling must be a row-stochastic fine-signal by coarse-signal matrix.');
    const mass=row.reduce((s,x)=>s+x,0);return row.map(x=>x/mass);
  });
  const simulated=E.map(row=>Array.from({length:m},(_,j)=>row.reduce((sum,x,i)=>sum+x*G[i][j],0)));
  const kernelResidual=Math.max(...F.flatMap((row,i)=>row.map((x,j)=>Math.abs(x-simulated[i][j]))));
  if(kernelResidual>RESERVE_NUMERICAL_TOLERANCE)throw new RangeError('The supplied coarse experiment is not simulated by E G at the stated tolerance.');
  const liftedPolicy=G.map(row=>row.reduce((sum,x,j)=>sum+x*coarseResult.policy[j],0));
  const liftedBudget=fineResult.signalMass.reduce((sum,x,i)=>sum+x*liftedPolicy[i],0);
  const liftedResidualRisk=fineResult.lossJointMass.reduce((sum,x,i)=>sum+x*(1-liftedPolicy[i]),0);
  const lambda=coarseResult.shadowPrice;
  const hinge=result=>result.signalMass.reduce((sum,mass,i)=>sum+(mass>0?mass*Math.max(0,result.posterior[i]-lambda):0),0);
  return {fine:fineResult,coarse:coarseResult,garbling:G,liftedPolicy,liftedBudget,liftedResidualRisk,
    kernelResidual,liftedBudgetGap:Math.abs(liftedBudget-coarseResult.budgetUsed),
    liftedRiskGap:Math.abs(liftedResidualRisk-coarseResult.residualRisk),
    residualImprovement:coarseResult.residualRisk-fineResult.residualRisk,
    capitalImprovement:coarseResult.capital-fineResult.capital,
    coarseShadowPrice:lambda,jensenGapAtSelectedCoarsePrice:hinge(fineResult)-hinge(coarseResult),
    interpretation:'A positive Jensen gap at one selected coarse-optimal cutoff alone does not establish strict improvement; the theorem quantifies over every coarse-optimal cutoff.'};
}
