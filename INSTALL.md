# hushmd — Installation Guide

[English](INSTALL.md) | [简体中文](INSTALL.zh-CN.md)

hushmd ships in three ways. Pick the one that fits you — all of them open the exact same local Markdown viewer.

| Method | Best for | Requires install |
|---|---|---|
| **Web build** | Trying it out, locked-down machines | No |
| **MSI installer** (`.msi`) | Everyday Windows use, `.md` file association | Yes |
| **MSIX app package** (`.msix`) | Managed / sideloaded Windows devices | Yes |

Find the files on the [Releases page](https://github.com/panan0417-dot/hushmd/releases/latest).

---

## 1. Web build — no install

Open <https://panan0417-dot.github.io/hushmd/> in Chrome, Edge, Firefox or Safari. Nothing is written to disk. Alternatively download the source folder and double-click `index.html`; it works over `file://` with no server.

> The web build cannot be set as the default `.md` handler. Use the MSI for that.

## 2. MSI installer — recommended on Windows

1. Download `hushmd_x64.msi` from the latest release.
2. Double-click it and follow the wizard. It installs to `C:\Program Files\hushmd`, adds a **Start Menu** entry and a **Desktop** shortcut.
3. Launch **hushmd** from the Start Menu, or just double-click any `.md` file — the installer registers `.md` and `.markdown` to open with hushmd.

### Set hushmd as the default `.md` app

The MSI registers the "Open with hushmd" verb but does not force itself as the system default (Windows deliberately requires a user decision). To make it the default:

1. Right-click any `.md` file → **Open with** → **Choose another app**.
2. Select **hushmd** → check **Always use this app to open .md files** → **OK**.

Or: **Settings → Apps → Default apps → Choose a default by file type** → find `.md` → pick **hushmd**.

### Silent / unattended install

For IT deployment:

```
msiexec /i hushmd_x64.msi /qn
```

To uninstall silently:

```
msiexec /x hushmd_x64.msi /qn
```

### SmartScreen or "Windows protected your PC"

The MSI is signed with a **self-signed test certificate**, so SmartScreen may warn on first run. This is expected for an unsigned-by-a-CA community build. If blocked:

1. On the warning screen click **More info** → **Run anyway**.
2. Or right-click the `.msi` → **Properties** → check **Unblock** → **Apply**.
3. Or import the included `hushmd.cer` into **Trusted Root Certification Authorities** for the current user:

   ```
   certutil -addstore -user Root hushmd.cer
   ```

Do this only if you trust the source of the package.

### Uninstall

**Settings → Apps → Installed apps → hushmd → Uninstall**, or run `msiexec /x hushmd_x64.msi`.

## 3. MSIX app package

1. Download `hushmd_x64.msix` and `hushmd.cer` from the release.
2. Trust the certificate first (sideloading requires it): double-click `hushmd.cer` → **Install certificate** → store: **Trusted Root Certification Authorities** → **Current User**.
3. Double-click the `.msix` to install.

MSIX cannot become the default `.md` handler on all Windows versions; use the MSI if file association matters.

---

## Notes on `.md` file association

Because a `file://` page is forbidden by the browser from reading other local files, the MSI uses a small helper (`open-md.ps1`) that reads the clicked `.md`, base64-encodes it into the viewer URL, and renders it. Files larger than 20 KB are not passed through the URL; for those, open hushmd and use `Ctrl+O`.

No data leaves the machine at any point.
