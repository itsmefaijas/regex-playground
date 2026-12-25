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
