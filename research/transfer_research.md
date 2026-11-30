# Finite information-to-allocation transfer

Research memo for the Economics Langlands prototype, 2026-11-30.

## Status and provenance

This memo contains a self-contained proof of a **classical finite garbling transfer** and a **derived quantitative fallback proposition**. Neither is certified as a new theorem. The second proposition is a useful implementation consequence of total-variation contraction and strict feasibility; a novelty claim would require a dedicated comparison with statistical-experiment deficiency and constrained-decision sensitivity literature.

The latest existing master was actually inspected at the supplied local path, especially its transfer/implementation distinction and terminal open-obligation list. That inspection informed the requirement that a mathematically valid map must also be an allowed economic operation. The advanced unpublished results and proofs from the master are not reproduced here. This finite demonstration does not discharge the master's remaining general research obligations.

The literature search below is a **bounded six-journal scoping review**, with original author or publisher sources. It is not a claim to have systematically reviewed every relevant article in those journals. Access levels are explicit.

## Economic question

An institution uses a macroeconomic signal to reserve scarce resources before a possible contraction. A more detailed signal can reproduce a policy based on a coarser signal, provided the institution can legally ignore details, implement the required randomization, and preserve the same budget and timing. What exactly survives the translation from information economics to constrained resource allocation? What happens when the simulation is only approximate?

The bridge is the **joint distribution of the economic state and the implemented action**, not merely the numerical value of an optimization problem. Preserving this distribution simultaneously preserves welfare and every resource or risk restriction that is a function of that same distribution. The distinction is operational: a principal cannot assume that a privately informed agent will agree to ignore information.

## Objects, assumptions, and translation

Let \(\Theta,X,Y,A\) be finite nonempty sets. Let \(\mu\) be a common prior on \(\Theta\). A fine experiment is a row-stochastic matrix \(E(x\mid\theta)\); a coarse experiment is \(F(y\mid\theta)\). A garbling is a row-stochastic matrix \(G(y\mid x)\) satisfying

\[
 F(y\mid\theta)=\sum_x E(x\mid\theta)G(y\mid x).
\tag{1}
\]

A coarse decision rule \(\pi(a\mid y)\) is translated into the fine rule

\[
 (T_G\pi)(a\mid x)=\sum_yG(y\mid x)\pi(a\mid y).
\tag{2}
\]

The original economic action menu is the same on both sides. Any menu restrictions must be preserved by (2); unrestricted stochastic policies suffice. The actor controlling the action must be able to simulate \(G\), discard the original signal detail, and then implement \(\pi\) before the economic outcome is realized. There is no claim of private-information incentive compatibility without a separate proof.

The induced joint law is

\[
P_{F,\pi}(\theta,a)=\mu(\theta)\sum_yF(y\mid\theta)\pi(a\mid y).
\tag{3}
\]

| Information-economics object | Allocation interpretation | Preservation requirement |
| --- | --- | --- |
| State \(\theta\) | Payoff-relevant macro or project outcome | Same complete state space and prior |
| Experiment \(F,E\) | Observable data available before allocating | Same timing; no look-ahead data |
| Garbling \(G\) | Permission to coarsen, discard, or simulate a signal | State-independent and actually implementable |
| Policy \(\pi\) | Reserve, invest, assign, or insure conditional on observation | Same actions and admissible randomization |
| Joint state-action law | Distribution of benefits, losses, and resource use | Same payoff/cost maps and units |
| Feasible set of joint laws \(\mathcal C\) | Common ex ante budgets and law-based risk restrictions | The same set on both sides |

## Theorem T1: exact constrained transfer

**Statement.** Under the assumptions above, \(T_G\pi\) is a stochastic policy and

\[
P_{E,T_G\pi}=P_{F,\pi}.
\tag{4}
\]

Consequently, for any common set \(\mathcal C\subseteq\Delta(\Theta\times A)\) and any common objective \(W:\mathcal C\to\mathbb R\), every coarse feasible objective value is attainable under the fine experiment. Therefore

\[
\sup_{\pi:P_{E,\pi}\in\mathcal C}W(P_{E,\pi})
\;\ge\;
\sup_{\pi:P_{F,\pi}\in\mathcal C}W(P_{F,\pi}).
\tag{5}
\]

No convexity of \(W\) or \(\mathcal C\) is needed for this exact transfer. Nonempty feasibility is needed if the suprema are to be ordinary real numbers. With finite actions, linear objectives and closed linear constraints, a nonempty feasible set is compact and an optimum exists.

**Proof.** Nonnegativity in (2) follows from the nonnegativity of \(G\) and \(\pi\). Summing (2) over actions gives \(\sum_yG(y\mid x)\sum_a\pi(a\mid y)=1\). For any state and action, rearrange finite sums:

\[
\begin{aligned}
P_{E,T_G\pi}(\theta,a)
 &=\mu(\theta)\sum_xE(x\mid\theta)\sum_yG(y\mid x)\pi(a\mid y)\\
 &=\mu(\theta)\sum_y\left[\sum_xE(x\mid\theta)G(y\mid x)\right]\pi(a\mid y)\\
 &=P_{F,\pi}(\theta,a).
\end{aligned}
\]

Thus membership of the common feasible-law set and the value of its objective are unchanged. Every feasible coarse policy has the feasible translated fine policy with the same value, which proves (5). \(\square\)

**Allocation corollary.** In particular, the transfer preserves expected welfare \(\mathbb E[u(\theta,a)]\), each ex ante budget \(\mathbb E[c_j(\theta,a)]\le b_j\), and the entire distribution of a fixed loss \(\ell(\theta,a)\). Hence it preserves any fixed variance or tail-risk restriction on that loss. This is not a claim that all such optimization problems become linear or easy to solve.

**Composition.** If \(H(z\mid y)\) garbles \(F\) into a third experiment, then for every policy \(\rho(a\mid z)\),

\[
T_G(T_H\rho)=T_{GH}\rho.
\tag{6}
\]

This follows by the associativity of the finite sums. The translation also commutes with policy mixtures: \(T_G(t\pi+(1-t)\rho)=tT_G\pi+(1-t)T_G\rho\). Adding a common law-based constraint on both sides commutes with the feasibility transfer. These are concrete operation-preservation claims, not an assertion of equivalence between all economic institutions. The map is generally neither injective nor surjective.

## Proposition T2: approximate transfer with a feasible fallback

Now do not assume exact equality (1). Define the prior-weighted simulation error

\[
\delta=\sum_\theta\mu(\theta)\,\operatorname{TV}\big(F(\cdot\mid\theta),(EG)(\cdot\mid\theta)\big),
\qquad
\operatorname{TV}(p,q)=\tfrac12\sum_s|p_s-q_s|.
\tag{7}
\]

Assume \(0\le\delta\le1\). Let the payoff \(u\) have span \(R=\max u-\min u\). Let the \(m\) resource functions \(c_j\) have spans \(C_j=\max c_j-\min c_j\). A coarse policy \(\pi\) is feasible if \(\mathbb E_{F,\pi}c_j\le b_j\). Assume there is an actually implementable fine baseline policy \(\rho_0\) satisfying

\[
\mathbb E_{E,\rho_0}c_j\le b_j-\sigma_j,
\qquad \sigma_j>0,
\tag{8}
\]

and that mixtures of the baseline with translated policies are permitted. Define

\[
\lambda=\max_{1\le j\le m}\frac{C_j\delta}{\sigma_j+C_j\delta},
\qquad
\widehat\pi=(1-\lambda)T_G\pi+\lambda\rho_0.
\tag{9}
\]

For no resource constraints take \(\lambda=0\). Then \(\widehat\pi\) satisfies all original budgets and

\[
U_E(\widehat\pi)
\ge(1-\lambda)\big(U_F(\pi)-R\delta\big)+\lambda U_E(\rho_0).
\tag{10}
\]

If \(\pi\) is optimal for the coarse constrained problem, then

\[
V_E\ge V_F-R\big[(1-\lambda)\delta+\lambda\big].
\tag{11}
\]

**Proof.** A stochastic kernel contracts total variation: for distributions \(p,q\) and a row-stochastic kernel \(K\),

\[
\begin{aligned}
2\operatorname{TV}(pK,qK)
&=\sum_a\left|\sum_s(p_s-q_s)K(a\mid s)\right|\\
&\le\sum_s|p_s-q_s|\sum_aK(a\mid s)
=2\operatorname{TV}(p,q).
\end{aligned}
\]

Apply this separately in each state to the common continuation \(\pi\). Then \(\operatorname{TV}(P_{E,T_G\pi},P_{F,\pi})\le\delta\). For any bounded function \(f\) on a finite set, subtracting \(\min f\) and decomposing the positive and negative parts of the difference of two probability laws yields

\[
|\mathbb E_P f-\mathbb E_Q f|\le(\max f-\min f)\operatorname{TV}(P,Q).
\]

Therefore the translated policy has payoff at least \(U_F(\pi)-R\delta\) and cost at most \(b_j+C_j\delta\). Mixing with (8) gives cost at most

\[
(1-\lambda)(b_j+C_j\delta)+\lambda(b_j-\sigma_j)
=b_j+(1-\lambda)C_j\delta-\lambda\sigma_j\le b_j,
\]

where the last inequality is exactly the choice in (9). Linearity of expected payoff gives (10). Finally \(V_F-U_E(\rho_0)\le R\), because both expectations lie between the same minimum and maximum of \(u\), so (10) gives (11). \(\square\)

**Interpretation.** Accurate signal simulation controls economic performance only when feasibility can also be repaired. A strictly feasible fallback gives a measurable resource for that repair. If the fallback has no slack, this proposition gives no continuity guarantee; exact transfer still works when \(\delta=0\). The proposition does not create the fallback or establish that the actor has authority to mix policies.

**Error composition.** If \(F\) is within \(\delta_1\) of \(EG\) and \(H\) is within \(\delta_2\) of \(FJ\), under the same prior, then \(H\) is within \(\min\{1,\delta_1+\delta_2\}\) of \(EGJ\). The triangle inequality and the contraction calculation prove this. Applying it through several interfaces gives an auditable error budget.

## Demonstration specialization: reserves before a contraction

Let \(\theta\in\{0,1\}\) indicate next-quarter contraction; let \(a\in\{0,1\}\) mean whether to reserve a unit. A stochastic decision rule has reservation probability \(q(s)\in[0,1]\). The payoff is \(a(\theta-c)\) with \(0\le c\le1\), and the budget is \(\mathbb E a\le b\), \(0<b\le1\). A divisible linear reserve interpretation gives the same first-moment optimization, but does not identify all higher moments of random and divisible allocations.

For signal frequencies \(w_s\) and contraction probabilities \(p_s\), the constrained problem is

\[
\max_{0\le q_s\le1}\sum_sw_sq_s(p_s-c)
\quad\text{subject to}\quad\sum_sw_sq_s\le b.
\tag{12}
\]

It is fractional knapsack. Sort nonzero-mass signals by descending \(p_s-c\); reserve fully on positive-score bins until the budget is exhausted; use at most one partially filled bin; never spend the budget on a negative score. Ties can be broken by a stable signal ID. Zero-mass bins do not affect the fitted optimum and require a stated prediction convention.

**Proof of the algorithm.** Write \(z_s=w_sq_s\in[0,w_s]\). If \(p_i>p_j\), \(z_i<w_i\), and \(z_j>0\), shifting \(\varepsilon\le\min\{w_i-z_i,z_j\}\) from \(j\) to \(i\) preserves the budget and increases the objective by \(\varepsilon(p_i-p_j)>0\). Thus an optimum has threshold form; nonpositive bins can be omitted without reducing value. This establishes the algorithm, including ties and a fractional boundary.

For an approximate simulation, the zero-reserve rule is a baseline with slack \(\sigma=b\), resource span \(C=1\), and payoff span \(R=1\). Hence a simple feasible repair multiplies every transferred reservation probability by

\[
\frac{b}{b+\delta}.
\]

The best feasible fine policy is guaranteed to attain at least

\[
\max\left\{0,\frac{b}{b+\delta}(V_F-\delta)\right\}.
\tag{13}
\]

The first term is feasible because the actor may always reserve nothing. Formula (13) describes model-distribution welfare, not a confidence interval or a promise about realized investment returns. The cost parameter is an explicit scenario assumption; macroeconomic data do not identify its welfare meaning.

## Proposition T3: when additional information has strictly positive allocation value

This is a second useful derived consequence, using only a scalar multiplier and convexity. It is not claimed novel.

Retain the binary-state reserve model, with \(0<b<1\). Write \(p_X=\mathbb P(\theta=1\mid X)\), \(p_Y=\mathbb P(\theta=1\mid Y)\). Under a state-independent garbling, \(p_Y=\mathbb E[p_X\mid Y]\). Define

\[
\Phi_S(\lambda)=\lambda b+\mathbb E[(p_S-c-\lambda)_+],\quad \lambda\ge0,
\]

and the threshold-dispersion term

\[
J(\lambda)=\mathbb E[(p_X-c-\lambda)_+]-\mathbb E[(p_Y-c-\lambda)_+]\ge0.
\]

Then \(V_S=\min_{\lambda\ge0}\Phi_S(\lambda)\), and

\[
V_X=V_Y
\quad\Longleftrightarrow\quad
\exists\lambda\in\operatorname{argmin}\Phi_Y\text{ with }J(\lambda)=0.
\tag{14}
\]

For a fixed \(\lambda\), \(J(\lambda)=0\) exactly when no positive-mass coarse signal cell contains fine posterior values both strictly below and strictly above the economically relevant cutoff \(c+\lambda\). The cutoff combines the direct reserve cost with the shadow value of the scarce budget.

**Proof.** For any feasible policy \(q\), \(q_s(p_s-c)\le q_s\lambda+(p_s-c-\lambda)_+\). Taking expectations gives the upper bound \(V_S\le\Phi_S(\lambda)\). The sorted greedy allocation above attains this bound: choose \(\lambda=0\) if all positive-score bins fit within budget; otherwise choose the boundary score and randomize only on its tied bins to fill the budget. Hence the minimum formula holds. A minimizer exists in \([0,1]\), since for larger \(\lambda\) the positive-part term vanishes and \(\lambda b\) is strictly increasing. Jensen's inequality conditional on \(Y\) gives \(J\ge0\), and \(\Phi_X=\Phi_Y+J\). If the right side of (14) holds, evaluating \(\Phi_X\) at that minimizer yields \(V_X\le V_Y\); T1 gives the reverse inequality. Conversely, if the values are equal, any minimizer \(\lambda_X\) of \(\Phi_X\) satisfies \(V_Y=\Phi_Y(\lambda_X)+J(\lambda_X)\ge V_Y+J(\lambda_X)\). Thus \(J(\lambda_X)=0\) and \(\lambda_X\) also minimizes \(\Phi_Y\). Finally the positive-part function is affine on each side of its single kink. Its finite conditional Jensen gap is zero exactly when the conditional support does not cross both sides of that kink. \(\square\)

**Economic consequence.** Statistical refinement need not generate additional reserve-allocation value. It does so exactly when every coarse-optimal shadow price leaves a coarse cell that the richer information splits across the relevant decision cutoff. A richer prediction model can change probabilities without changing the optimal economic action; a resource shortage can also move the cutoff enough to change which information matters. This is a precise hypothesis for sensitivity analysis in the laboratory, not a causal inference from the macro dataset.

## Exact failure boundaries and counterexamples

### C1: interim constraints change the institution

Take \(\Pr(\theta=0)=\Pr(\theta=1)=1/2\), actions \(a\in\{0,1\}\), payoff \(u=\theta a\), and resource cost \(k=2\theta a\). With one uninformative signal and the ex ante budget \(\mathbb E k\le1\), taking action 1 always is feasible and yields value \(1/2\). Now reveal \(\theta\), but impose a conditional budget \(\mathbb E[k\mid\theta]\le1\) after every revealed signal. In state 1 the probability of action 1 is at most \(1/2\), so the optimum is \(1/4\). There is no contradiction to T1: the constraint set was changed. This example can power a test-feedback record that replaces an ex ante-budget assumption with an interim-budget assumption and invalidates downstream claims.

### C2: a privately informed delegate may not follow the simulated policy

Again take two equally likely states and two actions. The principal receives \(1[a=\theta]\); the agent receives \(1[a\ne\theta]+\varepsilon 1[a=0]\), with \(0<\varepsilon<1\). Without information the agent uniquely chooses action 0, giving principal welfare \(1/2\). With perfect private information the agent always chooses the state-mismatching action, giving principal welfare 0. The information transfer was available as a mathematical policy map, but not as an implementable strategy of this agent. A mechanism-design extension must preserve deviation inequalities, information ownership, and commitment, rather than attach an unsupported “incentive-compatible” badge.

### C3: marginal information equivalence does not preserve joint context

Let independent fair bits be \(\theta\) and \(Z\), and let \(X=\theta\oplus Z\). Marginally, \(X\) conveys no information about \(\theta\), and is Blackwell equivalent to a constant signal. Conditional on endowed observation \(Z\), however, \(X\) reveals \(\theta\) exactly while the constant signal does not. A reusable transfer record must specify the complete observation context. The missing joint law cannot be recovered from two marginal experiment matrices.

### C4: estimation is not model knowledge

Even if a richer signal deterministically contains a coarse one, a finite-sample estimated fine policy can underperform an estimated coarse policy on held-out observations. The population theorem compares optimal feasible policies under a common known distribution; it does not compare two plug-in estimators under distribution shift or sampling error. Fitted in-sample nesting is an algorithmic check. Held-out welfare and budget use are empirical diagnostics requiring their own uncertainty analysis.

### C5: signal-dependent costs and timing

T1 treats information acquisition as already given. A richer signal may cost more to acquire, arrive too late, or introduce an additional communication/computation expense. Those costs must either be represented in the common economic state-action object and preserved by the map, or deducted separately. T1 does not establish that acquiring the richer signal is worthwhile.

## Six-journal scoping matrix and attribution

1. **Econometrica.** Hansen and Richard (1987), *The Role of Conditioning Information in Deducing Testable Restrictions Implied by Dynamic Asset Pricing Models*, 55(3), 587–613, DOI 10.2307/1913601. Their paper explicitly links conditioning information with asset-pricing restrictions and portfolio frontiers. It supplies a direct precedent for information-to-finance transfer and warns against treating a finite demo as the first such bridge. Author page and original scanned PDF accessed; the author abstract is text-readable. URL: https://larspeterhansen.org/lph_research/the-role-of-conditioning-information-in-deducing-testable-restrictions-implied-by-dynamic-asset-pricing-models/ ; original PDF: https://larspeterhansen.org/wp-content/uploads/2016/11/Role-of-Conditioning-Information-hansen-richard-econometrica.pdf . Search reference: `turn757202224search1`; opened page `turn797692743view0`; PDF `turn133757413view3`.

2. **Review of Economic Studies.** Alonso and Matouschek (2008), *Optimal Delegation*, 75(1), 259–293, DOI 10.1111/j.1467-937X.2007.00471.x. The principal commits to an allowed decision set; a biased informed agent chooses from it. The paper makes the action-permission and incentive boundary economically substantive. Publisher abstract and original LSE manuscript indexed; direct full-text retrieval was blocked in this session, so no unverified theorem detail is attributed to it. Publisher: https://academic.oup.com/restud/article-abstract/75/1/259/1628872 ; author-repository manuscript: https://eprints.lse.ac.uk/58665/1/Alonso_Matouschek_Optimal-delegation_2008.pdf . Search refs `turn866214452search2`, `turn866214452search48`.

3. **Journal of Economic Theory.** Crémer (1982), *A simple proof of Blackwell's “comparison of experiments” theorem*, 27(2), 439–443, DOI 10.1016/0022-0531(82)90040-0. Publisher abstract identifies the equivalence between statistical sufficiency and decision value. It is direct prior art for the core transfer and proof-simplification goal. Publisher abstract indexed; direct full text was not retrieved. URL: https://www.sciencedirect.com/science/article/pii/0022053182900400 . Search ref `turn921285649search5`.

4. **Economic Theory.** Bikhchandani and Obara (2017), *Mechanism design with information acquisition*, 63, 783–812, DOI 10.1007/s00199-016-0964-5. Covert information acquisition changes implementation and surplus extraction. The original manuscript's examples and semi-robust lottery result were inspected; the paper demonstrates that familiar fixed-information conditions cannot simply be carried across endogenous acquisition. This is a boundary source, not a theorem that T1 subsumes. Publisher: https://link.springer.com/article/10.1007/s00199-016-0964-5 ; original author repository PDF: https://escholarship.org/content/qt7gf3w6mt/qt7gf3w6mt_noSplash_577e76734c2791fdd28b2da0c520d1ca.pdf . Opened refs `turn515019779view0`, `turn515019779view1`; inspected example/proposition refs `turn797692743view1`, `turn797692743view2`.

5. **Journal of Political Economy.** Aghion and Tirole (1997), *Formal and Real Authority in Organizations*, 105(1), 1–29, DOI 10.1086/262063. Their distinction between the formal right to decide and effective control ties information to organizational authority. It motivates explicitly recording who can execute the signal and action maps. Publisher abstract read; full proof text not claimed reviewed. URL: https://www.journals.uchicago.edu/doi/10.1086/262063 . Opened ref `turn515019779view3`.

6. **Journal of Finance.** Ferson and Siegel (2001), *The Efficient Use of Conditioning Information in Portfolios*, 56(3), 967–982, DOI 10.1111/0022-1082.00351. They characterize unconditional minimum-variance portfolios formed using conditioning information. This supports a real connection between signal-contingent policies and feasible portfolio frontiers; the finite reserve model does not replicate their financial model. Publisher abstract and reference list read. URL: https://onlinelibrary.wiley.com/doi/10.1111/0022-1082.00351 . Opened ref `turn515019779view2`. The page's 2002 online date is not the issue year; cite 2001.

7. **Additional foundation.** Blackwell (1953), *Equivalent Comparisons of Experiments*, Annals of Mathematical Statistics 24(2), 265–272, DOI 10.1214/aoms/1177729032. This is the classical attribution for garbling and decision-value order. The primary Project Euclid endpoint was identified, but its security interstitial blocked article text in this session. T1's forward calculation is proved above independently; do not describe the full 1953 article as read. URL: https://projecteuclid.org/journals/annals-of-mathematical-statistics/volume-24/issue-2/Equivalent-Comparisons-of-Experiments/10.1214/aoms/1177729032.full . The JET source above provides publisher confirmation of the classical theorem's scope.

8. **Recent empirical boundary.** Szkup and Trevino (2026), *Selection through information acquisition in coordination games*, Economic Theory 81, 113–148, DOI 10.1007/s00199-025-01658-0, first online 2025-06-12. The experiment distinguishes endogenous precision choice from exogenous precision and reports behavioral selection. It cautions against identifying an observed association between information and outcomes with the exogenous experiment comparison in T1. Publisher abstract and metadata read; licensed CC BY 4.0 per publisher. URL: https://link.springer.com/article/10.1007/s00199-025-01658-0 . Opened ref `turn133757413view2`.

## What is and is not accomplished

Completed mathematically in this memo: a finite exact state-action-law transfer with its full proof, composition and policy-mixture preservation, a constructive approximate-feasibility repair bound, a solved reserve-allocation algorithm, and four explicit mathematical/model boundaries plus an estimation boundary. The exact core is established prior art. The repair and specialization are derived results whose originality has not been verified.

Not accomplished: a general equivalence of information economics and mechanism design; preservation of arbitrary private incentives or dynamic commitment; optimal information acquisition; a new general economic axiomatization; causal empirical confirmation; a solution to the existing master's open problems; a worldwide novelty determination. Empirical implementation and actual code verification are separate workstreams and must have their own execution records.
