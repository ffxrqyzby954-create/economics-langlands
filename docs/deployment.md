# Build and deployment

The site is a static application. Native ES modules and JSON files are served
directly after a dependency-free Node build. It needs no application server or
database. The feedback interface uses browser-local storage.

## Verify the release

Run these commands from the repository root with Node 22+ and Python 3.12+:

```sh
npm run validate
npm test
python3 -m unittest discover -s empirical -p 'test_*.py' -v
npm run build
python3 -m http.server 8000 --directory dist
```

Inspect the application at <http://localhost:8000>. Check a narrow mobile viewport,
keyboard navigation, record filtering, matrix input validation, model controls,
feedback export and the downstream revalidation view. Do not report unperformed
checks as passing.

The build copies the application, structured records and supporting research
files into `dist/`. Inspect that output before publication to confirm it contains
only the intended public material. Do not put credentials, private manuscripts,
personal feedback or unpublished datasets into the build source directories.

## Publish with GitHub Pages

1. Push the source to an authorized repository, preserving existing projects.
2. In repository **Settings → Pages**, select **GitHub Actions** as the build source.
3. Enable Actions and configure any required `github-pages` environment rules.
4. Review `.github/workflows/pages.yml`. It checks the source, builds `dist/`,
   uploads the Pages artifact, and deploys it. It runs on pushes to `main` or by
   manual dispatch on `main`.
5. Use the successful deployment's `page_url` as the actual site URL. Populate
   `project.repository` and `project.pagesUrl` in `data/knowledge.json` with the
   verified destinations and commit that configuration.

Pages needs the repository's supported plan/visibility, access settings and
Actions permissions. A missing Pages configuration, disabled Actions, an
environment approval requirement or denied token scope can block deployment.
Report the actual error; do not infer success from a built artifact or a workflow
file. A GitHub Pages URL is not created merely by writing it into the database.

Official reference:
[Using custom workflows with GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

Relative assets allow project-subpath hosting. The build includes `.nojekyll`.
Hash-based application routes, when used, avoid server rewrite requirements.

## Optional Lean checks

`.github/workflows/lean.yml` is manual-only because it may fetch a large Lean
toolchain and Mathlib cache. It does not run as part of ordinary site deployment.
Read `formal/README.md`, inspect the pinned versions, then dispatch the workflow
if formal compilation is desired. Retain its actual logs and commit; update
proof statuses only for the declarations that were checked.

## Feedback persistence and rollback

GitHub Issues and pull requests are the shared review channel. Local browser
feedback persists only in that browser's storage until exported or explicitly
submitted. Clearing site data removes it. The application has no cross-device
feedback sync, shared voting database, or background human moderation service.

To roll back a published code or data change, use a reviewed Git revert and
redeploy the resulting commit. Preserve superseded research records and their
history. A rollback of software does not erase a published mathematical error
report or remove the need to review affected conclusions.
