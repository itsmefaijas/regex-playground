# Regex Playground

Test JavaScript regular expressions with live highlighting, see every capture group, preview replacements, and read what the pattern means in plain English. Includes ready patterns for Gulf and Indian phone numbers, GCC IBANs, Arabic and Malayalam text.

**Live demo:** https://itsmefaijas.github.io/regex-playground/

## Features

- Live match highlighting and match count
- Table of matches with positions, numbered and named groups
- Replace preview with `$1`, `$<name>`, `$&`
- Plain-English explainer for common syntax (classes, groups, look-arounds, quantifiers, anchors, Unicode properties)
- Ready patterns: email, Oman/UAE/India mobile, URL, dates, GCC IBAN, any-language hashtag, Arabic and Malayalam letters, hex colour, IPv4
- Runaway patterns (like `(a+)+$`) are stopped after 1.5 seconds: matching runs in a Web Worker
- Saves your last pattern and text on the device

## Use it in code

```js
const RX = require('./regex.js');
RX.matches('(?<y>\\d{4})-\\d{2}', 'g', 'on 2027-01');  // { ok: true, matches: [...] }
RX.explain('^\\d{3,}$');                               // [{ token: '^', text: 'start of text…' }, …]
```

## Run locally

Serve the folder (for example `npx serve` or `python3 -m http.server`) so the Web Worker can load; opened as a file it still works, without the time limit. Tests: `node --test` (Node 18+).

## License

MIT © Faijas Thacharakkal
