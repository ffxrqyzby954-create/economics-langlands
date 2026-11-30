# Contributing

## Start with a research task or a transfer obligation

The [research exchange](https://ffxrqyzby954-create.github.io/economics-langlands/#exchange)
supports contributions in modeling, mathematics, formalization, software, empirical
work and institutional feedback. Each task has a stable ID, a version, a deliverable
and acceptance criteria. Read its dependencies before claiming a specific piece in
the linked public GitHub discussion. You can contribute a counterexample or failed
replication as well as a positive result.

For a cross-domain claim, use the
[theorem-transfer workbench](https://ffxrqyzby954-create.github.io/economics-langlands/#discovery)
to export a dossier. Include the exact source result, its assumptions and source
locator; the target claim; the mapping of objects, feasible sets and deviations;
and separate obligations for information, incentives, welfare and resources.
Candidate retrieval does not establish that the target question remains open or
that the source theorem applies.

Drafts saved in a browser are private to that browser. To submit publicly, review
the prepared Issue body, attach only materials you may share, identify your actual
contribution and AI assistance, and submit with your own GitHub account. A submission,
closed issue or checklist is not an accepted mathematical result. Maintainer review,
versioned artifacts and the task's acceptance record remain separate.

See [the detailed task workflow](docs/research-exchange.md) and
[the transfer contract](docs/theorem-transfer.md).

You can contribute an economic question, a model, a proof, a counterexample,
an algorithm, a formalization, a data analysis, a reproduction report, or an
implementation observation. You do not need to know Lean.

## Start from a concrete object

Read the relevant record in `data/knowledge.json`, its assumptions, sources and
open obligations. Open the appropriate issue form and include the stable object
ID, exact record version, code commit or file hash, and data version or hash when
relevant. Say whether the observation is real, simulated, a deliberately injected
test, or a conjecture. Attach a minimal example that another person can inspect.

For a new question, identify the economic problem before choosing an abstraction.
For a correspondence, supply the source and target objects, shared structure,
translation map, preserved operations, assumptions, derived conclusion and a
failure boundary. A common notation or objective function is not sufficient
evidence of a substantive theorem transfer.

Issue assignment coordinates work; it does not grant authorship or claim a
solution. Reactions can help maintainers choose priorities. They cannot turn a
conjecture into a theorem or replace proof review.

## Make a reviewable change

Fork the repository or use an authorized independent branch. Keep a change focused
and open a pull request. Do not overwrite prior versions or unpublished research.

For research-record changes:

1. Keep an existing object's stable ID. Give a genuinely different object a new ID.
2. Increment its version and append an accurate history entry.
3. Preserve source attribution and record each contributor's specific role.
4. Retain explicit assumptions and unresolved obligations.
5. Inspect all downstream dependencies. Update their pins only after the relevant
   revalidation; explain what was checked.
6. Attach a proof, counterexample, code result or reproducible data report that
   supports the status you request.

IDs use `EL-XXX-000`; versions use three integer components. Breaking assumptions
or conclusions warrant a major version; compatible additions a minor version;
editorial corrections a patch version. This convention organizes changes and does
not itself establish mathematical equivalence. Never reuse a retired ID.

Run the applicable checks:

```sh
npm run validate
npm test
python3 -m unittest discover -s empirical -p 'test_*.py' -v
npm run build
```

Empirical changes must identify the sample, timing, cleaning, estimation or
optimization rule, comparison methods, uncertainty analysis, software versions
and frozen data hashes. Separate retrospective fitting, held-out prediction,
structural estimation and causal identification. Explain what the data cannot
identify. Do not replace unavailable data with fabricated observations.

## Proof and formal review

Supply a complete informal proof or identify the precise unresolved step. A
numerical example is evidence about that example, not a universal proof. Novelty
claims need a literature comparison and remain qualified when priority is unknown.

Formal code must name its toolchain and library revisions, record actual compiler
results and theorem dependencies, and disclose all remaining proof obligations.
No `sorry`, `admit`, hidden additional axiom, or unexecuted workflow may support a
complete-verification label. Do not give a whole research object the status of a
smaller verified helper. The optional manual Lean workflow checks only its named
packages; the ordinary site checks do not run Lean.

## Credit and AI disclosure

Use separate contribution entries for question formulation, economic modeling,
proof discovery, proof exposition, algorithm development, formalization, data
curation, empirical analysis, counterexample discovery and review. Record actual
work; running a model or supplying computation is not automatically proof authorship.

Disclose material AI assistance: the system or model when known, date, task,
affected files/objects, and what was independently checked. A reproducible methods
summary is sufficient; private reasoning transcripts are not required. Do not
describe AI-generated prose as entirely human-written or list an AI review as an
independent human review.

## Submission rights

Contribute only material you have permission to share. New code follows the MIT
license; new original exposition follows the scoped CC BY 4.0 terms. Retain
third-party notices and cite original papers without uploading their full text
unless redistribution is permitted. These terms do not apply retroactively to
unpublished manuscripts. See [licensing](docs/licenses.md).

Be precise and respectful when reporting errors. A correction should explain
which claim changes and why; neither reputation nor vote totals establish truth.
