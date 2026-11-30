# Study EL-STUDY-001: information and constrained reserves

**Experiment version 1.1.0 · 30 November 2026**

This study connects a classical finite information comparison with a constrained economic action, an executable allocation algorithm, and a reproducible historical diagnostic. Its mathematical claims, scenario assumptions and empirical observations have separate records. The core transfer is established mathematics; the finite applications and bounds below are derived here without a claim of research priority.

## The economic question and the transferable object

A small decision maker chooses whether to reserve a unit before a possible economic contraction. A fine signal can be reduced to a coarse signal. If the old decision rule remains available, the decision maker can implement it after coarsening the fine signal.

The transferable object is the **joint distribution of the state and the action**. Its preservation is stronger than an equality of one objective value: it simultaneously preserves every common ex ante resource constraint and any risk measure that depends on the same payoff distribution. It does not automatically preserve a privately informed agent's incentives, new constraints imposed after each signal, information-acquisition costs or equilibrium behavior.

Let a finite experiment be a row-stochastic matrix (E(s\mid\theta)), let (G(t\mid s)) be a state-independent stochastic garbling, and let (F=EG). A coarse policy is a stochastic rule (\pi(a\mid t)). Its fine implementation is

\[
(G\pi)(a\mid s)=\sum_tG(t\mid s)\pi(a\mid t).
\]

For the same state prior (\mu),

\[
\begin{aligned}
P_E^{G\pi}(\theta,a)
&=\mu_\theta\sum_sE(s\mid\theta)\sum_tG(t\mid s)\pi(a\mid t)\\
&=\mu_\theta\sum_tF(t\mid\theta)\pi(a\mid t)
=P_F^\pi(\theta,a).
\end{aligned}
\]

All sums are finite. The lifted rule is stochastic because its entries are nonnegative and each row sums to one. Thus every coarse feasible law is attainable under the fine experiment, and the fine optimum cannot be lower under a common objective and a common feasible set. This is the constructive direction of the classical [Blackwell experiment comparison](https://digicoll.lib.berkeley.edu/record/112749), not a new information-ordering theorem. Policy translation composes because matrix multiplication is associative. Those algebraic facts still require the actor to have permission to implement the corresponding randomization and action.

Records: `EL-THM-001`, `EL-COR-001`, `EL-THM-002`.

## The action model and its exact algorithm

Let (\theta\in\{0,1\}) denote whether real GDP contracts in the target quarter, and let the binary action indicate whether to reserve. A policy probability (a_s\in[0,1]) is the chance of taking that action after signal (s). An aggregate-share interpretation gives the same linear first-moment problem, but does not identify every higher moment of randomized and divisible allocations.

For a joint signal-state law (P), signal probabilities (p_s), and posterior contraction risks (r_s), solve

\[
\max_{0\le a_s\le1}\sum_s p_sa_s(r_s-c),
\qquad \sum_s p_sa_s\le b.
\]

The normalized benefit of a reserve in a contraction is one. The default cost (c=0.10) and expected resource budget (b=0.25) are declared scenario assumptions. They are not estimated financial prices, investment returns or social welfare parameters.

The solution ranks positive posterior benefits (r_s-c), allocates to the highest first and uses a fractional allocation if the budget ends inside a signal cell. A zero-mass cell receives zero by convention. To verify optimality, set (z_s=p_sa_s). If a lower-benefit cell receives positive resources while a higher-benefit cell is not full, moving a small resource amount from the first to the second preserves feasibility and strictly improves the objective. Consequently an optimum has precisely this threshold form. Ties may be resolved by stable signal index. Runtime is (O(m\log m)) for (m) signal cells.

## A distribution-shift budget guard: full proof

This result concerns **a fixed policy under a changing signal distribution**. It is different from the approximate-experiment simulation theorem recorded as `EL-THM-003`. The two use the same elementary total-variation inequality, but have different premises.

### Proposition

Let (p,q\in\Delta(S)) be training and target probability distributions on the same finite signal labels. Let (0\le a_s\le1), (p\cdot a\le b), (0\le b\le1), and

\[
\operatorname{TV}(p,q)=\frac12\sum_s|p_s-q_s|\le\rho,
\qquad 0\le\rho\le1.
\]

If (b+\rho>0), define

\[
\widetilde a_s=\frac{b}{b+\rho}a_s.
\]

Then (\widetilde a_s\in[0,1]) and (q\cdot\widetilde a\le b). When (b=\rho=0), choose the zero-reserve policy.

### Proof

Set (d_s=q_s-p_s). Because (p,q) each sum to one, (\sum_s d_s=0). The positive and negative parts therefore have equal total mass, and

\[
\sum_{d_s>0}d_s=\frac12\sum_s|d_s|=\operatorname{TV}(p,q).
\]

Using (a_s\le1) on positive terms and (a_s\ge0) on negative terms gives

\[
q\cdot a-p\cdot a
=\sum_s d_sa_s
\le\sum_{d_s>0}d_s
=\operatorname{TV}(p,q)
\le\rho.
\]

Hence (q\cdot a\le b+\rho). The scale factor (b/(b+\rho)) lies in ([0,1]), so the scaled policy remains admissible and

\[
q\cdot\widetilde a
=\frac{b}{b+\rho}(q\cdot a)
\le b.
\]

The stated zero-policy convention trivially handles the remaining case. This proves the claim. 

The bound can bind: with (p=(0.25,0.75)), (q=(0.35,0.65)), (a=(1,0)), (b=0.25), and (\rho=0.10), the unguarded target use is (0.35) and the guarded target use is exactly (0.25).

### Scope of the guarantee

The proposition controls expected resource use under the actual target law. It does not control every realized sequence's total use, prove the radius assumption, preserve welfare without a separate payoff-law restriction, or guarantee that future data remain close to historical data. The marginal signal law is sufficient for this budget because its resource use is (a_s). State-dependent losses generally require a bound on the full joint state-signal law.

The zero-reserve fallback is executable in this model. A real institution might impose a minimum service requirement or other constraints that make it unavailable. Those constraints must be added before this guard is treated as implementable.

Record: `EL-THM-004`.

## When richer information has strictly positive economic value

The reserve problem has a one-dimensional dual:

\[
V_S=\min_{\lambda\ge0}
\left\{\lambda b+\mathbb E[(r_S-c-\lambda)_+]\right\}.
\]

Here (\lambda) is the shadow value of scarce resources. The greedy allocation establishes equality with this upper bound: take (\lambda=0) when the positive-benefit cells fit within budget, and otherwise take the boundary benefit where the budget is exhausted.

For a fine signal (X) and its garbling (Y), (r_Y=\mathbb E[r_X\mid Y]). Conditional convexity makes

\[
J(\lambda)=\mathbb E[(r_X-c-\lambda)_+]
-\mathbb E[(r_Y-c-\lambda)_+]\ge0.
\]

The fine and coarse values are equal **if and only if** some coarse-optimal shadow price has (J(\lambda)=0). To see this, write the fine dual objective as the coarse objective plus (J). A coarse minimizer with zero gap gives equal optima. Conversely, if the values are equal, a fine minimizer must both minimize the coarse objective and have zero gap.

The gap is zero when no coarse signal cell contains fine posteriors on both sides of (c+\lambda). Thus more precise predictions need not improve the economic decision. The added detail matters when it changes which opportunities cross the cost-and-scarcity threshold. Changing the budget can change which information is valuable. This is a proved derived characterization, with originality unverified, rather than a causal result from the dataset.

## Data and exact chronological specification

The archived data come from the official [statsmodels v0.14.4 macrodata source](https://github.com/statsmodels/statsmodels/blob/054a626210d919ebdd6296fa6b8d895f767bd544/statsmodels/datasets/macrodata/macrodata.csv). The [publisher's documentation](https://www.statsmodels.org/v0.14.4/datasets/generated/macrodata.html) describes a public-domain U.S. macroeconomic snapshot compiled from FRED and BLS sources. Its source-access date was 15 December 2009; this project retrieved the archived file on 30 November 2026. The exact CSV contains 203 quarters from 1959Q1 to 2009Q3 and has SHA-256 `d93c0d3a7a77ef83c3af14e46032bb1d02ae3a512b22ab94159a8ca226fcf708`.

For target quarter (q), the state is (1[GDP_q<GDP_{q-1}]). This single negative quarter is not an NBER recession classification. A decision notionally taken at the end of (q-1) uses GDP growth and unemployment change from (q-3) to (q-2). The lag avoids direct target-feature look-ahead; it does not reconstruct real-time release dates or undo historical revisions.

| Stage | Frozen specification |
| --- | --- |
| Raw observations | 203 quarters, 1959Q1–2009Q3 |
| Initial unusable rows | First three quarters, because the features require (q-3) |
| Training target quarters | 1959Q4–1994Q3; 140 observations |
| Embargoed target | 1994Q4, whose outcome cannot be used before the first holdout decision |
| Held-out target quarters | 1995Q1–2009Q3; 59 observations |
| Growth threshold | Training-feature median only: approximately 0.812147% |
| Fine signal | Growth category crossed with rising/non-rising unemployment: four cells |
| Coarse signal | Growth category only: two cells |
| Fitting | Add 0.5 to each of the eight fine signal-state cells, normalize once, then aggregate to the coarse law |
| Holdout | Raw frequencies; no smoothing and no fitting |
| Refit schedule | None; base policies are fitted once and frozen |

The embargo is a documented correction from an earlier implementation that included 1994Q4. Version 1.1.0 replaces that preliminary run. The study was designed retrospectively and is exploratory; no preregistration or untouched prospective validation is claimed.

Separate smoothing of the coarse law is deliberately avoided because it could change the prior and break the exact same-law correspondence. The coarse-to-fine policy map is `[0,0,1,1]`; the transferred coarse policy therefore matches the original coarse policy observation by observation, including in the holdout.

## What the actual replay found

The following values come from the frozen default `empirical/results.json`, with (c=0.10), (b=0.25). Scores are normalized model utility per quarter, not investment returns.

| Policy | Fitted-law utility | Holdout utility | Holdout expected reserve use |
| --- | ---: | ---: | ---: |
| Fine-information optimizer | 0.035897 | 0.067275 | 0.265971 |
| Coarse-information optimizer | 0.030556 | 0.019492 | 0.313559 |
| Coarse policy transferred to fine signals | 0.030556 | 0.019492 | 0.313559 |
| No-information optimizer | 0.013194 | 0.004661 | 0.250000 |
| No reserve | 0 | 0 | 0 |
| Guarded fine policy | 0.025641 | 0.048054 | 0.189980 |
| Guarded coarse policy | 0.021825 | 0.013923 | 0.223971 |

Both unguarded information-based policies exceed the training-calibrated budget on the empirical holdout law. That is a computed diagnostic of distribution transport, not a failure of the same-law theorem and not external user feedback. The fine policy also has a small budget excess on the unsmoothed training observations because its budget was enforced on the smoothed training law; those two distributions are separately reported.

The candidate guard uses illustrative radius (\rho=0.10), introduced after inspecting this diagnostic. The empirical training-to-holdout signal TV is approximately **0.127119**, for both signal partitions. Thus the guard's stated sufficient condition is **not satisfied for this empirical holdout law**. Its realized replay usage nevertheless falls below the budget, as the table shows. A sufficient condition can fail even when the conclusion happens to hold; that observation cannot certify the radius or a future guarantee.

The reported paired four-quarter circular-block bootstrap uses 2,000 draws and a fixed seed, conditional on the fitted policies. It is a descriptive sensitivity summary, not a causal estimate, finite-sample coverage theorem or analysis of fitting uncertainty. The small, revised-data, single-country sample and chosen payoff normalization limit external validity.

## Feedback, revision and proof obligations

The records connect `EL-EVI-002` to computed feedback `EL-FBK-001`, candidate revision `EL-REV-001`, guarded implementation `EL-IMP-003`, and replay `EL-EVI-003`. The original empirical evidence remains intact. A change to an assumption or its version invalidates the relevant dependency pins and places every downstream record in the revalidation queue. Evidence can motivate a theorem revision, but is not accepted as a mathematical proof premise.

The interim-budget counterexample `EL-CEX-002` uses cost (\theta a), ex ante cap (1/2), and a fair binary state. Acting always preserves the same joint law and costs (1/2) ex ante, yet violates a new conditional cap (1/2) in state 1, where its cost is 1. With payoff (\theta a), the stronger interim requirement reduces the optimum from (1/2) to (1/4). The counterexample changes the institution; it does not contradict the preservation calculation.

Remaining obligations include a prospective radius calibration, vintage-aware data reconstruction, economically observed action costs, actual user feedback, and a private-incentive-preserving extension. Formal compilation status is recorded separately in the proof laboratory; compilation of an algebraic scaffold does not verify the empirical specification or the complete economic transfer.

## Reproduction

Run the empirical pipeline without network access:

```sh
python3 empirical/run_experiment.py
python3 -m unittest discover -s empirical -p 'test_*.py' -v
node --test tests/research.test.mjs
```

The JavaScript audit compares the reserve optimizer with an independent vertex-enumeration oracle, checks exact dyadic stochastic composition, tests the TV guard against target-law grids, reconstructs the historical chronology from the archived CSV, cross-checks the Python and browser policies, and checks typed/versioned dependency propagation. Those tests audit implementations and records. The mathematical arguments above provide the proofs.
