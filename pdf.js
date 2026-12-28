/* Selut's PDF report. Builds a plain PDF (version 1.4) in plain JavaScript, with no library and no network request:
   the file is made on the device, like everything else Selut does. It is the same report as the JSON download,
   laid out to read: the level and score, the visit (first or return), each check with what is failing and why,
   the rules for the chosen region, and the clicks if they were counted.

   Only the two standard fonts are used (Helvetica and Helvetica-Bold), so the file stays small and opens anywhere.
   Text is encoded as WinAnsi (Latin-1 plus curly quotes, dashes and the ellipsis); anything outside it becomes '?'. */

var SELUT_PDF_WIDTHS = {
  /* Character widths for codes 32-126, in units of 1/1000 em, from the standard Helvetica metrics. Anything else is 556. */
  regular: '278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584'.split(',').map(Number),
  bold: '278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584'.split(',').map(Number)
};

/* Unicode characters WinAnsi writes differently from their code point. Everything else outside Latin-1 becomes '?'. */
var SELUT_PDF_WINANSI = { '\u20AC': 0x80, '\u201A': 0x82, '\u0192': 0x83, '\u201E': 0x84, '\u2026': 0x85, '\u2020': 0x86, '\u2021': 0x87,
  '\u02C6': 0x88, '\u2030': 0x89, '\u0160': 0x8A, '\u2039': 0x8B, '\u0152': 0x8C, '\u017D': 0x8E, '\u2018': 0x91, '\u2019': 0x92,
  '\u201C': 0x93, '\u201D': 0x94, '\u2022': 0x95, '\u2013': 0x96, '\u2014': 0x97, '\u02DC': 0x98, '\u2122': 0x99,
  '\u0161': 0x9A, '\u203A': 0x9B, '\u0153': 0x9C, '\u017E': 0x9E, '\u0178': 0x9F };

function selutPdfBytes(text) {
  var out = [];
  for (var i = 0; i < text.length; i++) {
    var c = text.charCodeAt(i), b;
    if (c < 128 || (c >= 160 && c <= 255)) b = c;
    else if (SELUT_PDF_WINANSI[text[i]] !== undefined) b = SELUT_PDF_WINANSI[text[i]];
    else b = 63; /* '?' */
    out.push(b);
  }
  return out;
}

function selutPdfEscape(bytes) {
  var out = [];
  bytes.forEach(function (b) { if (b === 92 || b === 40 || b === 41) out.push(92); out.push(b); });
  return out;
}

function selutPdfTextWidth(text, bold, size) {
  var table = bold ? SELUT_PDF_WIDTHS.bold : SELUT_PDF_WIDTHS.regular, w = 0;
  for (var i = 0; i < text.length; i++) {
    var c = text.charCodeAt(i);
    w += (c >= 32 && c <= 126) ? table[c - 32] : 556;
  }
  return w * size / 1000;
}

function selutPdfWrap(text, bold, size, maxWidth) {
  var words = text.split(/\s+/).filter(Boolean), lines = [], line = '';
  words.forEach(function (word) {
    var test = line ? line + ' ' + word : word;
    if (selutPdfTextWidth(test, bold, size) <= maxWidth) { line = test; return; }
    if (line) lines.push(line);
    /* one very long word (a web address, say): split it rather than letting it run off the page */
    while (selutPdfTextWidth(word, bold, size) > maxWidth) {
      var cut = 1;
      while (cut < word.length && selutPdfTextWidth(word.slice(0, cut + 1), bold, size) <= maxWidth) cut++;
      lines.push(word.slice(0, cut)); word = word.slice(cut);
    }
    line = word;
  });
  if (line) lines.push(line);
  return lines;
}

function selutPdfDate(iso) {
  var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.getUTCDate() + ' ' + months[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + ', ' +
    ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2) + ' (UTC)';
}

var SELUT_PDF_STATUS = { clear: 'Clear', cloudy: 'Mostly clear', muddy: 'Muddy', sludge: 'Sludge', unknown: 'Not measured' };

/* A tiny PDF writer: pages of drawing commands, then the cross-reference table. */
function selutPdfBuild(pages) {
  var bytes = [], offsets = [0];
  function push() { for (var i = 0; i < arguments.length; i++) { var a = arguments[i]; if (typeof a === 'string') for (var j = 0; j < a.length; j++) bytes.push(a.charCodeAt(j) & 255); else bytes.push(a); } }
  function obj(n, body) { offsets[n] = bytes.length; push(n + ' 0 obj\n' + body + '\nendobj\n'); }
  push('%PDF-1.4\n');
  var pageCount = pages.length, firstPageObj = 5, id = firstPageObj;
  var kids = [];
  pages.forEach(function () { kids.push((id) + ' 0 R'); id += 2; });
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + pageCount + ' >>');
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  id = firstPageObj;
  pages.forEach(function (content, i) {
    obj(id, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + (id + 1) + ' 0 R >>');
    offsets[id + 1] = bytes.length;
    push((id + 1) + ' 0 obj\n<< /Length ' + content.length + ' >>\nstream\n');
    content.forEach(function (b) { bytes.push(b); });
    push('\nendstream\nendobj\n');
    id += 2;
  });
  var xrefAt = bytes.length, total = id;
  push('xref\n0 ' + total + '\n0000000000 65535 f \n');
  for (var n = 1; n < total; n++) { var s = ('0000000000' + offsets[n]).slice(-10); push(s + ' 00000 n \n'); }
  push('trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xrefAt + '\n%%EOF\n');
  return new Uint8Array(bytes);
}

/* Builds the report PDF from the same report object as the JSON download. Returns a Uint8Array. */
function selutReportPdf(report) {
  var W = 595.28, H = 841.89, M = 48, CW = W - 2 * M, TOP = H - 48, BOTTOM = 56;
  var pages = [], draws = [], rects = [], y = TOP, pageNo = 1;
  function font(bold) { return bold ? '/F2' : '/F1'; }
  /* flushPage turns the recorded draws and rectangles for one page into content-stream bytes */
  function flushPage() {
    var out = [];
    rects.forEach(function (r) {
      var s = r.rgb + ' rg ' + r.x.toFixed(2) + ' ' + r.y.toFixed(2) + ' ' + r.w.toFixed(2) + ' ' + r.h.toFixed(2) + ' re f\n';
      for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i) & 255);
    });
    draws.forEach(function (d) {
      var s = d.rgb + ' rg BT ' + d.f + ' ' + d.size + ' Tf ' + d.x.toFixed(2) + ' ' + d.y.toFixed(2) + ' Td (';
      for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i) & 255);
      selutPdfEscape(selutPdfBytes(d.text)).forEach(function (b) { out.push(b); });
      var e = ') Tj ET\n';
      for (var j = 0; j < e.length; j++) out.push(e.charCodeAt(j) & 255);
    });
    pages.push(out);
  }
  function draw(f, size, x, yy, text, rgb) { draws.push({ f: f, size: size, x: x, y: yy, text: text, rgb: rgb || '0 0 0' }); }
  function rect(rgb, x, yy, w, h) { rects.push({ rgb: rgb, x: x, y: yy, w: w, h: h }); }
  function footer() { draw('/F1', 9, M, 34, 'Selut — privacy sludge check  ·  page ' + pageNo, '0.42 0.38 0.34'); }
  function newPage() { footer(); flushPage(); draws = []; rects = []; pageNo++; y = TOP; }
  function need(h) { if (y - h < BOTTOM) newPage(); }
  function para(text, size, bold, gap) {
    size = size || 11;
    selutPdfWrap(text, bold, size, CW).forEach(function (ln) {
      need(size * 1.5); draw(font(bold), size, M, y - size, ln); y -= size * 1.5;
    });
    y -= gap || 0;
  }
  function heading(text) { need(30); y -= 8; draw('/F2', 13, M, y - 13, text); y -= 22; }
  function rule() { need(8); rect('0.85 0.80 0.74', M, y - 1, CW, 0.75); y -= 12; }

  var r = report.result, a = report.analysis;
  /* title */
  draw('/F2', 18, M, y - 18, 'Selut: privacy sludge check'); y -= 26;
  draw('/F1', 11, M, y - 11, a.host + '  ·  checked ' + selutPdfDate(a.checkedAt), '0.42 0.38 0.34'); y -= 18;
  rule();
  /* the visit: first or return. This is the state the check was made in, and it changes what the result means. */
  var first = !a.answeredBefore;
  var visitText = first
    ? 'First visit: no earlier answer to this site’s banner was found on this device, so this is the site as a new visitor meets it.'
    : 'Return visit: you may have answered this site’s banner before. The banner may not be shown on this visit, and tracking may reflect that earlier choice. For the first-visit experience, check the site in a private window.';
  var visitLines = selutPdfWrap(visitText, true, 11, CW - 16);
  var boxH = visitLines.length * 16.5 + 16;
  need(boxH + 8);
  rect(first ? '0.89 0.96 0.94' : '0.96 0.91 0.85', M, y - boxH, CW, boxH);
  var vy = y - 8;
  visitLines.forEach(function (ln) { draw('/F2', 11, M + 8, vy - 11, ln); vy -= 16.5; });
  y -= boxH + 14;
  /* verdict */
  draw('/F2', 15, M, y - 15, r.levelName + (r.score === null ? '' : ' — ' + r.score + ' / 100')); y -= 22;
  para(r.summary, 11, false, 4);
  /* the checks */
  heading('What Selut found');
  r.checks.forEach(function (c) {
    need(40);
    draw('/F2', 11, M, y - 11, (SELUT_PDF_STATUS[c.status] || c.status) + ': ' + c.title); y -= 17;
    para(c.detail, 11, false, 0);
    para('Why it matters: ' + c.why, 11, false, 8);
  });
  /* the rules */
  if (report.rules) {
    heading('Rules for visitors in ' + report.rules.region);
    para(report.rules.summary || '', 11, false, 4);
    report.rules.items.forEach(function (it) {
      para('•  [' + (SELUT_PDF_STATUS[it.status] || it.status) + ']  ' + it.text, 11, false, 2);
    });
    para('Checked ' + (report.rules.checked || '') + '. General guidance, not legal advice.', 10, false, 4);
  }
  /* the clicks */
  heading('Clicks counted');
  if (report.clicks && report.clicks.refuse && report.clicks.accept) {
    para('Refusing: ' + report.clicks.refuse.clicks + (report.clicks.refuse.clicks === 1 ? ' click' : ' clicks') + ' in ' + report.clicks.refuse.seconds + ' s. Accepting: ' + report.clicks.accept.clicks + (report.clicks.accept.clicks === 1 ? ' click' : ' clicks') + ' in ' + report.clicks.accept.seconds + ' s.', 11, false, 4);
  } else {
    para('Clicks were not counted for this check.', 11, false, 4);
  }
  if (report.comparison && report.visits && Object.keys(report.visits).length) {
    heading('Before and after');
    para(report.comparison.text, 11, false, 4);
    [['before', 'Before choosing'], ['refuse', 'After refusing'], ['accept', 'After accepting']].forEach(function (s) {
      var v = report.visits[s[0]]; if (v) para('•  ' + s[1] + ', ' + selutPdfDate(v.at) + ': trackers ' + (v.trackers.join(', ') || 'none seen') + '; ' + v.cookies.length + ' cookies; ' + v.storage.length + ' storage entries.', 11, false, 2);
    });
  }
  /* footer note */
  rule();
  para('Checked with Selut ' + (report.version || '') + ', on this device. Results are a snapshot; banners can differ by country and over time.', 10, false, 0);
  footer(); flushPage();
  return selutPdfBuild(pages);
}

if (typeof module !== 'undefined' && module.exports) module.exports = { selutReportPdf: selutReportPdf, selutPdfBytes: selutPdfBytes };
