# Lean and economics formalization audit

Audit date: 2026-11-30. This is a targeted source audit supporting a prototype,
not certification of the external libraries.

## Result

The project can reuse Lean and Mathlib. No new proof language is needed. The
authoring container has no `lean`, `lake`, or `elan` executable; both supplied
packages are therefore **not compiled**. The source scan succeeded, but that is
not a formal proof result. `formal/status.json` deliberately records no CI URL,
no successful compiler output, and no observed axiom list.

## Version and reuse decisions

The official Lean release page identifies `v4.36.0` as the current stable
release. Mathlib's `v4.36.0` tag points to commit
`fc4f59e577feb1a4956671bc04ac18aaaf8cd842` and its toolchain file names the same
Lean version. Mathlib's moving master instead names `v4.37.0-rc1`. The prototype
uses the stable pair. Lean and Mathlib publish Apache-2.0 licenses.

Sources: [Lean releases](https://github.com/leanprover/lean4/releases),
[Lean license](https://github.com/leanprover/lean4/blob/master/LICENSE),
[Mathlib tag ref](https://api.github.com/repos/leanprover-community/mathlib4/git/ref/tags/v4.36.0),
[pinned toolchain](https://github.com/leanprover-community/mathlib4/blob/v4.36.0/lean-toolchain),
[Mathlib license](https://github.com/leanprover-community/mathlib4/blob/master/LICENSE).

| Existing library | Observed version and license | Concrete definitions inspected | Reuse boundary |
| --- | --- | --- | --- |
| [Econlib](https://github.com/danlyng/Econlib) | Lean/Mathlib 4.29.0; Apache-2.0 | Finite signal structures, signal marginal, Bayes plausibility, concave closure | Persuasion semantics include sender commitment and receiver behavior. These are useful objects, not automatic evidence that this project's economic statement is verified. |
| [EconCSLib](https://github.com/gametheoryinlean/EconCSLib) | Lean/Mathlib 4.30.0; Apache-2.0 | Strategic games, game-bound profiles, unilateral deviations, welfare | A promising route for preserving actual incentives; no full-library build or semantic review was performed here. |
| [MathEconLib in the inspected repository](https://github.com/metroncorp/econmathlib) | Lean/Mathlib 4.35.0; Apache-2.0 | Finite probability distributions using Mathlib's standard simplex; nonnegativity and total mass | A reusable finite probability interface; the audited repository identity is retained rather than assuming redirects or common maintenance. |

Exact revisions, inspected file paths, and blob identifiers are in
`formal/library-audit.json`. All three inspected repositories report that they
are not archived and all are Lean 4 projects. Their versions differ, so no
attempt was made to combine their moving branches into one dependency graph.
Claims in a library README about complete verification are recorded as authors'
claims, not independently certified results.

Definition sources:

- [Econlib finite persuasion](https://github.com/danlyng/Econlib/blob/main/Econlib/MechanismDesign/InformationDesign/Persuasion/Finite/Basic.lean)
- [Econlib manifest](https://github.com/danlyng/Econlib/blob/main/lakefile.toml)
- [EconCSLib strategic game](https://github.com/gametheoryinlean/EconCSLib/blob/main/EconCSLib/GameTheory/StrategicGame/Basic.lean)
- [EconCSLib manifest](https://github.com/gametheoryinlean/EconCSLib/blob/main/lakefile.toml)
- [MathEconLib finite distribution](https://github.com/metroncorp/econmathlib/blob/main/MathEconLib/Probability/FinDist/Basic.lean)
- [MathEconLib manifest](https://github.com/metroncorp/econmathlib/blob/main/lakefile.toml)

## What was implemented

`formal/EconLanglands.lean` gives an abstract simulation interface. A simulation
supplies an actual policy map and equality of economically relevant outcomes.
From that witness, the file derives composition, attainable-set inclusion,
preservation of outcome constraints, payoff equality, and transfer of attainable
welfare thresholds. There is no maximizer-existence assumption. These elementary
logical facts are useful interfaces, not the project's substantive economic
theorem and not claims of novelty.

`formal/mathlib/EconLanglandsMathlib.lean` directly specializes an existing
Mathlib result. If a coarser experiment is the composition of an original
experiment with a garbling, executing a policy after the coarser experiment is
the same conditional action kernel as executing the lifted policy after the
original experiment. The proof uses `ProbabilityTheory.Kernel.comp_assoc`.
Restrictions defined solely on that kernel are therefore preserved. Private
information, incentive constraints, and endogenous signal costs are not
automatically such restrictions.

Source: [Mathlib kernel composition](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Probability/Kernel/Composition/Comp.html).
The named declaration was also inspected in the pinned `v4.36.0` source file.

The Python checker writes actual results and fails closed when Lean is absent.
It compiles with warnings treated as errors, prints the dependencies of the
listed theorems, and rejects missing output or unapproved axioms. The core
package permits no axiom dependencies; the Mathlib adapter permits only the
standard `propext`, `Classical.choice`, and `Quot.sound`. These are allowlists,
not observed dependencies. A future successful run may report a smaller set.

The GitHub workflow pins checkout and Lean Action to exact observed commits.
Its two jobs check the lightweight core and Mathlib adapter separately. No
workflow run was launched by this audit. Copying or enabling the workflow must
not change website proof badges before the job actually succeeds.

Source: [Lean Action manifest](https://github.com/leanprover/lean-action/blob/ba3fdfe5c4476c925da13bf11a005ddb47e47aee/action.yml).

## Remaining obligations

Compile both packages; review their actual axiom logs; instantiate finite
stochastic matrices and the prior-weighted state-action law; formally connect
the numerical algorithm to the mathematical optimizer; model incentive-sensitive
restrictions before extending the theorem to nonaligned delegation. Neither
empirical results nor software test success substitutes for these proof duties.

The first two packages formalize a narrow interface and an existing kernel
identity. They do not close the wider Economics Langlands correspondence
programme, nor certify the empirical conclusions or the browser implementation.
