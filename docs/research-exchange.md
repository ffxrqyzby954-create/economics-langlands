# Open research exchange

The exchange turns one economic question into independently scoped contributions. The published registry is `data/research-exchange.json`; the interface is `#exchange`.

## What works in this release

- Browse public projects and tasks without signing in. Filter tasks by contribution role or search their titles, skills and acceptance conditions.
- Inspect an individual task's deliverable, numbered acceptance criteria, dependencies, contribution record and version history. Share a deep link such as `#exchange?project=RESERVE-INFO&task=EL-TASK-002`.
- Use six live GitHub task issues for the initial reserve-and-information project. The website reads public discussion metadata when opened or refreshed. Task issues are matched to their pinned issue number and task ID.
- Introduce a contribution plan or submit an artifact through a prepared GitHub issue. The visitor reviews and submits under their own GitHub identity.
- Propose an economic insight, select roles, generate editable work packages, save local versions and export the full proposal as JSON or Markdown.
- Start a proposal from a problem-radar question or a saved transfer dossier. The dossier's source version, target conclusion, mappings, unresolved obligations and obligation IDs survive the handoff.

The task templates are a planning aid. They do not infer or prove a general theorem from an uploaded paper. The reserve–information relationship is a broader open research agenda; its first explicitly scoped finite model now has a complete analytical case and reproducible implementation.

## A concrete first project

**RESERVE-INFO — 资本储备与信息获取的替代关系** asks when better information reduces the reserve needed to meet the same risk target, and when the two inputs may instead be complements.

The [first complete case](reserve-information-case.md), available at `#reserve-info`, proves the direction and strictness of reserve demand for an explicit expected-loss model. It also supplies a posterior-cutoff optimality argument, a binary closed-form solution, and counterexamples when acquisition costs or conditional constraints change the feasible problem. These claims retain their stated assumptions; the general research agenda remains open.

Tasks EL-TASK-001, EL-TASK-002 and EL-TASK-004 have versioned artifacts marked **交付物待审阅**. Their attribution discloses AI derivation, implementation and independent-agent checking. This delivery does not provide an external human review, a Lean compilation, new real-data evidence or a jurisdiction-specific institutional validation. Those three additional research roles remain open.

| Task | Contribution | Independent deliverable | Public issue |
| --- | --- | --- | --- |
| EL-TASK-001 | Economic model | Objects, timing, feasibility, risk target and boundary examples | [#1](https://github.com/ffxrqyzby954-create/economics-langlands/issues/1) |
| EL-TASK-002 | Mathematics | A complete comparative-statics theorem or counterexample | [#2](https://github.com/ffxrqyzby954-create/economics-langlands/issues/2) |
| EL-TASK-003 | Formalization | Scoped Lean definitions and proofs, pinned compilation and axiom audit | [#3](https://github.com/ffxrqyzby954-create/economics-langlands/issues/3) |
| EL-TASK-004 | Software | Reproducible implementation and interactive diagnostics | [#4](https://github.com/ffxrqyzby954-create/economics-langlands/issues/4) |
| EL-TASK-005 | Empirical research | Data mapping, time-separated evaluation and failure diagnostics | [#5](https://github.com/ffxrqyzby954-create/economics-langlands/issues/5) |
| EL-TASK-006 | Institutional practice | Dated rule sources, implementation constraints and model feedback | [#6](https://github.com/ffxrqyzby954-create/economics-langlands/issues/6) |

People can prepare work in parallel. Formal acceptance records the exact versions of the relevant upstream interfaces. A software contributor need not prove the theorem; an industry contributor need not write Lean. Each role has its own evidence standard.

## Participation and attribution

1. Open a task and read its deliverable and acceptance criteria.
2. Choose **我来参与**. Explain your proposed scope or completed work, provide your name or handle, and disclose sources, collaborators and AI assistance.
3. Generate a public contribution draft. Review it in GitHub and submit it yourself. Opening the form does not submit it.
4. Collaborate in the task's discussion and link fixed versions of actual work. A claim is a coordination request, not exclusive ownership of the question.
5. A maintainer reviews the delivery against the task's numbered criteria. Accepted artifacts and individual contributions are recorded in a reviewed repository change.

Project origin, task design, mathematical proof, formalization, software, data and institutional feedback are distinct contributions. Creating a task issue does not confer authorship of work contributed later. Preserve the original authors of source papers and proofs. The seed project is attributed to the user's proposed direction; its task structure and acceptance interfaces were prepared with OpenAI assistant help. No completed scientific contributions are invented.

## What a task status means

| Visible state | Meaning |
| --- | --- |
| 开放参与 | No reviewed delivery has been recorded; contributions are welcome. |
| 已有参与者 | The pinned GitHub task issue has assignees, or the repository records a coordination state. |
| 交付物待审阅 | The maintained task registry records that submitted artifacts await review. |
| 讨论已关闭 · 未验收 | GitHub discussion is closed, but no valid published acceptance record exists. |
| 待修订 | The repository records that the submitted work needs revision. |
| 已记录验收 | The published registry contains a complete, version-specific maintainer review envelope. |
| 需要重新验收 | An acceptance record no longer satisfies the current task version and dependency requirements. |

Issue labels, reactions, closure, comments and free-text claims never grant acceptance or prove a theorem. Different evidence types remain separate: a numerical diagnostic is not a general proof, compilation does not establish an omitted economic interpretation, and empirical feedback cannot serve as a mathematical premise.

### Acceptance envelope

An accepted entry requires all of the following:

- `status: accepted` in the versioned repository-owned registry, not in a visitor's local draft.
- A `review` with `recordOrigin: repository-maintainer-review`, a listed maintainer, an explicit `accepted` decision, the current `taskVersion` and a valid review timestamp.
- A canonical repository pull-request review link (`.../pull/N#pullrequestreview-M`).
- A full 40-character `artifactCommit` and a matching canonical repository commit URL.
- Exact coverage of every numbered acceptance criterion.
- Real contribution entries identifying names, roles, artifact links and disclosure.
- Pinned current versions and valid acceptance envelopes for required upstream tasks.

The browser validates this envelope and its scope; it does not independently authenticate the historical reviewer account or check the scientific argument. Repository maintainers must verify those facts when reviewing the change. Acceptance is specific to the stated artifact and criteria. It does not mark unrelated or stronger claims as proved.

A maintainer should add the record through a pull request. Changing the task's scientific scope requires incrementing its semantic version and adding history. Changed upstream versions invalidate the dependent task's prior acceptance until reviewed again. The contributor's existing attribution remains intact.

## Local drafts and public state

The browser's working proposal and up to 30 version snapshots use `el-exchange-drafts-v1`. They belong to that browser and are not uploaded by the site. Starting a new project preserves a nonempty current proposal as a version snapshot. Export a research package to move work between devices.

GitHub is the durable public collaboration channel. The website reads recent task, contribution and project issues through the public API. Known task issues that do not appear in the most recently updated issue list are read by their pinned issue numbers. A timestamp identifies the last successful read; errors retain and clearly label a prior cache when one exists. A rate-limit or connection failure does not erase tasks or local work, and each public task link remains usable directly.

The public issue cache is metadata only. It cannot alter the accepted registry or contribution ledger. The page does not execute contributor text or source code, request account tokens, or automatically post a visitor's work.

There is deliberately no write-on-issue automation in this release. A trusted code path cannot be confused with contributor-controlled issue text, and no background token commit is assumed to trigger another deployment. Accepted project/task changes are ordinary reviewed repository changes, published through the existing Pages workflow.

## Linking to other workspaces

- `#exchange?task=EL-TASK-002` opens a public task.
- `#exchange?project=RESERVE-INFO` selects the published project.
- `#exchange?question=QUESTION-ID` starts a proposal from a known radar, catalogue or local question. Original source identity and links are retained; the question does not become globally certified as unresolved.
- `#exchange?dossier=DOSSIER-ID` imports a saved transfer dossier from the current browser. A source/target contract snapshot travels in exports so a public reviewer does not need access to that browser.

Transferred obligations retain `unknown`, `blocked` or `proof-required` states. Splitting them into tasks does not close them.

## Developer verification

`validateExchange` checks registry structure, issue linkage, known roles, acceptance envelopes and the dependency graph. Tests cover task issue closure, false acceptance claims, fixed versions, provenance, malformed storage, local snapshot history and safe issue URLs. The integration tests also check the transfer-to-exchange contract.

Run:

```sh
node --test tests/exchange.test.mjs
npm run check
```
