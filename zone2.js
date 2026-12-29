/* Zone 2 + daily RHR-nudge helpers. Pure functions, no DOM. Used by app.js and the tests. */
(function (root) {
  'use strict';

  var DEFAULT_MIN = 30;
  var DEFAULT_TARGET = 3;
  var FINISHER = 'Zone 2 finisher: 20\u201330 min incline walk or arms-free bike, conversational pace (~130\u2013145 bpm). No rower/SkiErg.';
  var NUDGES = [
    'Last meal 3+ hrs before bed tonight \u2014 late eating raises overnight HR.',
    'Skip drinks tonight \u2014 alcohol spikes overnight HR.',
    'Cool room tonight (65\u201368\u00b0F) for lower RHR.',
    'Nasal breathing on zone 2 keeps the pace honest.',
    'Same bedtime as last night.'
  ];

  function pad(n) { return String(n).padStart(2, '0'); }
  function addDays(iso, n) {
    var p = String(iso).split('-').map(Number);
    var d = new Date(p[0], p[1] - 1, p[2]);
    d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function isLogged(l) { return !!(l && l.z2At); }

  function isLegDay(day, exercises) {
    var text = ((day && ((day.id || '') + ' ' + (day.name || '') + ' ' + (day.focus || ''))) || '').toLowerCase();
    if (/\b(quads?|hams?|glutes?)\b/.test(text)) return true;
    var i, ex;
    for (i = 0; i < (exercises || []).length; i++) {
      ex = exercises[i];
      if (ex && (ex.cat === 'quads' || ex.cat === 'hams' || ex.cat === 'hips')) return true;
    }
    return false;
  }

  function nudgeIndex(iso, n) {
    n = n || NUDGES.length;
    var p = String(iso).slice(0, 10).split('-').map(Number);
    if (!p[0]) return 0;
    var days = Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - Date.UTC(2020, 0, 1)) / 864e5);
    return ((days % n) + n) % n;
  }

  function nudgeOf(iso) { return NUDGES[nudgeIndex(iso)]; }

  function showNudge(iso, opts) {
    opts = opts || {};
    if (opts.nudgeOn === false) return false;
    if (opts.today && iso !== opts.today) return false;
    if (opts.dismissed && opts.dismissed === iso) return false;
    return true;
  }

  function warmupMinutes(l) {
    var m = l && l.z2Warmup ? parseFloat(l.z2Warmup.min) : 0;
    return isFinite(m) && m > 0 ? m : 0;
  }

  function weekStats(logs, iso, target) {
    target = target == null ? DEFAULT_TARGET : target;
    var start = addDays(iso, -6), sessions = 0, minutes = 0, withMin = 0, warmups = 0, warmMins = 0;
    Object.keys(logs || {}).forEach(function (k) {
      var l = logs[k];
      if (k < start || k > iso) return;
      var logged = isLogged(l), wm = warmupMinutes(l);
      if (!logged && !wm) return;
      // The existing tracker counts at most one Zone 2 session per day.
      sessions++;
      var hadMin = false;
      if (logged) {
        var m = parseFloat(l.z2Min);
        if (isFinite(m) && m > 0) { minutes += m; hadMin = true; }
      }
      if (wm) { minutes += wm; warmups++; warmMins += wm; hadMin = true; }
      if (hadMin) withMin++;
    });
    return { start: start, end: iso, sessions: sessions, minutes: minutes, withMin: withMin, warmups: warmups, warmupMinutes: warmMins, target: target };
  }

  function minutesLine(w) {
    w = w || {};
    return 'Zone 2 this week: ' + (w.minutes || 0) + ' min';
  }

  function weekLine(w) {
    w = w || {};
    var target = w.target == null ? DEFAULT_TARGET : w.target;
    var line = 'Zone 2: ' + (w.sessions || 0) + ' of ' + target + ' sessions';
    if (w.withMin && w.minutes) line += ' (' + w.minutes + ' min)';
    return line;
  }

  function counterLine(w) {
    w = w || {};
    var target = w.target == null ? DEFAULT_TARGET : w.target;
    return 'Zone 2: ' + (w.sessions || 0) + '/' + target + ' this week';
  }

  var api = {
    warmupMinutes: warmupMinutes, minutesLine: minutesLine,
    DEFAULT_MIN: DEFAULT_MIN, DEFAULT_TARGET: DEFAULT_TARGET, FINISHER: FINISHER, NUDGES: NUDGES,
    addDays: addDays, isLogged: isLogged, isLegDay: isLegDay,
    nudgeIndex: nudgeIndex, nudgeOf: nudgeOf, showNudge: showNudge,
    weekStats: weekStats, weekLine: weekLine, counterLine: counterLine
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ZONE2 = api;
})(this);
