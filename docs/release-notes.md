# Release Notes · v2.4

A quick tour of what hushmd renders. This document exists purely to show typography, code, tables and callouts.

## Highlights

- **Faster startup** — the parser no longer re-scans fenced blocks twice
- **Scroll sync** — split view now follows the source pane within ~1 frame
- **Sanitizing** — every URL passes an allowlist before it reaches the DOM

> [!NOTE]
> Everything below is rendered locally. No network request leaves the browser.

## Parsing a document

The entry point is small enough to read in one sitting:

```js
function render(text, opts) {
  var html = parse(text, opts);        // markdown -> html
  html = highlight(html, opts.code);   // fenced code -> tokens
  return sanitize(html, opts);         // strip scripts, filter urls
}
```

Inline styles work too: `const x = 1`, ~~removed~~, ==marked==, **bold**, *italic*.

## Benchmark

| Document | Lines | Before | After | Δ |
|---|---:|------:|------:|---:|
| spec.md | 1,240 | 18 ms | 11 ms | −39% |
| manual.md | 4,870 | 74 ms | 46 ms | −38% |
| notes.md | 310 | 6 ms | 5 ms | −17% |

## Checklist

- [x] Escape all text before parsing
- [x] Filter `javascript:` URLs
- [x] Self-test panel with 19 assertions
- [ ] Optional LaTeX support

## Quoting the spec

> A reader should never need a build step to look at a markdown file.
>
> — project README, 2026

### Nested details

1. Open a folder with `Ctrl+Shift+O`
2. Click any file in the tree
3. Relative images and `.md` links resolve in place
