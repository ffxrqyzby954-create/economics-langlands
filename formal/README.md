# Formal verification scope

**Current status: not compiled.** The authoring environment had no `lean`, `lake`,
or `elan` executable. A source file and a workflow are not a verified proof.
No successful CI run is claimed. See `status.json` and `artifacts/`.

## Two small, separate packages

The core package proves elementary implications of an explicitly supplied exact
policy simulation: composition, feasible-outcome preservation, payoff equality,
and preservation of attainable thresholds. It imports Lean `Init` only.
This is a reusable logical interface, not the finite Blackwell theorem.

The `mathlib/` package reuses Mathlib's existing `Kernel.comp_assoc` to show that a
garbled experiment followed by a policy has the same conditional action kernel
as the original experiment followed by its lifted policy. It also carries a
constraint predicate through this equality. This is a specialization of an
existing library theorem; it is not claimed as original mathematics.

The economic adapter explicitly assumes Markov kernels for the experiment,
garbling and policy. A separate `lift_is_markov` declaration asserts that the
lifted policy remains normalized. The exact pinned `Kernel.comp_assoc` source
does not require an `IsSFiniteKernel` or `IsMarkovKernel` instance; its broader
algebraic identity does not itself supply economic probability normalization.
The adapter therefore retains the Markov assumptions as part of its stated
economic scope. These source-level changes remain uncompiled.

Both packages pin Lean `v4.36.0`. The adapter pins Mathlib to the verified
`v4.36.0` commit `fc4f59e577feb1a4956671bc04ac18aaaf8cd842`, not a moving branch.
The core has no third-party library dependency. Mathlib's own lockfile at that
commit governs its transitive package revisions. After initial dependency
resolution, retain the generated local `lake-manifest.json` in the repository.

## Reproduce

Install Lean through the official instructions at <https://lean-lang.org/install/>.
From the repository root:

```sh
python3 formal/check_formal.py --package core
cd formal/mathlib
lake update
lake exe cache get
cd ../..
python3 formal/check_formal.py --package mathlib
```

The supplied `.github/workflows/lean.yml` runs these scoped checks only on manual
dispatch. `formal/ci-workflow.yml` is a matching manual-only template for reuse.
Action revisions are pinned to exact commits observed on 2026-11-30. The workflow
is supplied, not represented as executed.

The checker fails when the compiler is absent, compilation fails, expected axiom
output is absent, or a theorem depends on an unapproved axiom. Source scanning is
only advisory. Core permits no axiom dependencies. The Mathlib adapter permits
the standard Lean axioms `propext`, `Classical.choice`, and `Quot.sound` and records
the actual output of `#print axioms`; no observed dependency list is invented.

## What is not formally verified

- Finite row-stochastic matrices and the explicit state-action law in the demo.
- Numerical LP/knapsack correctness, empirical data, browser code, or the UI.
- Strict value improvement, incentive compatibility, endogenous information,
  changing action sets, private observations, or the full Economics Langlands programme.
- An optimizer's existence or any supremum argument.

These are separate research objects and must retain separate verification states.
Even after these two packages compile, the full demonstration must not inherit
a blanket “Lean verified” label.

## Reuse decision

Existing economics libraries contain useful objects, but their checked manifests
currently use different Lean/Mathlib releases. They are documented in
`library-audit.json`; none was silently copied or added as a conflicting dependency.
An adapter should be reviewed and compiled against one selected version before
any downstream theorem depends on it.
