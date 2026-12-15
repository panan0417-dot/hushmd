# hushmd · 本地 Markdown 阅读器

[English](README.md) | **简体中文**

## 下载

- **网页版（免安装）：** <https://panan0417-dot.github.io/hushmd/>
- **Windows 安装包（推荐）：** [hushmd_x64.msi](https://github.com/panan0417-dot/hushmd/releases/download/v1.2.0/hushmd_x64.msi) — 以**独立应用窗口**打开（无地址栏、无标签页）。**默认当前用户安装，无需管理员权限**（默认目录 `%LOCALAPPDATA%\hushmd`），**安装向导为中文**，可**选择安装目录**；`.md` / `.markdown` 文件关联是**可选功能，默认不勾选**。
- **Windows 应用包：** [hushmd_x64.msix](https://github.com/panan0417-dot/hushmd/releases/download/v1.0.1/hushmd_x64.msix) · [`.msix64` 别名](https://github.com/panan0417-dot/hushmd/releases/download/v1.0.1/hushmd_x64.msix64)

两个安装包都使用自签名测试证书（[hushmd.cer](https://github.com/panan0417-dot/hushmd/releases/download/v1.2.0/hushmd.cer)）。SmartScreen 处理、选择安装目录、启用 `.md` 关联、设为默认程序、静默安装与卸载，见[安装指南](INSTALL.zh-CN.md)。

**一个简单、快速、注重隐私的 Markdown 阅读器。**

一个纯前端的 Markdown 阅读器：双击 `index.html` 就能用，不需要安装、不需要联网、没有任何第三方依赖。

![no dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
![offline](https://img.shields.io/badge/works-offline-blue)
![license](https://img.shields.io/badge/license-MIT-lightgrey)

### ✨ 为什么选择 hushmd

- 💚 **免费开源** — MIT 许可，随便 fork、随便分发，没有附加条件。
- ⚡ **免安装** — 双击 `index.html` 即可。没有安装包、没有包管理器、没有配置文件。
- 🔌 **离线优先** — 在 `file://` 下不发起任何网络请求。飞机上、内网里、U 盘里都能用。
- 🔒 **隐私友好** — 文档只在你的浏览器里解析，从不上传。没有统计，没有埋点。
- 📦 **零依赖** — 没有框架、没有 CDN、没有构建步骤。五个文件，从头读到尾也读得完。
- 🌍 **双语界面** — 英文 / 简体中文即时切换，选择记在本机。

代码一共 5 个核心文件、约 145 KB，全部可读可审计。没有构建步骤，没有 `node_modules`，没有外链脚本和统计代码——把它拷到 U 盘里，在任何一台装了浏览器的机器上都能直接打开。

![hushmd 演示](docs/demo.gif)

---

## 界面截图

| 渲染视图 | 分屏视图 |
|---|---|
| ![渲染视图](docs/screenshot-hero.png) | ![分屏视图](docs/screenshot-split.png) |
| **深色主题** | **大纲面板** |
| ![深色主题](docs/screenshot-dark.png) | ![大纲面板](docs/screenshot-outline.png) |

**英文界面：**

![英文界面](docs/screenshot-english.png)

---

## 快速上手

1. 双击 `index.html`（或把它拖进浏览器窗口）。
2. 把任意 `.md` 文件拖进窗口，或按 `Ctrl+O` 选择文件。
3. `Ctrl+F` 查找、`Ctrl+K` 打开大纲、`Ctrl+P` 打印成 PDF、`Ctrl+Shift+D` 切换深浅色。

想读整个文档目录：`Ctrl+Shift+O` 选文件夹 → 左侧树点文件名切换，相对路径的图片和文档间的 `.md` 链接都能正常跳转。

> [!TIP]
> Chrome / Edge 下功能最完整（可直接写回原文件）。Firefox / Safari 也可用，保存会走"下载"路径。

## 主要能力

| 能力 | 说明 |
|---|---|
| 打开方式 | 拖拽 `.md` 到窗口 · `Ctrl+O` 选文件 · `Ctrl+Shift+O` 选文件夹 · 直接粘贴文本 |
| 多文档 | 左侧标签列表，`Alt+←/→` 切换，`Ctrl+W` 关闭，状态栏显示未保存标记 |
| 视图 | 渲染 / 分屏（左源码右预览，滚动同步）/ 纯源码，`Ctrl+E` 循环 |
| 大纲 | 自动提取标题层级，点击跳转，滚动时高亮当前章节 |
| 查找 | `Ctrl+F` 高亮全部匹配，`Enter` / `Shift+Enter` 逐个跳转 |
| 导出 | 单文件 HTML（自带样式）· 下载 `.md` · 复制富文本 · 打印 / 存 PDF |
| 保存 | 用文件选择器打开的文档可直接写回原文件；拖拽进来的以下载方式保存 |
| 代码块 | 30+ 语言关键字高亮、行号、一键复制 |
| 表格 | GFM 表格 + 列对齐 + 横向滚动 |
| 任务列表 | `- [x]` 渲染成勾选框，点击即回写源码中对应的 `[ ]` / `[x]` |
| 提示块 | `> [!NOTE]` `[!TIP]` `[!WARNING]` `[!IMPORTANT]` `[!CAUTION]` |
| 图片 | 点击放大；打开文件夹时可解析 `![](./img/a.png)` 相对路径 |
| 外观 | 字号、行高、页面宽度、中文字体（无衬线/衬线/等宽）、主题，设置存在本机 |
| 语言 | 英文 / 简体中文界面，侧栏或设置里一键切换，无需刷新 |
| Windows 应用窗口 | MSI 以 Chromium `--app=` 窗口打开 hushmd：无地址栏、无标签页、独立任务栏图标 |
| Windows 文件关联 | MSI 可选功能（默认关闭）；启用后双击 `.md` / `.markdown` 即在 hushmd 中渲染 |

## 文件构成

| 文件 | 作用 |
|---|---|
| `index.html` | 入口，直接双击用浏览器打开 |
| `styles.css` | 亮/暗主题、排版、代码高亮配色 |
| `markdown.js` | 自研解析器：Markdown → HTML + 语法高亮 + 消毒 |
| `app.js` | 交互：打开文件、标签页、大纲、查找、导出、设置 |
| `i18n.js` | 中英文词条、语言探测、切换与本地记忆 |
| `start-server.bat` | 可选。在本机起 `http://127.0.0.1:8765` 并打开页面（用于 `?file=` 预览与目录跳转） |
| `USAGE.md` | 完整使用手册（英文） |
| `INSTALL.md` / `INSTALL.zh-CN.md` | 安装指南：MSI / MSIX / 网页版、SmartScreen、`.md` 默认程序、静默安装 |
| `docs/` | 截图、演示 GIF，以及生成它们所用的示例文档 `release-notes.md` |

## 支持的语法

标题（ATX / Setext）、段落与换行、`**粗体**` / `*斜体*` / `~~删除线~~` / `==高亮==`、行内代码、围栏代码块、引用、有序 / 无序 / 嵌套 / 任务列表、表格、分割线、链接与自动链接、图片、脚注、引用式链接、HTML 注释、反斜杠转义，以及 `<u>` / `<kbd>` 等常见内联写法。

**有意不支持**：LaTeX 数学公式；Mermaid 图表默认关闭（需联网加载 CDN，与"离线 / 零依赖"目标冲突，因此在设置里单独提供开关并明确提示）。

## 安全边界

| 项 | 处理方式 |
|---|---|
| 网络请求 | `file://` 下完全不联网：无外链脚本 / 字体 / 统计。`fetch` 只在本机 `http://127.0.0.1` 服务下用于读取 `?file=` 与跳转同源文档，跨源一律拒绝 |
| XSS | 全部文本先做 HTML 转义；文档里的 `<script>`、内联事件、`javascript:` 链接会被拦截或转为纯文本；默认不执行文档内 HTML |
| 链接协议 | 白名单：`http(s)` `mailto` `tel` `ftp` 与相对路径；`data:` 仅允许位图图片 |
| 文件访问 | 只能读你主动选择的文件 / 文件夹，无后台扫描；图片相对路径只在当前会话内存中使用 |
| 数据留存 | 设置、界面语言与「最近打开」只存在浏览器 `localStorage`，不上传；可一键清空或恢复默认 |
| 依赖 | 零依赖、无构建步骤，源码可直接阅读审计（设置面板内置 19 项解析自检） |

## 快捷键

| 按键 | 功能 |
|---|---|
| `Ctrl+O` | 打开文件 |
| `Ctrl+Shift+O` | 打开文件夹 |
| `Ctrl+S` | 保存 / 写回原文件 |
| `Ctrl+E` | 渲染 / 分屏 / 源码 循环 |
| `Ctrl+F` | 查找 |
| `Ctrl+Shift+D` | 主题切换 |
| `Ctrl+P` | 打印 / 存 PDF |
| `Ctrl+B` | 显示 / 隐藏侧栏 |
| `Ctrl+K` | 大纲 / 目录 |
| `Alt+←/→` | 切换标签 |
| `Esc` | 关闭浮层 / 退出查找 |

## 部署到别处

把整个文件夹拷走即可。想用 `?file=` 只读预览（例如 `http://127.0.0.1:8765/index.html?file=docs/release-notes.md`），双击 `start-server.bat`，或在目录里执行：

```bash
python -m http.server 8765
```

因为它是纯静态页面，也可以直接托管在 GitHub Pages / 任意静态空间上使用（保存写回原文件这类能力需要本地服务，在线访问时退化为下载）。

## 参与贡献

| 文档 | 内容 |
|---|---|
| [USAGE.md](USAGE.md) | 完整手册：全部功能、安全模型、所有快捷键 |
| [ROADMAP.md](ROADMAP.md) | 已计划什么、明确不做什么、以及原因 |
| [CONTRIBUTING.md](CONTRIBUTING.md) | 四条硬性约束、代码结构、如何验证改动 |
| [Issues](https://github.com/panan0417-dot/hushmd/issues/new/choose) | 缺陷与需求都走结构化模板 |

项目有四条硬性约束：**零依赖、无构建步骤、默认不联网、渲染前先消毒**。新增界面文案必须同时补进 `i18n.js` 的中英两张表。要打破任何一条约束，需要的是论证，而不是补丁。

## 许可

[MIT](LICENSE)
