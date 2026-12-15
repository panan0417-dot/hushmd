/*!
 * hushmd · markdown.js
 * 零依赖的 Markdown -> HTML 解析器（GFM 常用子集）+ 语法高亮 + 输出消毒。
 * 全程在本地浏览器内运行，不产生任何网络请求。
 *
 * 对外接口：
 *   MDV.render(src, opts) -> { html, toc, notes }
 *   opts: { html:false, breaks:false, mermaid:false, base:'', headingIds:true }
 */
(function (global) {
  'use strict';

  var VERSION = '1.0.0';

  var FALLBACK = {
    'md.htmlRemoved': '文档中的 HTML 标签 <{tag}> 已被移除',
    'md.badImage': '已拦截不安全的图片地址',
    'md.badLink': '已拦截不安全链接：{url}',
    'md.mermaidNote': 'Mermaid 图表按图表模式渲染（需在设置中开启，且会加载外部 CDN）',
    'md.back': '回到正文',
    'md.headingLink': '段落链接',
    'md.parseError': '解析出错，已按纯文本显示',
    'md.parseException': '解析异常：{msg}',
    'code.copy': '复制',
    'code.line': '行',
    'code.lines': '行',
    'st.pass': '通过',
    'st.stress': '压力样本耗时'
  };
  var L = function (key, vars) {
    return global.I18N && global.I18N.t ? global.I18N.t(key, vars) : (FALLBACK[key] || key);
  };

  /* =====================================================================
   * 1. 基础工具
   * =================================================================== */

  var HTML_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return HTML_ESC[c]; });
  }

  function normalize(src) {
    return String(src == null ? '' : src)
      .replace(/^\uFEFF/, '')
      .replace(/\r\n?/g, '\n')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .replace(/\t/g, '    ');
  }

  /** 去掉行内标记，得到纯文本（用于大纲、搜索、锚点） */
  function plainText(md) {
    return String(md)
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]*)\]\[[^\]]*\]/g, '$1')
      .replace(/`+([^`]*)`+/g, '$1')
      .replace(/<[^>]*>/g, '')
      .replace(/[*_~=]{1,3}/g, '')
      .replace(/\\([-`\\[\]{}()#!.+_~*<>=|:^@])/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();
  }

  var ID_BAD = /[^\w\u4e00-\u9fff\u3400-\u4db0\uac00-\ud7af\-. ]/g;

  function slugify(text, used) {
    var base = plainText(text).toLowerCase().replace(ID_BAD, '').replace(/\s+/g, '-');
    if (!base) base = 'sec';
    var id = base, n = 2;
    while (used[base + (n > 2 ? '-' + n : '')] !== undefined) n++;
    id = n > 2 ? base + '-' + n : base;
    used[id] = 1;
    return id;
  }

  function leadingSpaces(s) {
    var m = /^[ \t]*/.exec(s);
    return m[0].length;
  }

  function trimEnd(s) {
    return String(s).replace(/[ \t]+$/, '');
  }

  var NAMED = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', copy: '\u00a9', reg: '\u00ae',
    trade: '\u2122', hellip: '\u2026', mdash: '\u2014', ndash: '\u2013', lsquo: '\u2018', rsquo: '\u2019',
    ldquo: '\u201c', rdquo: '\u201d', laquo: '\u00ab', raquo: '\u00bb', middot: '\u00b7', bull: '\u2022',
    deg: '\u00b0', plusmn: '\u00b1', times: '\u00d7', divide: '\u00f7', frac12: '\u00bd', sup2: '\u00b2',
    sup3: '\u00b3', micro: '\u00b5', para: '\u00b6', sect: '\u00a7', dagger: '\u2020', check: '\u2713',
    larr: '\u2190', rarr: '\u2192', harr: '\u2194', uarr: '\u2191', darr: '\u2193', ne: '\u2260',
    le: '\u2264', ge: '\u2265', infin: '\u221e', alpha: '\u03b1', beta: '\u03b2', gamma: '\u03b3',
    delta: '\u03b4', pi: '\u03c0', sigma: '\u03c3', omega: '\u03c9', sum: '\u2211', radic: '\u221a'
  };

  /** 解码 HTML 实体（在转义之前，让 &amp;lt; 之类保持字面量） */
  function decodeEntities(s) {
    return s.replace(/&(#[xX][0-9a-fA-F]{1,4}|#\d{1,5}|[A-Za-z][A-Za-z0-9]{1,31});/g, function (m, e) {
      if (e.charAt(0) === '#') {
        var cp = e.charAt(1) === 'x' || e.charAt(1) === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        if (!(cp > 0 && cp < 0x10000)) return m;
        try { return String.fromCharCode(cp); } catch (err) { return m; }
      }
      var k = NAMED[e] !== undefined ? e : e.toLowerCase();
      return NAMED[k] !== undefined ? NAMED[k] : m;
    });
  }

  /* =====================================================================
   * 2. URL 消毒（拦截 javascript: / vbscript: / 恶意 data: 等）
   * =================================================================== */

  var BAD_PROTO = /^(?:javascript|vbscript|livescript|data|file|blob|about|jar|view-source|chrome|resource|moz-extension|mhtml|ms-its):/i;
  var OK_PROTO = /^(?:https?:|mailto:|tel:|ftp:|geo:|sms:)/i;
  var OK_IMG_DATA = /^data:image\/(?:png|jpeg|jpg|gif|webp|bmp|x-icon|vnd\.microsoft\.icon);base64,[a-z0-9+/=.\s]+$/i;

  function safeUrl(url, isImage) {
    var u = String(url == null ? '' : url).trim();
    if (!u) return '';
    // 去掉用于混淆的控制符与实体编码后再判断协议
    var probe = u.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, ' ')
      .replace(/[\u0000-\u0020\u007f]/g, '')
      .toLowerCase();
    if (isImage && OK_IMG_DATA.test(u.replace(/\s/g, ''))) return u.replace(/\s+/g, '');
    if (BAD_PROTO.test(u) || BAD_PROTO.test(probe)) return '';
    if (/^[a-z][a-z0-9+.\-]*:/i.test(u) && !OK_PROTO.test(u) && !OK_PROTO.test(probe)) return '';
    return u;
  }

  /* =====================================================================
   * 3. 语法高亮
   * =================================================================== */

  var KW = {
    c: 'auto break case char const continue default do double else enum extern float for goto if inline int long register return short signed sizeof static struct switch typedef union unsigned void volatile while bool true false NULL',
    cpp: 'alignas alignof and auto bool break case catch char class const constexpr continue decltype default delete do double else enum explicit extern false float for friend goto if inline int long mutable namespace new noexcept nullptr operator or private protected public register reinterpret_cast return short signed sizeof static struct switch template this throw true try typedef typeid typename union unsigned using virtual void volatile while',
    js: 'async await break case catch class const continue debugger default delete do else enum export extends finally for from function get if implements import in instanceof interface let new of return set static super switch this throw try typeof var void while with yield',
    ts: 'as async await break case catch class const constructor continue declare default delete do else enum export extends finally for from function get implements import in infer interface is keyof let namespace new of readonly return set static super switch this throw try type typeof var while yield abstract satisfies',
    py: 'and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case None True False self cls',
    go: 'break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var nil iota',
    rust: 'as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self static struct trait true type unsafe use where while',
    java: 'abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try var void volatile',
    cs: 'abstract as base bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit extern false finally fixed float for foreach goto if implicit in int interface internal is lock long namespace new null object operator out override params private protected public readonly ref return sbyte sealed short sizeof stackalloc static string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using var virtual void volatile while async await record',
    php: 'abstract and array as break callable case catch class clone const continue declare default do echo else elseif empty enddeclare endfor endforeach endif endswitch endwhile enum extends final finally fn for foreach function global goto if implements instanceof interface isset list namespace new or print private protected public readonly require return static switch throw trait try unset use var while xor yield',
    rb: 'alias and begin break case class def defined do else elsif end ensure false for if in module next nil not or redo rescue retry return self super then true undef unless until when while yield require attr_accessor',
    sh: 'if then else elif fi for while until do done case esac function return in local export readonly declare unset shift source alias eval exec exit set trap select time',
    sql: 'select insert update delete from where group by order having limit offset join inner left right full outer cross natural on union all distinct create table alter drop truncate view index into values set case when then else end primary key foreign references not null unique check constraint add begin commit rollback grant revoke with recursive using like ilike in exists between is asc desc',
    ps: 'begin break catch class continue data define do dynamicparam else elseif end enum exit filter finally for foreach from function if in param process return switch throw trap try until using var while',
    yaml: 'true false null yes no on off',
    css: 'important media supports keyframes import charset font-face charset',
    lua: 'and break do else elseif end false for function if in local nil not or repeat return then true until while',
    ini: 'true false on off',
    docker: 'as',
    make: 'ifeq ifneq ifdef ifndef else endif define endef include export override vpath'
  };

  var BI = {
    js: 'console Math JSON Object Array String Number Boolean Date RegExp Promise Map Set Symbol globalThis window document require module process parseInt parseFloat isNaN fetch structuredClone',
    ts: 'console Math JSON Object Array String Number Boolean Promise Map Set Record Partial Pick Omit Readonly ArrayEnum unknown any never string number boolean object symbol bigint',
    py: 'print len range str int float list dict set tuple bytes bool open enumerate zip map filter sorted reversed sum min max abs round type isinstance hasattr getattr setattr super repr id hash iter next dir vars format join split strip replace append extend pop keys values items asyncio os sys json re math',
    go: 'fmt error strings bytes strconv sync atomic chan struct bool string int int8 int16 int32 int64 uint float32 float64 byte rune any len cap make new append copy delete panic recover println',
    rust: 'Vec String Option Result Box Rc Arc HashMap HashSet println print format to_string clone Copy Debug Display i8 i16 i32 i64 u8 u16 u32 u64 usize isize f32 f64 bool char str',
    java: 'System String Integer Long Double Boolean Character List Map Set ArrayList HashMap HashSet Object Exception RuntimeException Override String StringBuilder var int long double boolean char byte float short',
    cs: 'String Int32 Int64 Double Boolean Decimal DateTime TimeSpan List Dictionary HashSet Task Console Object Exception IEnumerable async await record nullable',
    php: 'echo print isset unset empty array count str_replace strlen substr explode implode trim ltrim rtrim sprintf var_dump json_encode json_decode file_get_contents fopen fwrite fclose null true false',
    rb: 'puts print p require require_relative Proc Lambda Struct Kernel Integer Float String Array Hash Symbol Range IO File Dir ENV',
    sh: 'echo cat grep egrep fgrep sed awk cut sort uniq wc head tail ls cp mv rm mkdir rmdir chmod chown tar zip unzip curl wget git docker npm pip sudo apt yum systemctl service journalctl kill ps top df du free',
    sql: 'count sum avg min max coalesce ifnull nullif now current_date current_timestamp cast concat substring trim upper lower length abs round',
    yaml: 'null true false yes no on off',
    css: 'auto none inherit initial unset flex grid block inline absolute relative fixed sticky hidden visible solid dashed dotted bold italic normal center left right top bottom transparent',
    ps: 'echo write-host write-output import-module get-set-content test-path new-item remove-item foreach-object where-object select-object sort-object group-object measure-object',
    ini: 'true false on off yes no',
    lua: 'print pairs ipairs tostring tonumber type table string math io os require pcall error setmetatable getmetatable rawset rawget select',
    make: 'wildcard patsubst subst shell ifeq ifneq',
    docker: 'latest',
    c: 'printf malloc free sizeof NULL FILE stdin stdout stderr memcpy strlen strcpy int char void unsigned',
    cpp: 'std vector string map set pair shared_ptr unique_ptr cout cin endl nullptr'
  };

  var LANG_ALIAS = {
    js: 'js', javascript: 'js', mjs: 'js', cjs: 'js', jsx: 'js', node: 'js', deno: 'js', es: 'js', ecmascript: 'js',
    ts: 'ts', typescript: 'ts', tsx: 'ts',
    json: 'json', json5: 'json', jsonc: 'json', ndjson: 'json',
    py: 'py', python: 'py', python3: 'py', py3: 'py', ipython: 'py',
    rb: 'rb', ruby: 'rb', gemfile: 'rb', rakefile: 'rb',
    sh: 'sh', bash: 'sh', zsh: 'sh', ksh: 'sh', shell: 'sh', console: 'sh', terminal: 'sh', shellsession: 'sh',
    ps1: 'ps', powershell: 'ps', pwsh: 'ps',
    bat: 'bat', batch: 'bat', cmd: 'bat', dos: 'bat',
    yml: 'yaml', yaml: 'yaml',
    ini: 'ini', toml: 'ini', cfg: 'ini', conf: 'ini', properties: 'ini', editorconfig: 'ini', env: 'ini',
    html: 'html', htm: 'html', xml: 'html', xhtml: 'html', svg: 'html', vue: 'html', svelte: 'html', wxml: 'html',
    css: 'css', scss: 'css', less: 'css', sass: 'css', styl: 'css',
    c: 'c', h: 'c',
    cpp: 'cpp', 'c++': 'cpp', cc: 'cpp', cxx: 'cpp', hpp: 'cpp', hh: 'cpp', hxx: 'cpp',
    cs: 'cs', csharp: 'cs', 'c#': 'cs',
    java: 'java', kt: 'java', kotlin: 'java', scala: 'java', groovy: 'java', gradle: 'java',
    go: 'go', golang: 'go',
    php: 'php', php3: 'php', php4: 'php', php5: 'php',
    rs: 'rust', rust: 'rust',
    sql: 'sql', mysql: 'sql', pgsql: 'sql', postgres: 'sql', postgresql: 'sql', sqlite: 'sql', plsql: 'sql',
    md: 'md', markdown: 'md', mdx: 'md', mkd: 'md',
    diff: 'diff', patch: 'diff',
    lua: 'lua',
    dockerfile: 'dockerfile', docker: 'dockerfile',
    makefile: 'make', make: 'make', mk: 'make', cmake: 'make',
    text: 'plain', txt: 'plain', plain: 'plain', '': 'plain', none: 'plain'
  };

  var LANG_LABEL = {
    js: 'JavaScript', ts: 'TypeScript', json: 'JSON', py: 'Python', sh: 'Shell', bat: 'Batch', ps: 'PowerShell',
    yaml: 'YAML', ini: 'INI/TOML', html: 'HTML/XML', css: 'CSS', c: 'C', cpp: 'C++', cs: 'C#', java: 'Java/C#',
    go: 'Go', php: 'PHP', rb: 'Ruby', rust: 'Rust', sql: 'SQL', md: 'Markdown', diff: 'Diff', lua: 'Lua',
    dockerfile: 'Docker', make: 'Make', plain: '', ts2: ''
  };

  function normalizeLang(info) {
    var w = String(info == null ? '' : info).trim().toLowerCase().split(/[^a-z0-9+#.\-]/)[0] || '';
    w = w.replace(/^(language|lang)-?/, '');
    if (LANG_ALIAS[w]) return LANG_ALIAS[w];
    if (KW[w]) return w;
    return w ? 'plain' : 'plain';
  }

  var TEMPLATE_RE = /`(?:\\[\s\S]|[^\\`])*`/g;

  function rulesFor(lang) {
    var r = [];
    function R(re, cls) { r.push({ re: re, cls: cls }); }
    function K(name) {
      var kws = (KW[name] || '').split(/\s+/).filter(Boolean);
      if (!kws.length) return;
      R(new RegExp('\\b(?:' + kws.map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')\\b', 'g'), 'k');
    }
    function B(name) {
      var bis = (BI[name] || '').split(/\s+/).filter(Boolean);
      if (!bis.length) return;
      R(new RegExp('\\b(?:' + bis.map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')\\b', 'g'), 'b');
    }

    switch (lang) {
      case 'json':
        R(/"(?:\\.|[^"\\])*"(?=\s*:)/g, 'a');
        R(/"(?:\\.|[^"\\])*"/g, 's');
        R(/\b(?:true|false|null)\b/g, 'k');
        R(/-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/g, 'n');
        R(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, 'c');
        return r;
      case 'py':
        R(/#[^\n]*/g, 'c');
        R(/(?:[rRbBuUfF]{0,2})(?:"""[\s\S]*?"""|'''[\s\S]*?''')/g, 's');
        R(/(?:[rRbBuUfF]{0,2})(?:"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')/g, 's');
        R(/@[A-Za-z_][\w.]*/g, 'm');
        R(/\b(?:0[xXbBoO][0-9a-fA-F_]+|\d[\d_]*(?:\.\d*)?(?:[eE][+-]?\d+)?j?)\b/g, 'n');
        K('py'); B('py');
        R(/\b[A-Za-z_]\w*(?=\s*\()/g, 'f');
        return r;
      case 'html':
        R(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>/g, 'c');
        R(/<!DOCTYPE[^>]*>/i, 'm');
        R(/<\/?[A-Za-z][\w:.-]*/g, 't');
        R(/\/?>/g, 't');
        R(/[A-Za-z_:][-\w:.]*(?==)/g, 'a');
        R(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, 's');
        R(/&[\w#]{1,10};/g, 'm');
        return r;
      case 'css':
        R(/\/\*[\s\S]*?\*\//g, 'c');
        R(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, 's');
        R(/@[-\w]+/g, 'k');
        R(/#[0-9a-fA-F]{3,8}\b/g, 'n');
        R(/-?\b\d*\.?\d+(?:px|em|rem|vh|vw|vmin|vmax|%|s|ms|deg|fr|pt|ch|ex)?\b/g, 'n');
        R(/[-\w]+(?=\s*:)/g, 'a');
        R(/::?[-\w]+/g, 'b');
        R(/[.#][-#\w]+/g, 'f');
        return r;
      case 'sh':
        R(/(^|\s)#[^\n]*/g, 'c');
        R(/"(?:\\.|[^"\\])*"|'[^']*'/g, 's');
        R(/\$\{[^}]*\}|\$\(/g, 'v');
        R(/\$[-\w]+|\$[?@*#!$0-9]/g, 'v');
        R(/\b0x[0-9a-fA-F]+\b|\b\d+\b/g, 'n');
        K('sh'); B('sh');
        R(/(?:^|[\s;|&])(?:-{1,2}[A-Za-z][\w-]*)/g, 'a');
        R(/\b[A-Za-z_][\w.-]*(?=\s*\()/g, 'f');
        return r;
      case 'ps':
        R(/#[^\n]*/g, 'c');
        R(/"(?:`.[^"])*"|'(?:''|[^'])*'/g, 's');
        R(/\$[\w:]+|\$\{[^}]*\}/g, 'v');
        R(/\b[A-Z][a-zA-Z]+-[A-Z][a-zA-Z]+\b/g, 'f');
        K('ps');
        R(/(?<![\w-])-[\w]+/g, 'a');
        return r;
      case 'bat':
        R(/(^|\n)\s*(?::{2,}|rem\b)[^\n]*/gi, 'c');
        R(/"[^"\n]*"/g, 's');
        R(/%[~\w%:]+%|%%?[~\w]+/g, 'v');
        K('sh');
        R(/\b(?:echo|set|if|else|for|goto|call|exit|cd|dir|copy|move|del|mkdir|type|start|pause|cls|shift|findstr|reg|net|sc|schtasks)\b/gi, 'f');
        return r;
      case 'ini':
        R(/(^|\n)\s*[#;][^\n]*/g, 'c');
        R(/"(?:[^"\\]|\\.)*"|'[^']*'/g, 's');
        R(/(^|\n)\s*\[[^\]\n]*\]/g, 'h');
        R(/(^|\n)[\w.\- ]+(?=\s*[:=])/g, 'a');
        R(/\b\d+(?:\.\d+)?\b/g, 'n');
        K('ini');
        return r;
      case 'yaml':
        R(/(^|\n)\s*#[^\n]*/g, 'c');
        R(/---|\.\.\./g, 'm');
        R(/"(?:[^"\\]|\\.)*"|'(?:''|[^'])*'/g, 's');
        R(/(^|\n)\s*(?:[-*+]\s+)?[\w.\- ]+(?=\s*:)/g, 'a');
        R(/[&*]\w+|!![\w-]+/g, 'm');
        R(/\b\d+(?:\.\d+)?\b/g, 'n');
        K('yaml');
        return r;
      case 'sql':
        R(/--[^\n]*|\/\*[\s\S]*?\*\//g, 'c');
        R(/'(?:''|[^'])*'|"(?:[^"\\]|\\.)*"|`[^`]*`/g, 's');
        R(/\b\d+(?:\.\d+)?\b/g, 'n');
        K('sql');
        R(/\b(?:count|sum|avg|min|max|coalesce|nullif|ifnull|now|current_date|current_timestamp|cast|concat|substring|trim|upper|lower|length|abs|round|json_extract|row_number|rank|dense_rank|over|partition)\b/gi, 'b');
        return r;
      case 'diff':
        R(/@@[^\n]*/g, 'h');
        R(/^(?:diff|index|\+\+\+|---)[^\n]*/gm, 'm');
        R(/^\+[^\n]*/gm, 'add');
        R(/^-[^\n]*/gm, 'del');
        return r;
      case 'md':
        R(/^#{1,6}[^\n]*/gm, 'h');
        R(/\*\*[^*\n]+\*\*|__[^_\n]+__/g, 'k');
        R(/`[^`\n]+`/g, 's');
        R(/\[[^\]\n]*\]\([^)\n]*\)/g, 'a');
        R(/^>[^\n]*/gm, 'm');
        R(/^(\s*)([-*+]|\d+[.)])\s/gm, 'h');
        return r;
      case 'dockerfile':
        R(/#[^\n]*/g, 'c');
        R(/"(?:[^"\\]|\\.)*"|'[^']*'/g, 's');
        R(/^\s*(?:FROM|RUN|CMD|LABEL|EXPOSE|ENV|ADD|COPY|ENTRYPOINT|VOLUME|USER|WORKDIR|ARG|ONBUILD|STOPSIGNAL|HEALTHCHECK|SHELL)\b/gim, 'k');
        R(/\$\{?\w+\}?/g, 'v');
        return r;
      case 'make':
        R(/#[^\n]*/g, 'c');
        R(/\$[@(]<[^>]*>|\$[A-Za-z_]/g, 'v');
        R(/^[^\s:]+(?=:)/gm, 'f');
        K('make');
        R(/\b\d+\b/g, 'n');
        return r;
      case 'lua':
        R(/--\[\[[\s\S]*?\]\]|--[^\n]*/g, 'c');
        R(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\[\[[\s\S]*?\]\]/g, 's');
        R(/\b0[xX][0-9a-fA-F]+\b|\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/g, 'n');
        K('lua'); B('lua');
        return r;
      case 'go':
        R(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, 'c');
        R(/"(?:\\.|[^"\\])*"|`[^`]*`|'(?:\\.|[^'\\])*'/g, 's');
        R(/\b(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|\d[\d_]*(?:\.\d*)?(?:[eE][+-]?\d+)?i?)\b/g, 'n');
        K('go'); B('go');
        R(/\b[A-Za-z_]\w*(?=\s*\()/g, 'f');
        return r;
      case 'rust':
        R(/\/\/[/!][^\n]*|\/\*[\s\S]*?\*\//g, 'c');
        R(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, 's');
        R(/\b(?:0x[0-9a-fA-F_]+|0b[01_]+|0o[0-7_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?(?:i8|i16|i32|i64|i128|u8|u16|u32|u64|usize|isize|f32|f64)?)\b/g, 'n');
        R(/\b(?:[A-Za-z_]\w*)(?=!?\()/g, 'x');
        K('rust'); B('rust');
        R(/\b[A-Za-z_]\w*(?=\s*[(<])/g, 'f');
        R(/\b(?:[a-z_][\w]*)(?=\s*::)/g, 'm');
        return r;
      default:
        break;
    }

    // C 家族：c / cpp / js / ts / java / cs / php
    R(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, 'c');
    R(/^[ \t]*#[ \t]*(?:include|import|define|undef|ifdef|ifndef|endif|pragma|if|elif|else|using|namespace)\b[^\n]*/gm, 'm');
    R(/"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'/g, 's');
    if (lang === 'js' || lang === 'ts') R(TEMPLATE_RE, 's');
    R(/\b(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|\d[\d_]*(?:\.\d*)?(?:[eE][+-]?\d+)?[fFlLuU]*)\b/g, 'n');
    if (KW[lang]) K(lang);
    if (BI[lang]) B(lang);
    R(/\b[A-Za-z_$][\w$]*(?=\s*[(<])/g, 'f');
    R(/@[A-Za-z_][\w.]*/g, 'm');
    return r;
  }

  var HL_CLS = { c: 'hl-c', s: 'hl-s', n: 'hl-n', k: 'hl-k', b: 'hl-b', f: 'hl-f', a: 'hl-a', m: 'hl-m', v: 'hl-v', h: 'hl-h', t: 'hl-t', add: 'hl-add', del: 'hl-del', x: '' };

  function groupCount(re) {
    try { return new RegExp(re.source + '|').exec('').length - 1; } catch (e) { return 0; }
  }

  function highlight(code, lang) {
    var l = normalizeLang(lang);
    if (l === 'plain') return escapeHtml(code);
    var rules = rulesFor(l);
    if (!rules.length) return escapeHtml(code);

    var src = '', offs = [], cls = [], acc = 1;
    for (var i = 0; i < rules.length; i++) {
      offs.push(acc);
      cls.push(rules[i].cls);
      acc += groupCount(rules[i].re) + 1;
      src += (src ? '|' : '') + '(' + rules[i].re.source + ')';
    }
    var re;
    try { re = new RegExp(src, 'gm'); } catch (e) { return escapeHtml(code); }

    var out = '', last = 0, m;
    re.lastIndex = 0;
    while ((m = re.exec(code)) !== null) {
      if (m[0] === '') { re.lastIndex++; continue; }
      var k = -1;
      for (var g = 0; g < offs.length; g++) {
        if (m[offs[g]] !== undefined) { k = g; break; }
      }
      out += escapeHtml(code.slice(last, m.index));
      var body = escapeHtml(m[0]);
      var c = k >= 0 ? HL_CLS[cls[k]] : '';
      out += c ? '<span class="' + c + '">' + body + '</span>' : body;
      last = m.index + m[0].length;
    }
    return out + escapeHtml(code.slice(last));
  }

  /* =====================================================================
   * 4. 行内解析
   * =================================================================== */

  var M = '\u0001', E = '\u0002';      // 占位符边界

  function store() { return []; }
  function keep(buf, html) { buf.push(html); return M + (buf.length - 1) + E; }
  function fill(buf, s) {
    var guard = 0;
    while (guard++ < 40 && /\u0001\d+\u0002/.test(s)) {
      s = s.replace(/\u0001(\d+)\u0002/g, function (mm, i) {
        var v = buf[+i];
        return v == null ? mm : v;
      });
    }
    return s;
  }

  var RE_CODE = /(`+)([\s\S]*?)\1(?!`)/g;
  var RE_BS = /\\([-`\\[\]{}()#!.+_~*<>=|:^@\/$;&%?])/g;
  var RE_TAG = /<!--[\s\S]{0,4000}?-->|<(?:script|style|iframe|object|embed|link|meta|base|form|frame|frameset|applet|noscript|template|xml)\b[^>]{0,2000}>|<\/(?:script|style|iframe|object|embed|form|template|xml|noscript)>|<[A-Za-z][A-Za-z0-9:_.-]*(?:\s[^>]{0,2000}?)?\/?>/g;
  var RE_IMG = /!\[((?:[^\[\n]|\[[^\]\n]*\])*)\]\(\s*<?((?:[^()\s]|\((?:[^()\s]|\([^()\s]*\))*\))*)>?(?:\s+(?:"([^"]*)"|'([^']*)'))?\s*\)/g;
  var RE_LINK = /\[((?:[^\[\n]|\[[^\]\n]*\])*)\](?:\(\s*<?((?:[^()\s]|\((?:[^()\s]|\([^()\s]*\))*\))*)>?(?:\s+(?:"([^"]*)"|'([^']*)'))?\s*\)|\[([^\]\n]*)\])/g;
  var RE_AUTOLINK = /<(https?|ftp):\/\/[^\s<>]{1,2000}>/gi;
  var RE_EMAIL = /<([^\s<>@"'()]+@[^\s<>@"'()]+\.[A-Za-z]{2,})>/g;
  var RE_FNREF = /\[\^([^\]\s]{1,64})\]/g;
  var RE_BARE = /(^|[\s(（【<"'=])(((?:https?:\/\/|www\.)[^\s<>"'\u0001\u0002（）]{2,2000}))(?=$|[\s),.;:!?\]"'\u0001\u0002】）])/g;

  var HTML_ALLOW = { a: 1, abbr: 1, b: 1, blockquote: 1, br: 1, caption: 1, code: 1, col: 1, colgroup: 1, dd: 1, del: 1, details: 1, div: 1, dl: 1, dt: 1, em: 1, figcaption: 1, figure: 1, h1: 1, h2: 1, h3: 1, h4: 1, h5: 1, h6: 1, hr: 1, i: 1, img: 1, ins: 1, kbd: 1, li: 1, mark: 1, ol: 1, p: 1, pre: 1, q: 1, s: 1, samp: 1, section: 1, small: 1, span: 1, strong: 1, sub: 1, summary: 1, sup: 1, table: 1, tbody: 1, td: 1, tfoot: 1, th: 1, thead: 1, tr: 1, u: 1, ul: 1, video: 1, audio: 1, source: 1, picture: 1, center: 1, font: 1, big: 1, strike: 1, tt: 1 };

  function sanitizeTag(tag) {
    var mm = /^<\/?([A-Za-z][\w:.-]*)/.exec(tag);
    var name = mm ? mm[1].toLowerCase() : '';
    if (!HTML_ALLOW[name]) return '';
    return tag
      .replace(/\s(on[a-z]+|srcdoc|formaction|xlink:href|xmlns:xlink)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/ig, '')
      .replace(/\s(style)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/ig, ' $1=""')
      .replace(/\s(src|href|poster|data)\s*=\s*(?:"([^"]*)"|'([^']*)')/ig, function (mm, attr, d1, d2) {
        var val = d1 != null ? d1 : d2;
        var ok = safeUrl(val, /src|poster|data/i.test(attr));
        return ' ' + attr + '="' + escapeHtml(ok) + '"';
      })
      .replace(/\sclass\s*=\s*("[^"]*"|'[^']*')/ig, '');
  }

  /** 以当前文档路径 base 为参照，把相对路径归一化（不访问网络） */
  function resolveRef(url, ctx) {
    if (!url || !ctx.base) return url || '';
    if (/^[a-z][a-z0-9+.\-]*:/i.test(url) || url.charAt(0) === '#') return url;
    var hashAt = url.search(/[#?]/);
    var clean = hashAt < 0 ? url : url.slice(0, hashAt);
    var hash = hashAt < 0 ? '' : url.slice(hashAt);
    if (clean.charAt(0) === '/') return clean + hash;          // 站点根，交给浏览器解析
    var dir = ctx.base.replace(/[?#].*$/, '').replace(/[^/]*$/, '');
    var absolute = dir.charAt(0) === '/';
    var segs = (dir + clean).split('/'), stack = [];
    for (var i = 0; i < segs.length; i++) {
      var p = segs[i];
      if (p === '' || p === '.') continue;
      if (p === '..') { if (stack.length && stack[stack.length - 1] !== '..') stack.pop(); else if (!absolute) stack.push('..'); continue; }
      stack.push(p);
    }
    return (absolute ? '/' : '') + stack.join('/') + hash;
  }

  function inline(text, ctx) {
    var buf = store();
    var s = String(text);

    /* 1. 行内代码 */
    s = s.replace(RE_CODE, function (m, fence, code) {
      if (code.indexOf(M) >= 0) return m;
      return keep(buf, '<code class="inline">' + escapeHtml(code.replace(/^ ([\s\S]*[^`\\]) $/, '$1').trim()) + '</code>');
    });

    /* 2. 反斜杠转义 */
    s = s.replace(RE_BS, function (m, c) { return keep(buf, escapeHtml(c)); });

    /* 3. 原始 HTML（默认关闭） */
    if (ctx.opts.html) {
      s = s.replace(RE_TAG, function (m) {
        var cleaned = sanitizeTag(m);
        if (cleaned === '' && /script|style|iframe|object|embed|form|link|meta/i.test(m)) {
          ctx.notes.push(L('md.htmlRemoved', { tag: (/<\/?([A-Za-z]+)/.exec(m) || [, ''])[1] }));
        }
        return keep(buf, cleaned);
      });
    }

    /* 4. 图片 */
    s = s.replace(RE_IMG, function (m, alt, src, t1, t2) {
      var url = safeUrl(src, true);
      if (!url) { ctx.notes.push(L('md.badImage')); return escapeHtml(''); }
      return keep(buf, '<img loading="lazy" src="' + escapeHtml(resolveRef(url, ctx)) + '" alt="' + escapeHtml(plainText(alt)) + '"' +
        (t1 || t2 ? ' title="' + escapeHtml(t1 || t2) + '"' : '') + '>');
    });

    /* 5. 链接（含引用式） */
    s = s.replace(RE_LINK, function (m, label, url, t1, t2, ref) {
      if (label.charAt(0) === '^') return m;
      var target = url;
      if (target == null || target === '') {
        var key = plainText(ref != null && ref !== '' ? ref : label).toLowerCase();
        if (ctx.refs[key] == null) return m;
        target = ctx.refs[key];
      }
      var safe = safeUrl(target, false);
      if (!safe) { ctx.notes.push(L('md.badLink', { url: plainText(target).slice(0, 30) })); safe = '#'; }
      var title = t1 || t2 || '';
      var inner = inline(label, ctx);
      var external = /^[a-z][a-z0-9+.\-]*:/i.test(safe) && !/^#/.test(safe);
      var localDoc = /^[^:#?]*\.(md|markdown|mdown|mkd|txt|html?)$/i.test(safe.split('#')[0]);
      return keep(buf, '<a href="' + escapeHtml(external ? safe : resolveRef(safe, ctx)) + '"' +
        (title ? ' title="' + escapeHtml(title) + '"' : '') +
        (external ? ' class="ext" target="_blank" rel="noopener noreferrer"' : localDoc ? ' data-mdlink="1"' : '') + '>' + inner + '</a>');
    });

    /* 6. 脚注引用 */
    s = s.replace(RE_FNREF, function (m, id) {
      if (ctx.fnDefs[id] == null) return m;
      if (ctx.fnOrder.indexOf(id) < 0) ctx.fnOrder.push(id);
      return keep(buf, '<sup class="fnref"><a id="fnref-' + escapeHtml(id) + '" href="#fn-' + escapeHtml(id) + '">' + (ctx.fnOrder.indexOf(id) + 1) + '</a></sup>');
    });

    /* 7. 自动链接 / 邮箱 */
    s = s.replace(RE_AUTOLINK, function (m, proto) {
      var url = m.slice(1, -1);
      return keep(buf, '<a class="ext" target="_blank" rel="noopener noreferrer" href="' + escapeHtml(url) + '">' + escapeHtml(url) + '</a>');
    });
    s = s.replace(RE_EMAIL, function (m, mail) {
      return keep(buf, '<a href="' + escapeHtml('mailto:' + mail) + '">' + escapeHtml(mail) + '</a>');
    });

    /* 8. 裸 URL */
    s = s.replace(RE_BARE, function (m, pre, url) {
      if (url.indexOf(M) >= 0) return m;
      var href = /^www\./i.test(url) ? 'http://' + url : url;
      if (!safeUrl(href)) return m;
      return pre + keep(buf, '<a class="ext" target="_blank" rel="noopener noreferrer" href="' + escapeHtml(href) + '">' + escapeHtml(url) + '</a>');
    });

    /* 9. 转义其余文本（实体先解码，与 CommonMark 一致） */
    s = escapeHtml(decodeEntities(s));

    /* 10. 强调、删除线、高亮 */
    s = s.replace(/\*\*\*(?=\S)([\s\S]*?\S)\*\*\*/g, '<strong><em>$1</em></strong>');
    s = s.replace(/(^|[^\w])___(?=\S)([\s\S]*?\S)___(?![\w])/g, '$1<strong><em>$2</em></strong>');
    s = s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^\w*])__(?=\S)([\s\S]*?\S)__(?![\w*])/g, '$1<strong>$2</strong>');
    s = s.replace(/(^|[^\\])\*(?=\S)([^*\n]*?\S)\*(?!\w)/g, '$1<em>$2</em>');
    s = s.replace(/(^|[^\w_])_(?=\S)([^_\n]*?\S)_(?![\w])/g, '$1<em>$2</em>');
    s = s.replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>');
    s = s.replace(/(^|[^=\w])\+(?=\S)([^\n+]*?\S)\+(?![\w])/g, '$1<ins>$2</ins>');
    s = s.replace(/(^|[^\w=])==(?=\S)([^\n=]*?\S)==(?![\w])/g, '$1<mark>$2</mark>');

    /* 11. 换行 */
    if (ctx.opts.breaks) s = s.replace(/ {0,}\n/g, '<br>\n');
    else s = s.replace(/(?:  +|\\)\n/g, '<br>\n');

    return fill(buf, s);
  }

  /* =====================================================================
   * 5. 块级解析
   * =================================================================== */

  var RE_FENCE = /^ {0,3}(`{3,}|~{3,})[ \t]*([^\n]*)$/;
  var RE_ATX = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*#*[ \t]*$/;
  var RE_HR = /^ {0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/;
  var RE_QUOTE = /^ {0,3}>[ \t]?(.*)$/;
  var RE_SETEXT = /^ {0,3}(=+|-+)[ \t]*$/;
  var RE_DELIM = /^ {0,3}\|?[ \t]*:?-{1,}:?[ \t]*(?:\|[ \t]*:?-{1,}:?[ \t]*)*\|?[ \t]*$/;
  var RE_UL = /^( *)([-+*])(?:([ \t]+)(.*)|([ \t]*))$/;
  var RE_OL = /^( *)(\d{1,9})([.)])(?:([ \t]+)(.*)|([ \t]*))$/;
  var RE_DEF = /^ {0,3}\[([^\]\n]{1,200})\]:[ \t]*<?([^\s>]*)>?(?:[ \t]+(?:"([^"]*)"|'([^']*)'|\(([^)]*)\)))?[ \t]*$/;
  var RE_FNDEF = /^ {0,3}\[\^([^\]\s]{1,64})\]:[ \t]*(.*)$/;
  var RE_HTML_BLOCK = /^ {0,3}<(?:[A-Za-z][^>]*|!--|\/[A-Za-z])/;
  var RE_TASK = /^\[([ xX])\][ \t]+/;

  function matchItem(line) {
    var m = RE_UL.exec(line);
    if (m) {
      var sp = m[3] != null ? m[3].length : 0;
      return { ordered: false, indent: m[1].length, marker: m[2], num: 0, content: m[4] != null ? m[4] : '', ci: m[1].length + 1 + Math.min(sp, 4) + (sp > 4 ? sp - 4 : 0) };
    }
    m = RE_OL.exec(line);
    if (m) {
      var sp2 = m[4] != null ? m[4].length : 0;
      return { ordered: true, indent: m[1].length, marker: m[2] + m[3], num: +m[2], content: m[5] != null ? m[5] : '', ci: m[1].length + m[2].length + 1 + Math.min(sp2, 4) + (sp2 > 4 ? sp2 - 4 : 0) };
    }
    return null;
  }

  function isBlockStart(line, next) {
    if (line.trim() === '') return true;
    if (RE_FENCE.test(line) || RE_ATX.test(line) || RE_HR.test(line) || RE_QUOTE.test(line)) return true;
    if (matchItem(line)) return true;
    if (next != null && line.indexOf('|') >= 0 && RE_DELIM.test(next)) return true;
    if (RE_HTML_BLOCK.test(line)) return true;
    if (RE_FNDEF.test(line)) return true;
    return false;
  }

  function codeBlock(code, info, ctx) {
    var lang = normalizeLang(info);
    var raw = /^(\S+)/.exec(String(info || '').trim());
    var label = (raw && raw[1].toLowerCase() === 'mermaid') ? 'mermaid' : lang;
    if (label === 'mermaid') {
      if (ctx.opts.mermaid) return '<div class="cb mermaid-src" data-code="' + escapeHtml(code) + '"><pre><code>' + escapeHtml(code) + '</code></pre></div>';
      ctx.notes.push(L('md.mermaidNote'));
      return '<div class="cb" data-lang="mermaid"><div class="cb-hd"><span class="cb-label">mermaid</span></div><pre><code>' + escapeHtml(code) + '</code></pre></div>';
    }
    var n = code.split('\n').length;
    var gut = '';
    for (var i = 1; i <= n; i++) gut += i + (i < n ? '\n' : '');
    var name = LANG_LABEL[lang] != null ? LANG_LABEL[lang] : lang;
    return '<div class="cb"' + (lang && lang !== 'plain' ? ' data-lang="' + escapeHtml(lang) + '"' : '') + '>' +
      '<div class="cb-hd"><span class="cb-label">' + escapeHtml(name || '') + '</span>' +
      '<span class="cb-lines">' + n + ' ' + L(n === 1 ? 'code.line' : 'code.lines') + '</span>' +
      '<button type="button" class="cb-copy" data-code="' + escapeHtml(code) + '">' + L('code.copy') + '</button></div>' +
      '<div class="cb-body"><pre class="cb-gut" aria-hidden="true">' + gut + '</pre>' +
      '<pre class="cb-code"><code>' + highlight(code, lang) + '</code></pre></div></div>';
  }

  function heading(level, text, ctx) {
    var id = ctx.opts.headingIds !== false ? slugify(text, ctx.ids) : null;
    var inner = inline(text, ctx);
    ctx.toc.push({ level: level, text: plainText(text), id: id, line: ctx.line || 0 });
    var nums = '';
    if (ctx.numbering && level <= 4) {
      ctx.counters[level - 1] = (ctx.counters[level - 1] || 0) + 1;
      for (var j = level; j < 5; j++) ctx.counters[j] = 0;
      nums = '<span class="hnum">' + ctx.counters.slice(0, level).filter(function (v) { return v; }).join('.') + '</span>';
    }
    return '<h' + level + (id ? ' id="' + escapeHtml(id) + '"' : '') + ' class="h">' +
      '<a class="hlink" href="#' + escapeHtml(id || '') + '" aria-label="' + L('md.headingLink') + '">#</a>' + nums +
      '<span class="htext">' + inner + '</span></h' + level + '>';
  }

  function tableCellHtml(cell, align, tag, ctx) {
    return '<' + tag + (align ? ' style="text-align:' + align + '"' : '') + '>' + inline(cell.trim(), ctx) + '</' + tag + '>';
  }

  function splitRow(line) {
    var s = line.trim();
    if (s.charAt(0) === '|') s = s.slice(1);
    if (s.charAt(s.length - 1) === '|') s = s.slice(0, -1);
    var cells = [], cur = '', fence = 0, i = 0;
    while (i < s.length) {
      var c = s.charAt(i);
      if (c === '\\' && s.charAt(i + 1) === '|') { cur += '|'; i += 2; continue; }
      if (c === '`') {
        var run = /^`+/.exec(s.slice(i))[0];
        var close = s.indexOf(run, i + run.length);
        if (close > 0) { cur += s.slice(i, close + run.length); i = close + run.length; continue; }
      }
      if (c === '|') { cells.push(cur); cur = ''; i++; continue; }
      cur += c; i++;
    }
    cells.push(cur);
    return cells;
  }

  function parseTable(lines, i, ctx) {
    if (i + 1 >= lines.length || lines[i].indexOf('|') < 0 || !RE_DELIM.test(lines[i + 1])) return null;
    var aligns = splitRow(lines[i + 1]).map(function (d) {
      d = d.trim();
      if (/^:-+:$/.test(d)) return 'center';
      if (/^-+:$/.test(d)) return 'right';
      if (/^:-+$/.test(d)) return 'left';
      return '';
    });
    var head = splitRow(lines[i]);
    var body = [], j = i + 2;
    while (j < lines.length && lines[j].trim() !== '' && lines[j].indexOf('|') >= 0 && !RE_FENCE.test(lines[j]) && !RE_ATX.test(lines[j]) && !RE_QUOTE.test(lines[j])) {
      if (RE_HR.test(lines[j])) break;
      body.push(splitRow(lines[j]));
      j++;
    }
    var n = Math.max(head.length, aligns.length);
    var html = '<div class="tw"><table class="tbl"><thead><tr>';
    for (var c = 0; c < n; c++) html += tableCellHtml(head[c] || '', aligns[c], 'th', ctx);
    html += '</tr></thead>';
    if (body.length) {
      html += '<tbody>';
      for (var r = 0; r < body.length; r++) {
        html += '<tr>';
        for (var k = 0; k < n; k++) html += tableCellHtml(body[r][k] || '', aligns[k], 'td', ctx);
        html += '</tr>';
      }
      html += '</tbody>';
    }
    return { html: html + '</table></div>', next: j };
  }

  function parseList(lines, i, ctx) {
    var first = matchItem(lines[i]);
    var listIndent = first.indent;
    var ordered = first.ordered;
    var start = ordered ? first.num : 1;
    var items = [];
    var cur = null;
    var loose = false;
    var blanks = 0;
    var end = i;

    while (end < lines.length) {
      var line = lines[end];
      if (line.trim() === '') {
        var j = end;
        while (j < lines.length && lines[j].trim() === '') j++;
        if (j >= lines.length) { end = j; break; }
        var mm = matchItem(lines[j]);
        var ind = leadingSpaces(lines[j]);
        var nxt = mm && mm.ordered === ordered && mm.indent >= listIndent && mm.indent < cur.ci && mm.indent <= listIndent + 3 ? mm : null;
        var cont = nxt || ind >= cur.ci;
        if (!cont) { end = j; break; }
        loose = true;
        blanks = j - end;
        if (cur) cur.lines.push('');
        end = j;
        continue;
      }
      var m2 = matchItem(line);
      if (m2) {
        if (m2.ordered !== ordered) { if (cur === null || m2.indent <= listIndent + 3) { break; } }
        else if (m2.indent >= listIndent && m2.indent <= listIndent + 3 && (cur === null || m2.indent < cur.ci)) {
          cur = { lines: [], ci: m2.ci };
          if (m2.content !== '') cur.lines.push(m2.content);
          items.push(cur);
          end++;
          continue;
        }
      }
      if (!cur) break;
      var ind2 = leadingSpaces(line);
      var dedented = ind2 >= cur.ci ? line.slice(cur.ci) : line.replace(/^ +/, '');
      if (blanks) { cur.lines.push(''); blanks = 0; }
      var isSiblingMarker = m2 && m2.ordered !== ordered;
      var interrupts = ind2 < cur.ci && !isSiblingMarker && isBlockStart(line, lines[end + 1]);
      if (interrupts) break;
      cur.lines.push(dedented);
      end++;
    }

    var out = '';
    var tag = ordered ? 'ol' : 'ul';
    var tightAll = !loose;
    for (var x = 0; x < items.length; x++) {
      var body = items[x].lines.slice();
      while (body.length && body[body.length - 1].trim() === '') body.pop();
      var tm = body.length ? RE_TASK.exec(body[0]) : null;
      var cls = '';
      if (tm) { body[0] = body[0].replace(RE_TASK, ''); cls = ' class="task"'; }
      var hasBlank = false;
      for (var y = 0; y < body.length - 1; y++) if (body[y].trim() === '') { hasBlank = true; break; }
      if (hasBlank) tightAll = false;
      var inner = body.length ? blocks(body, ctx) : '';
      if (!hasBlank) inner = unwrapP(inner);
      if (tm) {
        inner = '<span class="cbx' + (/[xX]/.test(tm[1]) ? ' on' : '') + '" aria-hidden="true">' +
          (/[xX]/.test(tm[1]) ? '<svg viewBox="0 0 16 16"><path d="M3.2 8.6 6.3 11.7 12.8 4.4"/></svg>' : '') + '</span>' + inner;
      }
      out += '<li' + cls + '>' + inner + '</li>';
    }
    return { html: '<' + tag + (ordered && start !== 1 ? ' start="' + start + '"' : '') +
      (tightAll && items.length ? ' class="tight"' : '') + '>' + out + '</' + tag + '>', next: end };
  }

  function unwrapP(html) {
    var m = /^<p>([\s\S]*?)<\/p>([\s\S]*)$/.exec(html);
    return m ? m[1] + m[2] : html;
  }

  function blocks(lines, ctx) {
    var out = [];
    var i = 0;
    while (i < lines.length) {
      var line = lines[i];
      ctx.line = i;
      if (line.trim() === '') { i++; continue; }

      var m;

      /* 围栏代码块 */
      if ((m = RE_FENCE.exec(line))) {
        var fence = m[1], info = m[2] || '';
        var closeRe = new RegExp('^ {0,3}' + fence.charAt(0) + '{' + fence.length + ',}[ \\t]*$');
        var fenceIndent = leadingSpaces(line);
        var buf = [];
        i++;
        while (i < lines.length && !closeRe.test(lines[i])) {
          buf.push(lines[i].slice(Math.min(leadingSpaces(lines[i]), fenceIndent)));
          i++;
        }
        if (i < lines.length) i++;
        while (buf.length && buf[buf.length - 1].trim() === '') buf.pop();
        out.push(codeBlock(buf.join('\n'), info, ctx));
        continue;
      }

      /* ATX 标题 */
      if ((m = RE_ATX.exec(line))) {
        out.push(heading(m[1].length, m[2] || '', ctx));
        i++;
        continue;
      }

      /* 分割线 */
      if (RE_HR.test(line)) { out.push('<hr>'); i++; continue; }

      /* 引用（含 GFM 提示块） */
      if (RE_QUOTE.test(line)) {
        var inner = [];
        while (i < lines.length) {
          var q = RE_QUOTE.exec(lines[i]);
          if (q) { inner.push(q[1]); i++; continue; }
          if (lines[i].trim() !== '' && !isBlockStart(lines[i], lines[i + 1]) && inner.length) { inner.push(trimEnd(lines[i])); i++; continue; }
          break;
        }
        var cls = '', title = '';
        var am = /^\[!(\w+)\]([ \t]*([^\n]*))?$/.exec(inner.length ? inner[0].trim() : '');
        if (am) {
          var kind = am[1].toUpperCase();
          var KINDS = { NOTE: 'note', TIP: 'tip', IMPORTANT: 'important', WARNING: 'warning', CAUTION: 'caution', INFO: 'tip', SUCCESS: 'tip', DANGER: 'caution', QUESTION: 'tip' };
          cls = KINDS[kind] || 'note';
          title = am[3] || kind.charAt(0) + kind.slice(1).toLowerCase();
          inner.shift();
        }
        out.push('<blockquote' + (cls ? ' class="alert ' + cls + '"' : '') + '>' +
          (cls ? '<p class="alert-t">' + escapeHtml(title) + '</p>' : '') +
          blocks(inner, ctx) + '</blockquote>');
        continue;
      }

      /* 列表 */
      if (matchItem(line)) {
        var res = parseList(lines, i, ctx);
        out.push(res.html);
        i = res.next;
        continue;
      }

      /* 表格 */
      if (line.indexOf('|') >= 0 && i + 1 < lines.length && RE_DELIM.test(lines[i + 1])) {
        var tb = parseTable(lines, i, ctx);
        if (tb) { out.push(tb.html); i = tb.next; continue; }
      }

      /* 脚注定义 */
      if ((m = RE_FNDEF.exec(line))) {
        var fid = m[1], flines = [m[2] || ''];
        i++;
        while (i < lines.length && (/^(?: {4,}| {1,3}\S)/.test(lines[i]) || (lines[i].trim() !== '' && !isBlockStart(lines[i], lines[i + 1])))) {
          flines.push(lines[i].replace(/^ {2,4}/, ''));
          i++;
        }
        if (flines.length > 1) {
          ctx.fnDefs[fid] = flines;
        } else {
          ctx.fnDefs[fid] = flines;
        }
        continue;
      }

      /* 原始 HTML 块 */
      if (ctx.opts.html && RE_HTML_BLOCK.test(line)) {
        var hbuf = [];
        while (i < lines.length && lines[i].trim() !== '') { hbuf.push(lines[i]); i++; }
        var raw = hbuf.join('\n');
        var cleaned = raw.replace(/<(script|style|iframe|object|embed|link|meta|base|form)\b[\s\S]*?(?:<\/\1>|>)/gi, '')
          .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
        out.push(cleaned);
        continue;
      }

      /* 段落 */
      var para = [], done = false;
      while (i < lines.length) {
        var l = lines[i];
        if (l.trim() === '') break;
        if (para.length && RE_SETEXT.test(l) && !/^ {0,3}[-+*][ \t]*$/.test(l) && !/^ {0,3}[-+*][ \t]+\S/.test(l)) {
          out.push(heading(l.trim().charAt(0) === '=' ? 1 : 2, para.join(' '), ctx));
          para = []; i++; done = true; break;
        }
        if (para.length && isBlockStart(l, lines[i + 1])) break;
        para.push(l.replace(/^ +/, ''));
        i++;
        done = false;
      }
      if (para.length) out.push('<p>' + inline(para.join('\n'), ctx) + '</p>');
      if (!para.length && !done && i < lines.length && lines[i].trim() === '') i++;
    }
    return out.join('\n');
  }

  function renderFootnotes(ctx) {
    var used = ctx.fnOrder.filter(function (id) { return ctx.fnDefs[id] != null; });
    if (!used.length && !Object.keys(ctx.fnDefs).length) return '';
    var all = Object.keys(ctx.fnDefs).filter(function (id) { return ctx.fnOrder.indexOf(id) < 0; });
    var ids = used.concat(all);
    if (!ids.length) return '';
    var html = '<section class="footnotes"><hr><ol>';
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      if (ctx.fnOrder.indexOf(id) < 0) ctx.fnOrder.push(id);
      var lines = ctx.fnDefs[id].slice();
      var back = ' <a class="fnback" href="#fnref-' + escapeHtml(id) + '" title="' + L('md.back') + '">\u21a9</a>';
      html += '<li id="fn-' + escapeHtml(id) + '">' + blocks(lines, ctx).replace(/<\/p>$/, back + '</p>') + '</li>';
    }
    return html + '</ol></section>';
  }

  /** 预扫描脚注定义（跳过围栏代码块）。
   *  必须在 blocks() 之前完成：正文段落先于定义出现时，内联替换才能找到 fnDefs。 */
  function collectFootnotes(lines, ctx) {
    var fence = null, closeRe = null, i = 0;
    while (i < lines.length) {
      var l = lines[i];
      if (fence) {
        if (closeRe.test(l)) fence = null;
        i++;
        continue;
      }
      var f = RE_FENCE.exec(l);
      if (f) {
        fence = f[1];
        closeRe = new RegExp('^ {0,3}' + fence.charAt(0) + '{' + fence.length + ',}[ \\t]*$');
        i++;
        continue;
      }
      var m = RE_FNDEF.exec(l);
      if (!m) { i++; continue; }
      var fid = m[1], flines = [m[2] || ''];
      lines[i] = '';
      i++;
      while (i < lines.length &&
             (/^(?: {4,}| {1,3}\S)/.test(lines[i]) ||
              (lines[i].trim() !== '' && !isBlockStart(lines[i], lines[i + 1])))) {
        flines.push(lines[i].replace(/^ {2,4}/, ''));
        lines[i] = '';
        i++;
      }
      ctx.fnDefs[fid] = flines;
    }
  }

  /** 预扫描引用式链接定义（跳过围栏代码块），使引用可以先于使用处出现 */
  function collectDefs(lines, ctx) {
    var fence = null, closeRe = null;
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      if (fence) {
        if (closeRe.test(l)) fence = null;
        continue;
      }
      var f = RE_FENCE.exec(l);
      if (f) {
        fence = f[1];
        closeRe = new RegExp('^ {0,3}' + fence.charAt(0) + '{' + fence.length + ',}[ \\t]*$');
        continue;
      }
      var m = RE_DEF.exec(l);
      if (!m || m[1].charAt(0) === '^') continue;      // [^x]: 属于脚注定义，不做引用链接
      var key = plainText(m[1]).toLowerCase();
      if (!key) continue;
      ctx.refs[key] = safeUrl(m[2]) || m[2];
      lines[i] = '';
    }
  }

  /* =====================================================================
   * 6. 对外接口
   * =================================================================== */

  function render(src, opts) {
    opts = opts || {};
    var ctx = {
      opts: opts,
      base: opts.base || '',
      toc: [], refs: {}, ids: {}, fnDefs: {}, fnOrder: [],
      notes: [],
      line: 0,
      numbering: opts.numbering,
      counters: [0, 0, 0, 0]
    };
    var html = '';
    try {
      var lines = normalize(src).split('\n');
      collectDefs(lines, ctx);
      collectFootnotes(lines, ctx);
      html = blocks(lines, ctx) + renderFootnotes(ctx);
    } catch (e) {
      html = '<div class="parse-error"><b>' + L('md.parseError') + '</b><pre>' + escapeHtml(String(src)) + '</pre></div>';
      ctx.notes.push(L('md.parseException', { msg: e && e.message ? e.message : e }));
    }
    return { html: html, toc: ctx.toc, notes: dedupe(ctx.notes) };
  }

  function dedupe(arr) {
    var seen = {}, out = [];
    for (var i = 0; i < arr.length; i++) if (!seen[arr[i]]) { seen[arr[i]] = 1; out.push(arr[i]); }
    return out;
  }

  /* =====================================================================
   * 7. 自检（用于验证解析器在无网络环境下行为正确）
   * =================================================================== */

  function selftest() {
    var cases = [
      ['标题', '# 你好\n', '<h1', 1],
      ['粗斜体', '**a** *b* ~~c~~ ==d==\n', '<strong>a</strong> <em>b</em> <del>c</del> <mark>d</mark>', 1],
      ['行内代码', 'a `b <c>` d', '<code class="inline">b &lt;c&gt;</code>', 1],
      ['代码块高亮', '```js\nvar x = 1;\n```\n', 'hl-k', 1],
      ['表格', '| a | b |\n|---|--:|\n| 1 | 2 |\n', 'text-align:right', 1],
      ['任务列表', '- [x] a\n- [ ] b\n', 'class="cbx on"', 1],
      ['引用块', '> hi\n', '<blockquote>', 1],
      ['GFM 提示块', '> [!WARNING]\n> x\n', 'alert warning', 1],
      ['链接消毒', '[x](javascript:alert(1))', 'javascript:', 0],
      ['链接消毒2', '[x](JaVaScRiPt:alert(1))', '<a href="javascript', 0],
      ['外部链接', '[x](https://a.b/c)', 'rel="noopener noreferrer"', 1],
      ['XSS 转义', '<script>alert(1)</script>\n', '<script>', 0],
      ['图片懒加载', '![a](b.png)', 'loading="lazy"', 1],
      ['脚注正文引用', '文本[^1]\n\n[^1]: 说明\n', '<sup class="fnref"', 1],
      ['嵌套列表', '- a\n  - b\n', '<ul class="tight"><li>a\n<ul', 1],
      ['有序列表', '3. a\n4. b\n', 'start="3"', 1],
      ['软换行', 'a  \nb\n', '<br>', 1],
      ['HTML 禁用', '<b>x</b>\n', '&lt;b&gt;', 1],
      ['HTML 允许', '<b>x</b>\n', '<b>x</b>', 1]
    ];
    var rows = [], pass = 0;
    for (var i = 0; i < cases.length; i++) {
      var c = cases[i];
      var src = c[0] === 'HTML 允许' ? c[1] : c[1];
      var out = c[0] === 'HTML 允许' ? render(c[1], { html: true }).html : render(c[1]).html;
      var ok = out.indexOf(c[2]) >= 0 ? c[3] === 1 : c[3] === 0;
      if (ok) pass++;
      rows.push((ok ? '  OK  ' : ' FAIL ') + L('st.case.' + i) + ' (' + c[2].slice(0, 26) + ')');
    }
    var t0 = Date.now();
    render(new Array(400).join('段落 **强调** `code`\n\n```py\nprint(1)\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n- [x] 项\n'), {});
    return 'hushmd parser v' + VERSION + ' · ' + pass + '/' + cases.length + ' ' + L('st.pass') + '\n' +
      rows.join('\n') + '\n' + L('st.stress') + ': ' + (Date.now() - t0) + ' ms';
  }

  global.MDV = {
    version: VERSION,
    render: render,
    selftest: selftest,
    escapeHtml: escapeHtml,
    plainText: plainText,
    highlight: highlight,
    normalizeLang: normalizeLang,
    safeUrl: safeUrl
  };

})(typeof window !== 'undefined' ? window : globalThis);
