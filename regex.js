/* Regex helpers. Browser/worker: self.RX. Node: require('./regex.js'). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RX = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function compile(pattern, flags) {
    try { return { ok: true, re: new RegExp(pattern, flags) }; }
    catch (e) { return { ok: false, message: String(e.message).replace(/^Invalid regular expression: /, '') }; }
  }
  /** all matches (max `limit`), safe against zero-length loops */
  function matches(pattern, flags, text, limit) {
    limit = limit || 1000;
    var c = compile(pattern, flags.indexOf('g') < 0 ? flags + 'g' : flags);
    if (!c.ok) return c;
    var re = c.re, out = [], m;
    while ((m = re.exec(text)) && out.length < limit) {
      out.push({ index: m.index, end: m.index + m[0].length, text: m[0], groups: m.slice(1), named: m.groups ? Object.assign({}, m.groups) : null });
      if (m[0] === '') re.lastIndex += (flags.indexOf('u') >= 0 || flags.indexOf('v') >= 0) && text.codePointAt(re.lastIndex) > 0xffff ? 2 : 1;
      if (flags.indexOf('g') < 0) break;
    }
    return { ok: true, matches: out, truncated: out.length >= limit };
  }
  /** split text into [{text, match:bool, n}] for highlighting */
  function segments(text, list) {
    var seg = [], pos = 0;
    list.forEach(function (m, i) {
      if (m.index > pos) seg.push({ text: text.slice(pos, m.index), match: false });
      if (m.end > m.index) seg.push({ text: text.slice(m.index, m.end), match: true, n: i });
      pos = Math.max(pos, m.end);
    });
    if (pos < text.length) seg.push({ text: text.slice(pos), match: false });
    return seg;
  }
  function replace(pattern, flags, text, replacement) {
    var c = compile(pattern, flags); if (!c.ok) return c;
    return { ok: true, text: text.replace(c.re, replacement) };
  }
  var ESC = { d: 'a digit (0-9)', D: 'not a digit', w: 'a word character (letter, digit or _)', W: 'not a word character', s: 'whitespace', S: 'not whitespace', b: 'a word boundary', B: 'not a word boundary', n: 'a new line', t: 'a tab', r: 'a carriage return' };
  function quant(q) {
    var lazy = /\?$/.test(q) && q.length > 1, b = lazy ? q.slice(0, -1) : q, t;
    if (b === '*') t = 'zero or more times'; else if (b === '+') t = 'one or more times'; else if (b === '?') t = 'optional (zero or one time)';
    else { var m = /^\{(\d+)(,(\d*))?\}$/.exec(b); if (!m) return q; t = m[2] == null ? 'exactly ' + m[1] + ' times' : m[3] === '' ? m[1] + ' or more times' : 'between ' + m[1] + ' and ' + m[3] + ' times'; }
    return t + (lazy ? ', as few as possible' : '');
  }
  /** plain-English list of tokens (covers the common syntax) */
  function explain(pattern) {
    var out = [], i = 0, p = String(pattern);
    function push(tok, d) { out.push({ token: tok, text: d }); }
    while (i < p.length) {
      var c = p[i], rest = p.slice(i), m;
      if (c === '\\') {
        var e = p[i + 1] || '';
        if (ESC[e]) push('\\' + e, ESC[e]);
        else if (/[1-9]/.test(e)) push('\\' + e, 'the same text as group ' + e);
        else if (e === 'k' && (m = /^\\k<([^>]+)>/.exec(rest))) { push(m[0], 'the same text as group "' + m[1] + '"'); i += m[0].length; continue; }
        else if (e === 'u' && (m = /^\\u(\{[0-9a-fA-F]+\}|[0-9a-fA-F]{4})/.exec(rest))) { push(m[0], 'the character U+' + m[1].replace(/[{}]/g, '').toUpperCase()); i += m[0].length; continue; }
        else if ((e === 'p' || e === 'P') && (m = /^\\[pP]\{([^}]+)\}/.exec(rest))) { push(m[0], (e === 'P' ? 'not ' : '') + 'a character with Unicode property ' + m[1]); i += m[0].length; continue; }
        else push('\\' + e, 'the character "' + e + '"');
        i += 2; continue;
      }
      if (c === '[') {
        m = /^\[(\^?)((?:\\.|[^\]\\])*)\]/.exec(rest);
        if (m) { push(m[0], (m[1] ? 'any character except ' : 'one of ') + m[2]); i += m[0].length; continue; }
      }
      if (c === '(') {
        if ((m = /^\(\?<([A-Za-z_$][\w$]*)>/.exec(rest))) { push(m[0], 'start of group "' + m[1] + '"'); i += m[0].length; continue; }
        var look = { '(?:': 'start of a non-capturing group', '(?=': 'start of "followed by" check', '(?!': 'start of "not followed by" check', '(?<=': 'start of "preceded by" check', '(?<!': 'start of "not preceded by" check' };
        var hit = Object.keys(look).sort(function (a, b) { return b.length - a.length; }).filter(function (k) { return rest.indexOf(k) === 0; })[0];
        if (hit) { push(hit, look[hit]); i += hit.length; continue; }
        push('(', 'start of capture group'); i++; continue;
      }
      if (c === ')') { push(')', 'end of group'); i++; continue; }
      if ((m = /^(\*\??|\+\??|\?\??|\{\d+(,\d*)?\}\??)/.exec(rest)) && out.length) { push(m[0], '… ' + quant(m[0])); i += m[0].length; continue; }
      if (c === '^') { push('^', 'start of text (or line with m flag)'); i++; continue; }
      if (c === '$') { push('$', 'end of text (or line with m flag)'); i++; continue; }
      if (c === '.') { push('.', 'any character except a new line (any at all with s flag)'); i++; continue; }
      if (c === '|') { push('|', 'or'); i++; continue; }
      m = /^[^\\[\]()*+?{}^$.|]+/.exec(rest);
      var lit = m ? m[0] : c;
      // keep the last char separate if a quantifier follows it
      if (lit.length > 1 && /^[*+?{]/.test(p.slice(i + lit.length))) lit = lit.slice(0, -1);
      push(lit, lit.length > 1 ? 'the text "' + lit + '"' : 'the character "' + lit + '"'); i += lit.length;
    }
    return out;
  }
  var LIBRARY = [
    { name: 'Email address', pattern: '[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+', flags: 'g' },
    { name: 'Oman mobile (+968)', pattern: '(?:\\+?968[ -]?)?[79]\\d{7}\\b', flags: 'g' },
    { name: 'UAE mobile (+971)', pattern: '(?:\\+971|0)5[024568]\\d{7}\\b', flags: 'g' },
    { name: 'India mobile (+91)', pattern: '(?:\\+91[ -]?)?[6-9]\\d{9}\\b', flags: 'g' },
    { name: 'URL', pattern: 'https?:\\/\\/[^\\s/$.?#].[^\\s]*', flags: 'gi' },
    { name: 'Date dd/mm/yyyy', pattern: '\\b(0?[1-9]|[12]\\d|3[01])\\/(0?[1-9]|1[0-2])\\/(\\d{4})\\b', flags: 'g' },
    { name: 'ISO date', pattern: '(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})', flags: 'g' },
    { name: 'GCC IBAN', pattern: '\\b(?:AE|SA|QA|BH|KW|OM)\\d{2}[A-Z0-9]{11,26}\\b', flags: 'g' },
    { name: 'Hashtag (any language)', pattern: '#[\\p{L}\\p{M}\\p{N}_]+', flags: 'gu' },
    { name: 'Arabic letters', pattern: '[\\u0600-\\u06FF]+', flags: 'g' },
    { name: 'Malayalam letters', pattern: '[\\u0D00-\\u0D7F]+', flags: 'g' },
    { name: 'Hex colour', pattern: '#(?:[0-9a-fA-F]{3}){1,2}\\b', flags: 'g' },
    { name: 'Emirates ID (784-yyyy-nnnnnnn-n)', pattern: '\\b784-?\\d{4}-?\\d{7}-?\\d\\b', flags: 'g' },
    { name: 'India PIN code', pattern: '\\b[1-9]\\d{2}\\s?\\d{3}\\b', flags: 'g' },
    { name: 'Time 24h (hh:mm)', pattern: '\\b([01]\\d|2[0-3]):[0-5]\\d\\b', flags: 'g' },
    { name: 'Amount with 2 or 3 decimals', pattern: '\\b\\d{1,3}(?:,\\d{3})*\\.\\d{2,3}\\b', flags: 'g' },
    { name: 'Duplicate words', pattern: '\\b(\\w+)\\s+\\1\\b', flags: 'gi' },
    { name: 'IPv4 address', pattern: '\\b(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\b', flags: 'g' }
  ];

  /** Lines that must match and lines that must not: [{ line, want, got, pass }]. A line passes when the pattern matches it anywhere (whole line with anchors). */
  function testLines(pattern, flags, must, mustNot) {
    var c = compile(pattern, String(flags || '').replace(/[gy]/g, '')); if (!c.ok) return c;
    function lines(t) { return String(t || '').split(/\r?\n/).filter(function (x) { return x !== ''; }); }
    var out = [];
    lines(must).forEach(function (l) { var g = c.re.test(l); out.push({ line: l, want: true, got: g, pass: g }); });
    lines(mustNot).forEach(function (l) { var g = c.re.test(l); out.push({ line: l, want: false, got: g, pass: !g }); });
    return { ok: true, results: out, passed: out.filter(function (x) { return x.pass; }).length, total: out.length };
  }

  /** Warnings about patterns that often go wrong. */
  function lint(pattern) {
    var p = String(pattern), w = [];
    if (/\((?:[^()\\]|\\.)*[+*](?:[^()\\]|\\.)*\)[+*{]/.test(p)) w.push('A repeated group holds a repeat, like (a+)+. On text that almost matches this can take a very long time.');
    if (/\[[^\]]*A-z[^\]]*\]/.test(p)) w.push('[A-z] also matches [ \\ ] ^ _ and the backtick. Use [A-Za-z].');
    if (/(^|[^\\])\|\||^\||[^\\]\|$|\(\||\|\)/.test(p)) w.push('An empty alternative (|| or a | at an edge) matches empty text everywhere.');
    if (/^\.\*/.test(p) || /[^\\]\.\*$/.test(p)) w.push('A leading or trailing .* is usually not needed; matching already searches the whole text.');
    if (/[a-z0-9]\.(com|org|net|in|om|ae)\b/i.test(p)) w.push('An unescaped dot matches any character. Write \\. for a real dot.');
    return w;
  }

  /** The same pattern as code in other languages. */
  function snippet(lang, pattern, flags) {
    var f = String(flags || ''), g = f.indexOf('g') >= 0;
    var js = '/' + pattern.replace(/\//g, '\\/') + '/' + f;
    switch (lang) {
      case 'js': return 'const re = ' + js + ';\nconst found = ' + (g ? '[...text.matchAll(re)].map(m => m[0])' : 'text.match(re)') + ';';
      case 'python': {
        var pf = [f.indexOf('i') >= 0 && 're.IGNORECASE', f.indexOf('m') >= 0 && 're.MULTILINE', f.indexOf('s') >= 0 && 're.DOTALL'].filter(Boolean);
        var py = pattern.replace(/\(\?<([A-Za-z_]\w*)>/g, '(?P<$1>').replace(/\\k<([A-Za-z_]\w*)>/g, '(?P=$1)');
        var q = py.indexOf("'''") < 0 && !/\\$/.test(py) ? "r'''" + py + "'''" : JSON.stringify(py);
        return 'import re\n\npattern = re.compile(' + q + (pf.length ? ', ' + pf.join(' | ') : '') + ')\nfound = ' + (g ? '[m.group(0) for m in pattern.finditer(text)]' : 'pattern.search(text)');
      }
      case 'php': {
        var pm = f.replace(/[gyd]/g, '').replace('v', 'u');
        return "$pattern = '/" + pattern.replace(/\//g, '\\/').replace(/'/g, "\\'") + '/' + pm + "';\n" + (g ? 'preg_match_all($pattern, $text, $found);' : 'preg_match($pattern, $text, $found);');
      }
      case 'java': {
        var jf = [f.indexOf('i') >= 0 && 'Pattern.CASE_INSENSITIVE', f.indexOf('m') >= 0 && 'Pattern.MULTILINE', f.indexOf('s') >= 0 && 'Pattern.DOTALL', f.indexOf('u') >= 0 && 'Pattern.UNICODE_CHARACTER_CLASS'].filter(Boolean);
        return 'Pattern pattern = Pattern.compile(' + JSON.stringify(pattern) + (jf.length ? ', ' + jf.join(' | ') : '') + ');\nMatcher m = pattern.matcher(text);\nwhile (m.find()) {\n  System.out.println(m.group());\n}';
      }
      case 'csharp': {
        var cf = [f.indexOf('i') >= 0 && 'RegexOptions.IgnoreCase', f.indexOf('m') >= 0 && 'RegexOptions.Multiline', f.indexOf('s') >= 0 && 'RegexOptions.Singleline'].filter(Boolean);
        return 'var re = new Regex(@"' + pattern.replace(/"/g, '""') + '"' + (cf.length ? ', ' + cf.join(' | ') : '') + ');\nforeach (Match m in re.Matches(text)) Console.WriteLine(m.Value);';
      }
      default: return js;
    }
  }

  /** Pack and unpack the playground state for a share link (#...). */
  function encodeState(st) {
    var json = JSON.stringify({ p: st.pattern, f: st.flags, t: st.text, r: st.repl });
    var b = typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(json))) : Buffer.from(json, 'utf8').toString('base64');
    return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decodeState(hash) {
    try {
      var b = String(hash || '').replace(/^#/, '').replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      var json = typeof atob === 'function' ? decodeURIComponent(escape(atob(b))) : Buffer.from(b, 'base64').toString('utf8');
      var o = JSON.parse(json); if (!o || typeof o.p !== 'string') return null;
      return { pattern: o.p, flags: String(o.f || '').replace(/[^dgimsuvy]/g, ''), text: String(o.t || ''), repl: String(o.r || '') };
    } catch (e) { return null; }
  }

  /** Text split by the pattern, like String.split. */
  function split(pattern, flags, text) { var c = compile(pattern, flags); if (!c.ok) return c; return { ok: true, parts: String(text).split(c.re) }; }

  return { testLines: testLines, lint: lint, snippet: snippet, encodeState: encodeState, decodeState: decodeState, split: split, compile: compile, matches: matches, segments: segments, replace: replace, explain: explain, LIBRARY: LIBRARY };
});
