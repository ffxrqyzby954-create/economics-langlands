# Research governance and provenance

## What a record represents

The stable research object is the unit of contribution and review. Every object
has a stable ID, version, source attribution, typed dependencies, contribution
entries, history, and an explicit research status. A paper can support many
objects; a single object may depend on several sources.

An axiom is a declared foundation. An assumption limits a model. A conjecture
remains open until proved or refuted. A theorem with a supplied traditional proof
can be marked `proved-in-note` while still awaiting independent review. Empirical
fit, retrospective predictive performance, a formal proof and a policy judgment
are different kinds of evidence and keep different records and statuses.

## Review and decision rights

GitHub Issues coordinate research questions and tasks. A contributor can request
assignment, describe an approach and link a branch. GitHub reactions may help
set priorities; no vote, issue closure, generated code, or contributor reputation
establishes a mathematical result.

Maintainers review a pull request's scope, sources, proof or evidence, dependency
changes and contribution credit before accepting it. Mathematical acceptance
requires a substantive proof review by an identified human reviewer; automated
tests and AI-assisted reviews are supporting checks. Record an actual reviewer,
date, commit and scope only after that review happened. The initial release does
not claim an external review panel or any independent human review.

Formal verification is an additional, precisely scoped evidence channel. A
successful compilation verifies the encoded proposition under its actual axiom
dependencies; economic interpretation and alignment with the stated claim still
need review. A helper's success must not be promoted to a whole-study badge.

## Contribution roles

Record work separately: original question, economic mechanism, model design,
mathematical proof, proof exposition, algorithm, software implementation,
formalization, data curation, empirical analysis, counterexample, reproduction,
and review. Add the artifact and scope associated with each role. Credit follows
the contribution, not job title, compute usage, commit totals or issue assignment.

AI assistance receives a distinct entry with the system when known, task, date,
affected object/file and verification performed. Human contributors remain
responsible for their accepted claims. No role label should imply an original
discovery, independent human review or entirely human authorship when that did
not occur. This prototype records Zhouding Liu's research direction and the
assistant's drafting/development work separately.

## Feedback triage

Reports identify the exact object version, code commit, data hash, settings and
observed outcome. Classify the underlying concern as a possible proof error,
model-assumption failure, parameter-estimation error, data-quality problem,
implementation error, changed institution, or missing economic mechanism.
An uncertain diagnosis can remain uncertain; do not relabel every failure as a
new mathematical counterexample.

Test feedback is marked as test feedback. A computed diagnostic is attributed to
the computation and is not described as an external user report. The initial
prototype makes no external-user validation claim.

The browser saves drafts to `localStorage` and can export them or prepare a
GitHub issue. Those drafts are local to the browser and are not a shared
discussion database. A user must explicitly submit the GitHub form for a report
to become visible in the repository. Do not imply that an export or draft has
already been received by maintainers.

## Revisions and downstream effects

The `requires` graph pins dependency versions and classifies each dependency as
mathematical, model, implementation, data, evidence or workflow. A revision
proposal identifies the changed object and computes its transitive dependents.
Those dependents are marked **revalidation required**. This is a review flag,
not a logical declaration that they are false.

An Evidence, Feedback, Revision or Implementation record cannot serve as a
mathematical proof premise. A theorem may motivate an implementation; an
implementation may produce evidence; evidence may motivate a revision. These
arrows do not turn empirical success or executed code into a theorem proof.
The schema constrains the role vocabulary, and the semantic validator checks
whether a particular edge is appropriate for its source and target record types.

Revalidation depends on the edge's role: reread a proof when an assumption
changes, rerun software checks when an implementation changes, reproduce an
analysis when a dataset changes, and reassess economic applicability when an
institution changes. A mathematical result unaffected by the revised premise
can retain its statement after an explicit review. Explain that decision.

Canonical changes are made in a pull request, append to history, and retain the
previous version in Git. Browser revision demonstrations do not silently rewrite
the repository. Update downstream version pins only with the necessary review
or recomputation. Preserve the error report and correction trail.

### The pull-request revision gate

`scripts/revision-impact.mjs` compares `data/knowledge.json` with the pull
request's actual base commit. The check workflow fetches full history and passes
the base SHA through an environment variable. The script accepts only a
nonzero 40-hex commit ID and reads the base file using Git argument arrays,
without a shell. A genuinely absent base record file is a first registration;
missing Git history or malformed existing JSON is an error, not a first run.

The gate produces a JSON report and fails the check when:

- A record's substantive content changes without a strictly greater
  `major.minor.patch` version. Dependency references and their version pins
  are substantive because they change a conclusion's context.
- A surviving downstream record has neither `status: "revalidation-required"`
  nor a complete, current revalidation declaration.

Reachability uses the union of the old and new dependency graphs, across all
edge roles. Removing a dependency or deleting an upstream record therefore
cannot erase its review obligation. The report gives the source versions and
an explanatory path for every affected record. A deleted source is represented
by `version: null` in the corresponding obligation. New records are registered
without an imaginary prior version, but a newly attached dependent still
inherits a changed upstream record's review obligation.

Raising a `revalidation-required` flag also propagates to dependents, even
before a theorem's statement is changed. Clearing an existing flag in a later
pull request requires an explicit review of its upstream scope; the gate
conservatively includes all old/new ancestors so that an unresolved flag
cannot be removed merely by waiting for the original change to enter the base.
The gate does not write reviews, update versions or change records itself.

When an actual review or recomputation has happened, an affected record may
contain the optional `revalidation` object. Its fields are:

| Field | Meaning |
| --- | --- |
| `recordVersion` | Exact version of the record being reviewed |
| `roots` | Nonempty list of `{ "id": ..., "version": ... }` entries covering every reported changed root; use `null` for a removed root |
| `reviewer` | Actual person or system responsible, with AI assistance identified truthfully |
| `date` | Actual review date in `YYYY-MM-DD` form |
| `note` | What was examined or rerun, the outcome, and remaining limits |

The root IDs and versions must match the current revision. Empty reviewer or
note fields, invalid dates, wrong record versions, omitted roots and stale
source versions fail. This is an attributable **review declaration**, not an
automatic check of a person's identity or a mathematical acceptance decision.
The human proof-review requirement above still applies. No initial record
contains an invented review merely to satisfy this gate.

History, contribution credit, JSON key order and review metadata can be updated
without inventing a new mathematical version. Changing another research status
(for example, promoting a conjecture to a proved result) is substantive.
The ordinary semantic validator separately checks current dependency pins,
record types and graph consistency before the revision gate runs.

For a local comparison against a known commit:

```sh
node scripts/revision-impact.mjs --base <40-hex-base-commit>
```

This gate compares structured records. Maintainers must still reflect changes
to referenced proof, code and data artifacts in those records and assess the
completeness of the dependency graph. The workflow is a failing pull-request
check; a repository owner must make that check required in branch protection
before describing it as an enforced merge barrier. No branch-protection
configuration is implied by the presence of the workflow file.

## Evidence and reproducibility

Record data origin, rights, sample, transformations, timing, excluded variables,
method, baseline, numerical tolerances, code version and checksums. Identify
historical fitting, held-out prediction, structural estimation and causal
identification explicitly. A high payoff in a stylized historical model does
not establish a traded return or a causal policy effect. Report failures and
comparisons alongside favorable results.

For the initial study, revised macroeconomic observations, finite samples and
distribution drift limit real-time interpretation. Its algebraic transfer is
separate from the ability to estimate or deploy a useful policy.

## Publication and licensing boundary

The repository contains the new prototype and its intentionally scoped classical
demonstration. Pre-existing unpublished master manuscripts, private notes and
unreleased papers are excluded. Neither continuity access nor the code license
authorizes their publication. Original papers are cited, not redistributed.

See [licenses](licenses.md) for MIT software, CC BY 4.0 original exposition, and
third-party terms. Record any future publication authorization and license at the
specific artifact level. No version history should be rewritten to conceal
sources, AI assistance, a proof error or a contributor's work.
