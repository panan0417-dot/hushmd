# hushmd — User Manual

[English](USAGE.md) | [简体中文](README.zh-CN.md)

A lightweight Markdown reader contained in a single folder: double-click `index.html` and it runs. Nothing to install, no network access, no third-party dependencies.

> Looking for the overview? See [README.md](README.md).

## Files

| File | Purpose | Notes |
|---|---|---|
| `index.html` | Entry point | Open it directly in a browser |
| `styles.css` | Styling | Light/dark themes, typography, code highlighting palette |
| `markdown.js` | Parser | Hand-written: Markdown → HTML, syntax highlighting, sanitizing |
| `app.js` | Interaction | File opening, tabs, outline, find, export, settings |
| `i18n.js` | Localization | English / Chinese string tables, language switching and persistence |
| `start-server.bat` | Optional | Starts `http://127.0.0.1:8765` on Windows and opens the page (for `?file=` preview and folder navigation) |
| `docs/release-notes.md` | Sample | Demo document used for the screenshots |

## What it can do

| Capability | Details |
|---|---|
| Opening | Drag a `.md` file onto the window · `Ctrl+O` to pick a file · `Ctrl+Shift+O` to pick a folder · or paste text straight in |
| Multiple documents | Tab list on the left, `Alt+←/→` to switch, `Ctrl+W` to close, unsaved marker in the status bar |
| Bilingual interface | English and 简体中文; switch in the sidebar footer or Preferences, no reload needed |
| Views | Rendered / split (source left, preview right, scroll-synced) / source only, cycle with `Ctrl+E` |
| Outline | Heading hierarchy extracted automatically, click to jump, current position highlighted while scrolling (`Ctrl+K` toggles the panel) |
| Find | `Ctrl+F` highlights matches in the article, `Enter` / `Shift+Enter` to step through them |
| Export | Standalone HTML (styles inlined) · download `.md` · copy as rich text · print / save as PDF (`Ctrl+P`) |
| Saving | Documents opened through the file picker can be written back in place; dropped files are saved as downloads |
| Code blocks | Keyword highlighting for 30+ languages, line numbers, one-click copy |
| Tables | GFM tables, column alignment, horizontal scrolling |
| Task lists | `- [x]` renders as a checkbox; clicking it writes `[ ]` / `[x]` back into the source (skipping anything inside code blocks) |
| Callouts | `> [!NOTE]` `[!TIP]` `[!WARNING]` `[!IMPORTANT]` `[!CAUTION]` |
| Images | Click to zoom; with a folder open, relative paths like `![](./img/a.png)` resolve |
| Appearance | Font size, line height, page width, font family (sans / serif / mono), theme — settings are stored locally |

## Supported syntax

ATX / Setext headings, paragraphs and line breaks, `**bold**` / `*italic*` / `~~strikethrough~~` / `==highlight==`, inline code, fenced code blocks, blockquotes, ordered / unordered / nested / task lists, tables, horizontal rules, links and autolinks, images, footnotes, reference-style links, HTML comments, backslash escapes, and common inline tags such as `<u>` and `<kbd>`.

**Deliberately unsupported:** LaTeX math; Mermaid diagrams (off by default — they would need a CDN, which conflicts with the offline / zero-dependency goal, so the toggle in settings says so explicitly).

## Security

| Area | Handling |
|---|---|
| Network | No network access at all under `file://`: no external scripts, fonts, or analytics. `fetch` is used only when the page is served from local `http://127.0.0.1`, to read `?file=` and to follow same-origin document links; cross-origin requests are refused. Enabling Mermaid makes a single CDN request (off by default, with a warning) |
| XSS | All text is HTML-escaped first; `<script>`, inline event handlers and `javascript:` links inside documents are blocked or turned into plain text |
| Link protocols | Allowlist: `http(s)`, `mailto`, `tel`, `ftp` and relative paths; `data:` only for bitmap images |
| File access | Only files and folders you explicitly select; no background scanning; relative image paths live in memory for the session only |
| Data retention | Settings and the "recent" list live in browser `localStorage` and are never uploaded; the sidebar can clear them and settings can be reset |
| Dependencies | Zero dependencies, no build step, source directly auditable (the settings panel ships 19 parser self-checks) |

## Getting started

1. Double-click `index.html`.
2. Drag any `.md` file onto the window.
3. `Ctrl+F` to search, `Ctrl+K` for the outline, `Ctrl+P` to print as PDF, `Ctrl+Shift+D` to switch theme.
4. To switch the interface language, click `中文 / EN` in the sidebar footer, or open **Preferences → Interface language**. The choice is saved locally and applies immediately.
5. To read a whole documentation folder: `Ctrl+Shift+O`, pick the folder, then click files in the left-hand tree. Relative-path images work, and `.md` links between documents are clickable.

> [!TIP]
> Chrome / Edge have the fullest feature set (they can write back to the original file). Firefox / Safari work too, but saving goes through the download path. To enable `?file=` read-only preview (e.g.
> `http://127.0.0.1:8765/index.html?file=docs/release-notes.md`), run `start-server.bat` on Windows, or start a server yourself with `python -m http.server 8765`.

## Keyboard shortcuts

| Key | Action |
|---|---|
| `Ctrl+O` | Open file |
| `Ctrl+Shift+O` | Open folder |
| `Ctrl+S` | Save / write back to the original file |
| `Ctrl+E` | Cycle rendered / split / source |
| `Ctrl+F` | Find |
| `Ctrl+Shift+D` | Toggle theme |
| `Ctrl+P` | Print / save as PDF |
| `Ctrl+B` | Show / hide sidebar |
| `Alt+←/→` | Switch tabs |
| `Esc` | Close overlay / exit find |
