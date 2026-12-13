# Economics Langlands

**An Open Architecture for Economic Knowledge**

A static research workspace connecting economic insights, assumptions, theorems,
cross-domain correspondences, executable models, evidence, feedback, and revisions.
The first demonstration follows a finite information comparison into a constrained
reserve-allocation problem and a reproducible historical macroeconomic exercise.

This release is a bounded prototype. Its classical theorem demonstration is not
the completion of a general Economics Langlands correspondence, and no claim of
an original Blackwell theorem is made. The research records distinguish established
results, derived observations, implementation work, and open obligations.

## Big Questions in Economics

[Open the five maps](https://ffxrqyzby954-create.github.io/economics-langlands/#big-questions) in **Math Conjecture Solutions for Economics**.
Start with [the equity premium](https://ffxrqyzby954-create.github.io/economics-langlands/#big-questions?map=risk),
[output per worker](https://ffxrqyzby954-create.github.io/economics-langlands/#big-questions?map=development),
[business cycles](https://ffxrqyzby954-create.github.io/economics-langlands/#big-questions?map=cycles),
[wage dispersion](https://ffxrqyzby954-create.github.io/economics-langlands/#big-questions?map=wages) or
[equilibrium selection](https://ffxrqyzby954-create.github.io/economics-langlands/#big-questions?map=coordination).
Each map identifies the scope of an unresolved economic question and groups selected papers by theme. Switch to **Timeline** for dated summaries. Author names open the source.

Select any node to add a reference, write an idea or consider a mathematical connection.
The site sends a query to [Left to Solve](https://lefttosolve.com/) only when you run a search.
No conjecture or assessment is selected for you. A citation, a correction or a note can stand alone.
Drafts are local to the tab. Download Markdown to keep a copy. **Continue to GitHub** opens an issue draft for review in your account.
Keep the node identifier in the title so other readers can find your contribution under **Public notes on this node**.
Public notes are reader contributions. Changes to the curated maps go through repository review.

The dated entries live in [question-maps.mjs](src/question-maps.mjs). Preserve map and node IDs when editing so published links and discussion threads keep working.

## Research gaps and new tools · v0.6.0

The site is in English. [Research Gaps & New Tools](https://ffxrqyzby954-create.github.io/economics-langlands/#research-gaps) starts with three examples pairing an economic limitation with a mathematical approach and a proposed test. Visitors can draft an idea in the browser, then review and post it as a public GitHub issue.

[MWG Exercise Solutions](https://ffxrqyzby954-create.github.io/economics-langlands/#mwg-exercises) indexes 714 numbered exercises across the 23 chapters of Mas-Colell, Whinston, and Green's *Microeconomic Theory* (Oxford University Press, 1995, ISBN 9780195073409). The count follows the chapter-end exercise lists in the [1995 edition](https://moodle.umontpellier.fr/pluginfile.php/904638/mod_resource/content/1/Mas-colell%2C%20Whinston%2C%20Green%20-%201995%20-%20Oxford%20University%20Press.pdf). Lettered subparts count under their parent number, and exercises listed as occurring in the chapter are counted once. Published entries pair an AI-written derivation with a proof map and economic interpretation. Each entry gives the exercise number and its listing page.

## A complete reproducible case · v0.5.0

**[Capital reserves and information acquisition](https://ffxrqyzby954-create.github.io/economics-langlands/#reserve-info)**
now connects an explicit finite economic model to full analytical proofs, exact
numerical solutions and two boundaries where an unqualified substitution claim fails.

- The bank commits capital before observing a signal and allocates a limited expected
  intervention budget after the signal. Its risk target is expected uncovered loss.
- A finite Blackwell comparison preserves the complete state–action law. A posterior
  cutoff dual identifies exactly when finer information strictly improves intervention
  targeting; the capital conclusion also checks whether the risk constraint is binding.
- A binary symmetric experiment has a closed-form optimum. With
  `p=0.2, H=100, b=0.2, epsilon=5`, required capital falls from `68.75` at accuracy
  `q=0.5` to `50` at `q=0.8` under the same resource budget.
- Acquisition costs that consume intervention resources, and constraints imposed
  separately after each public signal, supply explicit counterexamples outside that scope.
- The interactive page exports parameters and results with model/code versions and
  source hashes. The deterministic report checks the optimizer against independent
  polytope-vertex enumeration and records primal/dual and feasibility diagnostics.

Read the **[complete model and proof](docs/reserve-information-case.md)** and
the **[reproduction report](data/reserve-information-results.json)**. Reproduce with:

```sh
npm run reproduce:reserve-info
npm run reproduce:reserve-info -- --check
```

The model, proof and software tasks have published, AI-produced artifacts awaiting
external review. Lean verification, empirical identification and institutional validation
remain separate open contributions. The case develops a scoped application of classical
information comparison, with no claim of a new general Blackwell theorem or a calibrated
regulatory capital model. The existing macroeconomic exercise is not empirical validation
of this new case.

## Discovery and collaboration · v0.4.0

Two connected workspaces extend the existing literature comparison and problem radar:

| Workspace | What you can do |
| --- | --- |
| [Theorem transfer](https://ffxrqyzby954-create.github.io/economics-langlands/#discovery) | Choose a source theorem or locally annotated paper, inspect candidate questions, define an explicit source-to-target correspondence, and generate a versioned proof-obligation dossier. |
| [Research exchange](https://ffxrqyzby954-create.github.io/economics-langlands/#exchange) | Find tasks by contribution role, inspect dependencies and acceptance criteria, prepare a research proposal, and use public GitHub discussions to claim or submit work. |

Paper, theorem and radar entries link directly into these workspaces. Selected sources,
questions, projects and task IDs are preserved in shareable hash URLs. Browser drafts
remain local; a link to a local dossier requires that same browser or an exported dossier.
Public task discussions and submitted contribution records are stored in GitHub.

The transfer workbench separates candidate retrieval, source assumptions, feasible-set
maps, and the preservation of information, incentives, welfare and resources. Its finite
matrix diagnostic checks an independently supplied coarse experiment against a proposed
garbling witness. A numerical match, keyword match, empirical result or completed form
does not mark a transfer theorem as proved. General research targets remain proof
obligations until their actual evidence has been reviewed.

The first exchange project, **capital reserves and information acquisition**, contains
six open tasks: economic modeling, comparative statics, Lean formalization, software,
empirical evaluation and institutional feedback. Each has its own version, deliverable,
acceptance criteria and [public discussion](https://github.com/ffxrqyzby954-create/economics-langlands/issues).
Version 0.5.0 registers the finite-case model, proof and software deliveries for independent
review. Other contributions remain open. Closing an issue cannot confer scientific acceptance.

See [the transfer specification](docs/theorem-transfer.md) and
[the exchange workflow](docs/research-exchange.md) for the data contracts, evidence
boundaries and contribution process.

## Repository and publication status

The public source repository is connected at
[ffxrqyzby954-create/economics-langlands](https://github.com/ffxrqyzby954-create/economics-langlands).
The application links contributions, issue drafts, and pull-request review to
that repository. **The first GitHub Pages deployment succeeded**, and the full
Research Atlas loaded successfully in a browser at:

[Open Economics Langlands](https://ffxrqyzby954-create.github.io/economics-langlands/)

The successful [Pages run](https://github.com/ffxrqyzby954-create/economics-langlands/actions/runs/46424064184) and
[research checks](https://github.com/ffxrqyzby954-create/economics-langlands/actions/runs/46424064360)
both correspond to source commit `8bb4bc0f8a2907c56949f106302773c8f9e5badd`.
The research database records this verified Pages URL. Anonymous HTTP requests
for the page, application module, knowledge database, and dataset all returned
HTTP 200 with bytes matching that initial deployed build.

## Explore the research

The application provides a searchable research atlas, linked assumptions and
dependencies, a numerical transfer witness, an interactive allocation laboratory,
an empirical report, and a feedback/revision workflow. Each record exposes an
economic view, a mathematical view, and its actual formal verification status.

Start with `EL-INS-001`, follow the garbling definition and state-action-law proof,
then inspect the common-budget correspondence. The empirical example evaluates
frozen policies on a chronological holdout and keeps predictive evidence separate
from mathematical validity. The revision example traces a distribution-shift
diagnostic back to its assumption and downstream implementation.

The Lean source is optional and has a deliberately narrow scope. Read
`formal/status.json` before making a verification claim. A source file, numerical
test, or supplied CI workflow is not a successful formal compilation.

## Run locally

Requirements: Node.js 22 or later, npm, and Python 3.12 or later. The application
has no npm dependencies; the empirical reproduction uses Python's standard library.

```sh
npm run validate
npm test
python3 -m unittest discover -s empirical -p 'test_*.py' -v
npm run build
python3 -m http.server 8000 --directory dist
```

Open <http://localhost:8000>. Use HTTP serving rather than opening `index.html`
directly, because the app loads local JSON and native ES modules. The build writes
`dist/`, uses relative asset paths, and includes `.nojekyll` for GitHub Pages.

To recompute the empirical report:

```sh
python3 empirical/run_experiment.py
```

Read `empirical/methodology.md` for the data snapshot, dates, timing convention,
benchmarks, normalized payoff, and identification limits. The reproduction checks
the frozen CSV hash. Revised historical data are not release-time data vintages.

## Repository structure

| Location | Purpose |
| --- | --- |
| `src/` | Static application and pure research/model operations |
| `data/knowledge.json` | Stable research objects, source references, versions and dependencies |
| `data/record.schema.json` | JSON Schema for one research record |
| `research/` | Literature notes, proof exposition and bounded audits |
| `empirical/` | Frozen public data, reproduction script, tests and results |
| `formal/` | Scoped Lean examples, pins, checker and actual verification state |
| `docs/` | Study notes, governance, licensing and deployment instructions |
| `.github/` | Contribution forms, checks and optional publishing workflows |

`npm run validate` checks stable IDs, version pins, dependency roles, citation
references, acyclicity and the evidence required for a formal verification claim.
The JSON Schema documents the broader record shape; graph consistency remains a
separate semantic check. Tests check model and workflow behavior, not originality
or the truth of an empirical hypothesis.

## Feedback and collaboration

Browser feedback is stored in that browser's `localStorage`. It is not shared
community storage. Export a report or open a GitHub issue draft to submit it for
review; opening a draft does not publish it. The connected repository provides
[issue submission](https://github.com/ffxrqyzby954-create/economics-langlands/issues/new/choose)
and [pull-request review](https://github.com/ffxrqyzby954-create/economics-langlands/pulls).

An assumption or theorem change identifies downstream objects for revalidation.
The status means **review required**, not that the dependent statements are false.
Browser simulations do not alter the canonical database. Accepted changes use a
pull request with versioned provenance and a review record.

Read [CONTRIBUTING.md](CONTRIBUTING.md) and
[the governance policy](docs/governance.md). Researcher participation can begin
with a question, a counterexample, an economic interpretation, code, a data audit,
or a reproduction report. Lean knowledge is not required. Votes and reactions may
guide priorities; they do not establish mathematical truth.

## GitHub Pages

The connected repository uses **Settings → Pages → Source → GitHub Actions**.
Its first deployment completed successfully on 30 November 2026. The published
site is [Economics Langlands](https://ffxrqyzby954-create.github.io/economics-langlands/); the full atlas was loaded successfully in
a browser after publication. Python HTTP requests without supplied Cookie or
Authorization headers also retrieved `/`, `app.mjs`, `data/knowledge.json`, and
`empirical/macrodata.csv` with HTTP 200 and bytes matching the initial build.
These observations establish access from the tested environment, not a guarantee
for every network.

- Published source: [`8bb4bc0f8a2907c56949f106302773c8f9e5badd`](https://github.com/ffxrqyzby954-create/economics-langlands/commit/8bb4bc0f8a2907c56949f106302773c8f9e5badd).
- [Pages deployment run 46424064184](https://github.com/ffxrqyzby954-create/economics-langlands/actions/runs/46424064184): completed, success.
- [Research checks run 46424064360](https://github.com/ffxrqyzby954-create/economics-langlands/actions/runs/46424064360): completed, success.
- Machine-readable publication record: [research/github-publication.json](research/github-publication.json).

The workflow builds the static artifact on pushes to `main` and supports manual
runs. For independent deployments, see [deployment instructions](docs/deployment.md).
The successful website deployment does not constitute a Lean compilation or
independent mathematical review.

## Attribution and research status

Zhouding Liu supplied the project objective and research constraints. An OpenAI
assistant drafted this implementation, proof exposition, literature synthesis,
and computational checks. Specific roles belong to the individual research
records. No independent human peer review or external user study is claimed.

Use [CITATION.cff](CITATION.cff) for this software release and cite the original
papers for their theorems. An infrastructure citation does not replace credit to
an original question, proof, dataset, algorithm, or counterexample author.

Code is MIT licensed. New original explanatory prose is CC BY 4.0 as scoped in
[docs/licenses.md](docs/licenses.md). Third-party material keeps its own terms.
Existing unpublished project manuscripts are not distributed or relicensed here.

## v0.2 — literature, problems, formalization, and reusable theorems

The public workspace now opens at `#discover` and preserves every earlier research route.

| Route | Working behavior |
| --- | --- |
| `#literature` | Local PDF/text import, editable tool annotation, pair comparison and similarity matrix, source-aware GitHub contribution drafts |
| `#gaps` | Research questions, persistent assumption checklists, local CSV/report attachments, QR-based OLS and HC1 standard errors, public issue queue |
| `#formalize` | Natural-language proposals, incomplete Lean interface drafts, actual GitHub reactions and assignments, public repository/version inspection |
| `#theorems` | 24 source-linked original theorem/method digests, filters, citation/BibTeX/JSON export, 10 reusable tool profiles |
| `#brainstorm` | Interactive tool-to-literature map and editable, draggable research canvas with JSON/SVG export |

These routes distinguish browser-owned drafts from public GitHub contributions.
The published site has no private API key, paid language-model call, server-side
PDF mirror or distributed compute scheduler. Source documents and local datasets
are not silently attached to public issue drafts. Community submissions and
reactions live on GitHub; accepted catalogue changes go through versioned source
review. Browser-local work can be used without an account; publishing to GitHub
uses the visitor's own GitHub account.

PDF text extraction uses a pinned, integrity-checked local copy of PDF.js.
Tool detection is explainable keyword matching, not mathematical semantic
verification. The similarity index is a search aid. Checklist coverage is a
user assertion, not a solved fraction of an open problem. Lean skeletons are
explicitly incomplete; CI evidence is scoped to declared audit targets.

Read [content policy](docs/content-policy.md) and
[community workflow](docs/community-workflow.md) for exact limits and contribution
steps. The curated source index is `data/research-catalogue.json`; additions remain
subject to source, statement and rights review.


## v0.3 — 自动开放问题雷达

Open `#radar` inside 问题空间. The existing three-space navigation is preserved.
The radar separates discovered papers from author-stated research questions and
source-checked editorial records. It never treats every newly registered working
paper as an unresolved problem.

The unattended importer uses NBER's official RSS / bibliographic data, an
independent Crossref fallback for NBER registrations, and SSRN DOI metadata
deposited with Crossref. Source failures retain prior data and are
visible in the site. Exact source modes, retrieval times and coverage appear in
`data/problem-radar.json`. The public dataset contains bibliography, original
summaries and short attributed evidence, not paper PDFs or complete abstracts.

`update-radar.yml` schedules bounded discovery each day at 23:17 UTC
(08:17 Asia/Seoul). A GitHub scheduled run may start later than its nominal time.
The same workflow commits the data and explicitly builds/deploys Pages, so it does
not depend on a token-generated push triggering another workflow.

Evidence-linked editorial records live in `data/radar-curated.json`; their
`reviewStatus` distinguishes direct source checks from indexed excerpts awaiting
review. Persistent exclusions prevent confirmed extraction errors from being
re-imported. The editorial process
is documented in `docs/radar-editorial-task.md`; the importer's exact commands and
failure behavior are documented in `docs/radar-ingestion.md`. An author describing
a problem as open in an older version is not a guarantee it is still unresolved.

For a checkout without the generated JSON, `npm run prepare:radar` restores the
reviewed bootstrap archive after checking its size and SHA-256 digest. Test and
build lifecycle hooks run it automatically; an existing snapshot is never
overwritten. The scheduled workflow then commits the current canonical JSON.
