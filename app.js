/* hushmd · app.js
 * 界面逻辑：打开 / 拖放文件、多标签、文件夹树、大纲、查找、导出、设置。
 * 零依赖、零网络请求（除非你在设置里主动开启 Mermaid 图表）。
 */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var MD = window.MDV;
  var tr = function (k, v) { return window.I18N.t(k, v); };

  var DOC_RE = /\.(md|markdown|mdown|mkd|mdx)$/i;
  var OTHER_RE = /\.(txt|json|jsonc|ya?ml|toml|ini|log|csv|tsv|html?|xml|css|js|mjs|cjs|ts|tsx|jsx|py|go|rs|java|kt|c|h|cpp|hpp|cs|sh|bash|ps1|bat|cmd|sql|md)$/i;
  var IMG_RE = /\.(png|jpe?g|gif|webp|bmp|avif|svg|ico)$/i;
  var MAX_STORE = 900000;          // 最近文件正文缓存上限（字符）
  var SEQ = 0;

  var PREF_KEY = 'hushmd.prefs.v1';
  var REC_KEY = 'hushmd.recent.v1';

  var DEFAULTS = {
    theme: 'auto', fontsize: 16, lineheight: 175, width: 'normal', cjk: 'sans', code: 'lines',
    breaks: false, html: false, mermaid: false, view: 'render', side: true, sideW: 280
  };

  var W = {
    narrow: '720px', normal: '860px', wide: '1100px', full: 'none'
  };

  var SHORTCUTS = [
    ['Ctrl O', 'open'], ['Ctrl Shift O', 'openFolder'], ['Ctrl S', 'save'],
    ['Ctrl N', 'new'], ['Ctrl F', 'find'], ['Ctrl P', 'print'],
    ['Ctrl B', 'side'], ['Ctrl K', 'toc'], ['Ctrl E', 'view'],
    ['Ctrl Shift D', 'theme'], ['Ctrl ,', 'settings'], ['Alt ← →', 'tabs'],
    ['Ctrl W', 'close'], ['1 / 2 / 3', 'digits'], ['G g / G t', 'jump'], ['?', 'help']
  ];

  /* =============== 状态 =============== */
  var prefs = load(PREF_KEY, DEFAULTS);
  var docs = [];
  var activeId = 0;
  var assetMap = Object.create(null);      // 归一化路径 -> {file, name, path}
  var assetUrl = Object.create(null);      // 归一化路径 -> blob: URL
  var folderRoot = '';                     // 「打开文件夹」时的根目录名
  var recent = load(REC_KEY, []);
  var spy = [];                            // 大纲滚动定位缓存
  var findHits = [];
  var findIdx = -1;

  /* =============== 入口 =============== */
  boot();

  function boot() {
    applyPrefs();
    bindUI();
    var viaUrl = new URLSearchParams(location.search).get('file');
    var viaShell = /(?:^#|&)md=([^&]+)/.test(location.hash || '');
    if (!viaUrl && !viaShell) restoreSession(); else welcome();
    setStatus();
    if (viaShell) loadFromShell(); else loadFromUrl();
  }

  /** 文件关联 / 命令行传入：#md=<base64>&n=<base64文件名> —— file:// 下也能直接渲染 */
  function loadFromShell() {
    var hash = location.hash || '';
    var m = /(?:^#|&)md=([^&]+)/.exec(hash);
    if (!m) return;
    function toBytes(s) {
      var bin = decodeURIComponent(s);
      var raw = atob(bin);
      var out = new Uint8Array(raw.length);
      for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
      return out;
    }
    function toText(bytes) {
      try { return new TextDecoder('utf-8').decode(bytes); }
      catch (e) { var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return s; }
    }
    try {
      var text = toText(toBytes(m[1]));
      var name = tr('doc.untitled');
      var nm = /(?:^#|&)n=([^&]+)/.exec(hash);
      if (nm) name = toText(toBytes(nm[1])) || name;
      addDoc({ name: name, path: name, text: text, isMd: DOC_RE.test(name) || true });
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
    } catch (e) {
      toast(tr('toast.paramFail', { q: 'shell', msg: e.message }));
    }
  }

  /** ?file=<路径> 只读预览（仅在 http 本机服务下生效，file:// 下浏览器禁止 fetch） */
  function loadFromUrl() {
    var q = new URLSearchParams(location.search).get('file');
    if (!q || !/^https?:$/.test(location.protocol)) return;
    if (q.indexOf('//') === 0 || /^[a-z][a-z0-9+.\-]*:/i.test(q)) { toast(tr('toast.externalParam')); return; }
    var url = new URL(q, location.href);
    if (url.origin !== location.origin) { toast(tr('toast.crossParam')); return; }
    fetch(url.href).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    }).then(function (t) {
      var name = decodeURIComponent(url.pathname.split('/').pop()) || q;
      var existing = docByPath(url.pathname);
      if (existing) { open(existing.id); }
      else addDoc({ name: name, path: url.pathname, text: t, isMd: DOC_RE.test(name) || !/\.(html?)$/i.test(name) });
      if (location.hash) setTimeout(function () { scrollToHash(location.hash); }, 80);
    }).catch(function (e) { toast(tr('toast.paramFail', { q: q, msg: e.message })); });
  }

  function scrollToHash(hash) {
    var el = null;
    try { el = document.getElementById(decodeURIComponent(hash.slice(1))); } catch (e) { }
    if (el) el.scrollIntoView({ block: 'start' });
  }

  /* =============== 存储 =============== */
  function load(key, def) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return clone(def);
      var v = JSON.parse(raw);
      if (def && typeof def === 'object' && !Array.isArray(def) && !Array.isArray(v)) {
        var out = clone(def);
        for (var k in v) if (Object.prototype.hasOwnProperty.call(out, k)) out[k] = v[k];
        return out;
      }
      return v;
    } catch (e) { return clone(def); }
  }
  function save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; }
    catch (e) { return false; }
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* =============== 偏好 =============== */
  function applyPrefs() {
    var r = document.documentElement, b = document.body, art = $('#article');
    r.setAttribute('data-theme', prefs.theme);
    r.style.setProperty('--doc-fs', prefs.fontsize + 'px');
    r.style.setProperty('--doc-lh', (prefs.lineheight / 100).toFixed(2));
    r.style.setProperty('--doc-w', W[prefs.width] || W.normal);
    r.style.setProperty('--side-w', prefs.sideW + 'px');
    b.classList.toggle('font-serif', prefs.cjk === 'serif');
    b.classList.toggle('font-mono', prefs.cjk === 'mono');
    art.classList.toggle('no-lines', prefs.code !== 'lines');
    art.classList.toggle('no-hl', prefs.code === 'plain');
    $('#app').classList.toggle('no-side', !prefs.side);
    setView(prefs.view, true);
    $('#btn-theme').textContent = prefs.theme === 'dark' ? '☀' : prefs.theme === 'light' ? '☾' : '◐';
  }

  /* =============== 视图 =============== */
  function setView(v, silent) {
    prefs.view = v;
    var c = $('#content');
    c.className = 'view-' + v;
    $('#pane-render').classList.toggle('hidden', v === 'source');
    $('#pane-source').classList.toggle('hidden', v === 'render');
    $$('#viewseg button').forEach(function (b) { b.classList.toggle('is-on', b.dataset.view === v); });
    if (v !== 'render') {
      var d = get(activeId);
      if (d) $('#source').value = d.text;
    }
    if (!silent) persist(PREF_KEY, prefs);
  }

  function persist(key, val) { save(key, val); }

  /* =============== 文档 =============== */
  function get(id) {
    for (var i = 0; i < docs.length; i++) if (docs[i].id === id) return docs[i];
    return null;
  }
  function cur() { return get(activeId); }

  function addDoc(o) {
    var d = {
      id: ++SEQ, name: o.name || tr('doc.untitled'), path: o.path || '', text: o.text || '',
      handle: o.handle || null, dirty: false, isMd: o.isMd !== false, toc: [], notes: [], y: 0
    };
    docs.push(d);
    remember(d);
    paintTabs(); paintTree(); paintRecent();
    open(d.id);
    return d;
  }

  function open(id) {
    var d = get(id);
    if (!d) return;
    var prev = cur();
    if (prev) prev.y = $('#pane-render').scrollTop;
    activeId = id;
    render();
    $('#pane-render').scrollTop = d.y || 0;
    paintTabs();
    setStatus();
    saveSession();
  }

  function closeDoc(id) {
    var i = docs.findIndex(function (d) { return d.id === id; });
    if (i < 0) return;
    var wasActive = docs[i].id === activeId;
    docs.splice(i, 1);
    if (!docs.length) { activeId = 0; welcome(); paintTabs(); paintTree(); setStatus(); saveSession(); return; }
    if (wasActive) open(docs[Math.min(i, docs.length - 1)].id);
    else { paintTabs(); }
  }

  function render() {
    var d = cur();
    if (!d) { welcome(); return; }
    var art = $('#article');
    if (d.isMd) {
      var r = MD.render(d.text, {
        html: !!prefs.html, breaks: !!prefs.breaks, mermaid: !!prefs.mermaid,
        base: d.path || ''
      });
      art.innerHTML = r.html;
      d.toc = r.toc; d.notes = r.notes;
    } else {
      var lines = d.text.split('\n');
      var gut = '', n = Math.max(lines.length, 1);
      for (var i = 1; i <= n; i++) gut += i + (i < n ? '\n' : '');
      var extM = /\.([A-Za-z0-9]+)$/.exec(d.name);
      art.innerHTML = '<div class="cb plain"><div class="cb-hd"><span class="cb-label">' +
        MD.escapeHtml(extM ? extM[1] : 'text') + '</span></div>' +
        '<div class="cb-body"><pre class="cb-gut">' + gut + '</pre><pre class="cb-code"><code>' +
        MD.escapeHtml(d.text) + '</code></pre></div></div>';
      d.toc = []; d.notes = [];
    }
    fixAssets(art, d);
    if (prefs.mermaid) runMermaid(art);
    buildToc(d);
    clearFind();
    measureSpy();
    if (prefs.view !== 'render') $('#source').value = d.text;
  }

  function welcome() {
    $('#article').innerHTML = '<div class="welcome"><h2>hushmd</h2>' +
      '<p>' + tr('welcome.lead') + '</p><ul>' +
      '<li>' + tr('welcome.1') + '</li>' +
      '<li>' + tr('welcome.2') + '</li>' +
      '<li>' + tr('welcome.3') + '</li>' +
      '<li>' + tr('welcome.4') + '</li></ul></div>';
    $('#toc').innerHTML = '<p class="empty">' + tr('empty.toc') + '</p>';
    $('#doctitle').textContent = tr('doc.none');
    $('#docsub').textContent = '';
    spy = [];
  }

  /* =============== 资源解析（相对路径图片） =============== */
  function fixAssets(root, d) {
    var imgs = $$('img', root);
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      var src = img.getAttribute('src') || '';
      if (/^(blob:|data:)/i.test(src)) continue;
      if (/^https?:/i.test(src)) { watchImg(img); continue; }
      var key = joinPath(d.path || d.name, src);
      if (assetMap[key]) {
        if (!assetUrl[key]) {
          try { assetUrl[key] = URL.createObjectURL(assetMap[key].file); } catch (e) { assetUrl[key] = ''; }
        }
        if (assetUrl[key]) img.src = assetUrl[key];
        continue;
      }
      watchImg(img);
    }
  }

  /** 图片加载失败时给出可读提示（而不是破图标） */
  function watchImg(img) {
    img.addEventListener('error', function () {
      img.classList.add('miss');
      img.title = tr('img.fail', { src: img.getAttribute('src') || '' });
    }, { once: true });
  }

  function joinPath(base, rel) {
    if (!rel) return '';
    if (/^[a-z][a-z0-9+.-]*:/i.test(rel) || rel.charAt(0) === '#' || rel.charAt(0) === '/') return rel;
    var dir = base.indexOf('/') >= 0 ? base.slice(0, base.lastIndexOf('/') + 1) : '';
    var segs = (dir + rel).split('/'), stack = [];
    for (var i = 0; i < segs.length; i++) {
      var p = segs[i];
      if (p === '' || p === '.') continue;
      if (p === '..') { stack.pop(); continue; }
      stack.push(p);
    }
    return stack.join('/').toLowerCase();
  }

  /* =============== 文件读取 =============== */
  function readFile(file, path, handle) {
    var name = path || file.name;
    if (IMG_RE.test(name)) {
      addDoc({ name: name, path: path || '', isMd: false, text: '', handle: handle });
      var url = URL.createObjectURL(file);
      $('#article').innerHTML = '<p><img loading="lazy" src="' + url + '" alt="' + MD.escapeHtml(name) + '"></p>';
      $('#pane-render').scrollTop = 0;
      return;
    }
    var isMd = DOC_RE.test(name);
    if (file.size > 8000000) {
      toast(tr('toast.bigFile'));
    }
    var done = function (text) {
      if (!isMd && /\.(html?)$/i.test(name)) {
        text = text.replace(/<script[\s\S]*?<\/script>/gi, '');
      }
      addDoc({ name: name, path: path || file.name, text: text, isMd: isMd, handle: handle });
    };
    if (file.text) file.text().then(done, function () { readFallback(file, done, name, path, handle); });
    else readFallback(file, done, name, path, handle);
  }

  function readFallback(file, cb, name, path, handle) {
    var fr = new FileReader();
    fr.onload = function () { cb(String(fr.result)); };
    fr.onerror = function () { toast(tr('toast.readFail', { name: name })); };
    fr.readAsText(file, 'utf-8');
  }

  function addList(list) {
    var i, openedFolder = false, openedAny = false;
    for (i = 0; i < list.length; i++) {
      var f = list[i], rel = f.webkitRelativePath || '';
      if (!rel) continue;
      registerFolderName(rel);
      assetMap[rel.toLowerCase()] = { file: f, name: f.name, path: rel };
      openedFolder = true;
    }
    for (i = 0; i < list.length; i++) {
      var x = list[i], nm = x.webkitRelativePath || x.name;
      if (!DOC_RE.test(nm) && !OTHER_RE.test(nm)) continue;
      readFile(x, nm, null);
      openedAny = true;
      if (x.webkitRelativePath) break;          // 文件夹模式只自动打开第一个文档
    }
    if (openedFolder) toast(tr('toast.folderLoaded', { name: folderRoot, n: Object.keys(assetMap).length }));
    else if (!openedAny) toast(tr('toast.notText'));
    paintTree();
  }

  function registerFolderName(rel) {
    var top = rel.split('/')[0];
    if (top && !folderRoot) folderRoot = top;
  }

  /* =============== 标签 / 侧栏 =============== */
  function paintTabs() {
    var box = $('#tabs');
    box.innerHTML = '';
    if (!docs.length) {
      box.innerHTML = '<p class="empty">' + tr('empty.tabs') + '</p>';
      return;
    }
    docs.forEach(function (d) {
      var el = document.createElement('div');
      el.className = 'tnode' + (d.id === activeId ? ' is-on' : '') + (d.dirty ? ' unsaved' : '');
      el.title = (d.path || d.name) + (d.dirty ? ' · ' + tr('dirty') : '');
      var dot = document.createElement('span'); dot.className = 'dot';
      var nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = d.name;
      var x = document.createElement('button'); x.className = 'x'; x.textContent = '×'; x.title = tr('tab.close');
      x.onclick = function (e) { e.stopPropagation(); closeDoc(d.id); };
      el.appendChild(dot); el.appendChild(nm); el.appendChild(x);
      el.onclick = function () { open(d.id); };
      box.appendChild(el);
    });
  }

  function paintTree() {
    var box = $('#tree');
    box.innerHTML = '';
    var keys = Object.keys(assetMap);
    if (!keys.length) {
      box.innerHTML = '<p class="empty">' + tr('empty.folder') + '</p>';
      return;
    }
    var dirs = Object.create(null);
    keys.forEach(function (k) {
      var it = assetMap[k];
      var rel = it.path;
      if (!DOC_RE.test(rel) && !/\.(txt|json|ya?ml|log|csv|html?)$/i.test(rel)) return;
      var parts = rel.split('/');
      var dir = parts.slice(0, parts.length - 1).join('/') || '.';
      (dirs[dir] = dirs[dir] || []).push({ rel: rel, name: parts[parts.length - 1] });
    });
    var names = Object.keys(dirs).sort();
    if (!names.length) { box.innerHTML = '<p class="empty">' + tr('empty.docs') + '</p>'; return; }
    names.forEach(function (dir) {
      var head = document.createElement('div');
      head.className = 'tfolder';
      head.textContent = dir === '.' ? folderRoot + '/' : dir + '/';
      head.title = head.textContent;
      box.appendChild(head);
      dirs[dir].sort(function (a, b) { return a.name.localeCompare(b.name, window.I18N.get() === 'zh' ? 'zh' : 'en'); }).forEach(function (it) {
        var row = document.createElement('div');
        var d = docByPath(it.rel);
        row.className = 'tnode' + (d && d.id === activeId ? ' is-on' : '');
        row.textContent = it.name;
        row.title = it.rel;
        row.onclick = function () {
          if (d) { open(d.id); return; }
          readFile(assetMap[joinPath('', it.rel)].file, it.rel, null);
        };
        box.appendChild(row);
      });
    });
  }

  function docByPath(p) {
    for (var i = 0; i < docs.length; i++) if (docs[i].path.toLowerCase() === String(p).toLowerCase()) return docs[i];
    return null;
  }

  function paintRecent() {
    var box = $('#recent');
    box.innerHTML = '';
    if (!recent.length) { box.innerHTML = '<p class="empty">' + tr('empty.recent') + '</p>'; return; }
    recent.slice(0, 12).forEach(function (r, idx) {
      var el = document.createElement('div');
      el.className = 'tnode';
      var nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = r.name;
      var t = document.createElement('span'); t.style.cssText = 'color:var(--fg-faint);font-size:11px';
      t.textContent = fmtSize(r.size || (r.text ? r.text.length : 0));
      el.appendChild(nm); el.appendChild(t);
      el.title = r.text ? tr('recent.cache') : tr('recent.reselect');
      el.onclick = function () {
        if (r.text) addDoc({ name: r.name, text: r.text, isMd: DOC_RE.test(r.name) });
        else pickFiles();
      };
      box.appendChild(el);
      if (idx === 0 && recent.length > 1) {
        var clr = document.createElement('button');
        clr.className = 'linklike'; clr.textContent = tr('recent.clear');
        clr.onclick = function (e) { e.stopPropagation(); recent = []; save(REC_KEY, recent); paintRecent(); };
        el.parentNode.appendChild(clr);
      }
    });
  }

  function remember(d) {
    var entry = { name: d.name, size: d.text.length, at: Date.now(), path: d.path };
    if (d.text.length <= 120000) entry.text = d.text;
    recent = recent.filter(function (r) { return r.name !== d.name; });
    recent.unshift(entry);
    var budget = MAX_STORE;
    recent = recent.slice(0, 30).filter(function (r) {
      if (r.text) {
        if (r.text.length > budget) { delete r.text; } else budget -= r.text.length;
      }
      return true;
    });
    if (!save(REC_KEY, recent)) { recent.forEach(function (r) { delete r.text; }); save(REC_KEY, recent); }
  }

  /* =============== 会话恢复 =============== */
  function saveSession() {
    try {
      var s = { names: docs.map(function (d) { return d.name; }), active: cur() ? cur().name : '' };
      localStorage.setItem('hushmd.session', JSON.stringify(s));
    } catch (e) { }
  }
  function restoreSession() {
    var name = '';
    try { name = JSON.parse(localStorage.getItem('hushmd.session') || '{}').active || ''; } catch (e) { }
    var hit = null;
    for (var i = 0; i < recent.length; i++) if (recent[i].name === name && recent[i].text) { hit = recent[i]; break; }
    if (!hit) hit = recent.filter(function (r) { return r.text; })[0] || null;
    if (hit) {
      var d = addDoc({ name: hit.name, text: hit.text, isMd: DOC_RE.test(hit.name) });
      $('#doctitle').title = tr('status.cache');
      return;
    }
    welcome();
  }

  /** 点击勾选框 -> 改写源码中对应位置的 [ ] / [x] */
  function toggleTask(index) {
    var d = cur();
    if (!d || index < 0) return;
    var lines = d.text.split('\n');
    var fence = null, seen = -1, changed = false;
    for (var i = 0; i < lines.length; i++) {
      if (fence) {
        if (new RegExp('^ {0,3}' + fence.charAt(0) + '{' + fence.length + ',}[ \\t]*$').test(lines[i])) fence = null;
        continue;
      }
      var f = /^ {0,3}(`{3,}|~{3,})/.exec(lines[i]);
      if (f) { fence = f[1]; continue; }
      var m = /^(\s*(?:[-*+]|\d+[.)])[ \t]+)\[([ xX])\](.*)$/.exec(lines[i]);
      if (!m) continue;
      seen++;
      if (seen === index) {
        lines[i] = m[1] + '[' + (m[2] === ' ' ? 'x' : ' ') + ']' + m[3];
        changed = true;
        break;
      }
    }
    if (!changed) return;
    var y = $('#pane-render').scrollTop;
    d.text = lines.join('\n');
    d.dirty = true;
    render();
    $('#pane-render').scrollTop = y;
    paintTabs(); setStatus(); saveSession();
    if (prefs.view !== 'render') $('#source').value = d.text;
  }

  /* =============== 状态栏 =============== */
  function setStatus() {
    var d = cur();
    var f = $('#st-file'), c = $('#st-count'), n = $('#st-note');
    if (!d) { f.textContent = ''; c.textContent = ''; n.textContent = ''; return; }
    f.textContent = d.name + (d.dirty ? ' · ' + tr('dirty') : '');
    var t = d.text;
    var cn = (t.match(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/g) || []).length;
    var en = (t.match(/[A-Za-z0-9_'-]+/g) || []).length;
    c.textContent = (t.split('\n').length) + ' ' + tr(t.split('\n').length === 1 ? 'status.line' : 'status.lines') + ' · ' + fmtSize(t.length) +
      ' · ' + (cn + en) + ' ' + tr('status.words') + ' · ' +
      Math.max(1, Math.round((cn + en) / 400)) + ' ' + tr('status.minutes');
    var notes = (d.notes || []).slice(0, 2);
    if (docs.length > 1) n.textContent = '';
    else n.textContent = notes.join(' / ');
    if (d.path) { $('#doctitle').textContent = d.name; $('#docsub').textContent = safeDecode(d.path); }
    else { $('#doctitle').textContent = d.name; $('#docsub').textContent = d.handle ? tr('status.linked') : ''; }
  }

  function fmtSize(n) {
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(2) + ' MB';
  }

  function safeDecode(s) {
    try { return decodeURIComponent(String(s)); } catch (e) { return String(s); }
  }

  /* =============== 大纲 =============== */
  function buildToc(d) {
    var box = $('#toc');
    box.innerHTML = '';
    var hs = $$('#article h1[id], #article h2[id], #article h3[id], #article h4[id], #article h5[id], #article h6[id]');
    if (!hs.length) { box.innerHTML = '<p class="empty">' + tr('empty.headings') + '</p>'; spy = []; return; }
    hs.forEach(function (h) {
      var a = document.createElement('a');
      a.href = '#' + h.id;
      a.className = 'l' + h.tagName.charAt(1);
      a.textContent = (d.toc.filter(function (t) { return t.id === h.id; })[0] || {}).text || h.textContent.replace(/^#/, '');
      a.title = a.textContent;
      box.appendChild(a);
    });
    spy = hs;
    markSpy();
  }

  function measureSpy() {
    spy = $$('#article h1[id], #article h2[id], #article h3[id], #article h4[id], #article h5[id], #article h6[id]');
  }

  function markSpy() {
    if (!spy.length) return;
    var top = $('#pane-render').getBoundingClientRect().top;
    var idx = 0;
    for (var i = 0; i < spy.length; i++) {
      if (spy[i].getBoundingClientRect().top - top <= 60) idx = i; else break;
    }
    $$('#toc a').forEach(function (a, j) { a.classList.toggle('on', j === idx); });
  }

  /* =============== 查找 =============== */
  function clearFind() {
    findHits = []; findIdx = -1;
    $$('#article mark.hit').forEach(function (m) {
      m.replaceWith(document.createTextNode(m.textContent));
    });
    $('#article').normalize();
    $('#findcount').textContent = '';
  }

  function doFind(q) {
    clearFind();
    if (!q || q.length < 1) return;
    var needle = q.toLowerCase();
    var walker = document.createTreeWalker($('#article'), NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var p = n.parentElement;
        if (!p || /^(SCRIPT|STYLE)$/.test(p.tagName)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(function (node) {
      var text = node.nodeValue, low = text.toLowerCase(), at = low.indexOf(needle);
      if (at < 0) return;
      var frag = document.createDocumentFragment(), pos = 0;
      while (at >= 0) {
        if (at > pos) frag.appendChild(document.createTextNode(text.slice(pos, at)));
        var mk = document.createElement('mark');
        mk.className = 'hit';
        mk.textContent = text.slice(at, at + needle.length);
        frag.appendChild(mk);
        findHits.push(mk);
        pos = at + needle.length;
        at = low.indexOf(needle, pos);
      }
      if (pos < text.length) frag.appendChild(document.createTextNode(text.slice(pos)));
      node.parentNode.replaceChild(frag, node);
    });
    $('#findcount').textContent = findHits.length ? '0 / ' + findHits.length : tr('find.none');
    if (findHits.length) gotoFind(0);
  }

  function gotoFind(i) {
    if (!findHits.length) return;
    findIdx = (i + findHits.length) % findHits.length;
    findHits.forEach(function (m, j) { m.classList.toggle('cur', j === findIdx); });
    var el = findHits[findIdx];
    el.scrollIntoView({ block: 'center' });
    $('#findcount').textContent = (findIdx + 1) + ' / ' + findHits.length;
  }

  /* =============== 导出 =============== */
  function download(name, text, mime) {
    var a = document.createElement('a');
    var blob = new Blob(['\uFEFF' + text], { type: (mime || 'text/plain') + ';charset=utf-8' });
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }

  function exportHtml() {
    var d = cur();
    if (!d) return toast(tr('toast.noDoc'));
    var css = buildExportCss();
    var body = $('#article').innerHTML;
    var html = '<!DOCTYPE html>\n<html lang="' + (window.I18N.get() === 'zh' ? 'zh-CN' : 'en') + '">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>' +
      MD.escapeHtml(d.name.replace(/\.[^.]+$/, '')) + '</title>\n<style>\n' + css + '\n</style>\n</head>\n' +
      '<body>\n<article class="markdown">' + body + '</article>\n</body>\n</html>';
    download(d.name.replace(/\.[^.]+$/i, '') + '.html', html, 'text/html');
    toast(tr('toast.htmlExport'));
  }

  function buildExportCss() {
    var keep = [];
    keep.push('*{box-sizing:border-box}');
    keep.push(':root{--bg:#fff;--fg:#1f2328;--soft:#f7f8fa;--line:#e6e8eb;--line2:#d0d7de;--accent:#2f6fed;--code:#f6f8fa;--mark:#fff3a3;--mono:ui-monospace,Consolas,"Courier New",monospace}');
    keep.push('body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.75 system-ui,"Segoe UI","Microsoft YaHei",sans-serif}');
    keep.push('article.markdown{max-width:860px;margin:0 auto;padding:44px 26px 90px;overflow-wrap:break-word}');
    keep.push('.markdown h1,.markdown h2,.markdown h3,.markdown h4{margin:1.8em 0 .6em;line-height:1.35}');
    keep.push('.markdown h1{font-size:1.85em;border-bottom:1px solid var(--line);padding-bottom:.3em}.markdown h2{font-size:1.4em;border-bottom:1px solid var(--line);padding-bottom:.25em}');
    keep.push('.markdown h3{font-size:1.18em}.markdown h4{font-size:1.04em}.markdown h5,.markdown h6{font-size:.96em;color:#57606a}');
    keep.push('.markdown p{margin:0 0 1.05em}.markdown li{margin:.2em 0}');
    keep.push('.markdown a{color:var(--accent);text-decoration:none}.markdown a:hover{text-decoration:underline}');
    keep.push('.markdown blockquote{margin:0 0 1.05em;padding:.1em 1.1em;border-left:3px solid var(--line2);color:#57606a}');
    keep.push('.markdown hr{border:0;border-top:1px solid var(--line2);margin:2em 0}');
    keep.push('.markdown code.inline{font:.88em/1.5 var(--mono);background:var(--code);border:1px solid var(--line);border-radius:5px;padding:.16em .4em}');
    keep.push('.markdown .cb{margin:0 0 1.2em;border:1px solid var(--line);border-radius:10px;background:var(--code);overflow:hidden}');
    keep.push('.markdown .cb-hd{display:flex;gap:10px;padding:4px 12px;border-bottom:1px solid var(--line);font:11px var(--mono);color:#6e7781;text-transform:uppercase}');
    keep.push('.markdown .cb-lines{margin-left:auto}');
    keep.push('.markdown .cb-body{display:flex;overflow-x:auto}.markdown pre{margin:0}');
    keep.push('.markdown .cb-gut{padding:12px 8px 12px 12px;text-align:right;color:#6e7781;font:13px/1.6 var(--mono);border-right:1px solid var(--line);user-select:none}');
    keep.push('.markdown .cb-code{flex:1;padding:12px 14px;font:13px/1.6 var(--mono);color:#24292f}');
    keep.push('.markdown .cb-copy{display:none}');
    keep.push('.markdown table{border-collapse:collapse;width:100%;font-size:.95em}.markdown .tw{overflow-x:auto;margin:0 0 1.2em}');
    keep.push('.markdown th,.markdown td{border:1px solid var(--line2);padding:.45em .7em;text-align:left;vertical-align:top}');
    keep.push('.markdown th{background:var(--soft)}.markdown tbody tr:nth-child(even) td{background:#fbfbfc}');
    keep.push('.markdown img{max-width:100%;height:auto;border-radius:8px}');
    keep.push('.markdown ul,.markdown ol{padding-left:1.6em;margin:0 0 1.05em}');
    keep.push('.markdown li.task{list-style:none;margin-left:-1.35em}.markdown .cbx{display:inline-flex;width:15px;height:15px;margin-right:.5em;vertical-align:-2px;border:1.5px solid var(--line2);border-radius:4px;background:#fff}');
    keep.push('.markdown .cbx.on{background:var(--accent);border-color:var(--accent)}.markdown .cbx svg{width:100%;height:100%}.markdown .cbx path{fill:none;stroke:#fff;stroke-width:2.2;stroke-linecap:round}');
    keep.push('.markdown mark{background:var(--mark);border-radius:3px;padding:0 .15em}.markdown del{color:#6e7781}');
    keep.push('.markdown .footnotes{margin-top:2.4em;border-top:1px solid var(--line);padding-top:1em;font-size:.9em;color:#57606a}.markdown .footnotes hr{display:none}');
    keep.push('.markdown .fnref{font-size:.78em}.markdown kbd{font:.82em var(--mono);background:var(--soft);border:1px solid var(--line2);border-bottom-width:2px;border-radius:5px;padding:.1em .4em}');
    keep.push('.markdown .hlink{display:none}.markdown .parse-error pre{background:var(--code);padding:12px;border-radius:8px;overflow:auto}');
    keep.push('.hl-c{color:#6e7781;font-style:italic}.hl-s{color:#0a7d33}.hl-n{color:#0550ae}.hl-k{color:#cf222e;font-weight:600}.hl-f{color:#6639ba}.hl-a{color:#953800}.hl-m{color:#8250df}.hl-v{color:#0550ae}.hl-h{color:#24292f}.hl-t{color:#116329}.hl-b{color:#8250df}.hl-add{color:#1a7f37}.hl-del{color:#cf222e}');
    keep.push('@media(prefers-color-scheme:dark){body{background:#0f1116;color:#dfe3e8}:root{--soft:#151922;--line:#232935;--line2:#303846;--accent:#58a6ff;--code:#161b22;--mark:#57490a}.markdown pre,.markdown code{color:#dfe3e8}.hl-c{color:#6e7781}.hl-s{color:#7ee787}.hl-n{color:#79c0ff}.hl-k{color:#ff7b72}.hl-f{color:#d2a8ff}.hl-a{color:#ffa657}.hl-m{color:#d2a8ff}.hl-v{color:#79c0ff}.hl-t{color:#7ee787}.hl-b{color:#a5d6ff}.hl-add{color:#56d364}.hl-del{color:#f85149}.markdown .cbx{background:#0f1116;border-color:#303846}}');
    return keep.join('\n');
  }

  async function copyRich() {
    var d = cur();
    if (!d) return toast(tr('toast.noDoc'));
    try {
      var node = $('#article').cloneNode(true);
      $$('.cb-copy', node).forEach(function (b) { b.remove(); });
      $$('.hlink', node).forEach(function (b) { b.remove(); });
      var html = '<div xmlns="http://www.w3.org/1999/xhtml">' + node.innerHTML + '</div>';
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([d.text], { type: 'text/plain' })
      })]);
      toast(tr('toast.copied'));
    } catch (e) {
      try { await navigator.clipboard.writeText(d.text); toast(tr('toast.plainCopy')); }
      catch (e2) { toast(tr('toast.copyFail')); }
    }
  }

  async function saveDoc() {
    var d = cur();
    if (!d) return toast(tr('toast.noDoc'));
    if (d.handle && d.handle.createWritable) {
      try {
        var w = await d.handle.createWritable();
        await w.write(d.text);
        await w.close();
        d.dirty = false; paintTabs(); setStatus();
        return toast(tr('toast.saved', { name: d.name }));
      } catch (e) { toast(tr('toast.saveFail', { msg: e.message })); }
    }
    download(d.name, d.text, 'text/markdown');
    toast(tr('toast.downloaded'));
  }

  function saveMd() {
    var d = cur();
    if (!d) return toast(tr('toast.noDoc'));
    download(/\.(md|markdown|mdown|mkd|mdx)$/i.test(d.name) ? d.name : d.name + '.md', d.text, 'text/markdown');
  }

  /* =============== Mermaid（可选，需联网） =============== */
  var mermaidLoaded = false, mermaidLoading = false;
  function runMermaid(root) {
    var nodes = $$('.mermaid-src', root);
    if (!nodes.length) return;
    if (!mermaidLoaded && !mermaidLoading) {
      mermaidLoading = true;
      toast(tr('toast.mermaidOn'));
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js';
      s.onload = function () { mermaidLoaded = true; window.mermaid.initialize({ startOnLoad: false, securityLevel: 'strict' }); nodes.forEach(drawMermaid); };
      s.onerror = function () { mermaidLoading = false; toast(tr('toast.mermaidFail')); };
      document.head.appendChild(s);
      return;
    }
    if (mermaidLoaded) nodes.forEach(drawMermaid);
  }
  function drawMermaid(el) {
    var code = el.getAttribute('data-code');
    if (!code || !window.mermaid) return;
    try {
      var id = 'mmd' + Math.random().toString(36).slice(2, 9);
      window.mermaid.render(id, code).then(function (r) {
        var box = document.createElement('div');
        box.className = 'cb';
        box.innerHTML = '<div class="cb-hd"><span class="cb-label">mermaid</span></div><div style="padding:14px;overflow:auto">' + r.svg + '</div>';
        el.replaceWith(box);
      }, function () { });
    } catch (e) { }
  }

  /* =============== 文件选择 =============== */
  function pickFiles() {
    if (window.showOpenFilePicker) {
      window.showOpenFilePicker({ multiple: true })
        .then(function (handles) {
          Promise.all(handles.map(function (h) {
            return h.getFile().then(function (f) { readFile(f, f.name, h); });
          }));
        })
        .catch(function () { });
      return;
    }
    $('#file-input').click();
  }

  function pickDir() {
    if (window.showDirectoryPicker) {
      window.showDirectoryPicker().then(function (dh) { walk(dh, '').then(function () { toast(tr('toast.folderSimple')); paintTree(); }); }).catch(function () { });
      return;
    }
    $('#dir-input').click();
  }

  function walk(dir, prefix) {
    return new Promise(function (res) {
      var it = dir.values();
      var chain = function () {
        it.next().then(function (r) {
          if (r.done) return res();
          var h = r.value;
          if (h.kind === 'file') {
            h.getFile().then(function (f) {
              var rel = (prefix ? prefix + '/' : '') + f.name;
              assetMap[rel.toLowerCase()] = { file: f, name: f.name, path: rel };
              registerFolderName(rel);
              res();
            });
          } else {
            walk(h, (prefix ? prefix + '/' : '') + h.name).then(chain);
          }
        });
      };
      chain();
    });
  }

  /** 打开文档内引用的本地文档：优先用已载入的文件夹映射，其次在本机服务下 fetch */
  function openLocalDoc(href) {
    var d = cur();
    var target = href.split('#')[0];
    var hash = href.slice(target.length);
    if (!target) return;
    if (/^[a-z][a-z0-9+.\-]*:/i.test(target)) return;            // 外部协议交给浏览器
    var key = joinPath(d ? (d.path || d.name) : '', target);
    if (assetMap[key]) {
      readFile(assetMap[key].file, assetMap[key].path, null);
      toast(tr('toast.opened', { name: assetMap[key].name }));
      return;
    }
    if (/^https?:$/.test(location.protocol)) {
      var base = d && d.path ? new URL(d.path, location.href).href : location.href;
      var url = new URL(target, base);
      if (url.origin !== location.origin) { toast(tr('toast.crossSite')); return; }
      fetch(url.href).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      }).then(function (t) {
        var name = decodeURIComponent(url.pathname.split('/').pop());
        var had = docByPath(url.pathname);
        if (had) open(had.id);
        else addDoc({ name: name, path: url.pathname, text: t, isMd: DOC_RE.test(name) || !/\.(html?)$/i.test(name) });
        if (hash) setTimeout(function () { scrollToHash(hash); }, 100);
      }).catch(function (e) { toast(tr('toast.openFail', { name: name2(url), msg: e.message })); });
      return;
    }
    toast(tr('toast.needFolder'));
  }

  function name2(url) { return decodeURIComponent(url.pathname.split('/').pop()); }

  /* =============== 绑定 =============== */
  function bindUI() {
    $('#file-input').addEventListener('change', function (e) { addList(e.target.files); e.target.value = ''; });
    $('#dir-input').addEventListener('change', function (e) { addList(e.target.files); e.target.value = ''; paintTree(); });
    $('#btn-open-file').onclick = pickFiles;
    $('#btn-open-dir').onclick = pickDir;
    $('#btn-side').onclick = function () { prefs.side = !prefs.side; $('#app').classList.toggle('no-side', !prefs.side); save(PREF_KEY, prefs); };
    $('#btn-theme').onclick = cycleTheme;
    $('#btn-menu').onclick = function (e) { e.stopPropagation(); $('#menu').classList.toggle('hidden'); };
    $('#menu').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      $('#menu').classList.add('hidden');
      act(b.dataset.act);
    });
    document.addEventListener('click', function () { $('#menu').classList.add('hidden'); });

    $$('.stab-btn').forEach(function (b) {
      b.onclick = function () {
        $$('.stab-btn').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        $('#panel-files').classList.toggle('hidden', b.dataset.stab !== 'files');
        $('#panel-toc').classList.toggle('hidden', b.dataset.stab !== 'toc');
      };
    });
    $$('#viewseg button').forEach(function (b) { b.onclick = function () { setView(b.dataset.view); }; });

    /* 源码编辑 */
    $('#source').addEventListener('input', function () {
      var d = cur(); if (!d) return;
      d.text = $('#source').value; d.dirty = true;
      render(); paintTabs(); setStatus();
    });

    /* 渲染区交互 */
    var art = $('#article');
    art.addEventListener('click', function (e) {
      var cb = e.target.closest('.cbx');
      if (cb) {
        e.preventDefault();
        toggleTask($$('#article .cbx').indexOf(cb));
        return;
      }
      var cp = e.target.closest('.cb-copy');
      if (cp) {
        var txt = cp.getAttribute('data-code') || '';
        copyText(txt).then(function () { cp.textContent = tr('code.copied'); cp.classList.add('done'); setTimeout(function () { cp.textContent = tr('code.copy'); cp.classList.remove('done'); }, 1400); });
        e.preventDefault(); return;
      }
      var img = e.target.closest('img');
      if (img && img.naturalWidth) { $('#lightbox-img').src = img.src; $('#lightbox').classList.remove('hidden'); return; }
      var a = e.target.closest('a');
      if (a) {
        var href = a.getAttribute('href') || '';
        if (href.charAt(0) !== '#' && (a.dataset.mdlink || /\.(md|markdown|mdown|mkd|txt|json|ya?ml|csv|log|htm|html)$/i.test(href.split('#')[0]))) {
          e.preventDefault();
          openLocalDoc(href);
          return;
        }
        if (href.charAt(0) === '#') {
          var el = document.getElementById(href.slice(1));
          if (el) { e.preventDefault(); el.scrollIntoView({ block: 'start' }); history.replaceState(null, '', href); }
        }
      }
    });

    $('#lightbox').onclick = function () { $('#lightbox').classList.add('hidden'); $('#lightbox-img').src = ''; };

    /* 滚动 */
    $('#pane-render').addEventListener('scroll', function () {
      var el = $('#pane-render');
      var max = el.scrollHeight - el.clientHeight;
      $('#st-pos').textContent = (max > 4 ? Math.min(100, Math.round(el.scrollTop / max * 100)) : 100) + '%';
      var d = cur(); if (d) d.y = el.scrollTop;
      if (spyTimer) return;
      spyTimer = setTimeout(function () { spyTimer = 0; markSpy(); }, 90);
    }, { passive: true });
    $('#pane-source').addEventListener('scroll', function () {
      var el = $('#pane-source');
      $('#st-pos').textContent = (el.scrollHeight - el.clientHeight > 4 ? Math.min(100, Math.round(el.scrollTop / (el.scrollHeight - el.clientHeight) * 100)) : 100) + '%';
    }, { passive: true });

    /* 查找 */
    $('#find').addEventListener('input', function () { doFind($('#find').value.trim()); });
    $('#find').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); gotoFind(findIdx + (e.shiftKey ? -1 : 1)); }
      if (e.key === 'Escape') { closeFind(); }
    });
    $('#find-next').onclick = function () { gotoFind(findIdx + 1); };
    $('#find-prev').onclick = function () { gotoFind(findIdx - 1); };
    $('#find-close').onclick = closeFind;

    /* 拖放 */
    var dz = $('#dropzone'), depth = 0;
    window.addEventListener('dragenter', function (e) { e.preventDefault(); depth++; dz.classList.remove('hidden'); });
    window.addEventListener('dragover', function (e) { e.preventDefault(); });
    window.addEventListener('dragleave', function (e) { e.preventDefault(); if (--depth <= 0) { depth = 0; dz.classList.add('hidden'); } });
    window.addEventListener('drop', function (e) {
      e.preventDefault(); depth = 0; dz.classList.add('hidden');
      if (e.dataTransfer.files && e.dataTransfer.files.length) { addList(e.dataTransfer.files); paintTree(); return; }
      var t = e.dataTransfer.getData('text/plain');
      if (t) { addDoc({ name: tr('doc.dropped'), text: t }); }
    });

    /* 粘贴 */
    document.addEventListener('paste', function (e) {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target.tagName || ''))) return;
      var files = e.clipboardData && e.clipboardData.files;
      if (files && files.length) { addList(files); paintTree(); e.preventDefault(); return; }
      var txt = e.clipboardData && e.clipboardData.getData('text/plain');
      if (txt && txt.length > 40 && !cur()) { addDoc({ name: tr('doc.pasted'), text: txt }); e.preventDefault(); }
    });

    /* 设置面板 */
    var map = [
      ['s-fontsize', 'fontsize', 'number', 'o-fontsize', 'px'],
      ['s-lineheight', 'lineheight', 'number', 'o-lineheight', '%'],
      ['s-width', 'width', 'string'],
      ['s-theme', 'theme', 'string'],
      ['s-cjk', 'cjk', 'string'],
      ['s-code', 'code', 'string'],
      ['s-breaks', 'breaks', 'bool'],
      ['s-html', 'html', 'bool'],
      ['s-mermaid', 'mermaid', 'bool']
    ];
    map.forEach(function (m) {
      var el = document.getElementById(m[0]);
      el.value = prefs[m[1]];
      el.checked = !!prefs[m[1]];
      if (m[3]) document.getElementById(m[3]).value = prefs[m[1]] + (m[4] === '%' ? '%' : (prefs[m[1]] + 'px'));
      el.addEventListener('input', function () {
        prefs[m[1]] = m[2] === 'number' ? +el.value : m[2] === 'bool' ? el.checked : el.value;
        if (m[3]) document.getElementById(m[3]).value = m[1] === 'lineheight' ? prefs[m[1]] + '%' : prefs[m[1]] + 'px';
        save(PREF_KEY, prefs); applyPrefs();
        if (m[1] === 'html' || m[1] === 'breaks' || m[1] === 'mermaid' || m[1] === 'code') render();
      });
    });
    $('#s-reset').onclick = function () { prefs = clone(DEFAULTS); save(PREF_KEY, prefs); applyPrefs(); syncInputs(); toast(tr('toast.reset')); };
    $('#s-selftest').onclick = function () {
      var box = $('#selftest');
      box.textContent = MD.selftest();
      box.classList.remove('hidden');
    };
    $('#set-close').onclick = function () { $('#settings').classList.add('hidden'); };
    $('#about-close').onclick = function () { $('#about').classList.add('hidden'); };
    $('#sc-close').onclick = function () { $('#shortcut').classList.add('hidden'); };
    $$('.modal').forEach(function (m) { m.addEventListener('click', function (e) { if (e.target === m) m.classList.add('hidden'); }); });

    paintShortcuts();

    /* 语言切换 */
    $('#btn-lang').textContent = window.I18N.get() === 'zh' ? 'EN' : '中文';
    $('#btn-lang').onclick = function () { window.I18N.set(window.I18N.get() === 'zh' ? 'en' : 'zh'); };
    $('#s-lang').value = window.I18N.get();
    $('#s-lang').onchange = function () { window.I18N.set(this.value); syncInputs(); };

    /* 侧栏宽度拖动 */
    var grip = $('#vsplit'), dragging = false;
    grip.addEventListener('mousedown', function (e) { dragging = true; grip.classList.add('drag'); e.preventDefault(); });
    window.addEventListener('mousemove', function (e) {
      if (!dragging) return;
      prefs.sideW = Math.max(190, Math.min(520, e.clientX));
      document.documentElement.style.setProperty('--side-w', prefs.sideW + 'px');
    });
    window.addEventListener('mouseup', function () { if (dragging) { dragging = false; grip.classList.remove('drag'); save(PREF_KEY, prefs); } });

    /* 快捷键 */
    document.addEventListener('keydown', onKey);
    window.addEventListener('beforeunload', function () { saveSession(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) saveSession(); });

    paintTabs(); paintTree(); paintRecent(); syncInputs();
  }

  var spyTimer = 0;

  function syncInputs() {
    $('#s-fontsize').value = prefs.fontsize;
    $('#o-fontsize').value = prefs.fontsize + 'px';
    $('#s-lineheight').value = prefs.lineheight;
    $('#o-lineheight').value = prefs.lineheight + '%';
    $('#s-width').value = prefs.width;
    $('#s-theme').value = prefs.theme;
    $('#s-cjk').value = prefs.cjk;
    $('#s-code').value = prefs.code;
    $('#s-lang').value = window.I18N.get();
    $('#s-breaks').checked = !!prefs.breaks;
    $('#s-html').checked = !!prefs.html;
    $('#s-mermaid').checked = !!prefs.mermaid;
  }

  function cycleTheme() {
    prefs.theme = prefs.theme === 'auto' ? 'light' : prefs.theme === 'light' ? 'dark' : 'auto';
    save(PREF_KEY, prefs); applyPrefs(); syncInputs();
    toast(tr('toast.theme', { name: tr('set.theme.' + prefs.theme) }));
  }

  function act(name) {
    switch (name) {
      case 'open-file': pickFiles(); break;
      case 'open-dir': pickDir(); break;
      case 'save': saveDoc(); break;
      case 'export-html': exportHtml(); break;
      case 'export-md': saveMd(); break;
      case 'copy-html': copyRich(); break;
      case 'print': window.print(); break;
      case 'find': openFind(); break;
      case 'settings': $('#settings').classList.remove('hidden'); syncInputs(); break;
      case 'about': $('#about').classList.remove('hidden'); break;
      case 'toc': $$('.stab-btn')[1].click(); $('#app').classList.remove('no-side'); break;
      default: break;
    }
  }

  function openFind() {
    $('#findwrap').classList.remove('hidden');
    var sel = String(window.getSelection());
    if (sel && sel.length > 1 && sel.length < 120) $('#find').value = sel;
    $('#find').focus(); $('#find').select();
  }
  function closeFind() {
    $('#findwrap').classList.add('hidden');
    clearFind();
    $('#find').value = '';
  }

  function onKey(e) {
    var inField = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName || '');
    var k = e.key;
    if (k === '?' && !inField) { e.preventDefault(); $('#shortcut').classList.remove('hidden'); return; }
    if (k === 'Escape') {
      $$('.modal').forEach(function (m) { m.classList.add('hidden'); });
      $('#menu').classList.add('hidden');
      $('#lightbox').classList.add('hidden');
      if (!$('#findwrap').classList.contains('hidden')) closeFind();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      var low = k.toLowerCase();
      if (low === 'o') { e.preventDefault(); e.shiftKey ? pickDir() : pickFiles(); return; }
      if (low === 's') { e.preventDefault(); saveDoc(); return; }
      if (low === 'f') { e.preventDefault(); openFind(); return; }
      if (low === 'n' && !inField) { e.preventDefault(); addDoc({ name: tr('doc.untitled'), text: '' }); $('#source').focus(); return; }
      if (low === 'b') { e.preventDefault(); $('#btn-side').click(); return; }
      if (low === 'k') { e.preventDefault(); $$('.stab-btn')[prefs.side && $('.stab-btn.is-on').dataset.stab === 'files' ? 1 : 0].click(); $('#app').classList.remove('no-side'); return; }
      if (low === 'e' && !inField) { e.preventDefault(); setView(prefs.view === 'render' ? 'source' : prefs.view === 'source' ? 'split' : 'render'); return; }
      if (low === 'p') { return; }
      if (low === ',') { e.preventDefault(); act('settings'); return; }
      if (low === 'w' && !inField) { e.preventDefault(); closeDoc(activeId); return; }
      if (e.shiftKey && low === 'd') { e.preventDefault(); cycleTheme(); return; }
    }
    if (e.altKey && (k === 'ArrowLeft' || k === 'ArrowRight')) {
      e.preventDefault();
      var i = docs.findIndex(function (d) { return d.id === activeId; });
      var j = Math.max(0, Math.min(docs.length - 1, i + (k === 'ArrowRight' ? 1 : -1)));
      if (docs[j]) open(docs[j].id);
      return;
    }
    if (inField) return;
    if (k === '1') return setView('render');
    if (k === '2') return setView('split');
    if (k === '3') return setView('source');
    if (k === 'g') { gPending = true; setTimeout(function () { gPending = false; }, 700); return; }
    if (gPending) {
      gPending = false;
      if (k === 'g') { $('#pane-render').scrollTop = 0; return; }
      if (k === 't') { $$('.stab-btn')[1].click(); return; }
    }
  }
  var gPending = false;

  /* =============== 工具 =============== */
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t);
    return new Promise(function (res, rej) {
      var ta = document.createElement('textarea');
      ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); res(); } catch (e) { rej(e); }
      ta.remove();
    });
  }

  var toastTimer = 0;
  function toast(msg) {
    var el = $('#toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.style.cssText = 'position:fixed;left:50%;bottom:44px;transform:translateX(-50%);z-index:120;' +
        'max-width:70vw;padding:8px 14px;border-radius:8px;font-size:12.5px;' +
        'background:var(--fg);color:var(--bg);box-shadow:var(--shadow);opacity:.94';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.add('hidden'); }, 2600);
  }

  function paintShortcuts() {
    $('#sc-table').innerHTML = SHORTCUTS.map(function (s) {
      return '<tr><td><kbd>' + MD.escapeHtml(s[0]) + '</kbd></td><td>' +
        MD.escapeHtml(tr('sc.' + s[1])) + '</td></tr>';
    }).join('');
  }

  function applyLanguage() {
    var d = cur();
    var y = $('#pane-render').scrollTop;
    window.I18N.applyStatic(document);
    $('#btn-lang').textContent = window.I18N.get() === 'zh' ? 'EN' : '中文';
    $('#s-lang').value = window.I18N.get();
    paintShortcuts();
    if (d) { render(); $('#pane-render').scrollTop = y; }
    else welcome();
    paintTabs(); paintTree(); paintRecent();
    if (d) buildToc(d);
    if (!$('#selftest').classList.contains('hidden')) $('#selftest').textContent = MD.selftest();
    setStatus();
  }

  window.addEventListener(window.I18N.event, function () {
    applyLanguage();
    toast(tr('toast.lang', { name: tr('set.lang.' + window.I18N.get()) }));
  });

  window.HUSHMD = { docs: docs, prefs: prefs, render: render, open: open };
})();
