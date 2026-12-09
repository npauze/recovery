/* Checkup prep helpers. Pure functions, no DOM. Used by app.js and the tests. */
(function (root) {
  'use strict';

  var QUESTIONS = [
    'Is urolithin A worth taking for recovery?',
    'When can I stop wearing the brace / start weaning it?',
    'When can I start loading the left arm beyond 10 lb, and what\'s the progression?',
    'Any limits on pulling/pressing with the right arm or cardio?',
    'When can I start using a real jump rope?'
  ];
  var JUMP_ROPE_Q = QUESTIONS[4];
  var CAP_Q_OLD = 'When can I start loading the left arm beyond ~8 lb, and what\'s the progression?';
  var CAP_Q_NEW = QUESTIONS[2];

  function shortDate(iso) {
    if (!iso) return '';
    var p = String(iso).slice(0, 10).split('-').map(Number);
    if (p.length < 3 || !p[0]) return '';
    return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function fmtClock(ts) {
    if (!ts) return '';
    var d = ts instanceof Date ? ts : new Date(ts);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }

  function addDays(iso, n) {
    var p = String(iso).split('-').map(Number);
    var d = new Date(p[0], p[1] - 1, p[2]);
    d.setDate(d.getDate() + n);
    function pad(x) { return String(x).padStart(2, '0'); }
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function num(v) {
    if (v === '' || v == null) return null;
    var n = parseFloat(String(v).replace(',', '.'));
    return isFinite(n) ? n : null;
  }

  function emptyExt() {
    return { straight: false, short: '', at: '', bestStraight: false, bestShort: '', bestAt: '' };
  }
  function emptyRange() {
    return { value: '', unit: 'deg', at: '', best: '', bestUnit: 'deg', bestAt: '' };
  }

  function seed() {
    return {
      ext: emptyExt(),
      flex: Object.assign(emptyRange(), { unit: 'deg', bestUnit: 'deg' }),
      sup: Object.assign(emptyRange(), { unit: 'pct', bestUnit: 'pct' }),
      pro: Object.assign(emptyRange(), { unit: 'pct', bestUnit: 'pct' }),
      symptoms: '',
      questions: QUESTIONS.map(function (t, i) { return { id: 'cq' + (i + 1), text: t }; })
    };
  }

  function cleanQ(q, i) {
    if (typeof q === 'string') return { id: 'cq' + (i + 1), text: q };
    return { id: (q && q.id) || ('cq' + (i + 1)), text: q && q.text != null ? String(q.text) : '' };
  }

  function mergeExt(x) {
    return Object.assign(emptyExt(), x && typeof x === 'object' ? x : {});
  }
  function mergeRange(x, fallbackUnit) {
    var r = Object.assign(emptyRange(), { unit: fallbackUnit || 'deg', bestUnit: fallbackUnit || 'deg' }, x && typeof x === 'object' ? x : {});
    if (r.unit !== 'pct') r.unit = 'deg';
    if (r.bestUnit !== 'pct') r.bestUnit = r.bestUnit ? 'deg' : r.unit;
    return r;
  }

  function normalize(p) {
    var b = seed();
    if (!p || typeof p !== 'object') return b;
    return {
      ext: mergeExt(p.ext),
      flex: mergeRange(p.flex, 'deg'),
      sup: mergeRange(p.sup, 'pct'),
      pro: mergeRange(p.pro, 'pct'),
      symptoms: p.symptoms != null ? String(p.symptoms) : '',
      questions: Array.isArray(p.questions) ? p.questions.map(cleanQ) : b.questions
    };
  }

  function hasJumpRopeQuestion(questions) {
    return (questions || []).some(function (q) {
      var text = (typeof q === 'string' ? q : (q && q.text) || '').trim().toLowerCase();
      return text === JUMP_ROPE_Q.toLowerCase() || /jump rope/.test(text);
    });
  }

  // Append the jump-rope question once. Never duplicates, never rewrites existing items.
  function ensureJumpRopeQuestion(prep) {
    var out = normalize(prep);
    if (!hasJumpRopeQuestion(out.questions)) {
      out.questions.push({ id: 'cq-jumprope', text: JUMP_ROPE_Q });
    }
    return out;
  }

  // Visible and expanded on the home screen through the end of the checkup day.
  function isOpen(today, checkup) {
    return !!(today && checkup && today <= checkup);
  }

  function recordExt(prep, opts, date) {
    prep = prep || (prep = seed());
    prep.ext = mergeExt(prep.ext);
    var straight = !!(opts && opts.straight);
    var short = num(opts && opts.short);
    if (straight || short === 0) {
      prep.ext.straight = true;
      prep.ext.short = 0;
      if (date) prep.ext.at = date;
      prep.ext.bestStraight = true;
      prep.ext.bestShort = 0;
      if (!prep.ext.bestAt) prep.ext.bestAt = date || prep.ext.at || '';
    } else if (short != null) {
      prep.ext.straight = false;
      prep.ext.short = short;
      if (date) prep.ext.at = date;
      if (!prep.ext.bestStraight && (prep.ext.bestShort === '' || prep.ext.bestShort == null || short < num(prep.ext.bestShort))) {
        prep.ext.bestShort = short;
        prep.ext.bestAt = date || prep.ext.at || '';
      }
    } else {
      prep.ext.straight = false;
      prep.ext.short = '';
    }
    return prep;
  }

  function recordRange(prep, key, value, unit, date) {
    prep = prep || seed();
    var fallback = key === 'flex' ? 'deg' : 'pct';
    prep[key] = mergeRange(prep[key], fallback);
    var m = prep[key];
    unit = unit === 'pct' ? 'pct' : (unit === 'deg' ? 'deg' : m.unit);
    m.unit = unit;
    var v = num(value);
    if (v == null) { m.value = ''; return prep; }
    m.value = v;
    if (date) m.at = date;
    var better = (m.best === '' || m.best == null || m.bestUnit !== unit) ? true : v > num(m.best);
    if (better) { m.best = v; m.bestUnit = unit; m.bestAt = date || m.at || ''; }
    return prep;
  }

  function extText(m, kind) {
    m = m || {};
    if (kind === 'best') {
      if (m.bestStraight) return 'fully straight' + (m.bestAt ? ' (' + shortDate(m.bestAt) + ')' : '');
      if (m.bestShort !== '' && m.bestShort != null) return m.bestShort + '\u00b0 short of straight' + (m.bestAt ? ' (' + shortDate(m.bestAt) + ')' : '');
      return '';
    }
    if (m.straight || m.short === 0) return 'fully straight' + (m.at ? ' (logged ' + shortDate(m.at) + ')' : '');
    if (m.short !== '' && m.short != null) return m.short + '\u00b0 short of straight' + (m.at ? ' (logged ' + shortDate(m.at) + ')' : '');
    return 'not logged yet';
  }

  function unitSuffix(u) { return u === 'pct' ? '%' : '\u00b0'; }

  function rangeText(m, kind) {
    m = m || {};
    if (kind === 'best') {
      if (m.best === '' || m.best == null) return '';
      return m.best + unitSuffix(m.bestUnit || m.unit) + (m.bestAt ? ' (' + shortDate(m.bestAt) + ')' : '');
    }
    if (m.value === '' || m.value == null) return 'not logged yet';
    return m.value + unitSuffix(m.unit) + (m.at ? ' (logged ' + shortDate(m.at) + ')' : '');
  }

  function romWindow(logs, endIso, days) {
    days = days || 14;
    var start = addDays(endIso, -(days - 1));
    var romDays = 0, romSessions = 0;
    Object.keys(logs || {}).forEach(function (k) {
      var l = logs[k];
      if (k >= start && k <= endIso && l && l.rom) { romDays++; romSessions += (+l.rom || 0); }
    });
    return { start: start, end: endIso, days: days, romDays: romDays, romSessions: romSessions };
  }

  function painWindow(logs, endIso, days, nameOf) {
    days = days || 14;
    var start = addDays(endIso, -(days - 1));
    var out = [];
    Object.keys(logs || {}).sort().forEach(function (k) {
      if (k < start || k > endIso) return;
      var l = logs[k];
      (l && l.entries || []).forEach(function (en) {
        if (!en || !en.pain) return;
        var name = nameOf ? nameOf(en) : (en.name || en.ex || 'Exercise');
        out.push({ name: name, date: k, dateLabel: shortDate(k) });
      });
    });
    return out;
  }

  function format(o) {
    o = o || {};
    var lines = [];
    lines.push('Checkup prep' + (o.checkupLabel ? ' \u2014 ' + o.checkupLabel : ''));
    if (o.todayLabel) lines.push('Updated ' + o.todayLabel);
    lines.push('');
    lines.push('Left-arm ROM bests');
    function meas(label, current, best) {
      lines.push('  ' + label + ': ' + (current || 'not logged yet'));
      if (best && current !== 'not logged yet') lines.push('    Best: ' + best);
    }
    meas('Elbow extension', o.ext, o.extBest);
    meas('Flexion', o.flex, o.flexBest);
    meas('Supination', o.sup, o.supBest);
    meas('Pronation', o.pro, o.proBest);
    lines.push('');
    var rw = o.rom || {};
    var nDays = rw.days || 14;
    var romLine = 'ROM days logged (last ' + nDays + ' days): ' + (rw.romDays || 0) + ' of ' + nDays;
    if (rw.romSessions) romLine += ' (' + rw.romSessions + ' sessions)';
    lines.push(romLine);
    lines.push('');
    var pain = o.pain || [];
    if (!pain.length) lines.push('Pain flags (last ' + nDays + ' days): none');
    else lines.push('Pain flags (last ' + nDays + ' days): ' + pain.map(function (p) { return p.name + ' (' + p.dateLabel + ')'; }).join('; '));
    if (o.symptoms && String(o.symptoms).trim()) {
      lines.push('');
      lines.push('Symptoms / notes');
      lines.push(String(o.symptoms).trim());
    }
    var qs = (o.questions || []).map(function (q) { return (typeof q === 'string' ? q : (q && q.text) || '').trim(); }).filter(Boolean);
    if (qs.length) {
      lines.push('');
      lines.push('Questions for Carly');
      qs.forEach(function (q, i) { lines.push('  ' + (i + 1) + '. ' + q); });
    }
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  // v14: the left-arm limit moved from ~8 lb to 10 lb. Rewrite only the untouched seeded question;
  // anything he edited or wrote himself is left alone.
  function updateCapQuestion(prep) {
    var out = normalize(prep);
    out.questions.forEach(function (q) { if (q.text === CAP_Q_OLD) q.text = CAP_Q_NEW; });
    return out;
  }

  var api = {
    updateCapQuestion: updateCapQuestion, CAP_Q_OLD: CAP_Q_OLD,
    QUESTIONS: QUESTIONS, JUMP_ROPE_Q: JUMP_ROPE_Q, seed: seed, normalize: normalize,
    hasJumpRopeQuestion: hasJumpRopeQuestion, ensureJumpRopeQuestion: ensureJumpRopeQuestion, isOpen: isOpen,
    shortDate: shortDate, fmtClock: fmtClock, addDays: addDays,
    recordExt: recordExt, recordRange: recordRange,
    extText: extText, rangeText: rangeText,
    romWindow: romWindow, painWindow: painWindow, format: format
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CHECKUP = api;
})(this);
