# Roadmap

hushmd stays deliberately small: five local files, no build step, no dependencies, no network access. Anything that would break those constraints belongs in a fork, not here.

## Now — v1.x maintenance

- [x] Rendered / split / source views with scroll sync
- [x] Self-contained parser with sanitizing and a URL allowlist
- [x] Folder tree with relative images and `.md` link navigation
- [x] Export to standalone HTML, copy as rich text, print to PDF
- [x] 19-assertion self-test in the settings panel
- [x] Inline footnote references (`[^1]`) render as numbered superscripts — definitions are now pre-collected before blocks are rendered
- [x] Bilingual interface (English / 简体中文) with an instant, remembered language toggle
- [x] Optional x64 MSI + MSIX packages for Windows (same local files)
- [x] MSI opens hushmd in a standalone app window (`--app=`), with a user-selectable install folder
- [x] `.md` / `.markdown` file association as an optional, off-by-default MSI feature; documented default-app setup
- [ ] Keep the parser honest: more edge cases in the self-test suite

## Next — v1.2

- [ ] **Search across open documents**, not just within the active one.
- [ ] **Recent list pruning** and a visible indicator when `localStorage` quota is hit.
- [ ] Keyboard-only navigation of the folder tree (currently mouse-driven).

## Later — exploring

- [ ] Optional LaTeX support behind a toggle, same as Mermaid: opt-in, with a clear warning that it needs a CDN.
- [ ] Print stylesheet tuning so tables and code blocks paginate predictably.
- [ ] A `--headless` self-test entry point so CI can run the parser suite.
- [ ] Plugin-free syntax themes (a second highlighting palette).

## Not planned

| Idea | Why not |
|---|---|
| Bundling Mermaid / KaTeX locally | Would add megabytes and a build step; conflicts with "copy the folder and go" |
| Electron / Tauri desktop wrapper | The browser already is the runtime; a wrapper adds an install step and an update channel |
| Editing features (bold, insert table, etc.) | This is a reader. The source view accepts edits and saves them; a toolbar is a different product |
| Telemetry, crash reporting, update checks | No network access is a feature, not a limitation |
| Server-side rendering or a backend | Same reason |

## How items move

Issues labelled `accepted` land in **Next** once there is a design that fits the constraints above. If you want to argue for something in **Not planned**, open an issue — a good argument about a constraint I have not considered is always welcome.
