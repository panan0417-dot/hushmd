# hushmd

**A Simple, Fast & Private Markdown Viewer**

![no dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
![offline](https://img.shields.io/badge/works-offline-blue)
![license](https://img.shields.io/badge/license-MIT-lightgrey)

[English](README.md) | [简体中文](README.zh-CN.md)

## Download

- **Web (no install):** <https://panan0417-dot.github.io/hushmd/>
- **Windows installer (recommended):** [hushmd_x64.msi](https://github.com/panan0417-dot/hushmd/releases/download/v1.2.0/hushmd_x64.msi) — opens in a **standalone app window** (no address bar or tabs). Installs **per-user without administrator rights** (default `%LOCALAPPDATA%\hushmd`), with a **Chinese wizard UI**; the wizard lets you **choose the install folder**; the `.md` / `.markdown` file association is an **optional feature, off by default**.
- **Windows app package:** [hushmd_x64.msix](https://github.com/panan0417-dot/hushmd/releases/download/v1.0.1/hushmd_x64.msix) · [`.msix64` alias](https://github.com/panan0417-dot/hushmd/releases/download/v1.0.1/hushmd_x64.msix64)

Both packages are signed with a self-signed test certificate ([hushmd.cer](https://github.com/panan0417-dot/hushmd/releases/download/v1.2.0/hushmd.cer)). See the [Installation Guide](INSTALL.md) for SmartScreen handling, choosing the install folder, opting into `.md` association, setting the default app, silent install and uninstall.

hushmd is a lightweight, browser-based Markdown viewer designed for everyone. Whether you're reading documentation, technical notes, README files, or personal knowledge bases, hushmd makes viewing Markdown documents simple and enjoyable.

### ✨ Why hushmd?

- 💚 **Free & Open Source** — MIT licensed. Fork it, ship it, no strings.
- ⚡ **No Installation Required** — Double-click `index.html`. No installer, no package manager, no config file.
- 🔌 **Offline First** — Not a single network request under `file://`. Works on a plane, in a vault, off a USB stick.
- 🔒 **Privacy Friendly** — Documents are parsed in your browser and never uploaded. No analytics, no telemetry.
- 📦 **Zero Dependencies** — No framework, no CDN, no build step. Five files you can read end to end.
- 🌍 **Bilingual UI** — English and 简体中文, switched instantly and remembered locally.

### 🎯 Our Mission

Make Markdown documents accessible and enjoyable for everyone.
No complicated setup. No unnecessary features. Just a better way to read Markdown.

---

Five core files, roughly 145 KB in total, all plain readable code you can audit. No build step, no `node_modules`, no external scripts or analytics — copy the folder onto a USB stick and it opens on any machine with a browser.

![hushmd demo](docs/demo.gif)

---

## Screenshots

| Rendered view | Split view |
|---|---|
| ![Rendered view](docs/screenshot-hero.png) | ![Split view](docs/screenshot-split.png) |
| **Dark theme** | **Outline panel** |
| ![Dark theme](docs/screenshot-dark.png) | ![Outline](docs/screenshot-outline.png) |

**English interface:**

![English UI](docs/screenshot-english.png)

The interface speaks **English and 简体中文**. Switch instantly with the `中文 / EN` button in the sidebar footer, or from **Preferences → Interface language**. The choice is remembered across sessions.

---

## Quick start

1. Double-click `index.html` (or drag it into a browser window).
2. Drop any `.md` file into the window, or press `Ctrl+O` to pick one.
3. `Ctrl+F` to find, `Ctrl+K` for the outline, `Ctrl+P` to print as PDF, `Ctrl+Shift+D` to toggle light/dark.

To read a whole folder of docs: press `Ctrl+Shift+O`, then click files in the left-hand tree. Relative-path images and `.md` links between documents resolve correctly.

> [!TIP]
> Chrome / Edge offer the fullest feature set (they can write back to the original file). Firefox / Safari work too — saving falls back to a download.

## Features

| Feature | Details |
|---|---|
| Opening files | Drag & drop a `.md` file · `Ctrl+O` for a file · `Ctrl+Shift+O` for a folder · or just paste text |
| Multiple documents | Tab list in the sidebar, `Alt+←/→` to switch, `Ctrl+W` to close, unsaved marker in the status bar |
| Views | Rendered / split (source left, preview right, scroll-synced) / source only, cycle with `Ctrl+E` |
| Outline | Heading hierarchy extracted automatically, click to jump, current section highlighted while scrolling |
| Find | `Ctrl+F` highlights every match, `Enter` / `Shift+Enter` to step through them |
| Export | Standalone HTML (styles inlined) · download `.md` · copy as rich text · print / save as PDF |
| Saving | Files opened through the file picker can be written back in place; dropped files are saved as downloads |
| Code blocks | Syntax highlighting for 30+ languages, line numbers, one-click copy |
| Tables | GFM tables with column alignment and horizontal scrolling |
| Task lists | `- [x]` renders as a checkbox; clicking it writes `[ ]` / `[x]` back into the source |
| Callouts | `> [!NOTE]` `[!TIP]` `[!WARNING]` `[!IMPORTANT]` `[!CAUTION]` |
| Images | Click to zoom; with a folder open, relative paths like `![](./img/a.png)` resolve |
| Appearance | Font size, line height, page width, CJK font family (sans / serif / mono), theme — settings persist locally |
| Language | English / 简体中文 interface; switch from the sidebar or Preferences, no reload |
| Windows app window | The MSI opens hushmd in a Chromium `--app=` window — no address bar, no tabs, own taskbar icon |
| Windows file association | Optional MSI feature (off by default); when enabled, double-clicking `.md` / `.markdown` renders it in hushmd |

## Project structure

| File | Purpose |
|---|---|
| `index.html` | Entry point — open it directly in a browser |
| `styles.css` | Light/dark themes, typography, code highlighting palette |
| `markdown.js` | Hand-written parser: Markdown → HTML, syntax highlighting, sanitizing |
| `app.js` | Interaction: file opening, tabs, outline, find, export, settings |
| `i18n.js` | Bilingual string tables, language detection, switching and persistence |
| `start-server.bat` | Optional Windows helper. Starts a local server at `http://127.0.0.1:8765` and opens the page (enables `?file=` preview and folder navigation) |
| `USAGE.md` | Full user manual |
| `INSTALL.md` / `INSTALL.zh-CN.md` | Installation guide: MSI / MSIX / web, SmartScreen, `.md` default app, silent install |
| `docs/` | Screenshots, demo GIF, and `release-notes.md` — the sample document used for them |

## Supported syntax

ATX / Setext headings, paragraphs and line breaks, `**bold**` / `*italic*` / `~~strikethrough~~` / `==highlight==`, inline code, fenced code blocks, blockquotes, ordered / unordered / nested / task lists, tables, horizontal rules, links and autolinks, images, footnotes, reference-style links, HTML comments, backslash escapes, plus common inline tags such as `<u>` and `<kbd>`.

**Deliberately unsupported:** LaTeX math; Mermaid diagrams are off by default (they would need a CDN, which conflicts with the "offline / zero dependency" goal, so it lives behind an explicit toggle in settings).

## Security model

| Area | Behaviour |
|---|---|
| Network | No network access at all under `file://` — no external scripts, fonts, or analytics. `fetch` is only used when the page is served from local `http://127.0.0.1`, for `?file=` and same-origin document links; cross-origin requests are refused |
| XSS | All text is HTML-escaped first; `<script>`, inline event handlers and `javascript:` links in documents are blocked or shown as plain text; embedded HTML is not executed by default |
| Link protocols | Allowlist: `http(s)`, `mailto`, `tel`, `ftp` and relative paths; `data:` only for bitmap images |
| File access | Only files and folders you explicitly pick; no background scanning; relative image paths live in memory for the session only |
| Data retention | Settings, language choice and the "recent" list stay in browser `localStorage` and are never uploaded; all can be cleared |
| Dependencies | Zero dependencies, no build step — the source is directly auditable (the settings panel ships 19 parser self-checks) |

## Keyboard shortcuts

| Key | Action |
|---|---|
| `Ctrl+O` | Open file |
| `Ctrl+Shift+O` | Open folder |
| `Ctrl+S` | Save / write back to the original file |
| `Ctrl+E` | Cycle rendered / split / source |
| `Ctrl+F` | Find in document |
| `Ctrl+Shift+D` | Toggle theme |
| `Ctrl+P` | Print / save as PDF |
| `Ctrl+B` | Show / hide sidebar |
| `Ctrl+K` | Outline / table of contents |
| `Alt+←/→` | Switch tabs |
| `Esc` | Close overlay / exit find |

## Running it elsewhere

Just copy the folder. To use `?file=` read-only preview (e.g. `http://127.0.0.1:8765/index.html?file=docs/release-notes.md`), run `start-server.bat` on Windows, or start a server yourself:

```bash
python -m http.server 8765
```

Since it is a purely static page, it also runs on GitHub Pages or any static host (writing back to the original file needs a local server; over the web it degrades to a download).

## Contributing

| Document | Contents |
|---|---|
| [USAGE.md](USAGE.md) | Full manual: every feature, the security model, all shortcuts |
| [ROADMAP.md](ROADMAP.md) | What is planned, what is deliberately not planned, and why |
| [CONTRIBUTING.md](CONTRIBUTING.md) | The four rules, code layout, how to test a change |
| [Issues](https://github.com/panan0417-dot/hushmd/issues/new/choose) | Bug reports and feature requests use structured templates |

The project holds four rules: **zero dependencies, no build step, no network by default, sanitize before render.** New UI text must be added to both dictionaries in `i18n.js`. Changes that break one of them need a good argument, not just a patch.

## License

[MIT](LICENSE)
