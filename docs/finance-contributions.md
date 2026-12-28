# Financial mathematics contributions

Use [Test your theory](https://economicslanglands.com/modern-financial-mathematics/test-your-theory.html),
[Ask your question](https://economicslanglands.com/modern-financial-mathematics/ask-your-question.html)
or [Develop your tool](https://economicslanglands.com/modern-financial-mathematics/develop-your-tool.html).
You can also use the [three GitHub templates](https://github.com/ffxrqyzby954-create/economics-langlands/issues/new/choose).

## Publish an idea

Draft locally. Credit each collaborator, identify your own contribution and cite earlier work.
Only share material you can make public. Review the title and body, then select **Continue to GitHub**.
Sign in, check the draft, and select **Create issue** to publish. For long submissions, copy the full
post into the description. Keep the category tag in the title.

The public list reads open and closed GitHub issues directly. New entries need no maintainer approval.
It refreshes while visible, on return from GitHub and on demand. Use **Load earlier activity** for older
threads. If GitHub rate limits the public list, the [repository](https://github.com/ffxrqyzby954-create/economics-langlands/issues)
remains the primary source. Maintainers can remove a post from the list with the spam, invalid or EL:hide label.

## Build on a contribution

Add a comment under your own account. State what you did and link to the dated proof, data,
counterexample, reproduction, commit or pull request. Prefer a new reply for each distinct contribution.
An original post and each reply have separate authors, links and UTC times. The last activity time can
change when others reply. Use **Download record** after loading the replies to save a public discussion.

The person posting a question may be different from the people who first asked, stated, proved,
formalized or empirically tested it. Credit reports require sources. A timestamp marks public posting
on GitHub. It cannot settle priority. Research review and changes to the curated library still follow
[repository governance](https://github.com/ffxrqyzby954-create/economics-langlands/blob/main/docs/governance.md).

## Version records

The [finance-receipts branch](https://github.com/ffxrqyzby954-create/economics-langlands/tree/finance-receipts)
holds automated records of tagged issues and replies processed by GitHub Actions. Each entry lives
under `records/<issue number>/<workflow run ID>.json`. It records the GitHub account and ID, event actor,
original creation time, update time, source link and SHA-256 digests of the UTF-8 body and, for an issue,
the title. An edit can include the previous digests. The branch records metadata and fingerprints only.
Post and reply text stays on GitHub Issues and can be edited or removed. Keep copies of your own text.

To check a saved version, compare the SHA-256 digest of the exact unmodified string from the GitHub
API, including whitespace and any hidden marker, with the matching record. For missing events check
[workflow runs](https://github.com/ffxrqyzby954-create/economics-langlands/actions/workflows/finance-receipts.yml).
The branch is an audit aid under repository control. It provides no independent certification of authorship.

## The Unfinished Circle

Read the [25 questions](https://economicslanglands.com/modern-financial-mathematics/column.html).
Choose a role under the question, describe the work, credit its authors and cite a dated source.
Review the draft before publishing it on GitHub. The form mentions the editor for notification.
GitHub assigns the issue number. Keep it as your receipt and add revisions to the same thread.
Use the [public inbox](https://github.com/ffxrqyzby954-create/economics-langlands/issues?q=is%3Aissue%20EL25%20sort%3Aupdated-desc)
to follow activity even when email is disabled. If the form is unavailable, include the code
in your title, for example `[EL:finance-question] EL25-II-17 · Replication`.
Anyone can request a correction in the [editorial record](https://github.com/ffxrqyzby954-create/economics-langlands/issues/7).

### Recording a reviewed credit

Respond to contributors on their issues. To publish a reviewed attribution, the repository owner
adds a separate comment on issue #7. Use one credit per comment, with the following first line
and a dated reference, a link to the original contribution and a short reason on subsequent lines.

```text
EL25 II.17 test | Name or team (year)

Give the source, the relevant version of the question, and what the evidence establishes.
```

Use the question ID as printed, including the dot. The six keys are `precedent` (earlier work),
`first` (earliest documented mathematical formulation), `elegance`, `realism`, `proof` and `test`.
Each decision links back to the full comment. Separate comments may credit several people or
competing formulations. Edit the same decision to correct its name or scope. To withdraw a decision,
replace its first line with a dated explanation. Preserve the reasons for revisions in the thread.

The column checks the owner’s GitHub account ID on editorial replies. A reader posting a claim,
a comment on a submission, a label or an issue closure cannot grant a credit. Use Refresh under
a question to reload its discussion and reviewed names. If GitHub is unavailable, use the direct
links to view submissions, decisions and version records. Posting is public and requires GitHub.
