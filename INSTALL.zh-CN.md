# hushmd — 安装指南

[English](INSTALL.md) | **简体中文**

hushmd 提供三种安装方式，任选其一——它们打开的都是同一套本地 Markdown 阅读器。

| 方式 | 适合场景 | 需要安装 |
|---|---|---|
| **网页版** | 先试试看、受限环境 | 否 |
| **MSI 安装包**（`.msi`） | Windows 日常使用、独立应用窗口、可选 `.md` 关联 | 是 |
| **MSIX 应用包**（`.msix`） | 托管 / 侧载的 Windows 设备 | 是 |

文件在 [Releases 页面](https://github.com/panan0417-dot/hushmd/releases/latest)。

---

## 1. 网页版 — 免安装

用 Chrome、Edge、Firefox 或 Safari 打开 <https://panan0417-dot.github.io/hushmd/>，不会写入任何文件。也可以下载源码文件夹，双击 `index.html`，在 `file://` 下无需服务器即可使用。

> 网页版无法设置为 `.md` 的默认程序，需要此功能请用 MSI。

## 2. MSI 安装包 — Windows 推荐

1. 从最新 Release 下载 `hushmd_x64.msi`。
2. 双击，安装界面为中文，**默认当前用户安装、不需要管理员权限**（不会弹 UAC）。向导会让你选择：
   - **目标文件夹** — 默认 `%LOCALAPPDATA%\hushmd`，可浏览改到任意路径。
   - **功能** — "hushmd 阅读器"（阅读器 + 快捷方式）必装；**"关联 .md 文件（可选）" 默认不勾选**，只有需要文件关联时才选上。
3. 从开始菜单或桌面启动 hushmd。它会打开一个**独立应用窗口**（Chromium `--app=` 模式：无地址栏、无标签页、独立任务栏图标），不是浏览器网页。若勾选了可选功能，双击 `.md` 也会在同一个应用窗口里打开。

### 把 hushmd 设为 `.md` 的默认程序

可选功能只会注册"使用 hushmd 打开"操作，不会强制改系统默认（Windows 要求由用户决定）。设为默认：

1. 右键任意 `.md` 文件 → **打开方式** → **选择其他应用**。
2. 选择 **hushmd** → 勾选 **始终使用此应用打开 .md 文件** → **确定**。

或：**设置 → 应用 → 默认应用 → 按文件类型选择默认值** → 找到 `.md` → 选 **hushmd**。

### 静默 / 批量安装

IT 部署（只装阅读器，不装文件关联）：

```
msiexec /i hushmd_x64.msi /qn
```

同时安装可选的 `.md` 关联，或更改安装目录：

```
msiexec /i hushmd_x64.msi /qn ADDLOCAL=MainFeature,FileAssoc INSTALLFOLDER="D:\Tools\hushmd"
```

静默卸载：

```
msiexec /x hushmd_x64.msi /qn
```

### SmartScreen 或"Windows 已保护你的电脑"

MSI 使用**自签名测试证书**签名，首次运行可能触发 SmartScreen 提示。社区构建未购买 CA 证书，这是正常现象。被拦截时：

1. 在提示界面点**更多信息** → **仍要运行**。
2. 或右键 `.msi` → **属性** → 勾选**解除锁定** → **应用**。
3. 或把随附的 `hushmd.cer` 导入当前用户的**受信任的根证书颁发机构**：

   ```
   certutil -addstore -user Root hushmd.cer
   ```

仅在信任包来源时才这样做。

### 卸载

**设置 → 应用 → 已安装的应用 → hushmd → 卸载**，或运行 `msiexec /x hushmd_x64.msi`。

## 3. MSIX 应用包

1. 从 Release 下载 `hushmd_x64.msix` 和 `hushmd.cer`。
2. 先信任证书（侧载必需）：双击 `hushmd.cer` → **安装证书** → 存储位置选**受信任的根证书颁发机构** → **当前用户**。
3. 双击 `.msix` 安装。

MSIX 在部分 Windows 版本上无法成为 `.md` 的默认程序；如果需要文件关联，请用 MSI。

---

## 关于 `.md` 文件关联

MSI 通过 `hushmd.ps1` 启动阅读器，用 Edge/Chrome 的 `--app=` 模式打开——独立窗口、无地址栏和标签页，并使用 `%LOCALAPPDATA%\hushmd\app-profile` 下的独立配置文件，因此语言/主题偏好会保留，且与日常浏览互不干扰。若本机没有 Chromium 浏览器，则回退到默认浏览器的普通标签页。

浏览器禁止 `file://` 页面读取其他本地文件，因此辅助脚本会读取被点击的 `.md`，base64 编码进查看器 URL 后在应用窗口渲染。超过 20 KB 的文件不会通过 URL 传递；这类文件请打开 hushmd 后用**打开文件**按钮阅读。

整个过程不会有任何数据离开本机。
