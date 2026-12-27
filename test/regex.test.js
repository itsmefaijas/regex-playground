const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../regex.js');

test('compile errors', () => {
  assert.equal(R.compile('(', '').ok, false);
  assert.ok(R.compile('a+', 'gi').ok);
});

test('matches incl. groups and zero-length', () => {
  const r = R.matches('(?<y>\\d{4})-(\\d{2})', 'g', 'on 2027-01 and 2026-12');
  assert.equal(r.matches.length, 2); assert.equal(r.matches[1].named.y, '2026'); assert.equal(r.matches[0].groups[1], '01');
  assert.equal(R.matches('x*', 'g', 'ab').matches.length, 3);
  assert.equal(R.matches('a', '', 'aaa').matches.length, 1); // no g flag: first match only, like JS
  assert.equal(R.matches('a', 'g', 'a'.repeat(50), 10).truncated, true);
});

test('segments and replace', () => {
  const t = 'call 91234567 now';
  const s = R.segments(t, R.matches('\\d+', 'g', t).matches);
  assert.deepEqual(s.map(x => x.match), [false, true, false]);
  assert.equal(R.replace('(\\d{4})-(\\d{2})', 'g', '2027-01', '$2/$1').text, '01/2027');
});

test('explain', () => {
  const e = R.explain('^\\d{3,}[a-z]+?(?:x|y)$');
  const texts = e.map(x => x.text);
  assert.equal(texts[0], 'start of text (or line with m flag)');
  assert.equal(texts[2], '… 3 or more times');
  assert.equal(texts[4], '… one or more times, as few as possible');
  assert.ok(texts.includes('start of a non-capturing group'));
  assert.deepEqual(R.explain('abc+').map(x => x.token), ['ab', 'c', '+']);
});

test('library patterns', () => {
  const lib = Object.fromEntries(R.LIBRARY.map(l => [l.name, l]));
  const m = (n, t) => R.matches(lib[n].pattern, lib[n].flags, t).matches.map(x => x.text);
  assert.deepEqual(m('Oman mobile (+968)', 'Call +968 91234567 or 72345678'), ['+968 91234567', '72345678']);
  assert.deepEqual(m('UAE mobile (+971)', '0501234567, +971551234567'), ['0501234567', '+971551234567']);
  assert.deepEqual(m('Hashtag (any language)', '#oman #ഓണം'), ['#oman', '#ഓണം']);
  for (const l of R.LIBRARY) assert.ok(R.compile(l.pattern, l.flags).ok, l.name);
});

test('line tests', () => {
  const r = R.testLines('^[79]\\d{7}$', 'g', '91234567\n72345678\n', '12345678\n9123456');
  assert.equal(r.total, 4); assert.equal(r.passed, 4);
  const bad = R.testLines('\\d+', '', 'abc', '42');
  assert.equal(bad.passed, 0); assert.deepEqual(bad.results.map(x => x.got), [false, true]);
  assert.equal(R.testLines('(', '', 'a', '').ok, false);
});

test('lint warnings', () => {
  assert.equal(R.lint('(a+)+$').length, 1);
  assert.match(R.lint('[A-z]+')[0], /A-Za-z/);
  assert.match(R.lint('a||b')[0], /empty alternative/);
  assert.match(R.lint('example.com').join(' '), /unescaped dot/);
  assert.deepEqual(R.lint('^\\d{4}$'), []);
});

test('code snippets', () => {
  assert.equal(R.snippet('js', 'a/b', 'gi'), 'const re = /a\\/b/gi;\nconst found = [...text.matchAll(re)].map(m => m[0]);');
  const py = R.snippet('python', '(?<y>\\d{4})-\\k<y>', 'im');
  assert.match(py, /re\.compile\(r'''\(\?P<y>\\d\{4\}\)-\(\?P=y\)''', re\.IGNORECASE \| re\.MULTILINE\)/);
  assert.match(R.snippet('php', "it's", 'gu'), /\$pattern = '\/it\\'s\/u';\npreg_match_all/);
  assert.match(R.snippet('java', '\\d+', 'i'), /Pattern\.compile\("\\\\d\+", Pattern\.CASE_INSENSITIVE\)/);
  assert.match(R.snippet('csharp', 'say "hi"', ''), /new Regex\(@"say ""hi"""\)/);
});

test('share state and split', () => {
  const st = { pattern: '\\d+', flags: 'gu', text: 'ഓണം 2027 #മലയാളം', repl: '[$&]' };
  assert.deepEqual(R.decodeState('#' + R.encodeState(st)), st);
  assert.equal(R.decodeState('#!!'), null);
  assert.deepEqual(R.split('\\s*,\\s*', '', 'a , b,c').parts, ['a', 'b', 'c']);
  assert.ok(R.LIBRARY.length >= 18);
  assert.deepEqual(R.matches(R.LIBRARY.find(l => l.name.startsWith('Duplicate')).pattern, 'gi', 'the the cat').matches.map(m => m.text), ['the the']);
});
