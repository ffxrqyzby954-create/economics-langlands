# Information coarsening and constrained reserve allocation

Study: `EL-STUDY-001` · Experiment version: `1.1.0` · Prepared 30 November 2026.

## What this evidence does

This is a reproducible historical predictive illustration on actual United
States macroeconomic observations. It links a finite information theorem to a
stylized reserve-allocation decision. It is not a causal estimate, investment
backtest, welfare estimate, or empirical proof of a mathematical theorem.
The resource-drift diagnostic provides a concrete input to the project's
theory–algorithm–evidence–revision workflow.

There are two deliberately separate claims:

1. An algebraic claim: a decision rule for a coarser signal can be implemented
   using the finer signal with exactly the same state–action law. This claim
   holds under its stated assumptions and is checked computationally here.
2. A historical empirical claim: two independently fitted policies have the
   reported scores on a held-out, revised-data sample. The theorem does not
   guarantee the held-out ranking of fitted optimizers or preserve a budget
   across changing probability laws.

## Data, source, and reuse

The frozen `macrodata.csv` comes directly from the official statsmodels
`v0.14.4` repository. The tag resolves to commit
`054a626210d919ebdd6296fa6b8d895f767bd544`, recorded in `source_tag.json`.
The dataset publisher describes the observations as public domain, compiled
by Skipper Seabold from FRED and the U.S. Bureau of Labor Statistics, with
source access on 15 December 2009. `source_data.py` preserves the corresponding
publisher's metadata. These source descriptions are not a blanket license for
other FRED series.

- Data: https://raw.githubusercontent.com/statsmodels/statsmodels/v0.14.4/statsmodels/datasets/macrodata/macrodata.csv
- Immutable source: https://github.com/statsmodels/statsmodels/blob/054a626210d919ebdd6296fa6b8d895f767bd544/statsmodels/datasets/macrodata/macrodata.csv
- Publisher documentation: https://www.statsmodels.org/stable/datasets/generated/macrodata.html
- Versioned metadata: https://github.com/statsmodels/statsmodels/blob/v0.14.4/statsmodels/datasets/macrodata/data.py
- Retrieval date: 30 November 2026.
- Size: 17,829 bytes; 203 quarterly rows, 1959Q1–2009Q3; 14 columns.
- SHA-256: `d93c0d3a7a77ef83c3af14e46032bb1d02ae3a512b22ab94159a8ca226fcf708`.

Only `year`, `quarter`, `realgdp`, and `unemp` enter this experiment. Real GDP
is in billions of chained 2005 dollars at seasonally adjusted annual rates;
unemployment is a seasonally adjusted percentage. The raw file is preserved
without cleaning or imputation. All 203 raw rows parse; the first three cannot
produce the lagged target–feature pair and are omitted from the analysis.
One additional target quarter is embargoed as described below.

## Time indexing and a fixed split

Let q denote the target quarter. Define θ(q)=1 if real GDP falls between q−1
and q; otherwise θ(q)=0. A single negative quarter is **not** the NBER
recession definition.

The decision is notionally made at the end of q−1 and uses features dated q−2:

- Real GDP growth from q−3 to q−2.
- The change in unemployment from q−3 to q−2.

This indexing leaves a complete quarter for ordinary data publication. It
does not establish actual historical data availability: the supplied series
are a revised snapshot and do not include release calendars or vintages.

The training targets are 1959Q4–1994Q3 (140 observations). The target 1994Q4 is
embargoed because its outcome could not be fitted before the first held-out
decision. The holdout targets are 1995Q1–2009Q3 (59 observations). The cutoff,
joint probability estimates, and base policies are fitted once on training
data. There is no rolling refit or holdout hyperparameter search. This is an
exploratory, retrospectively designed demonstration, not a preregistered test.
The development record includes a timing correction from an initial
training-through-1994Q4 implementation to the final embargoed specification;
the final report replaces that preliminary run.

## Signals and the exact correspondence

The fine signal has four possible values: GDP growth above/below the
training-sample median crossed with unemployment rising/not rising. Growth
equal to the median is assigned to the slower category. A strictly positive
unemployment change means rising.

The coarse signal retains the GDP-growth category and discards the
unemployment bit. In index form, the deterministic garbling is
`fine 0,1 -> coarse 0` and `fine 2,3 -> coarse 1`.

Add α=0.5 to every one of the eight fine-signal/state cells, then normalize.
Estimate the coarse joint law by summing those fine cells. Do not smooth
the coarse table separately: doing so could change the common prior and
break the exact empirical-law correspondence. The holdout law uses raw
relative frequencies, without smoothing, and never enters fitting.

The source is a finite Bayesian experiment. The target is a signal-contingent
resource allocation. A coarse decision d(t) transfers to
`a(s) = d(coarsen(s))`. Summing over s preserves each state's action
distribution, hence every expected payoff and every resource constraint
depending on that state–action law. This is a finite Blackwell-style
implementation, not a claim of a new general information theorem.

## Decision, algorithm, and benchmarks

The action a(s) is a reserve share in [0,1], equivalently a probability of
taking a binary reserve action. The normalized utility is

`u(θ,a) = a (θ − c)`.

Default cost c=0.10 and resource budget b=0.25 are declared modeling choices.
They are not estimated prices, social preferences, or portfolio returns.
The training constraint is `Σ_s P_train(s) a(s) <= b`.

The optimizer ranks signal cells by their estimated contraction probability,
allocates to positive-benefit cells in descending order, and permits one
fractional final allocation. This is the fractional-knapsack solution. For m
signals it uses O(m log m) time and O(m) memory. There is no simulation error:
scores integrate action probabilities rather than sampling randomized actions.

The report contains these policies:

- Fine-information optimizer.
- Coarse-information optimizer.
- The coarse optimizer transferred to the fine experiment.
- A no-information optimizer using only the training prior.
- No reserve, whose normalized utility and allocation are zero.
- Guarded versions of the fine and coarse optimizers, for the revision replay.

All base policies are frozen before holdout scoring. Sliders on the website
that change c, b, or the robustness radius perform exploratory recomputations;
those outputs must not be presented as independent confirmation.

## What is measured

For each policy and sample the report records average normalized utility,
mean reserve allocation, positive budget excess, and the fraction of actual
contraction observations covered in expectation. Training-law metrics use
the smoothed fitting distribution; training-observed metrics use raw rows.
An explicitly descriptive paired 4-quarter circular-block bootstrap (2,000
draws, fixed seed) summarizes the holdout score difference. It is conditional
on these fitted policies and provides neither a causal claim nor a
finite-sample confidence guarantee. It does not include fitting uncertainty.

The theorem's weak dominance holds for optimized policies under the **same**
law and common feasible implementation set. It does not assert that the
fine optimizer trained on one law must outperform a coarse optimizer on a
different law. The transferred coarse policy matches the coarse policy
observation by observation, including on the holdout, because the mapping is
deterministic.

## Actual data diagnostic and candidate revision

In the frozen default run, both information-based policies exceed the
training-calibrated b=0.25 budget on the empirical holdout distribution. This
is a real computed diagnostic, not external user feedback and not a theorem
counterexample. A fixed-policy expected constraint was transported across a
different probability law without a distribution-stability guarantee.

The candidate revision scales each fitted action by `b/(b+ρ)`. For any
action bounded in [0,1], if the target signal distribution lies within total
variation distance ρ of the training signal distribution, then

`E_target[a] <= E_train[a] + ρ <= b + ρ`.

The scaled policy therefore satisfies the target expected budget b. This is
a deterministic sufficient bound, proved directly by the dual definition of
total variation. It is a conservative guard, not a learned distribution
model. The default ρ=0.10 is an illustrative choice introduced after
inspecting the budget diagnostic; it is not optimized for holdout outcomes.

The observed signal-distribution TV is approximately 0.1271, so **the 0.10
sufficient condition does not hold for this empirical holdout law**. The
guard's observed resource use nevertheless falls below b in this replay.
That observation does not certify the stated robustness condition or any
future budget guarantee. Population drift remains unbounded, and a new
prospective evaluation would be required. The website should preserve this
failed condition alongside the improved replay metric.

The workflow can therefore display:

`law-based budget theorem -> fitted policy -> real holdout budget drift ->
distribution-scope feedback -> candidate TV guard -> replay + unresolved
population-radius obligation`.

## Reproduction and verification

Python 3.10 or newer; no external packages or network access needed:

```sh
python3 empirical/run_experiment.py
python3 -m unittest discover -s empirical -p 'test_*.py' -v
```

The script rejects a data hash mismatch, emits the complete structured
report, and records its own SHA-256. Complete held-out predictions are
included in `results.json`, enabling independent rescoring. The tests compare
the optimizer with an independent enumeration of polytope vertices, verify
the information transfer and weak dominance on a parameter grid, inspect
data timing and the embargo, and test the TV guard inequality. They are
numerical/contract tests; no Lean verification is claimed here.

## Limits and remaining obligations

The demonstration has a small, historical, single-country sample, a
hand-chosen stationary signal discretization, revised data, and stylized
payoffs. It measures neither the causal effects of holding reserves nor
equilibrium feedback from widespread adoption. The observed state law is
assumed exogenous to a small agent's action. Strategic reporting, incentives
for a delegated manager, transaction costs, credit constraints, and market
impact are absent. Their preservation requires separate assumptions and
proofs. A real-time vintage replication and observed decision costs are
needed before any practical policy interpretation.

## Contribution record

The dataset compilation is credited to Skipper Seabold and its named original
statistical sources. The Economics Langlands project direction and research
brief belong to Zhouding Liu. The empirical specification, code, diagnostics,
and explanatory text in this prototype were produced with the ChatGPT agent
as AI assistance. No independent empirical reviewer, outside user, or
field deployment is claimed. No authorship or priority claim is made for
the classical information-ordering or total-variation arguments.
