(function () {
  'use strict';
  var R = window.RX, $ = function (id) { return document.getElementById(id); }, KEY = 'regex-playground-v1';
  var st = { pattern: '(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})', flags: 'g', text: 'Invoice 2027-01-15 paid on 2027-02-03.\nCall +968 91234567 or email hello@example.com', repl: '$<day>/$<month>/$<year>' };
  try { var s = JSON.parse(localStorage.getItem(KEY)); if (s) st = Object.assign(st, s); } catch (e) {}
  ['pattern', 'flags', 'text', 'repl'].forEach(function (k) { $(k).value = st[k]; });
  R.LIBRARY.forEach(function (l, i) { var o = document.createElement('option'); o.value = i; o.textContent = l.name; $('lib').appendChild(o); });
  var worker = null, seq = 0, timer = null;
  try { if (window.Worker && location.protocol !== 'file:') worker = new Worker('worker.js'); } catch (e) { worker = null; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function show(res, rep, text) {
    $('err').hidden = true;
    if (!res.ok) { $('err').textContent = res.message; $('err').hidden = false; $('count').textContent = ''; $('hl').textContent = text; $('tableBox').textContent = ''; $('replOut').textContent = ''; return; }
    var list = res.matches;
    $('count').textContent = list.length + (res.truncated ? '+' : '') + ' match' + (list.length === 1 ? '' : 'es');
    var hl = $('hl'); hl.textContent = '';
    R.segments(text, list).forEach(function (s) { if (s.match) hl.appendChild(el('mark', s.n % 2 ? 'alt' : '', s.text)); else hl.appendChild(document.createTextNode(s.text)); });
    var box = $('tableBox'); box.textContent = '';
    if (list.length) {
      var t = el('table'), head = el('tr'), ng = list[0].groups.length;
      ['#', 'Match', 'Position'].concat(list[0].groups.map(function (_, i) { return 'Group ' + (i + 1); })).forEach(function (h) { head.appendChild(el('th', null, h)); });
      t.appendChild(head);
      list.slice(0, 200).forEach(function (m, i) {
        var tr = el('tr');
        [String(i + 1), JSON.stringify(m.text), m.index + '–' + m.end].concat(m.groups.map(function (g) { return g == null ? '—' : JSON.stringify(g); })).forEach(function (c) { tr.appendChild(el('td', null, c)); });
        t.appendChild(tr);
      });
      box.appendChild(t);
      if (list[0].named) box.appendChild(el('p', 'note', 'Named groups: ' + Object.keys(list[0].named).join(', ')));
      if (ng === 0) box.appendChild(el('p', 'note', 'No capture groups in this pattern.'));
    }
    $('replOut').textContent = rep && rep.ok ? rep.text : '';
  }
  function explain() {
    var ol = $('explain'); ol.textContent = '';
    R.explain($('pattern').value).forEach(function (x) { var li = el('li'); li.appendChild(el('code', null, x.token)); li.appendChild(document.createTextNode(x.text)); ol.appendChild(li); });
  }
  function run() {
    st = { pattern: $('pattern').value, flags: $('flags').value.replace(/[^dgimsuvy]/g, ''), text: $('text').value, repl: $('repl').value };
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
    explain();
    if (!worker) return show(R.matches(st.pattern, st.flags, st.text), R.replace(st.pattern, st.flags, st.text, st.repl), st.text);
    var id = ++seq; clearTimeout(timer);
    timer = setTimeout(function () {
      if (id !== seq) return;
      worker.terminate(); worker = new Worker('worker.js'); worker.onmessage = onMsg;
      $('err').textContent = 'Stopped after 1.5 seconds: this pattern takes too long (often nested quantifiers like (a+)+).'; $('err').hidden = false;
    }, 1500);
    worker.postMessage({ id: id, pattern: st.pattern, flags: st.flags, text: st.text, repl: st.repl });
  }
  function onMsg(e) { if (e.data.id !== seq) return; clearTimeout(timer); show(e.data.result, e.data.replaced, st.text); }
  if (worker) worker.onmessage = onMsg;
  $('lib').addEventListener('change', function () { var l = R.LIBRARY[$('lib').value]; if (!l) return; $('pattern').value = l.pattern; $('flags').value = l.flags; run(); });
  ['pattern', 'flags', 'text', 'repl'].forEach(function (k) { $(k).addEventListener('input', run); });
  $('copyRepl').addEventListener('click', function () { if (navigator.clipboard) navigator.clipboard.writeText($('replOut').textContent); });
  run();
})();
