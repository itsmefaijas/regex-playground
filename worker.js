/* Runs matching off the main thread so a runaway pattern can be stopped. */
importScripts('regex.js');
self.onmessage = function (e) {
  var d = e.data, r = self.RX.matches(d.pattern, d.flags, d.text, 1000);
  var rep = d.repl != null ? self.RX.replace(d.pattern, d.flags, d.text, d.repl) : null;
  self.postMessage({ id: d.id, result: r, replaced: rep });
};
