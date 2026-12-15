# Contributing to hushmd

Thanks for taking the time. This project is intentionally small, so the bar for changes is less about size and more about fit.

## The four rules

Every change has to keep these true:

1. **Zero dependencies.** No `package.json`, no CDN links, no vendored libraries. If a feature needs one, it goes behind an opt-in toggle with a warning, like Mermaid does.
2. **No build step.** What is in the repo is what runs. No transpiling, no bundling, no minifying.
3. **No network by default.** Under `file://` the app must not make a single request. `fetch` is allowed only for same-origin reads when served from `127.0.0.1`.
4. **Sanitize before render.** Any new syntax that produces HTML must go through the existing escape + allowlist path. Never inject document text into `innerHTML` unescaped.

## Getting set up

There is nothing to install.

```bash
git clone https://github.com/panan0417-dot/hushmd.git
cd hushmd
```

Then either double-click `index.html`, or serve the folder so `?file=` and folder navigation work:

```bash
python -m http.server 8765
# open http://127.0.0.1:8765/index.html
```

## Code layout

| File | What lives there |
|---|---|
| `markdown.js` | The parser, exposed as an `MDV` namespace: `MDV.render(text, opts)`, `MDV.selftest()`. Pure functions, no DOM access. |
| `app.js` | Everything interactive, wrapped in one IIFE: document store, tabs, outline, find, export, settings, keyboard handling. |
| `styles.css` | Theme variables at the top (`:root` and `[data-theme="dark"]`), then layout, then article typography. |
| `index.html` | Markup only. No inline scripts. |
| `i18n.js` | English / Chinese string tables and the language toggle. No DOM template logic. |

Style notes:

- ES5 syntax throughout — `var`, function expressions, no arrow functions. This keeps the file readable in old browsers and matches the existing code.
- Browser APIs such as `fetch`, `URLSearchParams` and `classList` are fine.
- Indent 2 spaces. Comments in English.
- Every user-visible string needs a key in **both** dictionaries in `i18n.js`. Static markup uses `data-i18n*` attributes; dynamic text (toasts, status bar, parser notes) calls `tr('key')` from `app.js` or `L('key')` from `markdown.js`.
- Never hard-code a translated sentence in `app.js` or `markdown.js`; add the key instead, and keep the two dictionaries the same size.

## Testing

There is no test runner. Instead:

1. Open the app, press `Ctrl+,` (Settings), click **Run self-test**. All assertions must pass.
2. If you changed the parser, add an assertion to `MD.selftest()` that would have failed before your change.
3. Manually check the three views (rendered / split / source), both themes, both languages, and one document with a code block, a table and a task list.

A useful fixture is `docs/release-notes.md` — it exercises headings, callouts, code, a table and checkboxes.

## Pull requests

- One logical change per PR. A bug fix plus a refactor is two PRs.
- Describe **what was broken and how you verified the fix**, not just what you changed.
- Screenshots help for anything visual. For parser changes, include the Markdown input and the expected HTML.
- Do not reformat unrelated code — it makes the diff unreviewable.
- If your change touches the security model, say so explicitly in the description.

Commit messages follow the usual shape: `fix:`, `feat:`, `docs:`, `refactor:`, `style:`, `chore:` followed by a short imperative summary.

## Reporting bugs

Use the [bug report template](.github/ISSUE_TEMPLATE/bug_report.yml). The two things that make a report actionable immediately:

- A **minimal Markdown snippet** that reproduces the problem.
- Whether you opened the app via `file://`, a local server, or GitHub Pages — behaviour differs, especially around saving and `?file=`.

## Feature requests

Open an issue with the [feature request template](.github/ISSUE_TEMPLATE/feature_request.yml) and check [ROADMAP.md](ROADMAP.md) first. If your idea conflicts with one of the four rules, say why the rule should bend — that is a legitimate conversation, just make it explicit.

## License

By contributing you agree your work is released under the [MIT License](LICENSE).
