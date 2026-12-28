// ==UserScript==
// @name         PW Studyparcham • Liquid Glass Bottom Dock
// @namespace    https://pw.studyparcham.in/
// @version      2.9.1
// @description  Phone, tablet & desktop-ready v2.9.1 iOS-26 Liquid Glass pill dock for PW Studyparcham with swipe-down bottom sheet, 3-level Sir → Chapter → Lecture Progress Tracker, Watch History, Weekly Schedule, Themes, Multi-BG Shuffle & synced Player Settings. Excludes /player completely.
// @match        https://pw.studyparcham.in/*
// @exclude      *://pw.studyparcham.in/player*
// @exclude      *://pw.studyparcham.in/*player.html*
// @exclude      *://pw.studyparcham.in/*videoId=*
// @exclude      *://pw.studyparcham.in/*vUrl=*
// @exclude      *://pw.studyparcham.in/*lectureId=*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';
  if (/\/player|player\.html|[?&](videoid|vurl|lectureid)=/i.test(window.location.href || '')) return;

/* === src/01-core-store.js === */
/*!
 * PW StudyParcham Dock v2.0 — Core Store, Theme, PlayerHook, Bridge, Icons, UI, Utils
 * Module: 01-core-store.js (non-invasive, zero-dependency)
 */
(function () {
  'use strict';
  var PWSP = (window.PWSP = window.PWSP || {});
  var STORAGE_KEY = 'pwsp_dock_state_v1', CORE_STYLE_ID = 'pwsp-core-styles', BG_ID = 'pwsp-bg-layer';
  var TOAST_ID = 'pwsp-toast-container', MODAL_ID = 'pwsp-confirm-modal';
  var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  function isObj(v) { return Object.prototype.toString.call(v) === '[object Object]'; }
  function clone(v) { if (Array.isArray(v)) return v.map(clone); if (!isObj(v)) return v; var o = {}; for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k)) o[k] = clone(v[k]); return o; }
  function merge(a, b) { var o = isObj(a) ? clone(a) : {}; if (!isObj(b)) return o; for (var k in b) { if (!Object.prototype.hasOwnProperty.call(b, k) || k === '__proto__' || k === 'constructor' || k === 'prototype') continue; o[k] = isObj(o[k]) && isObj(b[k]) ? merge(o[k], b[k]) : (b[k] !== undefined ? clone(b[k]) : o[k]); } return o; }
  function hexRgb(hex, fb) { var c = typeof hex === 'string' ? hex.trim().replace(/^#/, '') : ''; if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; return /^[0-9a-fA-F]{6}$/.test(c) ? parseInt(c.slice(0, 2), 16) + ', ' + parseInt(c.slice(2, 4), 16) + ', ' + parseInt(c.slice(4, 6), 16) : (fb || '56, 189, 248'); }
  function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64); }
  function normKind(k) { return (k === 'dpp' || k === 'dpps') ? 'dpps' : 'lectures'; }
  function normDay(d) { if (DAYS.indexOf(d) !== -1) return d; if (typeof d === 'string') { var s = d.trim().slice(0, 3); s = s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(); if (DAYS.indexOf(s) !== -1) return s; } return Utils.todayKey(); }

  function injectCoreStyles() {
    if (typeof document === 'undefined' || document.getElementById(CORE_STYLE_ID)) return;
    var el = document.createElement('style'); el.id = CORE_STYLE_ID;
    el.textContent = [
      ':root{--pwsp-accent:#38bdf8;--pwsp-accent2:#a855f7;--pwsp-accent-rgb:56,189,248;--pwsp-accent2-rgb:168,85,247;--pwsp-bg-surface:rgba(28,28,32,0.58);--pwsp-bg-surface-solid:#16161a;--pwsp-text:#f8fafc;--pwsp-text-muted:rgba(248,250,252,0.62);--pwsp-blur:24px;--pwsp-border:rgba(255,255,255,0.22);--pwsp-radius:9999px;--pwsp-glass-opacity:0.16;--pwsp-font-scale:1;--pwsp-player-accent:#38bdf8;}',
      '#' + BG_ID + '{position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden;background:#0b1120;}',
      '#' + BG_ID + ' .pwsp-bg-media{position:absolute;inset:-24px;background-position:center;background-size:cover;background-repeat:no-repeat;transition:background-image .4s ease,filter .25s ease;}',
      '#' + BG_ID + ' .pwsp-bg-overlay{position:absolute;inset:0;transition:background-color .25s ease;}',
      'body.pwsp-custom-bg,body.pwsp-custom-bg #app-container{background-color:transparent !important;--bg-body:transparent;}',
      'body.pwsp-no-glass #' + TOAST_ID + ' .pwsp-toast,body.pwsp-no-glass #' + MODAL_ID + ' .pwsp-modal-card{backdrop-filter:none !important;-webkit-backdrop-filter:none !important;background:var(--pwsp-bg-surface-solid) !important;}',
      '.pwsp-icon{display:inline-block;vertical-align:middle;flex-shrink:0;}',
      '#' + TOAST_ID + '{position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:2147483640;display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none;max-width:min(92vw,420px);font-family:"Reddit Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;}',
      '.pwsp-toast{pointer-events:auto;cursor:pointer;display:inline-flex;align-items:center;gap:8px;padding:9px 15px;border-radius:9999px;font-size:calc(13px * var(--pwsp-font-scale,1));font-weight:500;color:var(--pwsp-text);background:var(--pwsp-bg-surface);border:1px solid var(--pwsp-border);backdrop-filter:blur(var(--pwsp-blur)) saturate(180%);-webkit-backdrop-filter:blur(var(--pwsp-blur)) saturate(180%);box-shadow:0 10px 30px rgba(0,0,0,.3),inset 0 1px 0 rgba(255,255,255,.28);opacity:0;transform:translateY(-6px) scale(.97);transition:opacity .2s ease,transform .2s cubic-bezier(.22,1,.36,1);}',
      '.pwsp-toast.pwsp-show{opacity:1;transform:translateY(0) scale(1);}',
      '.pwsp-toast-dot{width:7px;height:7px;border-radius:999px;background:var(--pwsp-accent);flex-shrink:0;}',
      '.pwsp-toast[data-type="success"] .pwsp-toast-dot{background:#34d399;}.pwsp-toast[data-type="warn"] .pwsp-toast-dot{background:#fbbf24;}.pwsp-toast[data-type="error"] .pwsp-toast-dot{background:#f87171;}',
      '#' + MODAL_ID + '{position:fixed;inset:0;z-index:2147483645;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(2,6,23,.52);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);font-family:"Reddit Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;}',
      '#' + MODAL_ID + ' .pwsp-modal-card{width:100%;max-width:380px;padding:20px 22px;border-radius:24px;color:var(--pwsp-text);background:var(--pwsp-bg-surface);border:1px solid var(--pwsp-border);backdrop-filter:blur(var(--pwsp-blur)) saturate(180%);-webkit-backdrop-filter:blur(var(--pwsp-blur)) saturate(180%);box-shadow:0 24px 60px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.22);}',
      '#' + MODAL_ID + ' .pwsp-modal-title{margin:0 0 8px;font-size:calc(16px * var(--pwsp-font-scale,1));font-weight:600;}',
      '#' + MODAL_ID + ' .pwsp-modal-msg{margin:0 0 18px;font-size:calc(13.5px * var(--pwsp-font-scale,1));line-height:1.5;color:var(--pwsp-text-muted);}',
      '#' + MODAL_ID + ' .pwsp-modal-actions{display:flex;justify-content:flex-end;gap:8px;}',
      '#' + MODAL_ID + ' .pwsp-modal-btn{appearance:none;border:1px solid var(--pwsp-border);background:rgba(255,255,255,.08);color:var(--pwsp-text);font-size:13px;font-weight:500;padding:8px 16px;border-radius:9999px;cursor:pointer;}',
      '#' + MODAL_ID + ' .pwsp-modal-btn.pwsp-btn-primary{border-color:transparent;background:linear-gradient(135deg,var(--pwsp-accent),var(--pwsp-accent2));color:#fff;}',
      'body.pwsp-theater-mode video{max-height:82vh !important;width:100% !important;}',
      'body.pwsp-hide-watermark [class*="watermark"]{opacity:0 !important;pointer-events:none !important;}',
      'video::-webkit-media-controls-timeline{accent-color:var(--pwsp-player-accent);}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(el);
  }

  // Utils
  var Utils = {
    uid: function (p) { return (p ? p + '_' : '') + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7); },
    clamp: function (v, min, max) { var n = Number(v); return isNaN(n) ? min : (n < min ? min : (n > max ? max : n)); },
    escapeHtml: function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); },
    formatRelativeTime: function (ts) { var n = Number(ts); if (!n) return ''; var d = Math.max(0, Math.floor((Date.now() - n) / 1000)); if (d < 10) return 'just now'; if (d < 60) return d + 's ago'; if (d < 3600) return Math.floor(d / 60) + 'm ago'; if (d < 86400) return Math.floor(d / 3600) + 'h ago'; if (d < 604800) return Math.floor(d / 86400) + 'd ago'; try { return new Date(n).toLocaleDateString(); } catch (e) { return Math.floor(d / 86400) + 'd ago'; } },
    debounce: function (fn, ms) { var t = null, f = function () { var c = this, a = arguments; if (t) clearTimeout(t); t = setTimeout(function () { t = null; fn.apply(c, a); }, ms || 150); }; f.cancel = function () { if (t) { clearTimeout(t); t = null; } }; return f; },
    todayKey: function () { return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()]; },
    isValidUrl: function (u) { if (typeof u !== 'string') return false; var t = u.trim(); if (!t) return false; if (/^data:image\/[a-zA-Z0-9.+-]+;base64,/i.test(t)) return true; try { var p = new URL(t, window.location ? window.location.href : undefined); return p.protocol === 'http:' || p.protocol === 'https:'; } catch (e) { return false; } }
  };
  PWSP.Utils = Utils;

  // Store
  var DEFAULTS = {
    schemaVersion: 2,
    activeTab: null,
    dock: { position: 'bottom-center', offsetX: 0, offsetY: 16, scale: 1, opacity: 0.16, blur: 24, radius: 9999, showLabels: false, compact: false, autoHide: false, fullWidth: false, hideLegacySidebar: true, locked: false, avatarUrl: '' },
    theme: { preset: 'liquid-dark', accent: '#38bdf8', accent2: '#a855f7', liquidGlass: true, glassBlur: 24, glassTint: 0.16, glassBorderOpacity: 0.28, fontScale: 1 },
    bg: { mode: 'default', presetId: 'japan-4k', customUrls: [], activeIndex: 0, shuffleEnabled: false, shuffleIntervalMin: 5, overlayDim: 0.42, bgBlur: 0 },
    player: { defaultSpeed: 1, rememberSpeed: true, autoplayNext: true, skipSeconds: 10, defaultVolume: 1, playerAccent: '#38bdf8', theaterMode: false, hideWatermark: false, doubleTapSeek: true, keyboardShortcuts: true },
    myBatches: [], tracker: { batches: {} }, history: [],
    schedule: { Mon: [], Tue: [], Wed: [], Thu: [], Fri: [], Sat: [], Sun: [] }
  };
  function normState(raw) {
    var s = merge(DEFAULTS, isObj(raw) ? raw : {});
    if (isObj(raw) && Number(raw.schemaVersion || 1) < 2) {
      s.schemaVersion = 2;
      s.dock.showLabels = false;
      s.dock.radius = 9999;
      s.dock.blur = 24;
      s.dock.opacity = 0.16;
      s.dock.compact = false;
      s.dock.fullWidth = false;
      if (s.bg.mode === 'preset') s.bg.mode = 'default';
    }
    if ([null, 'my-batches', 'all-batches', 'tracker', 'settings'].indexOf(s.activeTab) === -1) s.activeTab = null;
    if (!Array.isArray(s.myBatches)) s.myBatches = []; if (!Array.isArray(s.history)) s.history = [];
    if (!isObj(s.tracker)) s.tracker = { batches: {} }; if (!isObj(s.tracker.batches)) s.tracker.batches = {};
    if (!Array.isArray(s.bg.customUrls)) s.bg.customUrls = []; if (!isObj(s.schedule)) s.schedule = {};
    for (var i = 0; i < DAYS.length; i++) if (!Array.isArray(s.schedule[DAYS[i]])) s.schedule[DAYS[i]] = [];
    return s;
  }
  var state = (function () { try { var r = window.localStorage.getItem(STORAGE_KEY); return r ? normState(JSON.parse(r)) : clone(DEFAULTS); } catch (e) { return clone(DEFAULTS); } })();
  var subs = [];
  function save(s) { try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch (e) {} }
  function emit(prev) { var list = subs.slice(); for (var i = 0; i < list.length; i++) try { list[i](state, prev); } catch (e) {} }
  var Store = {
    STORAGE_KEY: STORAGE_KEY,
    getDefaults: function () { return clone(DEFAULTS); },
    getState: function () { return state; },
    subscribe: function (fn) { if (typeof fn !== 'function') return function () {}; if (subs.indexOf(fn) === -1) subs.push(fn); return function () { Store.unsubscribe(fn); }; },
    unsubscribe: function (fn) { var i = subs.indexOf(fn); if (i !== -1) subs.splice(i, 1); },
    update: function (patchOrFn) {
      var prev = state, next;
      if (typeof patchOrFn === 'function') { var d = clone(state), r = patchOrFn(d); next = normState(isObj(r) && r !== d ? merge(state, r) : d); }
      else if (isObj(patchOrFn)) next = normState(merge(state, patchOrFn));
      else return state;
      state = next; save(state); emit(prev); return state;
    },
    exportJSON: function () { return JSON.stringify(state, null, 2); },
    importJSON: function (str) { var p = typeof str === 'string' ? JSON.parse(str) : str; if (!isObj(p)) throw new Error('Invalid state JSON'); var prev = state; state = normState(p); save(state); emit(prev); return state; },
    reset: function () { var prev = state; state = clone(DEFAULTS); save(state); emit(prev); return state; },
    addHistory: function (e) {
      if (!e) return null;
      var it = { id: e.id || Utils.uid('hist'), ts: Number(e.ts) || Date.now(), title: String(e.title || 'Untitled'), subtitle: e.subtitle ? String(e.subtitle) : '', batchId: e.batchId ? String(e.batchId) : '', url: e.url ? String(e.url) : '', kind: String(e.kind || e.type || 'view'), meta: isObj(e.meta) ? clone(e.meta) : {} };
      Store.update(function (d) { d.history = [it].concat(d.history.filter(function (h) { return h.id !== it.id && !(it.url && h.url === it.url && h.title === it.title); })).slice(0, 200); });
      return it;
    },
    clearHistory: function () { Store.update(function (d) { d.history = []; }); },
    addBatch: function (batch) {
      if (!batch) return null; var r = typeof batch === 'string' ? { name: batch } : batch;
      var id = String(r.id || slug(r.name) || Utils.uid('batch'));
      var rec = { id: id, name: String(r.name || 'Untitled Batch'), image: r.image || '', subtitle: r.subtitle || '', price: r.price || '', url: r.url || '', pinned: Boolean(r.pinned), source: r.source || 'manual', addedAt: Number(r.addedAt) || Date.now() };
      Store.update(function (d) {
        var i = d.myBatches.findIndex(function (b) { return String(b.id) === id; });
        if (i !== -1) { var ex = d.myBatches[i]; d.myBatches[i] = merge(ex, rec); d.myBatches[i].pinned = r.pinned !== undefined ? Boolean(r.pinned) : Boolean(ex.pinned); d.myBatches[i].addedAt = ex.addedAt || rec.addedAt; }
        else d.myBatches.push(rec);
      });
      return rec;
    },
    removeBatch: function (id) { var t = String(id); Store.update(function (d) { d.myBatches = d.myBatches.filter(function (b) { return String(b.id) !== t; }); }); },
    togglePinBatch: function (batch) { if (!batch) return false; var o = isObj(batch), id = String(o ? batch.id || slug(batch.name) : batch), pin = false; Store.update(function (d) { var i = d.myBatches.findIndex(function (b) { return String(b.id) === id; }); if (i !== -1) { d.myBatches[i].pinned = !d.myBatches[i].pinned; pin = d.myBatches[i].pinned; } else if (o) { d.myBatches.push({ id: id || Utils.uid('batch'), name: String(batch.name || 'Untitled Batch'), image: batch.image || '', subtitle: batch.subtitle || '', price: batch.price || '', url: batch.url || '', pinned: true, source: batch.source || 'pin', addedAt: Date.now() }); pin = true; } }); return pin; },
    ensureTrackerBatch: function (batchId, name) { var id = String(batchId || Utils.uid('tb')), out = null; Store.update(function (d) { var b = d.tracker.batches[id]; if (!b) b = d.tracker.batches[id] = { id: id, name: String(name || id), lectures: [], dpps: [], createdAt: Date.now() }; else { if (name && (!b.name || b.name === id)) b.name = String(name); if (!Array.isArray(b.lectures)) b.lectures = []; if (!Array.isArray(b.dpps)) b.dpps = []; } out = clone(b); }); return out; },
    addTrackerItem: function (batchId, kind, item) { var id = String(batchId || ''); if (!id) return null; var bk = normKind(kind), r = typeof item === 'string' ? { title: item } : (isObj(item) ? item : {}), rec = { id: String(r.id || Utils.uid(bk === 'dpps' ? 'dpp' : 'lec')), title: String(r.title || (bk === 'dpps' ? 'Untitled DPP' : 'Untitled Lecture')), subject: r.subject || '', chapter: r.chapter || '', url: r.url || '', note: r.note || '', done: Boolean(r.done), createdAt: Number(r.createdAt) || Date.now(), doneAt: r.done ? (Number(r.doneAt) || Date.now()) : null }; Store.update(function (d) { if (!d.tracker.batches[id]) d.tracker.batches[id] = { id: id, name: r.batchName || id, lectures: [], dpps: [], createdAt: Date.now() }; d.tracker.batches[id][bk].push(rec); }); return rec; },
    toggleTrackerItem: function (batchId, kind, itemId) { var id = String(batchId || ''), bk = normKind(kind), tid = String(itemId || ''), done = false; Store.update(function (d) { var l = d.tracker.batches[id] && d.tracker.batches[id][bk]; if (!Array.isArray(l)) return; for (var i = 0; i < l.length; i++) if (String(l[i].id) === tid) { l[i].done = !l[i].done; l[i].doneAt = l[i].done ? Date.now() : null; done = l[i].done; break; } }); return done; },
    removeTrackerItem: function (batchId, kind, itemId) { var id = String(batchId || ''), bk = normKind(kind), tid = String(itemId || ''); Store.update(function (d) { var b = d.tracker.batches[id]; if (b && Array.isArray(b[bk])) b[bk] = b[bk].filter(function (x) { return String(x.id) !== tid; }); }); },
    getBatchProgress: function (batchId) { var b = state.tracker.batches[String(batchId)], lecs = (b && Array.isArray(b.lectures)) ? b.lectures : [], dpps = (b && Array.isArray(b.dpps)) ? b.dpps : [], ld = lecs.filter(function (x) { return x && x.done; }).length, dd = dpps.filter(function (x) { return x && x.done; }).length, lt = lecs.length, dt = dpps.length, td = ld + dd, tt = lt + dt; return { lecturesDone: ld, lecturesTotal: lt, dppsDone: dd, dppsTotal: dt, totalDone: td, total: tt, lecturesPct: lt ? Math.round((ld / lt) * 100) : 0, dppsPct: dt ? Math.round((dd / dt) * 100) : 0, pct: tt ? Math.round((td / tt) * 100) : 0 }; },
    addScheduleItem: function (day, item) { var dy = normDay(day), r = typeof item === 'string' ? { title: item } : (isObj(item) ? item : {}), rec = { id: String(r.id || Utils.uid('sch')), title: String(r.title || 'Study session'), time: r.time || '', subject: r.subject || '', batchId: r.batchId || '', done: Boolean(r.done), createdAt: Number(r.createdAt) || Date.now() }; Store.update(function (d) { d.schedule[dy].push(rec); }); return rec; },
    toggleScheduleItem: function (day, id) { var dy = normDay(day), tid = String(id || ''), done = false; Store.update(function (d) { var l = d.schedule[dy]; for (var i = 0; i < l.length; i++) if (String(l[i].id) === tid) { l[i].done = !l[i].done; done = l[i].done; break; } }); return done; },
    removeScheduleItem: function (day, id) { var dy = normDay(day), tid = String(id || ''); Store.update(function (d) { d.schedule[dy] = d.schedule[dy].filter(function (x) { return String(x.id) !== tid; }); }); }
  };
  PWSP.Store = Store;

  // Theme & Background
  var PRESETS = {
    'liquid-dark':   { id: 'liquid-dark',   name: 'Liquid Dark',   accent: '#38bdf8', accent2: '#a855f7', rgb: '24,24,28',    solid: '#141418', bg: '#0b1120', text: '#f8fafc', muted: 'rgba(248,250,252,.62)', brgb: '255,255,255', isLight: false },
    'midnight-blue': { id: 'midnight-blue', name: 'Midnight Blue', accent: '#60a5fa', accent2: '#818cf8', rgb: '12,22,48',    solid: '#0c1630', bg: '#060d1f', text: '#eff6ff', muted: 'rgba(219,234,254,.68)', brgb: '147,197,253', isLight: false },
    amoled:          { id: 'amoled',        name: 'AMOLED',        accent: '#22d3ee', accent2: '#c084fc', rgb: '8,8,10',      solid: '#08080a', bg: '#000000', text: '#ffffff', muted: 'rgba(255,255,255,.58)', brgb: '255,255,255', isLight: false },
    'violet-glass':  { id: 'violet-glass',  name: 'Violet Glass',  accent: '#c084fc', accent2: '#f472b6', rgb: '30,14,56',    solid: '#1e0e38', bg: '#10061f', text: '#faf5ff', muted: 'rgba(233,213,255,.68)', brgb: '233,213,255', isLight: false },
    emerald:         { id: 'emerald',       name: 'Emerald',       accent: '#34d399', accent2: '#2dd4bf', rgb: '6,34,27',     solid: '#06221b', bg: '#041410', text: '#ecfdf5', muted: 'rgba(167,243,208,.68)', brgb: '110,231,183', isLight: false },
    sunset:          { id: 'sunset',        name: 'Sunset',        accent: '#fb923c', accent2: '#f43f5e', rgb: '40,16,26',    solid: '#28101a', bg: '#180a10', text: '#fff7ed', muted: 'rgba(254,215,170,.7)',  brgb: '253,186,116', isLight: false },
    'light-frosted': { id: 'light-frosted', name: 'Light Frosted', accent: '#0284c7', accent2: '#7c3aed', rgb: '255,255,255', solid: '#f8fafc', bg: '#e2e8f0', text: '#0f172a', muted: 'rgba(15,23,42,.6)',     brgb: '15,23,42',    isLight: true }
  };
  var WALLPAPERS = {
    'japan-4k':         { id: 'japan-4k',         name: 'Japan 4K',         url: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=2560&q=80', fallbackGradient: 'radial-gradient(circle at 20% 20%,rgba(244,114,182,.35),transparent 48%),linear-gradient(135deg,#0f172a,#1e1b4b 55%,#31102f)' },
    'tokyo-night':      { id: 'tokyo-night',      name: 'Tokyo Night',      url: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=2560&q=80', fallbackGradient: 'radial-gradient(circle at 75% 25%,rgba(236,72,153,.38),transparent 45%),linear-gradient(160deg,#07091a,#151236 60%,#091d2e)' },
    aurora:             { id: 'aurora',           name: 'Aurora',           url: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=2560&q=80', fallbackGradient: 'radial-gradient(ellipse at 30% 20%,rgba(52,211,153,.4),transparent 52%),linear-gradient(180deg,#031118,#091c28 55%,#060913)' },
    'dark-mesh':        { id: 'dark-mesh',        name: 'Dark Mesh',        url: '', fallbackGradient: 'radial-gradient(at 15% 20%,rgba(56,189,248,.28),transparent 50%),radial-gradient(at 85% 15%,rgba(168,85,247,.32),transparent 50%),radial-gradient(at 60% 85%,rgba(236,72,153,.22),transparent 55%),#070b14' },
    'minimalist-slate': { id: 'minimalist-slate', name: 'Minimalist Slate', url: '', fallbackGradient: 'radial-gradient(circle at 50% 0%,rgba(148,163,184,.22),transparent 60%),linear-gradient(180deg,#1e293b,#0f172a 55%,#020617)' },
    'ocean-mist':       { id: 'ocean-mist',       name: 'Ocean Mist',       url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=2560&q=80', fallbackGradient: 'radial-gradient(circle at 25% 25%,rgba(56,189,248,.38),transparent 52%),linear-gradient(150deg,#042f2e,#0c4a6e 52%,#082f49)' }
  };
  var WP_KEYS = Object.keys(WALLPAPERS), shuffleTimer = null;
  function bgPool(bg) { var c = (bg.customUrls || []).filter(Utils.isValidUrl); return (bg.mode === 'custom' || bg.mode === 'shuffle') && c.length ? { kind: 'custom', list: c } : { kind: 'preset', list: WP_KEYS }; }
  function cssUrl(u) { return 'url("' + String(u).replace(/"/g, '\\"').replace(/[\r\n]/g, '') + '")'; }
  var Theme = {
    presets: PRESETS, wallpapers: WALLPAPERS,
    init: function () { Theme.applyTheme(state); Theme.applyBackground(state); Theme.startShuffleTimer(); },
    applyTheme: function (s) {
      injectCoreStyles();
      var st = s || Store.getState(), t = st.theme || DEFAULTS.theme, d = st.dock || DEFAULTS.dock, p = PRESETS[t.preset] || PRESETS['liquid-dark'];
      var glass = t.liquidGlass !== false, ac = t.accent || p.accent, ac2 = t.accent2 || p.accent2;
      var alpha = glass ? Utils.clamp((p.isLight ? 0.56 : 0.42) + Utils.clamp(t.glassTint, 0, 0.9) * 0.42, 0.28, 0.94) : 0.98;
      var r = document.documentElement, rs = r.style;
      rs.setProperty('--pwsp-accent', ac); rs.setProperty('--pwsp-accent2', ac2); rs.setProperty('--pwsp-accent-rgb', hexRgb(ac)); rs.setProperty('--pwsp-accent2-rgb', hexRgb(ac2, '168, 85, 247'));
      rs.setProperty('--pwsp-bg-surface', 'rgba(' + p.rgb + ',' + alpha.toFixed(3) + ')'); rs.setProperty('--pwsp-bg-surface-solid', p.solid); rs.setProperty('--pwsp-text', p.text); rs.setProperty('--pwsp-text-muted', p.muted);
      rs.setProperty('--pwsp-blur', (glass ? Utils.clamp(t.glassBlur, 0, 60) : 0) + 'px'); rs.setProperty('--pwsp-border', 'rgba(' + p.brgb + ',' + Utils.clamp(t.glassBorderOpacity, 0, 1).toFixed(3) + ')');
      rs.setProperty('--pwsp-radius', Utils.clamp(d.radius, 0, 9999) + 'px'); rs.setProperty('--pwsp-glass-opacity', Utils.clamp(d.opacity, 0.05, 1).toFixed(3)); rs.setProperty('--pwsp-font-scale', String(Utils.clamp(t.fontScale, 0.75, 1.5)));
      r.setAttribute('data-pwsp-theme', p.id);
      if (document.body) { document.body.classList.toggle('pwsp-no-glass', !glass); document.body.classList.toggle('pwsp-light-theme', Boolean(p.isLight)); }
    },
    applyBackground: function (s) {
      injectCoreStyles();
      var st = s || Store.getState(), bg = st.bg || DEFAULTS.bg, layer = document.getElementById(BG_ID);
      if (bg.mode === 'default') { if (layer) layer.style.display = 'none'; if (document.body) document.body.classList.remove('pwsp-custom-bg'); return; }
      if (!layer) {
        layer = document.createElement('div'); layer.id = BG_ID; layer.setAttribute('aria-hidden', 'true');
        layer.innerHTML = '<div class="pwsp-bg-media"></div><div class="pwsp-bg-overlay"></div>';
        (document.body || document.documentElement).insertBefore(layer, (document.body || document.documentElement).firstChild);
      }
      var pT = PRESETS[(st.theme || DEFAULTS.theme).preset] || PRESETS['liquid-dark'];
      layer.style.display = 'block'; layer.style.background = pT.bg;
      if (document.body) document.body.classList.add('pwsp-custom-bg');
      var media = layer.querySelector('.pwsp-bg-media'), ov = layer.querySelector('.pwsp-bg-overlay');
      var wp = WALLPAPERS[bg.presetId] || WALLPAPERS['japan-4k'], pool = bgPool(bg), idx = ((Math.floor(Number(bg.activeIndex) || 0) % pool.list.length) + pool.list.length) % pool.list.length;
      if ((bg.mode === 'custom' || bg.mode === 'shuffle') && pool.kind === 'custom') media.style.backgroundImage = cssUrl(pool.list[idx]) + ',' + WALLPAPERS['dark-mesh'].fallbackGradient;
      else { if (bg.mode === 'shuffle') wp = WALLPAPERS[pool.list[idx]] || wp; media.style.backgroundImage = wp.url ? cssUrl(wp.url) + ',' + wp.fallbackGradient : wp.fallbackGradient; }
      var blur = Utils.clamp(bg.bgBlur, 0, 40), dim = Utils.clamp(bg.overlayDim, 0, 0.92);
      media.style.filter = blur > 0 ? 'blur(' + blur + 'px)' : 'none'; media.style.inset = '-' + Math.max(24, blur * 2) + 'px';
      ov.style.backgroundColor = pT.isLight ? 'rgba(248,250,252,' + dim.toFixed(3) + ')' : 'rgba(2,6,23,' + dim.toFixed(3) + ')';
    },
    _step: function (delta, rand) {
      var bg = Store.getState().bg || DEFAULTS.bg, pool = bgPool(bg), len = pool.list.length; if (!len) return;
      var cur = pool.kind === 'preset' ? Math.max(0, WP_KEYS.indexOf(bg.presetId)) : (((Math.floor(Number(bg.activeIndex) || 0) % len) + len) % len);
      var nxt = rand && len > 1 ? cur : ((cur + delta) % len + len) % len;
      if (rand && len > 1) while (nxt === cur) nxt = Math.floor(Math.random() * len);
      var patch = { activeIndex: nxt }; if (pool.kind === 'preset') patch.presetId = pool.list[nxt]; if (bg.mode === 'default') patch.mode = 'preset';
      Store.update({ bg: patch }); Theme.applyBackground(Store.getState());
    },
    nextBackground: function () { Theme._step(1, false); },
    prevBackground: function () { Theme._step(-1, false); },
    shuffleBackgroundNow: function () { Theme._step(0, true); },
    startShuffleTimer: function () {
      Theme.stopShuffleTimer(); var bg = Store.getState().bg || DEFAULTS.bg; if (!bg.shuffleEnabled || bg.mode === 'default') return;
      shuffleTimer = setInterval(function () { var c = Store.getState().bg; if (!c.shuffleEnabled || c.mode === 'default') return Theme.stopShuffleTimer(); Theme.shuffleBackgroundNow(); }, Math.round(Utils.clamp(bg.shuffleIntervalMin, 0.25, 180) * 60000));
    },
    stopShuffleTimer: function () { if (shuffleTimer !== null) { clearInterval(shuffleTimer); shuffleTimer = null; } }
  };
  PWSP.Theme = Theme;

  // Icons (paired outline + filled dock icons + UI icons)
  var ICONS = {
    home: '<path d="M3 10.5L12 3l9 7.5V20a1.5 1.5 0 0 1-1.5 1.5H15V15a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v6.5H4.5A1.5 1.5 0 0 1 3 20z"/>',
    homeFilled: '<path fill="currentColor" stroke="none" d="M12.64 2.24a1 1 0 0 0-1.28 0l-9 7.5A1 1 0 0 0 2 10.5V20a2 2 0 0 0 2 2h4.5a1 1 0 0 0 1-1v-6h5v6a1 1 0 0 0 1 1H20a2 2 0 0 0 2-2v-9.5a1 1 0 0 0-.36-.76z"/>',
    bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    bookmarkFilled: '<path fill="currentColor" stroke="none" d="M6 3a2 2 0 0 0-2 2v16a1 1 0 0 0 1.56.83L12 17.2l6.44 4.63A1 1 0 0 0 20 21V5a2 2 0 0 0-2-2z"/>',
    compass: '<circle cx="12" cy="12" r="9.5"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    compassFilled: '<path fill="currentColor" stroke="none" d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm4.24 5.76l-2.12 6.36-6.36 2.12 2.12-6.36z"/>',
    tracker: '<rect x="3" y="3" width="18" height="18" rx="4.5"/><polygon points="10 8.5 16 12 10 15.5 10 8.5"/>',
    trackerFilled: '<path fill="currentColor" stroke="none" d="M7.5 2h9A5.5 5.5 0 0 1 22 7.5v9a5.5 5.5 0 0 1-5.5 5.5h-9A5.5 5.5 0 0 1 2 16.5v-9A5.5 5.5 0 0 1 7.5 2zM10 8.2v7.6a.6.6 0 0 0 .9.52l6.4-3.8a.6.6 0 0 0 0-1.04l-6.4-3.8a.6.6 0 0 0-.9.52z"/>',
    chart: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    chartFilled: '<path fill="currentColor" stroke="none" d="M3 4a1 1 0 0 1 2 0v15h15a1 1 0 0 1 0 2H4a1 1 0 0 1-1-1zm4 9a1.5 1.5 0 0 1 3 0v4a1.5 1.5 0 0 1-3 0zm5-7a1.5 1.5 0 0 1 3 0v11a1.5 1.5 0 0 1-3 0zm5 4a1.5 1.5 0 0 1 3 0v7a1.5 1.5 0 0 1-3 0z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.2.6.8 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.7 0-1.3.4-1.51 1z"/>',
    settingsFilled: '<path fill="currentColor" stroke="none" d="M10.5 2h3a1.5 1.5 0 0 1 1.48 1.26l.2.98a1 1 0 0 0 .52.69l.88.45a1 1 0 0 0 .85 0l.9-.45a1.5 1.5 0 0 1 1.84.42l1.5 2.6a1.5 1.5 0 0 1-.26 1.88l-.78.66a1 1 0 0 0-.33.76v.96a1 1 0 0 0 .33.76l.78.66a1.5 1.5 0 0 1 .26 1.88l-1.5 2.6a1.5 1.5 0 0 1-1.84.42l-.9-.45a1 1 0 0 0-.85 0l-.88.45a1 1 0 0 0-.52.69l-.2.98A1.5 1.5 0 0 1 13.5 22h-3a1.5 1.5 0 0 1-1.48-1.26l-.2-.98a1 1 0 0 0-.52-.69l-.88-.45a1 1 0 0 0-.85 0l-.9.45a1.5 1.5 0 0 1-1.84-.42l-1.5-2.6a1.5 1.5 0 0 1 .26-1.88l.78-.66a1 1 0 0 0 .33-.76v-.96a1 1 0 0 0-.33-.76l-.78-.66a1.5 1.5 0 0 1-.26-1.88l1.5-2.6a1.5 1.5 0 0 1 1.84-.42l.9.45a1 1 0 0 0 .85 0l.88-.45a1 1 0 0 0 .52-.69l.2-.98A1.5 1.5 0 0 1 10.5 2zM12 8.75a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5z"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    play: '<polygon points="6 4 20 12 6 20 6 4"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    shuffle: '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    timer: '<line x1="10" y1="2" x2="14" y2="2"/><line x1="12" y1="14" x2="15" y2="11"/><circle cx="12" cy="14" r="8"/>',
    support: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><line x1="4.93" y1="4.93" x2="9.17" y2="9.17"/><line x1="14.83" y1="14.83" x2="19.07" y2="19.07"/><line x1="14.83" y1="9.17" x2="19.07" y2="4.93"/><line x1="4.93" y1="19.07" x2="9.17" y2="14.83"/>',
    sparkles: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3z"/>',
    drag: '<circle cx="9" cy="6" r="1.2" fill="currentColor"/><circle cx="15" cy="6" r="1.2" fill="currentColor"/><circle cx="9" cy="12" r="1.2" fill="currentColor"/><circle cx="15" cy="12" r="1.2" fill="currentColor"/><circle cx="9" cy="18" r="1.2" fill="currentColor"/><circle cx="15" cy="18" r="1.2" fill="currentColor"/>',
    reset: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    sun: '<circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="22" y2="12"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><polyline points="3 3 3 8 8 8"/><polyline points="12 7 12 12 15 14"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    unlock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
    tv: '<rect x="2" y="7" width="20" height="15" rx="2"/><polyline points="17 2 12 7 7 2"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/>',
    chevronLeft: '<polyline points="15 18 9 12 15 6"/>',
    chevronRight: '<polyline points="9 18 15 12 9 6"/>',
    chevronDown: '<polyline points="6 9 12 15 18 9"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    film: '<rect x="2" y="2" width="20" height="20" rx="2"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/>',
    fileText: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
    palette: '<circle cx="13.5" cy="6.5" r=".8" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".8" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c1 0 1.6-.7 1.6-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1a1.6 1.6 0 0 1 1.7-1.7h2c3 0 5.5-2.5 5.5-5.5C22 6 17.5 2 12 2z"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>'
  };
  PWSP.Icons = {
    get: function (n, s, f) { var sz = Number(s) > 0 ? Number(s) : 18, b = ICONS[f && ICONS[n + 'Filled'] ? n + 'Filled' : n] || ICONS.sparkles; return '<svg class="pwsp-icon" width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + b + '</svg>'; },
    has: function (n) { return Object.prototype.hasOwnProperty.call(ICONS, n); },
    names: function () { return Object.keys(ICONS); }
  };

  // UI
  function append(p, c) { if (c == null || c === false) return; if (Array.isArray(c)) { for (var i = 0; i < c.length; i++) append(p, c[i]); return; } p.appendChild(c.nodeType ? c : document.createTextNode(String(c))); }
  var UI = {
    el: function (tag, attrs) {
      var n = document.createElement(tag);
      if (isObj(attrs)) for (var k in attrs) {
        var v = attrs[k]; if (v == null || !Object.prototype.hasOwnProperty.call(attrs, k)) continue;
        if (k === 'class' || k === 'className') n.className = String(v);
        else if (k === 'style') { if (typeof v === 'string') n.style.cssText = v; else if (isObj(v)) for (var sk in v) sk.indexOf('--') === 0 ? n.style.setProperty(sk, String(v[sk])) : (n.style[sk] = v[sk]); }
        else if (k === 'dataset' && isObj(v)) for (var dk in v) n.dataset[dk] = String(v[dk]);
        else if (k === 'html' || k === 'innerHTML') n.innerHTML = String(v);
        else if (k === 'text' || k === 'textContent') n.textContent = String(v);
        else if (k === 'ref' && typeof v === 'function') v(n);
        else if (k.indexOf('on') === 0 && typeof v === 'function') n.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === 'value') n.value = v;
        else if (/^(checked|disabled|selected|readOnly|hidden|open)$/.test(k)) { n[k] = Boolean(v); if (v) n.setAttribute(k.toLowerCase(), ''); }
        else if (v === true) n.setAttribute(k, ''); else if (v !== false) n.setAttribute(k, String(v));
      }
      for (var i = 2; i < arguments.length; i++) append(n, arguments[i]);
      return n;
    },
    toast: function (msg, type) {
      try {
        injectCoreStyles(); if (!document.body) return null;
        var box = document.getElementById(TOAST_ID); if (!box) { box = UI.el('div', { id: TOAST_ID, role: 'status', 'aria-live': 'polite' }); document.body.appendChild(box); }
        while (box.children.length >= 4) box.removeChild(box.firstChild);
        var kind = /^(success|warn|error)$/.test(type) ? type : 'info', t = null, done = false;
        var node = UI.el('div', { class: 'pwsp-toast', dataset: { type: kind }, onClick: close }, UI.el('span', { class: 'pwsp-toast-dot' }), UI.el('span', null, String(msg == null ? '' : msg)));
        function close() { if (done) return; done = true; clearTimeout(t); node.classList.remove('pwsp-show'); setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 220); }
        box.appendChild(node); requestAnimationFrame(function () { node.classList.add('pwsp-show'); }); t = setTimeout(close, kind === 'error' ? 3800 : 2600);
        return { close: close, el: node };
      } catch (e) { return null; }
    },
    confirmModal: function (title, msg, onConfirm) {
      injectCoreStyles(); if (!document.body) return null;
      var old = document.getElementById(MODAL_ID); if (old) old.remove();
      var onKey = function (e) { if (e.key === 'Escape') close(); };
      function close() { document.removeEventListener('keydown', onKey, true); if (ov.parentNode) ov.parentNode.removeChild(ov); }
      var ov = UI.el('div', { id: MODAL_ID, role: 'dialog', 'aria-modal': 'true', onClick: function (e) { if (e.target === ov) close(); } },
        UI.el('div', { class: 'pwsp-modal-card' },
          UI.el('h3', { class: 'pwsp-modal-title' }, String(title || 'Confirm')),
          UI.el('p', { class: 'pwsp-modal-msg' }, String(msg || 'Are you sure?')),
          UI.el('div', { class: 'pwsp-modal-actions' },
            UI.el('button', { type: 'button', class: 'pwsp-modal-btn', onClick: close }, 'Cancel'),
            UI.el('button', { type: 'button', class: 'pwsp-modal-btn pwsp-btn-primary', onClick: function () { close(); if (typeof onConfirm === 'function') onConfirm(); } }, 'Confirm')
          )));
      document.addEventListener('keydown', onKey, true); document.body.appendChild(ov);
      return { close: close, el: ov };
    }
  };
  PWSP.UI = UI;

  // PlayerHook (lazy — zero eager MutationObserver)
  var pInited = false, hooked = typeof WeakSet !== 'undefined' ? new WeakSet() : null, progRate = false, lastTap = { t: 0, s: '', v: null };
  function setRate(v, r) { var c = Utils.clamp(r, 0.25, 4); try { progRate = true; v.playbackRate = c; } catch (e) {} setTimeout(function () { progRate = false; }, 60); return c; }
  function seek(v, d) { try { var dur = isFinite(v.duration) && v.duration > 0 ? v.duration : Infinity; v.currentTime = Utils.clamp((v.currentTime || 0) + d, 0, dur); UI.toast((d >= 0 ? '+' : '') + d + 's', 'info'); } catch (e) {} }
  function hookVideo(v) {
    if (!v || v.tagName !== 'VIDEO') return;
    if (hooked) { if (hooked.has(v)) return; hooked.add(v); } else if (v.dataset.pwspH) return; else v.dataset.pwspH = '1';
    var p = Store.getState().player || DEFAULTS.player; setRate(v, p.defaultSpeed); try { v.volume = Utils.clamp(p.defaultVolume, 0, 1); } catch (e) {}
    v.addEventListener('ratechange', function () { if (progRate) return; var c = Store.getState().player || DEFAULTS.player, r = Utils.clamp(Math.round(v.playbackRate * 100) / 100, 0.25, 4); if (c.rememberSpeed && r !== c.defaultSpeed) Store.update({ player: { defaultSpeed: r } }); });
    v.addEventListener('ended', function () {
      var c = Store.getState().player || DEFAULTS.player; if (!c.autoplayNext) return;
      var btn = ((v.closest && v.closest('#player-view,.player-container,.video-wrapper,main')) || document).querySelector('[data-action="next"],.next-lecture,.btn-next,button[aria-label*="next" i]');
      if (btn && !btn.disabled && btn.offsetParent !== null) { btn.click(); UI.toast('Playing next lecture…', 'info'); }
    });
    v.addEventListener('dblclick', function (e) {
      var c = Store.getState().player || DEFAULTS.player; if (!c.doubleTapSeek) return; var r = v.getBoundingClientRect(); if (!r.width) return;
      var x = (e.clientX - r.left) / r.width, sk = Utils.clamp(c.skipSeconds, 1, 120);
      if (x < 0.35) { e.preventDefault(); seek(v, -sk); } else if (x > 0.65) { e.preventDefault(); seek(v, sk); }
    });
    v.addEventListener('touchend', function (e) {
      var c = Store.getState().player || DEFAULTS.player; if (!c.doubleTapSeek || !e.changedTouches || !e.changedTouches[0]) return; var r = v.getBoundingClientRect(); if (!r.width) return;
      var x = (e.changedTouches[0].clientX - r.left) / r.width, side = x < 0.35 ? 'l' : (x > 0.65 ? 'r' : ''); if (!side) return;
      var now = Date.now(); if (lastTap.v === v && lastTap.s === side && now - lastTap.t < 320) { seek(v, (side === 'l' ? -1 : 1) * Utils.clamp(c.skipSeconds, 1, 120)); lastTap.t = 0; } else lastTap = { t: now, s: side, v: v };
    });
  }
  function onKey(e) {
    if ((PWSP.Bridge && PWSP.Bridge.isPlayerPage && PWSP.Bridge.isPlayerPage()) || document.getElementById('custom-player-hub')) return;
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target && (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable))) return;
    var p = Store.getState().player || DEFAULTS.player; if (!p.keyboardShortcuts) return;
    var vs = document.querySelectorAll('video'), v = vs[0]; for (var i = 0; i < vs.length; i++) if (!vs[i].paused && !vs[i].ended) { v = vs[i]; break; }
    if (!v) return; var k = e.key, lk = k.length === 1 ? k.toLowerCase() : k, sk = Utils.clamp(p.skipSeconds, 1, 120);
    if (k === ' ' || lk === 'k') { e.preventDefault(); v.paused ? (v.play && v.play().catch && v.play().catch(function () {})) : v.pause(); }
    else if (lk === 'j' || k === 'ArrowLeft') { e.preventDefault(); seek(v, -sk); }
    else if (lk === 'l' || k === 'ArrowRight') { e.preventDefault(); seek(v, sk); }
    else if (lk === 'm') { e.preventDefault(); v.muted = !v.muted; UI.toast(v.muted ? 'Muted' : 'Unmuted', 'info'); }
    else if (lk === 'f') { e.preventDefault(); try { document.fullscreenElement ? document.exitFullscreen() : (v.parentElement || v).requestFullscreen(); } catch (err) {} }
    else if (k === '[' || k === ']') { e.preventDefault(); var nr = setRate(v, v.playbackRate + (k === ']' ? 0.25 : -0.25)); if (p.rememberSpeed) Store.update({ player: { defaultSpeed: nr } }); UI.toast('Speed ' + nr + 'x', 'info'); }
  }
  var PlayerHook = {
    applyPlayerDefaults: function (s) {
      injectCoreStyles(); var st = s || Store.getState(), p = st.player || DEFAULTS.player, t = st.theme || DEFAULTS.theme;
      document.documentElement.style.setProperty('--pwsp-player-accent', p.playerAccent || t.accent || '#38bdf8');
      if (document.body) { document.body.classList.toggle('pwsp-theater-mode', Boolean(p.theaterMode)); document.body.classList.toggle('pwsp-hide-watermark', Boolean(p.hideWatermark)); }
      var vs = document.querySelectorAll('video'); for (var i = 0; i < vs.length; i++) if (Math.abs(vs[i].playbackRate - p.defaultSpeed) > 0.01) setRate(vs[i], p.defaultSpeed);
    },
    init: function () {
      if (pInited) return PlayerHook.applyPlayerDefaults(Store.getState()); pInited = true;
      PlayerHook.applyPlayerDefaults(Store.getState());
      var vs = document.querySelectorAll('video'); for (var i = 0; i < vs.length; i++) hookVideo(vs[i]);
      document.addEventListener('play', function (e) { if (e.target && e.target.tagName === 'VIDEO') hookVideo(e.target); }, true);
      document.addEventListener('keydown', onKey, false);
      Store.subscribe(function (n, p) { if (!p || n.player !== p.player || n.theme.accent !== p.theme.accent) PlayerHook.applyPlayerDefaults(n); });
    }
  };
  PWSP.PlayerHook = PlayerHook;

  // Bridge
  function call(names, args) {
    var list = Array.isArray(names) ? names : [names];
    for (var i = 0; i < list.length; i++) try { if (typeof window[list[i]] === 'function') { window[list[i]].apply(window, args || []); return true; } } catch (e) { return false; }
    return false;
  }
  function parseEnroll(attr) { var m = typeof attr === 'string' && attr.match(/handleEnroll\s*\(\s*(['"])(.*?)\1\s*(?:,\s*(['"])(.*?)\3)?\s*\)/); return m ? { id: (m[2] || '').trim(), name: (m[4] || '').trim() } : null; }
  PWSP.Bridge = {
    nav: function (v) { return call('nav', [v]); },
    openStudyDashboard: function () { return call('openStudyDashboard') || (document.getElementById('study-view') && call('nav', ['study-view'])) || false; },
    toggleMenu: function () { return call('toggleMenu'); },
    openAddBatch: function () { return call('openAddBatch'); },
    openProOtt: function () { return call('openProOtt'); },
    openTimer: function () { return call('openTimer') || (document.getElementById('timer-view') && call('nav', ['timer-view'])) || false; },
    openLegacySettings: function () { return call(['openLegacySettings', 'openSettings']) || (document.getElementById('settings-view') && call('nav', ['settings-view'])) || false; },
    openContact: function () { return call('openContact') || (document.getElementById('contact-view') && call('nav', ['contact-view'])) || false; },
    handleEnroll: function (id, name) { return call('handleEnroll', [id, name]); },
    toggleDarkMode: function (c) { return call('toggleDarkMode', [Boolean(c)]); },
    adjustLayoutScale: function (v) { return call('adjustLayoutScale', [Utils.clamp(v, 65, 100)]); },
    updateDefaultSpeed: function (v) { return call('updateDefaultSpeed', [Utils.clamp(v, 0.25, 6)]); },
    updateDefaultQuality: function (v) { return call('updateDefaultQuality', [v]); },
    forceTokenRefresh: function () { return call('forceTokenRefresh'); },
    clearAppData: function () { return call('clearAppData'); },
    loadNextPage: function () { return call('loadNextPage'); },
    isPlayerPage: function () {
      try {
        var h = (window.location.href || '').toLowerCase();
        return h.indexOf('/player') !== -1 || h.indexOf('player.html') !== -1 || h.indexOf('videoid=') !== -1 || h.indexOf('vurl=') !== -1 || h.indexOf('lectureid=') !== -1 || !!document.getElementById('custom-player-hub');
      } catch (e) { return false; }
    },
    getActiveBatchId: function () {
      try {
        if (window.currentBatch && window.currentBatch.id) return String(window.currentBatch.id);
        var sel = document.getElementById('enrolled-batch-select');
        if (sel && sel.value) return String(sel.value);
        var sp = new URLSearchParams((window.location.search || '').replace(/&amp;/g, '&'));
        if (sp.get('batchId')) return String(sp.get('batchId'));
        var ls = window.localStorage.getItem('batchId');
        if (ls) return String(ls);
      } catch (e) {}
      return '';
    },
    getWatchedProgress: function (id, schId) {
      try {
        var raw = (id && window.localStorage.getItem('lq_pos_' + id)) || (schId && window.localStorage.getItem('lq_pos_' + schId));
        if (!raw) return null;
        var d = JSON.parse(raw), t = Number(d.time) || 0, dur = Number(d.duration) || 0;
        var pct = dur > 0 ? Utils.clamp(Math.round((t / dur) * 100), 0, 100) : 0;
        return { time: t, duration: dur, pct: pct, done: dur > 0 && t >= dur * 0.9, updatedAt: Number(d.updatedAt) || 0 };
      } catch (e) { return null; }
    },
    syncPlayerPrefs: function (p) {
      if (!p) return;
      try {
        if (p.defaultSpeed != null) window.localStorage.setItem('lq_speed', String(Utils.clamp(p.defaultSpeed, 0.25, 6)));
        if (p.autoNextMode) window.localStorage.setItem('lq_autonext_mode', String(p.autoNextMode));
        if (p.preloadMode) window.localStorage.setItem('lq_preload_mode', String(p.preloadMode));
      } catch (e) {}
    },
    fetchBatchSubjects: async function (batchId) {
      var bid = String(batchId || PWSP.Bridge.getActiveBatchId() || '');
      if (!bid) return [];
      try {
        if (typeof window.ParchamCore === 'function') {
          var res = await window.ParchamCore('pw_btch_dtl', { batchId: bid });
          var raw = (res && res.data && res.data.subjects) || (res && res.subjects) || [];
          if (Array.isArray(raw) && raw.length) {
            return raw.map(function (s) {
              var n = s.subject || s.name || 'Subject';
              if (Array.isArray(s.teacherIds) && s.teacherIds.length && n.toLowerCase().indexOf(' by ') === -1) {
                var tn = s.teacherIds.map(function (t) { return ((t.firstName || '') + ' ' + (t.lastName || '')).trim(); }).filter(Boolean).join(', ');
                if (tn) n += ' By ' + tn;
              }
              return { id: String(s._id || s.id || ''), internalId: String(s.internalId || s._id || s.id || ''), name: n };
            }).filter(function (s) { return s.id; });
          }
        }
      } catch (e) {}
      var out = [];
      try {
        document.querySelectorAll('#subjects-grid .list-card').forEach(function (c) {
          var oc = c.getAttribute('onclick') || '';
          var m = oc.match(/openSubject\(\s*'([^']+)'\s*,\s*'([^']*)'\s*,\s*'([^']+)'/);
          if (m) out.push({ id: m[1], internalId: m[2] || m[1], name: m[3] });
        });
      } catch (e) {}
      return out;
    },
    fetchSubjectChapters: async function (batchId, subjectId, tagType) {
      var bid = String(batchId || PWSP.Bridge.getActiveBatchId() || ''), sid = String(subjectId || '');
      if (!bid || !sid) return [];
      try {
        if (typeof window.ParchamCore === 'function') {
          var res = await window.ParchamCore('pw_sub_topics', { batchId: bid, subjectId: sid, page: 1, tagType: tagType || 'UNITS', limit: 80 });
          var list = (res && res.data && res.data.data) || (res && res.data) || [];
          if (Array.isArray(list) && list.length) {
            return list.map(function (t) { return { id: String(t._id || t.id || ''), name: t.name || 'Chapter', count: Number(t.totalVideos || t.count || 0) }; }).filter(function (t) { return t.id; });
          }
        }
      } catch (e) {}
      var out = [];
      try {
        document.querySelectorAll('#chapters-list .list-card').forEach(function (c) {
          var oc = c.getAttribute('onclick') || '';
          var m = oc.match(/openTopic\(\s*'([^']+)'\s*,\s*'([^']+)'/);
          if (m) out.push({ id: m[1], name: m[2], count: 0 });
        });
      } catch (e) {}
      return out;
    },
    fetchChapterContents: async function (batchId, subjectId, topicId) {
      var bid = String(batchId || PWSP.Bridge.getActiveBatchId() || ''), sid = String(subjectId || ''), tid = String(topicId || '');
      var empty = { lectures: [], notes: [], dppPdfs: [], dppVideos: [] };
      if (!bid || !sid || !tid || typeof window.ParchamCore !== 'function') return empty;
      async function pull(v2, v3) {
        try {
          var r = await window.ParchamCore('pw_v2_list', { batchId: bid, subjectId: sid, tagId: tid, contentType: v2, page: 1 });
          var a = (r && r.data && r.data.data) || (r && r.data) || [];
          if (Array.isArray(a) && a.length) return a;
          var r3 = await window.ParchamCore('pw_sch_cntnt', { batchId: bid, subjectId: sid, contentType: v3, tagId: tid, skip: 0, limit: 80 });
          return ((r3 && r3.data) || []).map(function (w) { return w && w.data ? w.data : w; });
        } catch (e) { return []; }
      }
      function pickTitle(item, d, kind, idx) {
        var vd = (d && d.videoDetails) || {};
        var hw = (d && Array.isArray(d.homeworkIds) && d.homeworkIds[0]) || {};
        var ex = (d && Array.isArray(d.exerciseIds) && d.exerciseIds[0]) || {};
        var cands = [
          d && d.topic, d && d.name, d && d.title,
          item && item.topic, item && item.name, item && item.title,
          vd.name, vd.topic, vd.title,
          d && d.notesDetails && d.notesDetails.topic,
          d && d.dppPDFDetails && d.dppPDFDetails.topic,
          hw.topic, hw.name, ex.title, ex.name,
          d && d.lectureTitle, d && d.displayName
        ];
        for (var i = 0; i < cands.length; i++) {
          var s = typeof cands[i] === 'string' ? cands[i].replace(/\s+/g, ' ').trim() : '';
          if (s && s.length >= 2 && !/^(lecture|video|pdf|dpp|note|notes|untitled)$/i.test(s)) return s;
        }
        var desc = (d && typeof d.description === 'string') ? d.description.split(/\r?\n/)[0].replace(/<[^>]+>/g, '').trim() : '';
        if (desc && desc.length >= 3) return desc.slice(0, 120);
        return (kind === 'dpp_pdf' ? 'DPP Worksheet #' : kind === 'dpp_video' ? 'DPP Solution #' : kind === 'note' ? 'Class Notes #' : 'Lecture #') + (idx + 1);
      }
      function pdfOf(d) {
        if (!d) return '';
        if (typeof d.fileUrl === 'string' && d.fileUrl) return d.fileUrl;
        if (typeof d.url === 'string' && /\.pdf(\?|$)/i.test(d.url)) return d.url;
        var atts = d.attachmentIds || (d.notesDetails && d.notesDetails.attachmentIds) || (d.dppPDFDetails && d.dppPDFDetails.attachmentIds) || [];
        if (atts[0] && atts[0].key) return /^https?:/i.test(atts[0].key) ? atts[0].key : (atts[0].baseUrl || 'https://static.pw.live/') + atts[0].key;
        var hws = d.homeworkIds || [];
        for (var i = 0; i < hws.length; i++) {
          var ha = hws[i] && hws[i].attachmentIds;
          if (ha && ha[0] && ha[0].key) return /^https?:/i.test(ha[0].key) ? ha[0].key : (ha[0].baseUrl || 'https://static.pw.live/') + ha[0].key;
        }
        return '';
      }
      function parse(arr, kind) {
        return (Array.isArray(arr) ? arr : []).map(function (item, idx) {
          var d = (item && item.data) || item || {};
          var id = String(d._id || (d.videoDetails && d.videoDetails._id) || (item && item._id) || Utils.uid(kind));
          var schId = String(d.schId || (item && item.schId) || (item && item._id) || id);
          var title = pickTitle(item, d, kind, idx);
          var url = (d.videoDetails && d.videoDetails.videoUrl) || d.url || (item && item.vUrl) || '';
          var playUrl = (kind === 'lecture' || kind === 'dpp_video')
            ? ('https://pw.studyparcham.in/player?batchId=' + encodeURIComponent(bid) + '&subjectId=' + encodeURIComponent(sid) + '&tagId=' + encodeURIComponent(tid) + '&videoId=' + encodeURIComponent(id) + '&schId=' + encodeURIComponent(schId) + '&title=' + encodeURIComponent(title) + (url ? '&vUrl=' + encodeURIComponent(url) : ''))
            : '';
          return { id: id, schId: schId, kind: kind, title: title, duration: (d.videoDetails && d.videoDetails.duration) || d.duration || (item && item.duration) || (kind === 'note' || kind === 'dpp_pdf' ? 'PDF' : ''), url: playUrl, pdfUrl: pdfOf(d), date: new Date(d.date || d.startTime || (item && item.date) || 0).getTime() };
        });
      }
      var res = await Promise.all([pull('videos', 'LECTURE'), pull('notes', 'NOTES'), pull('DppNotes', 'DPP_PDF'), pull('DppVideos', 'DPP_VIDEOS')]);
      return { lectures: parse(res[0], 'lecture').sort(function (a, b) { return a.date - b.date; }), notes: parse(res[1], 'note'), dppPdfs: parse(res[2], 'dpp_pdf'), dppVideos: parse(res[3], 'dpp_video') };
    },
    detectActiveView: function () {
      try {
        var a = document.querySelector('.view-section.active-view'); if (a && a.id) return a.id;
        var list = document.querySelectorAll('.view-section,[id$="-view"]');
        for (var i = 0; i < list.length; i++) { var n = list[i]; if (n.id && n.id.indexOf('pwsp-') === 0) continue; var st = window.getComputedStyle(n); if (st.display !== 'none' && st.visibility !== 'hidden' && n.offsetParent !== null) return n.id || null; }
      } catch (e) {}
      return null;
    },
    scrapeDomBatches: function () {
      var out = [], seen = {};
      try {
        var grid = document.getElementById('all-batch-grid');
        var nodes = grid ? grid.querySelectorAll('.card-custom,[onclick*="handleEnroll"],.batch-card,.card') : document.querySelectorAll('.card-custom,[onclick*="handleEnroll"],[data-batch-id],.batch-card,.course-card');
        for (var i = 0; i < nodes.length; i++) {
          var c = nodes[i]; if (!c || (c.closest && c.closest('[id^="pwsp-"]'))) continue;
          var en = parseEnroll(c.getAttribute ? c.getAttribute('onclick') : ''), tEl = c.querySelector('.title-text,h1,h2,h3,h4,.batch-title,.card-title,.title');
          var iEl = c.querySelector('img.batch-thumb,img'), lEl = c.tagName === 'A' ? c : c.querySelector('a[href]'), sEl = c.querySelector('.subtitle,.meta,.desc,p');
          var name = (en && en.name) || (tEl && tEl.textContent.trim()) || (iEl && iEl.alt && iEl.alt.trim()) || ''; if (!name || name.length < 2 || name.length > 140) continue;
          var url = (lEl && lEl.href) || (c.dataset && c.dataset.url) || '', id = String((en && en.id) || (c.dataset && (c.dataset.batchId || c.dataset.id)) || slug(name));
          if (!id || seen[id] || seen['n:' + name.toLowerCase()]) continue;
          seen[id] = seen['n:' + name.toLowerCase()] = true;
          out.push({ id: id, name: name, image: iEl ? (iEl.currentSrc || iEl.src || iEl.getAttribute('data-src') || '') : '', subtitle: sEl ? sEl.textContent.trim().slice(0, 120) : '', price: '', url: url, source: 'dom' });
        }
      } catch (e) {}
      return out;
    }
  };
})();

/* === src/02-dock-ui.js === */
(function () {
  'use strict';
  var PWSP = (window.PWSP = window.PWSP || {});
  var IDS = { style: 'pwsp-dock-styles', root: 'pwsp-dock-root', restore: 'pwsp-dock-restore', backdrop: 'pwsp-panel-backdrop', panel: 'pwsp-overlay-panel' };
  var TABS = [
    { id: 'my-batches', label: 'My Batches', icon: 'bookmark', panel: true, title: 'My Batches', sub: 'Pinned courses & quick launch' },
    { id: 'all-batches', label: 'All Batches', icon: 'compass', panel: false, title: 'All Batches', sub: '' },
    { id: 'tracker', label: 'Tracker', icon: 'tracker', panel: true, title: 'Tracker', sub: 'Progress, history & weekly schedule' },
    { id: 'settings', label: 'Settings', icon: 'settings', panel: true, title: 'Settings', sub: 'Theme, wallpaper, player & dock' }
  ];
  var SVG_OUT = {
    bookmark: '<path d="M6 4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v17l-6-4-6 4V4z"/>',
    compass: '<circle cx="12" cy="12" r="9.5"/><polygon points="15.8 8.2 13.7 13.7 8.2 15.8 10.3 10.3 15.8 8.2"/>',
    tracker: '<rect x="3.5" y="4" width="17" height="16" rx="4"/><path d="M10 9l5.5 3-5.5 3V9z"/>',
    settings: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9c0 .7.4 1.3 1 1.5H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
    close: '<path d="M18 6L6 18M6 6l12 12"/>',
    eye: '<path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M17.9 17.9A10 10 0 0 1 12 19c-6.2 0-10-7-10-7a18 18 0 0 1 4.4-5.2M9.9 5.2A9.8 9.8 0 0 1 12 5c6.2 0 10 7 10 7a18 18 0 0 1-2.2 3.2M3 3l18 18"/>'
  };
  var SVG_FILL = {
    bookmark: '<path fill="currentColor" stroke="none" d="M6 4a2.2 2.2 0 0 1 2.2-2.2h7.6A2.2 2.2 0 0 1 18 4v17.2a.8.8 0 0 1-1.26.65L12 18.4l-4.74 3.45A.8.8 0 0 1 6 21.2V4z"/>',
    compass: '<path fill="currentColor" stroke="none" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.3 5.9l-2.2 5.9a1.4 1.4 0 0 1-.8.8l-5.9 2.2a.5.5 0 0 1-.6-.6l2.2-5.9a1.4 1.4 0 0 1 .8-.8l5.9-2.2a.5.5 0 0 1 .6.6z"/>',
    tracker: '<path fill="currentColor" stroke="none" d="M7.5 3h9A4.5 4.5 0 0 1 21 7.5v9a4.5 4.5 0 0 1-4.5 4.5h-9A4.5 4.5 0 0 1 3 16.5v-9A4.5 4.5 0 0 1 7.5 3zm2.6 5.6a.8.8 0 0 0-.4.7v5.4a.8.8 0 0 0 1.2.7l4.6-2.7a.8.8 0 0 0 0-1.4l-4.6-2.7a.8.8 0 0 0-.8 0z"/>',
    settings: '<path fill="currentColor" stroke="none" d="M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6zM9.8 2h4.4l.6 2.5c.6.2 1.2.5 1.7.9l2.4-.9 2.2 3.8-1.9 1.7a7 7 0 0 1 0 2l1.9 1.7-2.2 3.8-2.4-.9c-.5.4-1.1.7-1.7.9L14.2 22H9.8l-.6-2.5a7 7 0 0 1-1.7-.9l-2.4.9L2.9 15.7 4.8 14a7 7 0 0 1 0-2L2.9 10.3l2.2-3.8 2.4.9c.5-.4 1.1-.7 1.7-.9L9.8 2z"/>'
  };
  var st = {
    ready: false, open: false, panelTab: null, activeTab: null, collapsed: false, hovering: false,
    autoTimer: null, lpTimer: null, lpFired: false, unsub: null, ro: null,
    drag: { down: false, active: false, id: null, sx: 0, sy: 0, ox: 0, oy: 0, lx: 0, ly: 0, skipClick: false },
    sigDock: '', sigTheme: '', sigCount: -1, sigTab: null
  };
  var ui = { btns: {} };

  function clamp(v, a, b) { var n = Number(v); return isFinite(n) ? Math.min(b, Math.max(a, n)) : a; }
  function esc(s) {
    return PWSP.Utils && PWSP.Utils.escapeHtml ? PWSP.Utils.escapeHtml(s)
      : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function validUrl(u) {
    return !!u && typeof u === 'string' && (PWSP.Utils && PWSP.Utils.isValidUrl ? PWSP.Utils.isValidUrl(u) : /^https?:\/\/|^data:image\//i.test(u));
  }
  function svg(name, sz, fill) {
    return '<svg width="' + (sz || 22) + '" height="' + (sz || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ((fill && SVG_FILL[name]) || SVG_OUT[name] || '<circle cx="12" cy="12" r="7"/>') + '</svg>';
  }
  function appState() { try { return (PWSP.Store && PWSP.Store.getState && PWSP.Store.getState()) || {}; } catch (_) { return {}; } }
  function toast(m, t) { try { if (PWSP.UI && PWSP.UI.toast) PWSP.UI.toast(m, t || 'info'); } catch (_) {} }
  function storeUpdate(p) { try { if (PWSP.Store && PWSP.Store.update) PWSP.Store.update(p); } catch (_) {} }
  function tabMeta(id) { for (var i = 0; i < TABS.length; i++) if (TABS[i].id === id) return TABS[i]; return null; }
  function dockCfg(src) {
    var d = (src && src.dock) || (src && src.position ? src : (appState().dock || {}));
    return {
      position: d.position === 'bottom-left' || d.position === 'bottom-right' ? d.position : 'bottom-center',
      offsetX: clamp(d.offsetX != null ? d.offsetX : 0, -420, 420),
      offsetY: clamp(d.offsetY != null ? d.offsetY : 16, 0, 200),
      scale: clamp(d.scale != null ? d.scale : 1, 0.75, 1.3),
      opacity: clamp(d.opacity != null ? d.opacity : 0.16, 0.06, 0.96),
      blur: clamp(d.blur != null ? d.blur : 24, 0, 40),
      radius: clamp(d.radius != null ? d.radius : 9999, 0, 9999),
      showLabels: d.showLabels === true, compact: d.compact === true, autoHide: d.autoHide === true,
      fullWidth: d.fullWidth === true, hideLegacySidebar: d.hideLegacySidebar !== false, locked: d.locked === true,
      avatarUrl: typeof d.avatarUrl === 'string' ? d.avatarUrl.trim() : ''
    };
  }

  function injectStyles() {
    if (document.getElementById(IDS.style)) return;
    var r = '#' + IDS.root, p = '#' + IDS.panel, b = '#' + IDS.backdrop, rs = '#' + IDS.restore;
    var css = [
      'body.pwsp-hide-legacy-sidebar #sidebar,body.pwsp-hide-legacy-sidebar #sidebar-overlay,body.pwsp-hide-legacy-sidebar button.menu-btn[onclick="toggleMenu()"]{display:none!important;visibility:hidden!important;pointer-events:none!important;}',
      'body.pwsp-dock-active:not(.pwsp-dock-hidden) #ai-fab-btn{bottom:calc(var(--pwsp-dock-clearance,96px) + env(safe-area-inset-bottom,0px))!important;transition:bottom .25s ease;}',
      r + ',' + rs + ',' + p + '{--pwsp-dock-ox:0px;--pwsp-dock-oy:16px;--pwsp-dock-scale:1;--pwsp-dock-op:0.16;--pwsp-dock-blur:24px;--pwsp-dock-rad:9999px;font-family:"Reddit Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;box-sizing:border-box;}',
      r + ' *,' + p + ' *,' + rs + ' *{box-sizing:border-box;}',
      r + '{position:fixed;bottom:env(safe-area-inset-bottom,0px);left:0;right:0;z-index:99990;display:flex;justify-content:center;pointer-events:none;transition:transform .34s cubic-bezier(.22,1,.36,1),opacity .26s ease;}',
      r + '[data-pos="bottom-left"]{justify-content:flex-start;padding-left:16px;}' + r + '[data-pos="bottom-right"]{justify-content:flex-end;padding-right:16px;}',
      r + '.pwsp-collapsed{opacity:0;transform:translate3d(0,110%,0)!important;}',
      'body.pwsp-on-player ' + r + ',body.pwsp-on-player ' + rs + ',body.pwsp-on-player ' + p + ',body.pwsp-on-player ' + b + '{display:none!important;}',
      '.pwsp-pill-bar{position:relative;display:inline-flex;align-items:center;gap:4px;height:58px;padding:5px 7px;border-radius:var(--pwsp-dock-rad);pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;background:linear-gradient(180deg,rgba(255,255,255,calc(var(--pwsp-dock-op) + .06)),rgba(255,255,255,calc(var(--pwsp-dock-op) * .72)));border:0.5px solid rgba(255,255,255,.32);backdrop-filter:blur(var(--pwsp-dock-blur)) saturate(190%);-webkit-backdrop-filter:blur(var(--pwsp-dock-blur)) saturate(190%);box-shadow:inset 0 1px 0 rgba(255,255,255,.52),inset 0 -1px 0 rgba(255,255,255,.12),0 10px 30px rgba(0,0,0,.24);transform:translate3d(var(--pwsp-dock-ox),calc(-1 * var(--pwsp-dock-oy)),0) scale(var(--pwsp-dock-scale));transform-origin:bottom center;transition:transform .32s cubic-bezier(.22,1,.36,1),box-shadow .22s ease,height .2s ease;}',
      r + '[data-pos="bottom-left"] .pwsp-pill-bar{transform-origin:bottom left;}' + r + '[data-pos="bottom-right"] .pwsp-pill-bar{transform-origin:bottom right;}',
      r + '[data-surface="dark"] .pwsp-pill-bar{background:linear-gradient(180deg,rgba(255,255,255,calc(var(--pwsp-dock-op) + .05)),rgba(200,210,225,calc(var(--pwsp-dock-op) * .68)));border-color:rgba(255,255,255,.28);}',
      r + '.pwsp-full .pwsp-pill-bar{width:calc(100vw - 24px);justify-content:space-around;transform:translate3d(0,calc(-1 * var(--pwsp-dock-oy)),0) scale(var(--pwsp-dock-scale));}',
      r + '.pwsp-compact .pwsp-pill-bar{height:50px;padding:4px 6px;gap:4px;}' + r + '.pwsp-labels .pwsp-pill-bar{height:64px;}',
      r + '.pwsp-dragging .pwsp-pill-bar{transition:none!important;cursor:grabbing;box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 18px 46px rgba(0,0,0,.38);}',
      '.pwsp-lens{position:absolute;top:5px;left:0;height:calc(100% - 10px);border-radius:9999px;background:rgba(255,255,255,.24);border:0.5px solid rgba(255,255,255,.26);box-shadow:inset 0 1px 0 rgba(255,255,255,.42),0 2px 10px rgba(0,0,0,.1);pointer-events:none;opacity:0;transition:transform .34s cubic-bezier(.22,1.15,.36,1),width .3s cubic-bezier(.22,1,.36,1),opacity .2s ease;}',
      '.pwsp-lens.pwsp-on{opacity:1;}' + r + '.pwsp-compact .pwsp-lens{top:4px;height:calc(100% - 8px);}',
      '.pwsp-tab{position:relative;z-index:1;display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:56px;height:48px;padding:0 12px;border:none;border-radius:9999px;background:transparent;color:rgba(255,255,255,.78);cursor:pointer;outline:none;-webkit-tap-highlight-color:transparent;transition:transform .2s cubic-bezier(.22,1,.36,1),color .18s ease;}',
      r + '[data-surface="light"] .pwsp-tab{color:rgba(15,23,42,.68);}' + r + '[data-surface="light"] .pwsp-tab.pwsp-active{color:#0f172a;}',
      '.pwsp-tab:hover{color:#fff;transform:scale(1.06);}.pwsp-tab:active{transform:scale(.94);}.pwsp-tab.pwsp-active{color:#fff;}.pwsp-tab:focus-visible{box-shadow:0 0 0 2px rgba(255,255,255,.7);}',
      r + '.pwsp-compact .pwsp-tab{min-width:48px;height:42px;padding:0 9px;}' + r + '.pwsp-labels .pwsp-tab{min-width:68px;padding:0 13px;height:52px;}',
      '.pwsp-ico{position:relative;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;filter:drop-shadow(0 1px 2px rgba(0,0,0,.22));}',
      '.pwsp-ico img{width:26px;height:26px;border-radius:50%;object-fit:cover;border:1.5px solid rgba(255,255,255,.65);display:block;}.pwsp-tab.pwsp-active .pwsp-ico img{border-color:#fff;box-shadow:0 0 0 2px rgba(255,255,255,.35);}',
      '.pwsp-lbl{display:none;font-size:10px;font-weight:600;line-height:1;letter-spacing:.01em;}' + r + '.pwsp-labels .pwsp-lbl{display:block;}',
      '.pwsp-dot{position:absolute;top:-2px;right:-3px;width:7px;height:7px;border-radius:50%;background:var(--pwsp-accent,#38bdf8);border:1.5px solid rgba(255,255,255,.9);box-shadow:0 0 6px var(--pwsp-accent,#38bdf8);opacity:0;transform:scale(.4);transition:opacity .18s ease,transform .22s ease;pointer-events:none;}.pwsp-dot.pwsp-on{opacity:1;transform:scale(1);}',
      rs + '{position:fixed;bottom:calc(10px + env(safe-area-inset-bottom,0px));left:50%;transform:translate3d(-50%,16px,0);z-index:99991;display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 13px;border-radius:9999px;border:1px solid rgba(255,255,255,.3);background:rgba(20,24,36,.42);color:#fff;backdrop-filter:blur(18px) saturate(180%);-webkit-backdrop-filter:blur(18px) saturate(180%);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 8px 22px rgba(0,0,0,.26);font-size:11px;font-weight:600;cursor:pointer;opacity:0;pointer-events:none;transition:opacity .22s ease,transform .26s cubic-bezier(.22,1,.36,1);}' + rs + '.pwsp-on{opacity:1;pointer-events:auto;transform:translate3d(-50%,0,0);}',
      b + '{position:fixed;inset:0;z-index:99975;background:rgba(0,0,0,.26);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);opacity:0;pointer-events:none;transition:opacity .22s ease;}' + b + '.pwsp-on{opacity:1;pointer-events:auto;}',
      p + '{position:fixed;left:50%;bottom:calc(var(--pwsp-dock-clearance,92px) + env(safe-area-inset-bottom,0px));z-index:99980;width:min(720px,calc(100vw - 24px));max-height:min(72vh,calc(100dvh - var(--pwsp-dock-clearance,92px) - 20px));display:flex;flex-direction:column;border-radius:26px;overflow:hidden;color:var(--pwsp-text,#f8fafc);background:color-mix(in srgb,var(--pwsp-bg-surface,#0f172a) 78%,transparent);border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(calc(max(18px,var(--pwsp-dock-blur)))) saturate(180%);-webkit-backdrop-filter:blur(calc(max(18px,var(--pwsp-dock-blur)))) saturate(180%);box-shadow:inset 0 1px 0 rgba(255,255,255,.32),0 24px 64px rgba(0,0,0,.42);opacity:0;pointer-events:none;transform:translate3d(-50%,16px,0) scale(.97);transition:opacity .22s ease,transform .28s cubic-bezier(.22,1,.36,1);}',
      p + '[data-surface="light"]{color:var(--pwsp-text,#0f172a);background:rgba(248,250,252,.82);border-color:rgba(15,23,42,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 20px 52px rgba(15,23,42,.18);}' + p + '.pwsp-on{opacity:1;pointer-events:auto;transform:translate3d(-50%,0,0) scale(1);}',
      '.pwsp-ph{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:15px 18px 13px;border-bottom:1px solid rgba(255,255,255,.12);flex-shrink:0;}' + p + '[data-surface="light"] .pwsp-ph{border-bottom-color:rgba(15,23,42,.08);}',
      '.pwsp-pt{margin:0;font-size:16px;font-weight:700;letter-spacing:-.02em;line-height:1.2;}.pwsp-ps{margin:2px 0 0;font-size:12px;color:var(--pwsp-text-muted,rgba(226,232,240,.68));}.pwsp-pa{display:flex;align-items:center;gap:8px;}',
      '.pwsp-pbtn{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:30px;padding:0 10px;border-radius:9999px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.08);color:inherit;font-size:11.5px;font-weight:600;cursor:pointer;transition:background .16s ease;}.pwsp-pbtn:hover{background:rgba(255,255,255,.18);}.pwsp-pclose{width:30px;padding:0;}',
      '.pwsp-pb{flex:1 1 auto;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:14px 18px 18px;scrollbar-width:thin;scrollbar-color:rgba(148,163,184,.3) transparent;}.pwsp-pb::-webkit-scrollbar{width:6px;}.pwsp-pb::-webkit-scrollbar-thumb{background:rgba(148,163,184,.3);border-radius:999px;}.pwsp-empty{text-align:center;padding:36px 16px;color:var(--pwsp-text-muted,rgba(226,232,240,.68));font-size:13px;}',
      '.pwsp-grab{display:none;width:36px;height:4px;border-radius:999px;background:rgba(255,255,255,.32);margin:8px auto 0;flex-shrink:0;}' + p + '[data-surface="light"] .pwsp-grab{background:rgba(15,23,42,.2);}',
      'body.pwsp-no-glass .pwsp-pill-bar,body.pwsp-no-glass ' + rs + ',body.pwsp-no-glass ' + p + ',body.pwsp-no-glass ' + b + '{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;}',
      'body.pwsp-no-glass .pwsp-pill-bar,body.pwsp-no-glass ' + rs + ',body.pwsp-no-glass ' + p + '{background:var(--pwsp-bg-surface,#141824)!important;border-color:rgba(255,255,255,.16)!important;}body.pwsp-no-glass ' + b + '{background:rgba(0,0,0,.55)!important;}',
      '@media(hover:none){.pwsp-tab:hover{transform:none;}.pwsp-pbtn:hover{background:rgba(255,255,255,.08);}}',
      '@media(min-width:641px) and (max-width:1024px){.pwsp-pill-bar{height:62px;padding:6px 10px;gap:6px;}.pwsp-tab{min-width:62px;height:50px;padding:0 14px;}' + p + '{width:min(820px,calc(100vw - 40px));max-height:min(78dvh,calc(100dvh - var(--pwsp-dock-clearance,96px) - 24px));border-radius:28px;}}',
      '@media(max-width:640px){' + r + '{padding-left:max(8px,env(safe-area-inset-left,0px));padding-right:max(8px,env(safe-area-inset-right,0px));}.pwsp-pill-bar{max-width:calc(100vw - 16px);height:58px;gap:2px;padding:5px 6px;}.pwsp-tab{min-width:56px;height:48px;padding:0 12px;}' + p + '{width:calc(100vw - 12px);max-height:min(76dvh,calc(100dvh - var(--pwsp-dock-clearance,88px) - 10px));border-radius:26px 26px 20px 20px;bottom:calc(var(--pwsp-dock-clearance,88px) + env(safe-area-inset-bottom,0px));}.pwsp-grab{display:block;}.pwsp-ph{padding:10px 14px 10px;}.pwsp-pclose{width:34px;height:34px;}.pwsp-pb{padding:12px 13px 16px;}}',
      '@media(max-height:480px) and (orientation:landscape){' + p + '{max-height:calc(100dvh - var(--pwsp-dock-clearance,72px) - 8px);}.pwsp-pill-bar{height:48px;}.pwsp-tab{height:40px;}}',
      '@media(prefers-reduced-motion:reduce){' + r + ',.pwsp-pill-bar,.pwsp-lens,.pwsp-tab,' + p + ',' + b + ',' + rs + '{transition:none!important;}}'
    ].join('\n');
    var s = document.createElement('style');
    s.id = IDS.style;
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }

  function renderTabIcon(tab, active, cfg) {
    if (tab.id === 'settings' && cfg && validUrl(cfg.avatarUrl)) return '<img src="' + esc(cfg.avatarUrl) + '" alt="Settings" referrerpolicy="no-referrer">';
    return svg(tab.icon, 22, active);
  }

  function buildDOM() {
    Object.keys(IDS).forEach(function (k) { if (k !== 'style') { var old = document.getElementById(IDS[k]); if (old) old.remove(); } });
    var bd = document.createElement('div'); bd.id = IDS.backdrop;
    var panel = document.createElement('section'); panel.id = IDS.panel;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-hidden', 'true');
    panel.innerHTML = '<div class="pwsp-grab" aria-hidden="true"></div><header class="pwsp-ph"><div><h2 class="pwsp-pt"></h2><p class="pwsp-ps"></p></div><div class="pwsp-pa"><span class="pwsp-ph-extra"></span><button type="button" class="pwsp-pbtn pwsp-pclose" aria-label="Close" title="Close (Esc)">' + svg('close', 16) + '</button></div></header><div class="pwsp-pb"></div>';
    var root = document.createElement('nav'); root.id = IDS.root; root.setAttribute('aria-label', 'Studyparcham Dock');
    var bar = document.createElement('div'); bar.className = 'pwsp-pill-bar'; bar.setAttribute('role', 'tablist');
    var lens = document.createElement('div'); lens.className = 'pwsp-lens'; lens.setAttribute('aria-hidden', 'true');
    bar.appendChild(lens);
    var cfg = dockCfg(), btns = {}, dot = null;
    TABS.forEach(function (t) {
      var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'pwsp-tab';
      btn.setAttribute('role', 'tab'); btn.setAttribute('data-tab', t.id); btn.setAttribute('aria-selected', 'false'); btn.setAttribute('aria-label', t.label);
      var ico = document.createElement('span'); ico.className = 'pwsp-ico'; ico.innerHTML = renderTabIcon(t, false, cfg);
      if (t.id === 'my-batches') { dot = document.createElement('span'); dot.className = 'pwsp-dot'; ico.appendChild(dot); }
      var lbl = document.createElement('span'); lbl.className = 'pwsp-lbl'; lbl.textContent = t.label;
      btn.appendChild(ico); btn.appendChild(lbl); bar.appendChild(btn); btns[t.id] = btn;
    });
    root.appendChild(bar);
    var restore = document.createElement('button'); restore.type = 'button'; restore.id = IDS.restore; restore.setAttribute('aria-label', 'Show Dock'); restore.textContent = 'Dock';
    document.body.appendChild(bd); document.body.appendChild(panel); document.body.appendChild(root); document.body.appendChild(restore);
    ui = { root: root, bar: bar, lens: lens, btns: btns, dot: dot, restore: restore, bd: bd, panel: panel, pTitle: panel.querySelector('.pwsp-pt'), pSub: panel.querySelector('.pwsp-ps'), pExtra: panel.querySelector('.pwsp-ph-extra'), pClose: panel.querySelector('.pwsp-pclose'), pBody: panel.querySelector('.pwsp-pb') };
    bindLocalEvents();
  }

  function updateClearance() {
    if (!ui.bar) return;
    var cfg = dockCfg();
    document.documentElement.style.setProperty('--pwsp-dock-clearance', Math.max(70, Math.round((ui.bar.offsetHeight || 60) * cfg.scale) + cfg.offsetY + 14) + 'px');
  }
  function updateLens() {
    if (!ui.lens || !ui.bar) return;
    var btn = st.activeTab && ui.btns[st.activeTab];
    if (!btn || !btn.offsetWidth) { ui.lens.classList.remove('pwsp-on'); return; }
    ui.lens.style.width = btn.offsetWidth + 'px';
    ui.lens.style.transform = 'translate3d(' + btn.offsetLeft + 'px,0,0)';
    ui.lens.classList.add('pwsp-on');
  }
  function syncIcons() {
    var cfg = dockCfg();
    TABS.forEach(function (t) {
      var b = ui.btns[t.id]; if (!b) return;
      var ico = b.querySelector('.pwsp-ico'), act = t.id === st.activeTab;
      if (ico) { ico.innerHTML = renderTabIcon(t, act, cfg); if (t.id === 'my-batches' && ui.dot) ico.appendChild(ui.dot); }
      b.classList.toggle('pwsp-active', act);
      b.setAttribute('aria-selected', act ? 'true' : 'false');
    });
  }
  function applySurface() {
    var sf = (appState().theme || {}).preset === 'light-frosted' ? 'light' : 'dark';
    [ui.root, ui.panel].forEach(function (el) { if (el) el.setAttribute('data-surface', sf); });
  }
  function setCollapsed(v) {
    st.collapsed = !!v;
    if (ui.root) ui.root.classList.toggle('pwsp-collapsed', st.collapsed);
    if (ui.restore) ui.restore.classList.toggle('pwsp-on', st.collapsed);
    document.body.classList.toggle('pwsp-dock-hidden', st.collapsed);
  }
  function scheduleHide() {
    clearTimeout(st.autoTimer);
    st.autoTimer = setTimeout(function () { if (dockCfg().autoHide && !st.open && !st.hovering && !st.drag.active) setCollapsed(true); }, 1800);
  }
  function applyDockStyle(cfgIn) {
    if (!ui.root) return;
    var cfg = dockCfg(cfgIn);
    ui.root.setAttribute('data-pos', cfg.position);
    ui.root.classList.toggle('pwsp-labels', cfg.showLabels);
    ui.root.classList.toggle('pwsp-compact', cfg.compact);
    ui.root.classList.toggle('pwsp-full', cfg.fullWidth);
    [ui.root, ui.panel, ui.restore].forEach(function (el) {
      if (!el) return;
      el.style.setProperty('--pwsp-dock-ox', Math.round(cfg.offsetX) + 'px');
      el.style.setProperty('--pwsp-dock-oy', Math.round(cfg.offsetY) + 'px');
      el.style.setProperty('--pwsp-dock-scale', String(cfg.scale));
      el.style.setProperty('--pwsp-dock-op', String(cfg.opacity));
      el.style.setProperty('--pwsp-dock-blur', Math.round(cfg.blur) + 'px');
      el.style.setProperty('--pwsp-dock-rad', cfg.radius >= 99 ? '9999px' : Math.round(cfg.radius) + 'px');
    });
    document.body.classList.toggle('pwsp-hide-legacy-sidebar', cfg.hideLegacySidebar && !!document.getElementById('home-view'));
    document.body.classList.add('pwsp-dock-active');
    syncIcons();
    if (st.open && st.panelTab === 'settings') renderHeaderExtra('settings');
    if (cfg.autoHide && !st.open && !st.hovering && !st.drag.active) scheduleHide();
    else if (!cfg.autoHide) { clearTimeout(st.autoTimer); setCollapsed(false); }
    updateClearance();
    requestAnimationFrame(updateLens);
  }
  function refreshBadgeCounts() {
    var list = appState().myBatches, n = Array.isArray(list) ? list.length : 0;
    if (ui.dot) { ui.dot.classList.toggle('pwsp-on', n > 0); ui.dot.setAttribute('aria-label', n + ' saved batches'); }
    st.sigCount = n;
  }
  function toggleLegacy() {
    var next = !dockCfg().hideLegacySidebar;
    storeUpdate({ dock: { hideLegacySidebar: next } });
    document.body.classList.toggle('pwsp-hide-legacy-sidebar', next && !!document.getElementById('home-view'));
    toast(next ? 'Legacy menu hidden' : 'Legacy menu restored', 'info');
    if (st.open && st.panelTab === 'settings') renderHeaderExtra('settings');
  }
  function renderHeaderExtra(tabId) {
    if (!ui.pExtra) return;
    ui.pExtra.innerHTML = '';
    if (tabId !== 'settings') return;
    var hide = dockCfg().hideLegacySidebar, b = document.createElement('button');
    b.type = 'button'; b.className = 'pwsp-pbtn';
    b.innerHTML = svg(hide ? 'eye' : 'eyeOff', 13) + '<span>' + (hide ? 'Legacy Menu' : 'Hide Menu') + '</span>';
    b.addEventListener('click', toggleLegacy);
    ui.pExtra.appendChild(b);
  }
  function mountTabContent(tabId, container) {
    if (!container) return;
    container.setAttribute('data-pwsp-tab', tabId || '');
    container.innerHTML = '';
    try {
      if (tabId === 'my-batches' && PWSP.BatchesPanel && PWSP.BatchesPanel.renderMyBatches) return PWSP.BatchesPanel.renderMyBatches(container);
      if (tabId === 'tracker' && PWSP.TrackerPanel && PWSP.TrackerPanel.render) return PWSP.TrackerPanel.render(container);
      if (tabId === 'settings' && PWSP.SettingsPanel && PWSP.SettingsPanel.render) return PWSP.SettingsPanel.render(container);
    } catch (err) {
      container.innerHTML = '<div class="pwsp-empty">Unable to load panel: ' + esc(err.message) + '</div>';
      return;
    }
    var m = tabMeta(tabId);
    container.innerHTML = '<div class="pwsp-empty">' + esc(m ? m.title : 'Panel') + ' is loading...</div>';
  }
  function setActiveTab(tabId, opts) {
    var valid = tabId && tabMeta(tabId) ? tabId : null;
    st.activeTab = valid; syncIcons(); requestAnimationFrame(updateLens);
    if (!opts || !opts.silent) { st.sigTab = valid; storeUpdate({ activeTab: valid }); }
  }
  function openPanel(tabId) {
    var m = tabMeta(tabId); if (!m) return;
    if (!m.panel) { closePanel({ keepTab: true }); setActiveTab('all-batches'); if (PWSP.Bridge && PWSP.Bridge.nav) PWSP.Bridge.nav('home-view'); return; }
    clearTimeout(st.autoTimer); if (st.collapsed) setCollapsed(false);
    st.open = true; st.panelTab = m.id;
    ui.pTitle.textContent = m.title; ui.pSub.textContent = m.sub;
    setActiveTab(m.id);
    renderHeaderExtra(m.id); updateClearance(); mountTabContent(m.id, ui.pBody); ui.pBody.scrollTop = 0;
    ui.bd.classList.add('pwsp-on'); ui.panel.classList.add('pwsp-on'); ui.panel.setAttribute('aria-hidden', 'false');
  }
  function closePanel(opts) {
    if (!st.open && !opts) return;
    st.open = false; st.panelTab = null;
    if (ui.pBody) ui.pBody.removeAttribute('data-pwsp-tab');
    if (ui.bd) ui.bd.classList.remove('pwsp-on');
    if (ui.panel) { ui.panel.classList.remove('pwsp-on'); ui.panel.setAttribute('aria-hidden', 'true'); }
    if (!opts || !opts.keepTab) setActiveTab(null, opts);
    if (dockCfg().autoHide) scheduleHide();
  }
  function bindLocalEvents() {
    TABS.forEach(function (t) {
      var b = ui.btns[t.id];
      b.addEventListener('click', function () {
        if (st.drag.skipClick || st.lpFired) { st.drag.skipClick = false; st.lpFired = false; return; }
        if (t.id === 'all-batches') { closePanel({ keepTab: true }); setActiveTab('all-batches'); if (PWSP.Bridge && PWSP.Bridge.nav) PWSP.Bridge.nav('home-view'); return; }
        if (st.open && st.panelTab === t.id) closePanel(); else openPanel(t.id);
      });
      if (t.id === 'settings') {
        var clr = function () { clearTimeout(st.lpTimer); st.lpTimer = null; };
        b.addEventListener('pointerdown', function () { st.lpFired = false; clr(); st.lpTimer = setTimeout(function () { st.lpFired = true; toggleLegacy(); }, 650); });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { b.addEventListener(ev, clr); });
      }
    });
    ui.bar.addEventListener('pointerdown', function (e) {
      if (dockCfg().locked || (e.pointerType === 'mouse' && e.button !== 0)) return;
      var cfg = dockCfg();
      st.drag = { down: true, active: false, id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: cfg.offsetX, oy: cfg.offsetY, lx: cfg.offsetX, ly: cfg.offsetY, skipClick: false };
    });
    ui.bar.addEventListener('dblclick', function (e) {
      if (dockCfg().locked || e.target.closest('.pwsp-tab')) return;
      storeUpdate({ dock: { offsetX: 0, offsetY: 16 } }); toast('Dock position reset', 'info');
    });
    ui.bar.addEventListener('pointerenter', function () { st.hovering = true; clearTimeout(st.autoTimer); });
    ui.bar.addEventListener('pointerleave', function () { st.hovering = false; if (dockCfg().autoHide && !st.open && !st.drag.active) scheduleHide(); });
    ui.restore.addEventListener('click', function () { setCollapsed(false); requestAnimationFrame(updateLens); });
    ui.bd.addEventListener('click', function () { closePanel(); });
    ui.pClose.addEventListener('click', function () { closePanel(); });
    var hdr = ui.panel.querySelector('.pwsp-ph'), grab = ui.panel.querySelector('.pwsp-grab'), swY = null;
    [hdr, grab].forEach(function (el) {
      if (!el) return;
      el.addEventListener('touchstart', function (e) { swY = e.touches && e.touches[0] ? e.touches[0].clientY : null; }, { passive: true });
      el.addEventListener('touchmove', function (e) {
        if (swY == null || !e.touches || !e.touches[0]) return;
        var dy = e.touches[0].clientY - swY;
        if (dy > 0) { ui.panel.style.transition = 'none'; ui.panel.style.transform = 'translate3d(-50%,' + dy + 'px,0)'; }
      }, { passive: true });
      el.addEventListener('touchend', function (e) {
        if (swY == null) return;
        var ey = e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientY : swY;
        var dy = ey - swY; swY = null;
        ui.panel.style.transition = ''; ui.panel.style.transform = '';
        if (dy > 75) closePanel();
      }, { passive: true });
    });
  }
  function onGlobalMove(e) {
    var d = st.drag;
    if (d.down && e.pointerId === d.id) {
      var dx = e.clientX - d.sx, dy = e.clientY - d.sy;
      if (!d.active && Math.hypot(dx, dy) > 6) { d.active = true; d.skipClick = true; clearTimeout(st.lpTimer); clearTimeout(st.autoTimer); ui.root && ui.root.classList.add('pwsp-dragging'); }
      if (d.active && ui.root) {
        var cfg = dockCfg(), mx = cfg.fullWidth ? 0 : Math.min(420, Math.round(window.innerWidth * 0.42));
        d.lx = clamp(Math.round(d.ox + dx), -mx, mx);
        d.ly = clamp(Math.round(d.oy - dy), 0, Math.min(200, Math.max(40, window.innerHeight - 130)));
        ui.root.style.setProperty('--pwsp-dock-ox', d.lx + 'px');
        ui.root.style.setProperty('--pwsp-dock-oy', d.ly + 'px');
      }
      return;
    }
    if (st.collapsed && dockCfg().autoHide && e.clientY >= window.innerHeight - 24) { setCollapsed(false); requestAnimationFrame(updateLens); }
  }
  function onGlobalEnd(e) {
    var d = st.drag;
    if (!d.down || (e && e.pointerId != null && e.pointerId !== d.id)) return;
    var moved = d.active, lx = d.lx, ly = d.ly;
    d.down = false; d.active = false;
    if (ui.root) ui.root.classList.remove('pwsp-dragging');
    if (moved) { storeUpdate({ dock: { offsetX: lx, offsetY: ly } }); updateClearance(); setTimeout(function () { d.skipClick = false; }, 60); }
  }
  function onStore(next) {
    var s = next || appState(), d = dockCfg(s), ds = JSON.stringify(d);
    if (ds !== st.sigDock) { st.sigDock = ds; applyDockStyle(d); }
    var th = s.theme || {}, ts = [th.preset, th.liquidGlass, th.accent].join('|');
    if (ts !== st.sigTheme) { st.sigTheme = ts; applySurface(); requestAnimationFrame(updateLens); }
    var cnt = Array.isArray(s.myBatches) ? s.myBatches.length : 0;
    if (cnt !== st.sigCount) refreshBadgeCounts();
    if (s.activeTab !== st.sigTab) { st.sigTab = s.activeTab || null; if (s.activeTab !== st.activeTab && !st.open) setActiveTab(s.activeTab, { silent: true }); }
  }
  function render() {
    injectStyles(); buildDOM();
    var s = appState(), d = dockCfg(s);
    applySurface(); applyDockStyle(d); refreshBadgeCounts();
    st.sigDock = JSON.stringify(d); st.sigTab = s.activeTab || null;
    st.sigTheme = [(s.theme || {}).preset, (s.theme || {}).liquidGlass, (s.theme || {}).accent].join('|');
    setActiveTab(null, { silent: true });
    if (typeof ResizeObserver === 'function' && ui.bar) { if (st.ro) st.ro.disconnect(); st.ro = new ResizeObserver(function () { updateClearance(); updateLens(); }); st.ro.observe(ui.bar); }
  }
  function syncPlayerGuard() {
    var onP = !!(PWSP.Bridge && PWSP.Bridge.isPlayerPage && PWSP.Bridge.isPlayerPage());
    document.body.classList.toggle('pwsp-on-player', onP);
    if (onP && st.open) closePanel({ silent: true });
  }
  function init() {
    if (st.ready && document.getElementById(IDS.root)) { syncPlayerGuard(); return; }
    st.ready = true; render(); syncPlayerGuard();
    window.addEventListener('pointermove', onGlobalMove, { passive: true });
    window.addEventListener('pointerup', onGlobalEnd);
    window.addEventListener('pointercancel', onGlobalEnd);
    window.addEventListener('popstate', syncPlayerGuard);
    window.addEventListener('hashchange', syncPlayerGuard);
    window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && st.open && !document.querySelector('.pwsp-modal-backdrop,.pwsp-modal-overlay')) closePanel(); });
    window.addEventListener('resize', function () { updateClearance(); updateLens(); });
    if (PWSP.Store && PWSP.Store.subscribe) { if (st.unsub) st.unsub(); st.unsub = PWSP.Store.subscribe(onStore); }
  }
  PWSP.Dock = { init: init, setActiveTab: setActiveTab, openPanel: openPanel, closePanel: closePanel, render: render, applyDockStyle: applyDockStyle, refreshBadgeCounts: refreshBadgeCounts, mountTabContent: mountTabContent };
})();

/* === src/03-batches-panel.js === */
(function () {
  'use strict';
  const PWSP = (window.PWSP = window.PWSP || {});
  const STYLE_ID = 'pwsp-batches-styles';
  const GRADS = [['#0ea5e9', '#6366f1'], ['#8b5cf6', '#ec4899'], ['#10b981', '#06b6d4'], ['#f59e0b', '#ef4444'], ['#3b82f6', '#2dd4bf'], ['#a855f7', '#6366f1']];
  const st = { init: false, q: '', filter: 'all', el: null, obs: null, root: null, sig: '', deb: null };

  const store = () => PWSP.Store;
  const bridge = () => PWSP.Bridge || {};
  const ui = () => PWSP.UI || {};
  const utils = () => PWSP.Utils;
  const ic = (name, size = 15) => { try { return PWSP.Icons?.get?.(name, size) || ''; } catch { return ''; } };
  const esc = (s) => (utils()?.escapeHtml ? utils().escapeHtml(s) : String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const toast = (m, t = 'info') => { try { ui().toast?.(m, t); } catch {} };
  const confirmIt = (title, msg, fn) => (typeof ui().confirmModal === 'function' ? ui().confirmModal(title, msg, fn) : window.confirm(`${title}\n${msg}`) && fn());
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < String(s || '').length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return Math.abs(h >>> 0); };
  const grad = (seed) => GRADS[hash(seed) % GRADS.length];
  const initials = (name) => String(name || 'PW').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || 'PW';
  const slug = (s) => `b-${String(s || 'batch').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32)}-${hash(s).toString(36).slice(0, 5)}`;

  function safeUrl(raw, allowData) {
    const v = String(raw || '').trim();
    if (!v) return '';
    if (v.startsWith('#') || (allowData && v.startsWith('data:image/'))) return v;
    try { const u = new URL(v, location.href); return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : ''; } catch { return ''; }
  }

  function parseEnroll(el) {
    const oc = el?.getAttribute?.('onclick') || '';
    const m = oc.match(/handleEnroll\s*\(\s*(['"])((?:\\.|(?!\1).)*)\1(?:\s*,\s*(['"])((?:\\.|(?!\3).)*)\3)?/);
    if (!m) return null;
    const un = (x) => (x || '').replace(/\\(['"\\])/g, '$1').trim();
    return { batchId: un(m[2]), batchName: un(m[4]) };
  }

  function normBatch(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const name = String(raw.name || raw.title || '').trim();
    if (!name) return null;
    const url = String(raw.url || raw.link || raw.href || '').trim();
    const siteBatchId = String(raw.siteBatchId || '').trim();
    const subject = String(raw.subject || raw.subtitle || raw.exam || raw.tag || '').trim();
    const image = String(raw.image || raw.thumbnail || raw.thumb || raw.img || '').trim();
    return {
      id: String(raw.id || siteBatchId || slug(url || name)).trim(),
      siteBatchId, name, subject, subtitle: subject, image, thumbnail: image, url,
      price: String(raw.price || '').trim(),
      totalLectures: Math.max(0, parseInt(raw.totalLectures ?? 0, 10) || 0),
      totalDpps: Math.max(0, parseInt(raw.totalDpps ?? 0, 10) || 0),
      pinned: raw.pinned !== undefined ? Boolean(raw.pinned) : true,
      addedAt: Number(raw.addedAt || Date.now()),
      source: raw.source || 'custom'
    };
  }

  const getState = () => store()?.getState?.() || { myBatches: [], tracker: { batches: {} } };
  const getBatches = () => (Array.isArray(getState().myBatches) ? getState().myBatches.map(normBatch).filter(Boolean) : []);

  function findSaved(b) {
    if (!b) return null;
    const list = getBatches(), n = b.name.toLowerCase(), u = safeUrl(b.url);
    return list.find((x) => x.id === b.id) || list.find((x) => u && safeUrl(x.url) === u) || list.find((x) => x.name.toLowerCase() === n) || null;
  }

  function getProg(b) {
    const id = typeof b === 'string' ? b : b.id;
    let ld = 0, lt = 0, dd = 0, dt = 0;
    try { const p = store()?.getBatchProgress?.(id); if (p) { ld = p.lecturesDone || 0; lt = p.lecturesTotal || 0; dd = p.dppsDone || 0; dt = p.dppsTotal || 0; } } catch {}
    const tracked = lt > 0 || dt > 0;
    if (typeof b === 'object' && b) { if (!lt && b.totalLectures) lt = b.totalLectures; if (!dt && b.totalDpps) dt = b.totalDpps; }
    const tot = lt + dt, done = ld + dd;
    return { ld, lt, dd, dt, done, tot, tracked, pct: tot ? Math.min(100, Math.max(0, Math.round((done / tot) * 100))) : 0 };
  }

  const isActive = (b) => { const p = getProg(b); return (p.done > 0 && p.pct < 100) || (p.tracked && p.pct < 100); };

  function upsertBatch(data, removeIfExists) {
    const s = store(), b = normBatch(data);
    if (!s || !b) return null;
    const ex = findSaved(b);
    if (ex && removeIfExists) { s.removeBatch ? s.removeBatch(ex.id) : s.update((d) => { d.myBatches = (d.myBatches || []).filter((x) => x.id !== ex.id); }); return 'removed'; }
    if (ex) {
      s.update((d) => { const x = (d.myBatches || []).find((i) => i.id === ex.id); if (x) Object.assign(x, { pinned: true, image: x.image || b.image, subtitle: x.subtitle || b.subtitle, siteBatchId: x.siteBatchId || b.siteBatchId }); });
      return 'updated';
    }
    s.addBatch?.({ id: b.id, name: b.name, image: b.image, subtitle: b.subtitle, price: b.price, url: b.url, pinned: b.pinned, source: b.source, addedAt: b.addedAt });
    if (b.siteBatchId || b.totalLectures || b.totalDpps || b.subject) {
      s.update((d) => { const x = (d.myBatches || []).find((i) => String(i.id) === b.id); if (x) Object.assign(x, { siteBatchId: b.siteBatchId, subject: b.subject, thumbnail: b.image, totalLectures: b.totalLectures, totalDpps: b.totalDpps }); });
    }
    return 'added';
  }

  function toggleStar(b) {
    const next = !b.pinned;
    store()?.update?.((d) => { const x = (d.myBatches || []).find((i) => i.id === b.id); if (x) x.pinned = next; });
    toast(next ? `Pinned ${b.name}` : `Unpinned ${b.name}`, 'success');
  }

  function openBatch(b) {
    const href = safeUrl(b.url);
    store()?.addHistory?.({ ts: Date.now(), title: b.name, subtitle: b.subject || 'Batch', batchId: b.id, url: href, kind: 'batch', meta: { batchName: b.name, siteBatchId: b.siteBatchId } });
    if (!href && b.siteBatchId && typeof window.handleEnroll === 'function') { try { window.handleEnroll(b.siteBatchId, b.name); PWSP.Dock?.closePanel?.(); return; } catch {} }
    if (href.startsWith('#')) { bridge().nav?.(href.slice(1)); PWSP.Dock?.closePanel?.(); return; }
    if (href) { window.open(href, '_blank', 'noopener,noreferrer'); toast(`Opening ${b.name}`, 'success'); return; }
    bridge().nav?.('home-view'); PWSP.Dock?.closePanel?.();
  }

  function openTracker(b) { store()?.ensureTrackerBatch?.(b.id, b.name); PWSP.TrackerPanel?.focusBatch?.(b.id); PWSP.Dock?.openPanel?.('tracker'); }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const s = document.createElement('style'); s.id = STYLE_ID;
    s.textContent = [
      '.pwsp-bp{display:flex;flex-direction:column;gap:14px;color:var(--pwsp-text,#f8fafc);font-size:calc(13.5px * var(--pwsp-font-scale,1))}',
      '.pwsp-bp-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
      '.pwsp-bp-search{position:relative;flex:1 1 180px;display:flex;align-items:center}',
      '.pwsp-bp-search svg{position:absolute;left:11px;opacity:.6;pointer-events:none}',
      '.pwsp-bp-search input{width:100%;height:36px;padding:0 30px 0 34px;border-radius:999px;border:1px solid var(--pwsp-border,rgba(255,255,255,.16));background:rgba(255,255,255,.07);color:inherit;font:inherit;outline:none;transition:.18s}',
      '.pwsp-bp-search input:focus{border-color:var(--pwsp-accent,#38bdf8);background:rgba(255,255,255,.12)}',
      '.pwsp-bp-clr{position:absolute;right:8px;width:20px;height:20px;border:0;border-radius:50%;background:rgba(255,255,255,.12);color:inherit;cursor:pointer;display:grid;place-items:center;font-size:12px}',
      '.pwsp-bp-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--pwsp-border,rgba(255,255,255,.16));background:rgba(255,255,255,.08);color:inherit;font:inherit;font-size:.86em;font-weight:600;cursor:pointer;white-space:nowrap;transition:.16s}',
      '.pwsp-bp-btn:hover{background:rgba(255,255,255,.16)}',
      '.pwsp-bp-btn.pri{border-color:transparent;background:linear-gradient(135deg,var(--pwsp-accent,#38bdf8),var(--pwsp-accent2,#a855f7));color:#fff}',
      '.pwsp-bp-btn.ico{width:32px;height:32px;padding:0}.pwsp-bp-btn.sm{height:30px;padding:0 10px;font-size:.82em}',
      '.pwsp-bp-btn.del:hover{background:rgba(239,68,68,.24);border-color:rgba(239,68,68,.45);color:#fecaca}',
      '.pwsp-bp-chips{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.pwsp-bp-chip{height:28px;padding:0 11px;border-radius:999px;border:1px solid var(--pwsp-border,rgba(255,255,255,.14));background:rgba(255,255,255,.05);color:var(--pwsp-text-muted,rgba(226,232,240,.72));font:inherit;font-size:.8em;font-weight:600;cursor:pointer;transition:.15s}',
      '.pwsp-bp-chip.on{color:#fff;background:rgba(255,255,255,.18);border-color:rgba(255,255,255,.32)}',
      '.pwsp-bp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(235px,1fr));gap:12px}',
      '.pwsp-bp-card{display:flex;flex-direction:column;overflow:hidden;border-radius:18px;border:1px solid var(--pwsp-border,rgba(255,255,255,.15));background:rgba(255,255,255,.06);transition:transform .18s,border-color .18s}',
      '.pwsp-bp-card:hover{transform:translateY(-2px);border-color:rgba(255,255,255,.28)}',
      '.pwsp-bp-thumb{position:relative;aspect-ratio:16/9;overflow:hidden;background:#0f172a}',
      '.pwsp-bp-thumb img,.pwsp-bp-fb{width:100%;height:100%;object-fit:cover;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1.3em;color:#fff;letter-spacing:.05em}',
      '.pwsp-bp-pill{position:absolute;left:8px;bottom:8px;max-width:68%;padding:2px 8px;border-radius:999px;font-size:.7em;font-weight:700;color:#fff;background:rgba(15,23,42,.66);backdrop-filter:blur(8px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.pwsp-bp-pct{position:absolute;right:8px;bottom:8px;padding:2px 7px;border-radius:999px;font-size:.7em;font-weight:700;color:#fff;background:rgba(15,23,42,.72)}',
      '.pwsp-bp-star{position:absolute;top:8px;right:8px;width:28px;height:28px;border-radius:50%;border:1px solid rgba(255,255,255,.26);background:rgba(15,23,42,.52);backdrop-filter:blur(10px);color:#fff;display:grid;place-items:center;cursor:pointer;transition:.15s}',
      '.pwsp-bp-star.on{color:#facc15;border-color:rgba(250,204,21,.65)}.pwsp-bp-star.on svg{fill:#facc15}',
      '.pwsp-bp-body{display:flex;flex-direction:column;gap:8px;padding:11px;flex:1}',
      '.pwsp-bp-title{margin:0;font-size:.94em;font-weight:700;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:2.6em}',
      '.pwsp-bp-meta{display:flex;justify-content:space-between;font-size:.74em;color:var(--pwsp-text-muted,rgba(226,232,240,.72))}',
      '.pwsp-bp-track{height:5px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden}',
      '.pwsp-bp-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,var(--pwsp-accent,#38bdf8),var(--pwsp-accent2,#a855f7));transition:width .3s}',
      '.pwsp-bp-acts{margin-top:auto;display:flex;gap:5px;align-items:center}.pwsp-bp-acts .grow{flex:1}',
      '.pwsp-bp-empty{display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;padding:30px 18px;border-radius:18px;border:1px dashed var(--pwsp-border,rgba(255,255,255,.2));background:rgba(255,255,255,.03)}',
      '.pwsp-bp-empty p{margin:0;max-width:340px;font-size:.86em;color:var(--pwsp-text-muted,rgba(226,232,240,.7))}',
      '.pwsp-bp-modal-bg{position:fixed;inset:0;z-index:99996;display:grid;place-items:center;padding:14px;background:rgba(2,6,23,.58);backdrop-filter:blur(8px)}',
      '.pwsp-bp-modal{width:100%;max-width:440px;max-height:90vh;display:flex;flex-direction:column;border-radius:22px;border:1px solid var(--pwsp-border,rgba(255,255,255,.2));background:var(--pwsp-bg-surface,rgba(15,23,42,.88));color:var(--pwsp-text,#f8fafc);overflow:hidden;box-shadow:0 22px 50px rgba(0,0,0,.5)}',
      '.pwsp-bp-mh,.pwsp-bp-mf{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:13px 16px;border-bottom:1px solid var(--pwsp-border,rgba(255,255,255,.12))}',
      '.pwsp-bp-mf{border-bottom:0;border-top:1px solid var(--pwsp-border,rgba(255,255,255,.12))}',
      '.pwsp-bp-mb{padding:14px 16px;overflow-y:auto;display:grid;grid-template-columns:1fr 1fr;gap:10px}.pwsp-bp-mb .full{grid-column:1/-1}',
      '.pwsp-bp-mb label{display:flex;flex-direction:column;gap:4px;font-size:.78em;color:var(--pwsp-text-muted,rgba(226,232,240,.78))}',
      '.pwsp-bp-mb input[type=text],.pwsp-bp-mb input[type=url],.pwsp-bp-mb input[type=number]{height:34px;padding:0 10px;border-radius:10px;border:1px solid var(--pwsp-border,rgba(255,255,255,.18));background:rgba(255,255,255,.08);color:inherit;font:inherit;outline:none}',
      '.pwsp-bp-scan-row{grid-column:1/-1;display:flex;align-items:center;gap:9px;padding:7px 9px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid var(--pwsp-border,rgba(255,255,255,.12));cursor:pointer}',
      '.pwsp-bp-scan-row img,.pwsp-bp-scan-row .ph{width:46px;height:28px;border-radius:6px;object-fit:cover;flex-shrink:0;display:grid;place-items:center;font-size:.7em;font-weight:800;color:#fff}',
      '.pwsp-bp-scan-row span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:.86em;font-weight:600}',
      '.pwsp-bp-host{position:relative!important}',
      '[data-pwsp-pin-btn]{position:absolute!important;top:10px;right:10px;z-index:8;width:30px;height:30px;padding:0;border-radius:50%;border:1px solid rgba(255,255,255,.32);background:rgba(15,23,42,.52);backdrop-filter:blur(12px) saturate(160%);-webkit-backdrop-filter:blur(12px) saturate(160%);color:#fff;display:grid;place-items:center;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.28);transition:.15s}',
      '[data-pwsp-pin-btn]:hover{transform:scale(1.08);background:rgba(15,23,42,.78)}',
      '[data-pwsp-pin-btn].on{color:#facc15;border-color:rgba(250,204,21,.7)}[data-pwsp-pin-btn].on svg{fill:#facc15}',
      '[data-pwsp-card-progress]{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(0,0,0,.4);pointer-events:none;z-index:7}',
      '[data-pwsp-card-progress]>span{display:block;height:100%;background:linear-gradient(90deg,var(--pwsp-accent,#38bdf8),var(--pwsp-accent2,#a855f7))}',
      'body.pwsp-no-glass .pwsp-bp-card,body.pwsp-no-glass .pwsp-bp-modal{background:var(--pwsp-bg-surface-solid,#0f172a)}',
      'body.pwsp-no-glass [data-pwsp-pin-btn],body.pwsp-no-glass .pwsp-bp-modal-bg,body.pwsp-no-glass .pwsp-bp-star,body.pwsp-no-glass .pwsp-bp-pill{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}',
      '@media(min-width:641px) and (max-width:1024px){.pwsp-bp-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.pwsp-bp-mb{grid-template-columns:repeat(2,minmax(0,1fr))}}',
      '@media(max-width:640px){.pwsp-bp-grid,.pwsp-bp-mb{grid-template-columns:1fr}.pwsp-bp-bar{flex-wrap:wrap}.pwsp-bp input,.pwsp-bp select,.pwsp-bp textarea{font-size:16px}.pwsp-bp-chips{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none}.pwsp-bp-chips::-webkit-scrollbar{display:none}}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(s);
  }

  function showModal(title, bodyHtml, leftHtml, rightHtml, onBind) {
    injectStyles(); document.getElementById('pwsp-bp-modal')?.remove();
    const bg = document.createElement('div'); bg.id = 'pwsp-bp-modal'; bg.className = 'pwsp-bp-modal-bg';
    bg.innerHTML = `<div class="pwsp-bp-modal" role="dialog" aria-modal="true"><div class="pwsp-bp-mh"><strong>${esc(title)}</strong><button type="button" class="pwsp-bp-btn ico" data-x="1" aria-label="Close">${ic('close', 14)}</button></div><div class="pwsp-bp-mb">${bodyHtml}</div><div class="pwsp-bp-mf"><div>${leftHtml}</div><div style="display:flex;gap:6px">${rightHtml}</div></div></div>`;
    const close = () => { document.removeEventListener('keydown', onK); bg.remove(); };
    const onK = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    document.addEventListener('keydown', onK);
    bg.addEventListener('click', (e) => { if (e.target === bg || e.target.closest('[data-x]')) close(); });
    document.body.appendChild(bg); onBind(bg, close);
  }

  function openAddBatchModal(prefill = {}) {
    const body = `<label class="full"><span>Batch Name *</span><input type="text" name="name" placeholder="e.g. Arjuna JEE 2026" value="${esc(prefill.name || '')}"></label>
      <label class="full"><span>Subject / Exam</span><input type="text" name="subject" placeholder="e.g. Physics, JEE" value="${esc(prefill.subject || '')}"></label>
      <label class="full"><span>Thumbnail URL</span><input type="url" name="image" placeholder="https://..." value="${esc(prefill.image || '')}"></label>
      <label class="full"><span>Link URL</span><input type="url" name="url" placeholder="https://pw.studyparcham.in/..." value="${esc(prefill.url || '')}"></label>
      <label><span>Total Lectures</span><input type="number" name="lt" min="0" max="500" value="${esc(prefill.totalLectures || '')}"></label>
      <label><span>Total DPPs</span><input type="number" name="dt" min="0" max="500" value="${esc(prefill.totalDpps || '')}"></label>
      <label class="full" style="flex-direction:row;align-items:center;gap:7px;cursor:pointer"><input type="checkbox" name="seed"><span>Seed checklist items in Tracker</span></label>`;
    showModal('Add Custom Batch', body,
      `<button type="button" class="pwsp-bp-btn sm" data-addhtml="1">${ic('external', 13)}Add.html</button>`,
      `<button type="button" class="pwsp-bp-btn sm" data-x="1">Cancel</button><button type="button" class="pwsp-bp-btn sm pri" data-save="1">${ic('check', 13)}Save</button>`,
      (bg, close) => {
        const g = (n) => bg.querySelector(`[name="${n}"]`);
        bg.querySelector('[data-addhtml]').onclick = () => { typeof bridge().openAddBatch === 'function' ? bridge().openAddBatch() : window.open('Add.html', '_blank', 'noopener,noreferrer'); close(); };
        bg.querySelector('[data-save]').onclick = () => {
          const name = g('name').value.trim(); if (!name) return toast('Enter a batch name', 'error');
          const img = g('image').value.trim(), url = g('url').value.trim();
          if (img && !safeUrl(img, true)) return toast('Invalid thumbnail URL', 'error');
          if (url && !safeUrl(url)) return toast('Invalid link URL', 'error');
          const lt = Math.max(0, Math.min(150, parseInt(g('lt').value, 10) || 0));
          const dt = Math.max(0, Math.min(150, parseInt(g('dt').value, 10) || 0));
          const id = utils()?.uid ? utils().uid('batch') : `batch_${Date.now().toString(36)}`;
          upsertBatch({ id, name, subject: g('subject').value.trim(), image: img, url, totalLectures: lt, totalDpps: dt, pinned: true, source: 'custom' });
          if (g('seed').checked && store()?.addTrackerItem) {
            store().ensureTrackerBatch?.(id, name);
            for (let i = 1; i <= lt; i++) store().addTrackerItem(id, 'lecture', { title: `Lecture ${i}` });
            for (let i = 1; i <= dt; i++) store().addTrackerItem(id, 'dpp', { title: `DPP ${i}` });
          }
          toast(`Added ${name}`, 'success'); close(); refreshGrid(); syncEnhanced();
        };
        setTimeout(() => g('name')?.focus(), 20);
      });
  }

  function extractCard(card) {
    const enr = parseEnroll(card) || parseEnroll(card.querySelector('[onclick*="handleEnroll"]'));
    const titleEl = card.querySelector('.title-text, h2, h3, h4, .batch-title, .card-title');
    const imgEl = card.querySelector('img.batch-thumb, img');
    const name = (titleEl?.textContent || enr?.batchName || imgEl?.alt || '').trim().slice(0, 120);
    if (!name || name.length < 2) return null;
    const a = card.matches('a[href]') ? card : card.querySelector('a[href]');
    const rawHref = a?.getAttribute('href')?.trim() || '';
    const url = rawHref && rawHref !== '#' && !/^javascript:/i.test(rawHref) ? rawHref : '';
    const siteBatchId = enr?.batchId || '';
    return normBatch({ id: card.dataset.batchId || siteBatchId || slug(url || name), siteBatchId, name, url, image: (imgEl?.currentSrc || imgEl?.getAttribute('src') || imgEl?.dataset?.src || '').trim(), source: 'dom', pinned: true });
  }

  function scanCards(root) {
    if (!root) return [];
    const cards = Array.from(root.querySelectorAll('.card-custom, .batch-card, .course-card, [data-batch-id]')).filter((el) => !el.closest('[id^="pwsp-"]') && (el.textContent || '').trim().length >= 2);
    return cards.filter((el) => !cards.some((o) => o !== el && el.contains(o)));
  }

  function openScanModal() {
    const seen = new Set(), found = [];
    let domList = []; try { domList = bridge().scrapeDomBatches?.() || []; } catch {}
    [...domList, ...scanCards(document.getElementById('all-batch-grid') || document.getElementById('home-view')).map(extractCard)].forEach((r) => {
      const b = normBatch(r); if (!b) return;
      const k = `${b.name.toLowerCase()}|${safeUrl(b.url)}`;
      if (!seen.has(k)) { seen.add(k); found.push(b); }
    });
    if (!found.length) return toast('No batch cards found on this view yet.', 'info');
    const body = found.map((b, i) => {
      const [c1, c2] = grad(b.id), img = safeUrl(b.image, true), saved = Boolean(findSaved(b));
      return `<label class="pwsp-bp-scan-row"><input type="checkbox" value="${i}" ${saved ? '' : 'checked'}>${img ? `<img src="${esc(img)}" alt="">` : `<div class="ph" style="background:linear-gradient(135deg,${c1},${c2})">${esc(initials(b.name))}</div>`}<span>${esc(b.name)}</span>${saved ? '<em style="font-size:.7em;opacity:.7">Saved</em>' : ''}</label>`;
    }).join('');
    showModal(`Import Batches (${found.length})`, body,
      `<button type="button" class="pwsp-bp-btn sm" data-all="1">All</button>`,
      `<button type="button" class="pwsp-bp-btn sm" data-x="1">Close</button><button type="button" class="pwsp-bp-btn sm pri" data-imp="1">Import</button>`,
      (bg, close) => {
        bg.querySelector('[data-all]').onclick = () => bg.querySelectorAll('input[type=checkbox]').forEach((c) => { c.checked = true; });
        bg.querySelector('[data-imp]').onclick = () => {
          let n = 0; bg.querySelectorAll('input[type=checkbox]:checked').forEach((c) => { if (upsertBatch(found[+c.value]) === 'added') n++; });
          toast(n ? `Imported ${n} batch${n > 1 ? 'es' : ''}` : 'Already saved', 'success'); close(); refreshGrid(); syncEnhanced();
        };
      });
  }

  function makeCard(b) {
    const p = getProg(b), img = safeUrl(b.image, true), [c1, c2] = grad(b.id);
    const card = document.createElement('article'); card.className = 'pwsp-bp-card';
    card.innerHTML = `<div class="pwsp-bp-thumb">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : `<div class="pwsp-bp-fb" style="background:linear-gradient(135deg,${c1},${c2})">${esc(initials(b.name))}</div>`}
      <button type="button" class="pwsp-bp-star${b.pinned ? ' on' : ''}" data-pin="1" aria-label="Pin">${ic('star', 13)}</button>${b.subject ? `<span class="pwsp-bp-pill">${esc(b.subject)}</span>` : ''}<span class="pwsp-bp-pct">${p.pct}%</span></div>
      <div class="pwsp-bp-body"><h4 class="pwsp-bp-title">${esc(b.name)}</h4><div class="pwsp-bp-meta"><span>Lec ${p.ld}/${p.lt} · DPP ${p.dd}/${p.dt}</span><span>${p.pct}%</span></div>
      <div class="pwsp-bp-track"><div class="pwsp-bp-fill" style="width:${p.pct}%"></div></div>
      <div class="pwsp-bp-acts"><button type="button" class="pwsp-bp-btn sm pri grow" data-open="1">${ic('play', 12)}Open</button>
      <button type="button" class="pwsp-bp-btn sm" data-trk="1" title="Tracker">${ic('chart', 12)}Track</button>
      <button type="button" class="pwsp-bp-btn ico del" data-del="1" title="Remove">${ic('trash', 12)}</button></div></div>`;
    const imgEl = card.querySelector('.pwsp-bp-thumb img');
    if (imgEl) imgEl.onerror = () => imgEl.replaceWith(Object.assign(document.createElement('div'), { className: 'pwsp-bp-fb', textContent: initials(b.name), style: `background:linear-gradient(135deg,${c1},${c2})` }));
    card.querySelector('[data-pin]').onclick = (e) => { e.stopPropagation(); toggleStar(b); refreshGrid(); };
    card.querySelector('[data-open]').onclick = () => openBatch(b);
    card.querySelector('[data-trk]').onclick = () => openTracker(b);
    card.querySelector('[data-del]').onclick = () => confirmIt('Remove Batch?', `Remove "${b.name}" from My Batches?`, () => { store()?.removeBatch?.(b.id); toast(`Removed ${b.name}`, 'info'); refreshGrid(); syncEnhanced(); });
    return card;
  }

  function refreshGrid() {
    const c = st.el; if (!c || !document.body.contains(c)) return;
    const out = c.querySelector('[data-out]'); if (!out) return renderMyBatches(c);
    const all = getBatches(), q = st.q.trim().toLowerCase();
    const counts = { all: all.length, pinned: all.filter((b) => b.pinned).length, active: all.filter(isActive).length };
    c.querySelectorAll('[data-f]').forEach((el) => { const k = el.dataset.f; el.classList.toggle('on', k === st.filter); el.textContent = `${k === 'all' ? 'All' : k === 'pinned' ? 'Pinned' : 'Active'} (${counts[k]})`; });
    const clr = c.querySelector('.pwsp-bp-clr'); if (clr) clr.style.display = st.q ? 'grid' : 'none';
    const list = all.filter((b) => (st.filter !== 'pinned' || b.pinned) && (st.filter !== 'active' || isActive(b)) && (!q || `${b.name} ${b.subject}`.toLowerCase().includes(q)));
    out.innerHTML = '';
    if (!all.length) {
      const emp = document.createElement('div'); emp.className = 'pwsp-bp-empty';
      emp.innerHTML = `${ic('bookmark', 28)}<strong>No saved batches yet</strong><p>Pin batches from All Batches, scan the page, or add your own custom batch.</p><div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><button type="button" class="pwsp-bp-btn sm pri" data-go="1">Browse All</button><button type="button" class="pwsp-bp-btn sm" data-sc="1">Scan Page</button><button type="button" class="pwsp-bp-btn sm" data-ad="1">+ Add Batch</button></div>`;
      emp.querySelector('[data-go]').onclick = () => { bridge().nav?.('home-view'); PWSP.Dock?.closePanel?.(); };
      emp.querySelector('[data-sc]').onclick = openScanModal; emp.querySelector('[data-ad]').onclick = () => openAddBatchModal();
      return out.appendChild(emp);
    }
    if (!list.length) {
      const emp = document.createElement('div'); emp.className = 'pwsp-bp-empty'; emp.innerHTML = '<strong>No matches</strong><button type="button" class="pwsp-bp-btn sm pri">Reset Filters</button>';
      emp.querySelector('button').onclick = () => { st.q = ''; st.filter = 'all'; const i = c.querySelector('input'); if (i) i.value = ''; refreshGrid(); };
      return out.appendChild(emp);
    }
    const grid = document.createElement('div'); grid.className = 'pwsp-bp-grid'; list.forEach((b) => grid.appendChild(makeCard(b))); out.appendChild(grid);
  }

  function renderMyBatches(container) {
    if (!container) return;
    injectStyles(); st.el = container;
    container.innerHTML = `<div class="pwsp-bp"><div class="pwsp-bp-bar">
      <div class="pwsp-bp-search">${ic('search', 14)}<input type="text" placeholder="Search batches..." value="${esc(st.q)}"><button type="button" class="pwsp-bp-clr" aria-label="Clear">×</button></div>
      <button type="button" class="pwsp-bp-btn sm" data-scan="1">${ic('sparkles', 13)}Scan</button>
      <button type="button" class="pwsp-bp-btn sm pri" data-add="1">${ic('plus', 13)}Add</button></div>
      <div class="pwsp-bp-chips">${['all', 'pinned', 'active'].map((f) => `<button type="button" class="pwsp-bp-chip" data-f="${f}"></button>`).join('')}</div><div data-out="1"></div></div>`;
    const inp = container.querySelector('input');
    inp.oninput = () => { st.q = inp.value; refreshGrid(); };
    container.querySelector('.pwsp-bp-clr').onclick = () => { st.q = ''; inp.value = ''; inp.focus(); refreshGrid(); };
    container.querySelector('[data-scan]').onclick = openScanModal;
    container.querySelector('[data-add]').onclick = () => openAddBatchModal();
    container.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { st.filter = b.dataset.f; refreshGrid(); }; });
    refreshGrid();
  }

  function syncCardEl(card, info) {
    const saved = findSaved(info), pinned = Boolean(saved && saved.pinned !== false);
    const btn = card.querySelector(':scope > [data-pwsp-pin-btn]');
    if (btn) { btn.classList.toggle('on', pinned); btn.title = pinned ? 'Unpin from My Batches' : 'Pin to My Batches'; }
    const p = getProg(saved || info);
    let bar = card.querySelector(':scope > [data-pwsp-card-progress]');
    if (p.tracked && p.tot > 0) {
      if (!bar) { bar = document.createElement('div'); bar.setAttribute('data-pwsp-card-progress', '1'); bar.innerHTML = '<span></span>'; card.appendChild(bar); }
      bar.firstChild.style.width = `${p.pct}%`;
    } else if (bar) bar.remove();
  }

  function syncEnhanced() { document.querySelectorAll('#all-batch-grid [data-pwsp-enhanced="1"]').forEach((c) => { const i = c._pwspInfo || extractCard(c); if (i) syncCardEl(c, i); }); }

  function enhanceCard(card) {
    const info = extractCard(card); if (!info) return;
    card._pwspInfo = info;
    if (card.dataset.pwspEnhanced === '1') return syncCardEl(card, info);
    card.dataset.pwspEnhanced = '1';
    try { if (getComputedStyle(card).position === 'static') card.classList.add('pwsp-bp-host'); } catch { card.classList.add('pwsp-bp-host'); }
    const btn = document.createElement('button'); btn.type = 'button'; btn.setAttribute('data-pwsp-pin-btn', '1'); btn.innerHTML = ic('star', 14);
    btn.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation?.();
      const res = upsertBatch(card._pwspInfo || info, true);
      toast(res === 'removed' ? `Unpinned ${info.name}` : `Pinned ${info.name}`, res === 'removed' ? 'info' : 'success');
      syncCardEl(card, card._pwspInfo || info); refreshGrid();
    });
    card.appendChild(btn); syncCardEl(card, info);
  }

  function enhanceAllBatchesDom() {
    const grid = document.getElementById('all-batch-grid');
    if (!grid) return; // Strictly non-invasive: never observe document.body
    injectStyles(); scanCards(grid).forEach(enhanceCard);
    if (st.obs && st.root === grid) return;
    st.obs?.disconnect();
    const run = () => { const g = document.getElementById('all-batch-grid'); if (g) scanCards(g).forEach(enhanceCard); };
    st.deb = st.deb || (utils()?.debounce ? utils().debounce(run, 180) : () => setTimeout(run, 180));
    st.obs = new MutationObserver((ms) => { if (ms.some((m) => Array.from(m.addedNodes).some((n) => n.nodeType === 1 && !n.hasAttribute?.('data-pwsp-pin-btn') && !n.hasAttribute?.('data-pwsp-card-progress')))) st.deb(); });
    st.obs.observe(grid, { childList: true, subtree: true }); st.root = grid;
  }

  function sig() {
    const s = getState(), tb = s.tracker?.batches || {};
    return (s.myBatches || []).map((b) => `${b.id}:${b.pinned ? 1 : 0}:${b.name}`).join('|') + '#' +
      Object.keys(tb).sort().map((k) => { const x = tb[k] || {}; return `${k}:${(x.lectures || []).filter((i) => i.done).length}/${(x.lectures || []).length},${(x.dpps || []).filter((i) => i.done).length}/${(x.dpps || []).length}`; }).join('|');
  }

  function init() {
    injectStyles();
    if (!st.init) {
      st.init = true; st.sig = sig();
      store()?.subscribe?.(() => { const n = sig(); if (n === st.sig) return; st.sig = n; syncEnhanced(); if (st.el && st.el.getAttribute('data-pwsp-tab') === 'my-batches' && getState().activeTab === 'my-batches' && document.body.contains(st.el)) refreshGrid(); });
      window.addEventListener('hashchange', () => setTimeout(enhanceAllBatchesDom, 150));
    }
    enhanceAllBatchesDom();
  }

  PWSP.BatchesPanel = { init, renderMyBatches, enhanceAllBatchesDom, openAddBatchModal };
})();

/* === src/04-tracker-history.js === */
(function () {
  'use strict';
  const PWSP = (window.PWSP = window.PWSP || {});
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const FULL = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
  const TABS = ['progress', 'history', 'schedule'];
  const ui = {
    subTab: 'progress', viewMode: 'explorer', level: 'subjects',
    batchId: null, subjId: '', subjName: '', chId: '', chName: '',
    chQuery: '', lecFilter: 'all', loading: false, autoLoadedFor: '',
    filter: 'all', kind: 'lecture', subject: '', newBatch: false,
    hQuery: '', hFilter: 'all', logForm: false,
    day: null, weekView: false, slotForm: false,
    container: null, init: false, sup: 0
  };

  const S = () => PWSP.Store;
  const B = () => PWSP.Bridge || {};
  const U = () => PWSP.Utils || {
    uid: (p) => (p || 'id') + '_' + Math.random().toString(36).slice(2, 8),
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    escapeHtml: (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    formatRelativeTime: (ts) => {
      const s = Math.max(0, Math.floor((Date.now() - +ts) / 1000));
      return !ts ? '' : s < 60 ? 'now' : s < 3600 ? (s / 60 | 0) + 'm ago' : s < 86400 ? (s / 3600 | 0) + 'h ago' : (s / 86400 | 0) + 'd ago';
    },
    debounce: (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; },
    todayKey: () => ['Sun', ...DAYS.slice(0, 6)][new Date().getDay()] || 'Mon',
    isValidUrl: (u) => { try { return /^https?:$/.test(new URL(u).protocol); } catch { return false; } }
  };
  const UI = () => PWSP.UI || { toast: () => {}, confirmModal: (t, m, ok) => window.confirm(t + '\n' + m) && ok && ok() };
  const esc = (s) => U().escapeHtml(s);
  const ic = (n, sz = 13) => { try { return PWSP.Icons?.get?.(n, sz) || ''; } catch { return ''; } };
  const safeUrl = (u) => { const s = String(u || '').trim(); return s && U().isValidUrl(s) ? new URL(s).href : ''; };
  const today = () => DAYS.find((d) => d.toLowerCase() === String(U().todayKey() || '').slice(0, 3).toLowerCase()) || 'Mon';
  const normDay = (d) => DAYS.find((x) => x.toLowerCase() === String(d || '').slice(0, 3).toLowerCase()) || ui.day || today();
  const normTime = (t) => { const m = String(t || '').match(/^(\d{1,2}):(\d{2})/); return m ? String(Math.min(23, +m[1])).padStart(2, '0') + ':' + String(Math.min(59, +m[2])).padStart(2, '0') : '09:00'; };
  const toMin = (t) => { const m = String(t || '09:00').match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : 540; };
  const fmt12 = (t) => { const m = String(t || '').match(/^(\d{1,2}):(\d{2})/); return m ? ((+m[1] % 12) || 12) + ':' + m[2] + (+m[1] >= 12 ? ' PM' : ' AM') : t || '--:--'; };
  const run = (fn) => { ui.sup++; try { fn(); } finally { ui.sup = Math.max(0, ui.sup - 1); } };
  const bar = (label, txt, pct, cls = '') => `<div><div class="bm"><span>${label}</span><span>${txt}</span></div><div class="br ${cls}"><span style="width:${pct}%"></span></div></div>`;
  const pill = (label, active, attr, count) => `<button type="button" class="pl${active ? ' on' : ''}" ${attr}>${label}${count != null ? `<i>${count}</i>` : ''}</button>`;

  function parseDurSec(d) {
    if (!d) return 0;
    const s = String(d).trim();
    if (s.includes(':')) {
      const p = s.split(':').map(Number);
      if (p.length === 3 && p.every((n) => !isNaN(n))) return p[0] * 3600 + p[1] * 60 + p[2];
      if (p.length === 2 && p.every((n) => !isNaN(n))) return p[0] * 60 + p[1];
    }
    let t = 0;
    const h = s.match(/(\d+)\s*h/i), m = s.match(/(\d+)\s*m/i), sec = s.match(/(\d+)\s*s/i);
    if (h) t += +h[1] * 3600; if (m) t += +m[1] * 60; if (sec) t += +sec[1];
    return t;
  }
  function fmtDur(sec) {
    const s = Math.max(0, Math.round(sec || 0)); if (!s) return '0m';
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    return h > 0 ? `${h}h ${m < 10 ? '0' : ''}${m}m` : `${Math.max(1, m)}m`;
  }
  function splitSirName(full) {
    const raw = String(full || 'Subject').trim();
    const m = raw.match(/^(.*?)\s+by\s+(.+)$/i);
    if (m) return { subj: m[1].trim(), sir: m[2].trim() };
    return { subj: raw, sir: '' };
  }

  function stateOf() {
    const r = S()?.getState?.() || {};
    return {
      myBatches: Array.isArray(r.myBatches) ? r.myBatches : [],
      tb: r.tracker?.batches && typeof r.tracker.batches === 'object' ? r.tracker.batches : {},
      cache: r.tracker?.cache && typeof r.tracker.cache === 'object' ? r.tracker.cache : {},
      history: Array.isArray(r.history) ? r.history : [],
      schedule: r.schedule && typeof r.schedule === 'object' ? r.schedule : {}
    };
  }
  function cacheOf(st, bid) {
    const c = st.cache[String(bid)] || {};
    return {
      subjects: Array.isArray(c.subjects) ? c.subjects : [],
      chapters: c.chapters && typeof c.chapters === 'object' ? c.chapters : {},
      contents: c.contents && typeof c.contents === 'object' ? c.contents : {},
      updatedAt: c.updatedAt || 0
    };
  }
  function saveCache(bid, fn) {
    const k = String(bid || ''); if (!k) return;
    run(() => S()?.update?.((d) => {
      if (!d.tracker) d.tracker = { batches: {} };
      if (!d.tracker.cache || typeof d.tracker.cache !== 'object') d.tracker.cache = {};
      if (!d.tracker.cache[k]) d.tracker.cache[k] = { subjects: [], chapters: {}, contents: {}, updatedAt: 0 };
      fn(d.tracker.cache[k]);
      d.tracker.cache[k].updatedAt = Date.now();
    }));
  }
  function effectiveBatchId(st) {
    const cur = ui.batchId;
    if (cur && !/^batch_/.test(cur)) return String(cur);
    const live = B().getActiveBatchId?.();
    if (live) return String(live);
    const real = st.myBatches.find((b) => b?.id && !/^batch_/.test(b.id));
    return real ? String(real.id) : String(cur || '');
  }

  function batchesOf(st) {
    const m = new Map();
    st.myBatches.forEach((b) => b?.id && m.set(String(b.id), { id: String(b.id), name: b.name || b.title || 'Batch', subject: b.subject || b.subtitle || '', url: b.url || '' }));
    Object.entries(st.tb).forEach(([id, b]) => b && !m.has(id) && m.set(id, { id, name: b.name || 'Tracked Batch', subject: b.subject || '', url: b.url || '' }));
    return [...m.values()];
  }
  function itemsOf(st, id) {
    const b = st.tb[id] || {};
    const norm = (a, k) => (Array.isArray(a) ? a : []).filter(Boolean).map((it, i) => ({
      id: String(it.id || k + '_' + i), kind: k, title: it.title || (k === 'dpp' ? 'DPP ' : 'Lecture ') + (i + 1),
      subject: it.subject || '', done: !!(it.done ?? it.completed), doneAt: it.doneAt || it.completedAt || null
    }));
    const lec = norm(b.lectures, 'lecture'), dpp = norm(b.dpps, 'dpp');
    const lD = lec.filter((x) => x.done).length, dD = dpp.filter((x) => x.done).length;
    const tot = lec.length + dpp.length, dn = lD + dD;
    const pct = (a, c) => (c ? Math.round((a / c) * 100) : 0);
    return { all: lec.concat(dpp), lD, lT: lec.length, dD, dT: dpp.length, dn, tot, pct: pct(dn, tot), lP: pct(lD, lec.length), dP: pct(dD, dpp.length) };
  }
  function doneMap(st, bid) {
    const map = {};
    itemsOf(st, bid).all.forEach((x) => { map[x.id] = !!x.done; });
    return map;
  }
  function itemStatus(it, dm) {
    const wp = (it.kind === 'lecture' || it.kind === 'dpp_video') ? B().getWatchedProgress?.(it.id, it.schId) : null;
    const manualDone = !!dm[it.id];
    const done = manualDone || !!wp?.done;
    return { wp, done, pct: done ? 100 : (wp?.pct || 0) };
  }
  function chapterStats(st, bid, chId, fallbackCount) {
    const cc = cacheOf(st, bid).contents[chId];
    const dm = doneMap(st, bid);
    if (!cc || !Array.isArray(cc.lectures)) {
      return { loaded: false, done: 0, total: fallbackCount || 0, pct: 0, covSec: 0, totSec: 0, dppDone: 0, dppTotal: 0 };
    }
    let done = 0, covSec = 0, totSec = 0;
    cc.lectures.forEach((l) => {
      const s = itemStatus(l, dm);
      const dur = s.wp?.duration || parseDurSec(l.duration) || 3600;
      totSec += dur;
      if (s.done) { done++; covSec += dur; }
      else if (s.wp?.time) covSec += Math.min(s.wp.time, dur);
    });
    const dppArr = Array.isArray(cc.dppPdfs) ? cc.dppPdfs : [];
    const dppDone = dppArr.filter((d) => dm[d.id]).length;
    const total = cc.lectures.length;
    return { loaded: true, done, total, pct: total ? Math.round((done / total) * 100) : 0, covSec, totSec, dppDone, dppTotal: dppArr.length };
  }
  function subjectStats(st, bid, subjId) {
    const c = cacheOf(st, bid);
    const chs = Array.isArray(c.chapters[subjId]) ? c.chapters[subjId] : [];
    if (!chs.length) return { loaded: false, chCount: 0, chDone: 0, lecDone: 0, lecTotal: 0, pct: 0 };
    let chDone = 0, lecDone = 0, lecTotal = 0, cachedCh = 0;
    chs.forEach((ch) => {
      const cs = chapterStats(st, bid, ch.id, ch.count);
      if (cs.loaded) { cachedCh++; lecDone += cs.done; lecTotal += cs.total; if (cs.total > 0 && cs.done >= cs.total) chDone++; }
      else if (ch.count > 0) lecTotal += ch.count;
    });
    return { loaded: cachedCh > 0, chCount: chs.length, chDone, lecDone, lecTotal, pct: lecTotal ? Math.round((lecDone / lecTotal) * 100) : 0 };
  }

  function slotsOf(st, d) {
    return (Array.isArray(st.schedule[d]) ? st.schedule[d] : []).filter(Boolean).map((it, i) => {
      const ty = String(it.type || '').toLowerCase();
      return { id: String(it.id || `sch_${d}_${i}`), day: d, time: normTime(it.time), title: it.title || 'Slot', subject: it.subject || '', type: /^(dpp|revision|test|lecture)$/.test(ty) ? ty : 'lecture', batchId: it.batchId || '', batchName: it.batchName || '', done: !!it.done };
    }).sort((a, b) => toMin(a.time) - toMin(b.time));
  }
  function kpis(st) {
    let lD = 0, lT = 0, dD = 0, dT = 0, wD = 0, wT = 0;
    batchesOf(st).forEach((b) => { const x = itemsOf(st, b.id); lD += x.lD; lT += x.lT; dD += x.dD; dT += x.dT; });
    DAYS.forEach((d) => { const s = slotsOf(st, d); wT += s.length; wD += s.filter((x) => x.done).length; });
    const ts = slotsOf(st, today()), tot = lT + dT;
    return { pct: tot ? Math.round(((lD + dD) / tot) * 100) : 0, lD, lT, dD, dT, tD: ts.filter((x) => x.done).length, tT: ts.length, wD, wT, wPct: wT ? Math.round((wD / wT) * 100) : 0 };
  }
  function normHist(e, i) {
    if (!e || typeof e !== 'object') return null;
    const m = e.meta && typeof e.meta === 'object' ? e.meta : {};
    const rawTs = e.ts || e.timestamp || e.createdAt || Date.now();
    const ts = typeof rawTs === 'number' ? rawTs : new Date(rawTs).getTime() || Date.now();
    const rt = String(e.type || e.kind || m.type || 'lecture').toLowerCase();
    const type = rt.includes('dpp') ? 'dpp' : rt.includes('batch') ? 'batch' : /note|rev/.test(rt) ? 'note' : 'lecture';
    const rp = e.progress != null ? e.progress : m.progress;
    return {
      id: e.id ? String(e.id) : `hist_${i}_${ts}`, title: e.title || 'Activity', type, ts,
      batchName: e.batchName || m.batchName || e.subtitle || '', subject: e.subject || m.subject || '',
      url: e.url || '', progress: typeof rp === 'number' && !isNaN(rp) ? U().clamp(Math.round(rp), 0, 100) : null,
      done: !!(e.completed || e.done || m.completed || m.done)
    };
  }
  function parseBulk(raw, kind) {
    const def = kind === 'dpp' ? 'DPP' : 'Lecture', out = [];
    String(raw || '').trim().split(/\r?\n/).forEach((ln) => {
      const c = ln.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').replace(/^\[[ xX]\]\s+/, '').trim();
      if (!c) return;
      const m = c.match(/^(.*?)([A-Za-z]*)(\d+)\s*(?:-|–|—|\bto\b)\s*([A-Za-z]*)(\d+)\s*(.*)$/i);
      if (m && (!m[4] || m[4].toLowerCase() === m[2].toLowerCase()) && +m[5] >= +m[3]) {
        const a = +m[3], b = +m[5], n = b - a + 1;
        if (!(a >= 1900 && b <= 2100 && m[6].trim()) && n >= 2 && n <= 500) {
          const pad = m[3].length > 1 && m[3].startsWith('0') ? m[3].length : 0;
          const head = (m[1] || (m[2] ? '' : def + ' ')) + m[2];
          for (let k = a; k <= b; k++) out.push((head + (pad ? String(k).padStart(pad, '0') : k) + m[6]).replace(/\s+/g, ' ').trim());
          return;
        }
      }
      out.push(c);
    });
    return { titles: out.slice(0, 100), cap: out.length > 100 };
  }

  function injectStyles() {
    if (document.getElementById('pwsp-tracker-styles')) return;
    const s = document.createElement('style');
    s.id = 'pwsp-tracker-styles';
    s.textContent = `.pwsp-tr{display:flex;flex-direction:column;gap:10px;color:var(--pwsp-text,#f8fafc);font-size:calc(13px*var(--pwsp-font-scale,1));line-height:1.38}.pwsp-tr *{box-sizing:border-box}
.pwsp-tr .cd{background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.09);border-radius:16px;padding:12px}
body.pwsp-no-glass .pwsp-tr .cd,body.pwsp-no-glass .pwsp-tr .sg,body.pwsp-no-glass .pwsp-tr .kp,body.pwsp-no-glass .pwsp-tr .rw,body.pwsp-no-glass .pwsp-tr .in,body.pwsp-no-glass .pwsp-tr .scard{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;background:var(--pwsp-bg-surface-solid,#111827)}
.pwsp-tr .sg{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;padding:3px;border-radius:9999px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08)}
.pwsp-tr .sg button{display:flex;align-items:center;justify-content:center;gap:5px;border:0;border-radius:9999px;padding:7px;background:0 0;color:var(--pwsp-text-muted,#94a3b8);font:600 .86em/1 inherit;cursor:pointer;transition:.16s}
.pwsp-tr .sg button.on{background:rgba(255,255,255,.18);color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.28)}
.pwsp-tr .ks{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.pwsp-tr .kp{padding:8px 10px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.07);display:flex;flex-direction:column}
.pwsp-tr .kp small{font-size:.66em;text-transform:uppercase;letter-spacing:.04em;color:var(--pwsp-text-muted,#94a3b8);font-weight:600}.pwsp-tr .kp b{font-size:1.02em}
.pwsp-tr .st,.pwsp-tr .fr{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.pwsp-tr .sc{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}.pwsp-tr .sc::-webkit-scrollbar{display:none}
.pwsp-tr .pl,.pwsp-tr .bt{display:inline-flex;align-items:center;gap:5px;padding:5px 11px;border-radius:9999px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);color:inherit;font:600 .8em/1.1 inherit;cursor:pointer;white-space:nowrap;flex-shrink:0;text-decoration:none}
.pwsp-tr .pl:hover,.pwsp-tr .bt:hover{background:rgba(255,255,255,.14)}.pwsp-tr .pl.on,.pwsp-tr .bt.p{border-color:transparent;background:linear-gradient(135deg,var(--pwsp-accent,#38bdf8),var(--pwsp-accent2,#a855f7));color:#fff}
.pwsp-tr .bt.d{color:#fca5a5;border-color:rgba(248,113,113,.3);background:rgba(248,113,113,.08)}.pwsp-tr .pl i{font-style:normal;font-size:.82em;opacity:.8;padding:1px 5px;border-radius:999px;background:rgba(0,0,0,.22)}
.pwsp-tr .in{flex:1 1 110px;min-width:0;padding:7px 11px;border-radius:11px;border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.18);color:inherit;font:inherit;font-size:.85em;outline:0}.pwsp-tr .in:focus{border-color:var(--pwsp-accent,#38bdf8)}.pwsp-tr .in option{background:#0f172a;color:#f8fafc}
.pwsp-tr textarea.in{resize:none;min-height:33px;max-height:110px}
.pwsp-tr .bm{display:flex;justify-content:space-between;font-size:.75em;color:var(--pwsp-text-muted,#94a3b8);font-weight:600;margin-bottom:3px}
.pwsp-tr .br{height:5px;border-radius:999px;background:rgba(255,255,255,.1);overflow:hidden}.pwsp-tr .br>span{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,var(--pwsp-accent,#38bdf8),var(--pwsp-accent2,#a855f7));transition:width .3s}
.pwsp-tr .br.l>span{background:linear-gradient(90deg,#38bdf8,#60a5fa)}.pwsp-tr .br.d>span{background:linear-gradient(90deg,#a855f7,#ec4899)}
.pwsp-tr .sgrid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
.pwsp-tr .scard{display:flex;flex-direction:column;gap:7px;padding:12px;border-radius:16px;background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.09);color:inherit;text-align:left;cursor:pointer;transition:transform .16s ease,background .16s ease,border-color .16s ease}
.pwsp-tr .scard:hover{background:rgba(255,255,255,.11);border-color:rgba(255,255,255,.22);transform:translateY(-1px)}
.pwsp-tr .sc-top{display:flex;justify-content:space-between;align-items:flex-start;gap:6px}.pwsp-tr .sc-subj{font-size:.72em;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--pwsp-accent,#38bdf8)}
.pwsp-tr .sc-sir{font-size:.92em;font-weight:700;line-height:1.25;color:#fff;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pwsp-tr .crumb{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:.78em;color:var(--pwsp-text-muted,#94a3b8)}
.pwsp-tr .crumb button{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);color:#fff;border-radius:999px;padding:3px 9px;font:600 .95em/1 inherit;cursor:pointer}.pwsp-tr .crumb button:hover{background:rgba(255,255,255,.16)}
.pwsp-tr .ls{display:flex;flex-direction:column;gap:6px}.pwsp-tr .rw{position:relative;display:flex;align-items:flex-start;gap:9px;padding:10px 11px;border-radius:14px;background:rgba(255,255,255,.048);border:1px solid rgba(255,255,255,.085);overflow:hidden}.pwsp-tr .rw.dn{opacity:.66}
.pwsp-tr .rw-bar{position:absolute;left:0;bottom:0;height:2.5px;background:linear-gradient(90deg,var(--pwsp-accent,#38bdf8),#22c55e);pointer-events:none}
.pwsp-tr .rw.btn{width:100%;text-align:left;color:inherit;cursor:pointer;align-items:center}.pwsp-tr .rw.btn:hover{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.2)}
.pwsp-tr .ck{width:20px;height:20px;min-width:20px;margin-top:1px;border-radius:999px;border:1.8px solid rgba(255,255,255,.35);background:0 0;color:#fff;display:grid;place-items:center;padding:0;cursor:pointer}.pwsp-tr .ck.on{border-color:transparent;background:linear-gradient(135deg,var(--pwsp-accent,#38bdf8),#22c55e)}
.pwsp-tr .bd{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}.pwsp-tr .tt{font-weight:600;font-size:.87em;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}.pwsp-tr .rw.dn .tt{color:var(--pwsp-text-muted,#cbd5e1)}
.pwsp-tr .mt{display:flex;flex-wrap:wrap;gap:5px;align-items:center;font-size:.73em;color:var(--pwsp-text-muted,#94a3b8)}
.pwsp-tr .tg{padding:1px 6px;border-radius:999px;font-size:.72em;font-weight:700;background:rgba(255,255,255,.1);color:inherit;border:0}
.pwsp-tr .tg.lecture{background:rgba(56,189,248,.18);color:#7dd3fc}.pwsp-tr .tg.dpp,.pwsp-tr .tg.dpp_pdf{background:rgba(168,85,247,.2);color:#d8b4fe}.pwsp-tr .tg.dpp_video{background:rgba(236,72,153,.18);color:#f9a8d4}.pwsp-tr .tg.revision{background:rgba(52,211,153,.18);color:#6ee7b7}.pwsp-tr .tg.test{background:rgba(251,146,60,.2);color:#fdba74}.pwsp-tr .tg.batch{background:rgba(96,165,250,.18);color:#93c5fd;cursor:pointer}.pwsp-tr .tg.note{background:rgba(250,204,21,.16);color:#fde047}
.pwsp-tr .x{width:25px;height:25px;border-radius:999px;border:0;background:0 0;color:var(--pwsp-text-muted,#94a3b8);display:grid;place-items:center;cursor:pointer;padding:0}.pwsp-tr .x:hover{background:rgba(248,113,113,.18);color:#f87171}
.pwsp-tr .gl{font-size:.7em;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--pwsp-text-muted,#94a3b8)}.pwsp-tr .tl{display:flex;flex-direction:column;gap:5px;padding-left:11px;border-left:2px solid rgba(255,255,255,.12);margin-left:3px}
.pwsp-tr .ds{display:grid;grid-template-columns:repeat(7,1fr);gap:5px}.pwsp-tr .dy{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 2px;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.045);color:inherit;font:700 .77em/1 inherit;cursor:pointer}.pwsp-tr .dy.on{border-color:transparent;background:linear-gradient(135deg,var(--pwsp-accent,#38bdf8),var(--pwsp-accent2,#a855f7));color:#fff}
.pwsp-tr .dt{width:5px;height:5px;border-radius:999px;background:#34d399;box-shadow:0 0 8px #34d399;display:inline-block}
.pwsp-tr .wg{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px}.pwsp-tr .wc{padding:8px;border-radius:12px;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.1);display:flex;flex-direction:column;gap:4px}.pwsp-tr .wc.td{border-color:rgba(52,211,153,.55)}.pwsp-tr .wh{display:flex;justify-content:space-between;font:700 .8em/1 inherit;cursor:pointer;padding-bottom:3px;border-bottom:1px solid rgba(255,255,255,.08)}
.pwsp-tr .em{text-align:center;padding:20px 12px;color:var(--pwsp-text-muted,#94a3b8);font-size:.86em;display:flex;flex-direction:column;align-items:center;gap:8px}.pwsp-tr .ht{font-size:.72em;color:var(--pwsp-text-muted,#94a3b8)}
@media(min-width:641px) and (max-width:1024px){.pwsp-tr .sgrid{grid-template-columns:repeat(2,1fr);gap:10px}.pwsp-tr .rw{padding:11px 13px}.pwsp-tr .ck{width:22px;height:22px;min-width:22px}.pwsp-tr .dy{min-height:46px;justify-content:center}}
@media(min-width:900px){.pwsp-tr .sgrid{grid-template-columns:repeat(3,1fr)}}
@media(max-width:640px){.pwsp-tr .ks{grid-template-columns:repeat(2,1fr)}.pwsp-tr .sgrid{grid-template-columns:1fr}.pwsp-tr .st{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding-bottom:2px}.pwsp-tr .st::-webkit-scrollbar{display:none}.pwsp-tr .in{font-size:16px;padding:8px 11px}.pwsp-tr .ck{width:24px;height:24px;min-width:24px}.pwsp-tr .dy{min-height:44px;justify-content:center}.pwsp-tr .rw{padding:11px 11px}.pwsp-tr .bt,.pwsp-tr .pl{padding:7px 12px}}`;
    (document.head || document.documentElement).appendChild(s);
  }

  async function fetchSubjects(c, force) {
    const st = stateOf(), bid = effectiveBatchId(st);
    if (!bid || !B().fetchBatchSubjects) return;
    if (!force && cacheOf(st, bid).subjects.length) return;
    ui.loading = true; paint(c);
    try {
      const subs = await B().fetchBatchSubjects(bid);
      if (Array.isArray(subs) && subs.length) saveCache(bid, (bc) => { bc.subjects = subs; });
      else if (force) UI().toast('No subjects found — enroll/open a batch first', 'info');
    } catch { UI().toast('Could not load subjects', 'error'); }
    ui.loading = false; paint(c);
  }
  async function openSubject(c, subjId, subjName, force) {
    const st = stateOf(), bid = effectiveBatchId(st);
    ui.level = 'chapters'; ui.subjId = subjId; ui.subjName = subjName; ui.chId = ''; ui.chName = ''; ui.chQuery = '';
    if (!bid || !B().fetchSubjectChapters) return paint(c);
    if (!force && Array.isArray(cacheOf(st, bid).chapters[subjId]) && cacheOf(st, bid).chapters[subjId].length) return paint(c);
    ui.loading = true; paint(c);
    try {
      const chs = await B().fetchSubjectChapters(bid, subjId, 'UNITS');
      saveCache(bid, (bc) => { bc.chapters[subjId] = Array.isArray(chs) ? chs : []; });
    } catch { UI().toast('Could not load chapters', 'error'); }
    ui.loading = false; paint(c);
  }
  async function openChapter(c, chId, chName, force) {
    const st = stateOf(), bid = effectiveBatchId(st);
    ui.level = 'lectures'; ui.chId = chId; ui.chName = chName; ui.lecFilter = 'all';
    if (!bid || !B().fetchChapterContents) return paint(c);
    if (!force && cacheOf(st, bid).contents[chId]?.lectures?.length) return paint(c);
    ui.loading = true; paint(c);
    try {
      const data = await B().fetchChapterContents(bid, ui.subjId, chId);
      saveCache(bid, (bc) => { bc.contents[chId] = data; });
    } catch { UI().toast('Could not load chapter lectures', 'error'); }
    ui.loading = false; paint(c);
  }

  function renderExplorer(st, act) {
    const bid = effectiveBatchId(st), bc = cacheOf(st, bid);
    const modeBar = `<div class="fr" style="justify-content:space-between">
  <span class="fr">${pill('Subjects & Chapters', ui.viewMode === 'explorer', 'data-vm="explorer"')}${pill('Checklist', ui.viewMode === 'manual', 'data-vm="manual"')}</span>
  <button type="button" class="bt" data-a="exp-ref">${ic('shuffle', 11)} Refresh</button>
</div>`;

    if (ui.loading && (ui.level === 'subjects' ? !bc.subjects.length : ui.level === 'chapters' ? !(bc.chapters[ui.subjId]?.length) : !bc.contents[ui.chId])) {
      return `${modeBar}<div class="cd em">Loading ${ui.level === 'subjects' ? 'subjects & teachers' : ui.level === 'chapters' ? 'chapters' : 'lectures & DPPs'}...</div>`;
    }

    // Level 1: Subjects / Sir Names
    if (ui.level === 'subjects') {
      if (!bc.subjects.length) {
        return `${modeBar}<div class="cd em">No subjects loaded yet for this batch.<div class="ht">Open your batch on StudyParcham or tap Refresh.</div><button type="button" class="bt p" data-a="exp-ref">${ic('book', 12)} Load Subjects</button></div>`;
      }
      const cards = bc.subjects.map((sb) => {
        const { subj, sir } = splitSirName(sb.name);
        const ss = subjectStats(st, bid, sb.id);
        const meta = ss.loaded ? `${ss.chDone}/${ss.chCount} ch • ${ss.lecDone}/${ss.lecTotal} done` : ss.chCount ? `${ss.chCount} chapters` : 'Tap to open chapters';
        return `<button type="button" class="scard" data-os="${esc(sb.id)}" data-on="${esc(sb.name)}">
  <div class="sc-top"><span class="sc-subj">${esc(subj)}</span><b style="font-size:.86em;color:var(--pwsp-accent,#38bdf8)">${ss.pct}%</b></div>
  <div class="sc-sir">${esc(sir || sb.name)}</div>
  <div class="br l"><span style="width:${ss.pct}%"></span></div>
  <div class="ht">${esc(meta)}</div>
</button>`;
      }).join('');
      return `${modeBar}<div class="ht">Tap any teacher / subject to view its chapters and completion.</div><div class="sgrid">${cards}</div>`;
    }

    // Level 2: Chapters list
    if (ui.level === 'chapters') {
      const chs = Array.isArray(bc.chapters[ui.subjId]) ? bc.chapters[ui.subjId] : [];
      const q = ui.chQuery.trim().toLowerCase();
      const filtered = chs.filter((ch) => !q || String(ch.name || '').toLowerCase().includes(q));
      const ss = subjectStats(st, bid, ui.subjId);
      const { subj, sir } = splitSirName(ui.subjName);
      const rows = filtered.length ? filtered.map((ch, idx) => {
        const cs = chapterStats(st, bid, ch.id, ch.count);
        const sub = cs.loaded ? `${cs.done}/${cs.total} lectures${cs.dppTotal ? ` • ${cs.dppDone}/${cs.dppTotal} DPP` : ''}` : (ch.count ? `${ch.count} videos • tap to sync` : 'Tap to view lectures & DPPs');
        return `<button type="button" class="rw btn" data-oc="${esc(ch.id)}" data-cn="${esc(ch.name)}">
  <span class="tg">#${idx + 1}</span>
  <div class="bd"><div class="tt">${esc(ch.name)}</div><div class="mt"><span>${esc(sub)}</span></div><div class="br l" style="margin-top:3px"><span style="width:${cs.pct}%"></span></div></div>
  <b style="font-size:.82em;color:var(--pwsp-accent,#38bdf8);flex-shrink:0">${cs.pct}%</b>
  <span class="ht">→</span>
</button>`;
      }).join('') : `<div class="cd em">${chs.length ? 'No matching chapters.' : 'No chapters found for this subject.'}</div>`;
      return `${modeBar}
<div class="crumb"><button type="button" data-a="go-subjs">← Subjects</button><span>/</span><b style="color:#fff">${esc(sir || subj)}</b></div>
<div class="cd" style="display:flex;flex-direction:column;gap:6px">
  <div class="fr" style="justify-content:space-between"><b>${esc(ui.subjName)}</b><b style="color:var(--pwsp-accent,#38bdf8)">${ss.pct}%</b></div>
  ${bar('Subject Progress', `${ss.chDone}/${ss.chCount} chapters • ${ss.lecDone}/${ss.lecTotal} lectures`, ss.pct, 'l')}
</div>
<input class="in" type="search" data-chs="1" value="${esc(ui.chQuery)}" placeholder="Search chapters...">
<div class="ls">${rows}</div>`;
    }

    // Level 3: Lectures, DPP Videos, DPP PDFs & Notes
    const cc = bc.contents[ui.chId] || { lectures: [], notes: [], dppPdfs: [], dppVideos: [] };
    const dm = doneMap(st, bid);
    const cs = chapterStats(st, bid, ui.chId, 0);
    const allItems = [
      ...(cc.lectures || []).map((x) => ({ ...x, kind: 'lecture' })),
      ...(cc.dppVideos || []).map((x) => ({ ...x, kind: 'dpp_video' })),
      ...(cc.dppPdfs || []).map((x) => ({ ...x, kind: 'dpp_pdf' })),
      ...(cc.notes || []).map((x) => ({ ...x, kind: 'note' }))
    ];
    const counts = {
      all: allItems.length,
      lecture: (cc.lectures || []).length,
      dpp_video: (cc.dppVideos || []).length,
      dpp_pdf: (cc.dppPdfs || []).length,
      note: (cc.notes || []).length
    };
    const shown = allItems.filter((it) => ui.lecFilter === 'all' || it.kind === ui.lecFilter);
    const rows = shown.length ? shown.map((it) => {
      const s = itemStatus(it, dm);
      const badge = it.kind === 'dpp_pdf' ? 'DPP' : it.kind === 'dpp_video' ? 'SOL' : it.kind === 'note' ? 'PDF' : 'LEC';
      const link = it.url ? safeUrl(it.url) : safeUrl(it.pdfUrl);
      const statusTxt = s.done ? '<span class="tg revision">Done</span>' : (s.wp && s.wp.pct > 0 ? `<span class="tg lecture">${s.wp.pct}%</span>` : '');
      const progBar = (s.wp && s.wp.pct > 0 && s.wp.pct < 100) ? `<div class="rw-bar" style="width:${s.wp.pct}%"></div>` : '';
      return `<div class="rw${s.done ? ' dn' : ''}">
  <button type="button" class="ck${s.done ? ' on' : ''}" data-lck="${esc(it.id)}" data-lk="${it.kind === 'dpp_pdf' ? 'dpp' : 'lecture'}" data-lt="${esc(it.title)}" data-lu="${esc(it.url || it.pdfUrl || '')}">${s.done ? ic('check', 10) : ''}</button>
  <div class="bd">
    <div class="tt" title="${esc(it.title)}">${esc(it.title)}</div>
    <div class="mt"><span class="tg ${it.kind}">${badge}</span>${it.duration ? `<span>${esc(it.duration)}</span>` : ''}${statusTxt}</div>
  </div>
  ${link ? `<a class="bt" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${it.url ? 'Play' : 'PDF'}</a>` : ''}
  ${progBar}
</div>`;
    }).join('') : `<div class="cd em">No items in this filter.</div>`;
    const leftSec = Math.max(0, cs.totSec - cs.covSec);
    return `${modeBar}
<div class="crumb"><button type="button" data-a="go-subjs">Subjects</button><span>/</span><button type="button" data-a="go-chs">${esc(splitSirName(ui.subjName).sir || ui.subjName)}</button><span>/</span><b style="color:#fff">${esc(ui.chName)}</b></div>
<div class="cd" style="display:flex;flex-direction:column;gap:7px">
  <div class="fr" style="justify-content:space-between"><b style="flex:1;min-width:0">${esc(ui.chName)}</b><button type="button" class="bt p" data-a="imp-ch">${ic('plus', 11)} Import</button></div>
  ${bar('Chapter Progress', `${cs.done}/${cs.total} lectures (${cs.pct}%)`, cs.pct, 'l')}
  <div class="fr" style="justify-content:space-between;font-size:.73em;color:var(--pwsp-text-muted,#94a3b8)"><span>Covered: <b style="color:#fff">${fmtDur(cs.covSec)}</b></span><span>Left: <b style="color:#fff">${fmtDur(leftSec)}</b></span><span>Total: <b style="color:#fff">${fmtDur(cs.totSec)}</b></span></div>
</div>
<div class="st">${[['all', 'All'], ['lecture', 'Lectures'], ['dpp_video', 'Sol'], ['dpp_pdf', 'DPPs'], ['note', 'Notes']].map(([k, l]) => pill(l, ui.lecFilter === k, `data-lf="${k}"`, counts[k])).join('')}</div>
<div class="ls">${rows}</div>`;
  }

  function renderManual(st, act) {
    const s = itemsOf(st, act.id), url = safeUrl(act.url);
    const cnt = { all: s.tot, lecture: s.lT, dpp: s.dT, pending: s.tot - s.dn, completed: s.dn };
    const shown = s.all.filter((x) => ui.filter === 'all' || (ui.filter === 'pending' ? !x.done : ui.filter === 'completed' ? x.done : x.kind === ui.filter));
    const rows = shown.length ? shown.map((x) => `<div class="rw${x.done ? ' dn' : ''}"><button type="button" class="ck${x.done ? ' on' : ''}" data-ti="${esc(x.id)}" data-k="${x.kind}" data-bi="${esc(act.id)}">${x.done ? ic('check', 10) : ''}</button><div class="bd"><div class="tt" title="${esc(x.title)}">${esc(x.title)}</div><div class="mt"><span class="tg ${x.kind}">${x.kind === 'dpp' ? 'DPP' : 'Lecture'}</span>${x.subject ? `<span class="tg">${esc(x.subject)}</span>` : ''}${x.done && x.doneAt ? `<span>${esc(U().formatRelativeTime(x.doneAt))}</span>` : ''}</div></div><button type="button" class="x" data-di="${esc(x.id)}" data-k="${x.kind}" data-bi="${esc(act.id)}">${ic('trash', 12)}</button></div>`).join('') : `<div class="cd em">${s.tot ? 'Nothing in this filter.' : 'Add items below or import from Subjects & Chapters.'}</div>`;
    return `<div class="fr" style="justify-content:space-between">
  <span class="fr">${pill('Subjects & Chapters', ui.viewMode === 'explorer', 'data-vm="explorer"')}${pill('Checklist', ui.viewMode === 'manual', 'data-vm="manual"')}</span>
  ${url ? `<a class="bt" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open Batch</a>` : ''}
</div>
<div class="cd" style="display:flex;flex-direction:column;gap:7px">
  ${bar('Overall', `${s.dn}/${s.tot} (${s.pct}%)`, s.pct)}
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:9px">${bar('Lectures', `${s.lD}/${s.lT} (${s.lP}%)`, s.lP, 'l')}${bar('DPPs', `${s.dD}/${s.dT} (${s.dP}%)`, s.dP, 'd')}</div>
</div>
<form class="cd" data-f="ai" data-bi="${esc(act.id)}" style="display:flex;flex-direction:column;gap:6px">
  <div class="fr">${pill('Lecture', ui.kind === 'lecture', 'data-ak="lecture"')}${pill('DPP', ui.kind === 'dpp', 'data-ak="dpp"')}<input class="in" name="sub" value="${esc(ui.subject)}" placeholder="Chapter / Subject (opt)" maxlength="40"></div>
  <div class="fr" style="align-items:stretch"><textarea class="in" name="title" rows="1" placeholder="e.g. ${ui.kind === 'dpp' ? 'DPP 1-10' : 'Lecture 1-10'} or paste lines" required></textarea><button type="submit" class="bt p">${ic('plus', 12)} Add</button></div>
</form>
<div class="st">${[['all', 'All'], ['lecture', 'Lectures'], ['dpp', 'DPPs'], ['pending', 'Pending'], ['completed', 'Done']].map(([k, l]) => pill(l, ui.filter === k, `data-pf="${k}"`, cnt[k])).join('')}</div>
<div class="ls">${rows}</div>`;
  }

  function renderProgress(st) {
    const bs = batchesOf(st);
    if (bs.length && !bs.some((b) => b.id === ui.batchId)) ui.batchId = bs[0].id;
    const act = bs.find((b) => b.id === ui.batchId);
    const pills = bs.map((b) => pill(esc(b.name), act && b.id === act.id, `data-b="${esc(b.id)}"`, itemsOf(st, b.id).pct + '%')).join('');
    const nb = ui.newBatch ? `<form class="cd fr" data-f="nb"><input class="in" name="name" placeholder="Batch name" required maxlength="80"><input class="in" name="sub" placeholder="Subject (opt)" maxlength="40"><button class="bt p" type="submit">Create</button><button class="bt" type="button" data-a="nb">Cancel</button></form>` : '';
    const batchBar = `<div class="sc">${pills}${pill(ic('plus', 11) + ' Batch', 0, 'data-a="nb"')}</div>${nb}`;
    if (!act && !effectiveBatchId(st)) {
      return `${batchBar}<div class="cd em">No batch selected yet.<button type="button" class="bt p" data-a="nb">${ic('plus', 12)} Create First Batch</button></div>`;
    }
    if (ui.viewMode === 'manual' && act) return batchBar + renderManual(st, act);
    return batchBar + renderExplorer(st, act);
  }

  function histHtml(st) {
    const q = ui.hQuery.trim().toLowerCase();
    const list = st.history.map(normHist).filter(Boolean).sort((a, b) => b.ts - a.ts).filter((e) => (ui.hFilter === 'all' || e.type === ui.hFilter) && (!q || `${e.title} ${e.batchName} ${e.subject}`.toLowerCase().includes(q)));
    if (!list.length) return `<div class="cd em">${st.history.length ? 'No matching entries.' : 'No activity yet.'}</div>`;
    const t0 = new Date().setHours(0, 0, 0, 0), g = { Today: [], Yesterday: [], Earlier: [] };
    list.forEach((e) => g[e.ts >= t0 ? 'Today' : e.ts >= t0 - 864e5 ? 'Yesterday' : 'Earlier'].push(e));
    return ['Today', 'Yesterday', 'Earlier'].filter((k) => g[k].length).map((k) => `<div style="display:flex;flex-direction:column;gap:4px"><div class="gl">${k}</div><div class="tl">${g[k].map((e) => {
      const u = safeUrl(e.url);
      return `<div class="rw"><div class="bd"><div class="tt">${esc(e.title)}</div><div class="mt"><span class="tg ${e.type}">${e.type.toUpperCase()}</span>${e.batchName ? `<span class="tg">${esc(e.batchName)}</span>` : ''}${e.progress != null ? `<span class="tg">${e.progress}%</span>` : ''}${e.done ? `<span class="tg revision">Done</span>` : ''}<span>${esc(U().formatRelativeTime(e.ts))}</span></div></div><span class="fr" style="flex-wrap:nowrap">${u ? `<a class="bt" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${e.progress > 0 && e.progress < 100 ? 'Resume' : 'Open'}</a>` : ''}${!e.done ? `<button type="button" class="bt" data-ch="${esc(e.id)}">${ic('check', 11)}</button>` : ''}</span></div>`;
    }).join('')}</div></div>`).join('');
  }
  function renderHistory(st) {
    const lf = ui.logForm ? `<form class="cd" data-f="la" style="display:flex;flex-direction:column;gap:6px"><div class="fr"><select class="in" name="type" style="flex:0 1 105px"><option value="lecture">Lecture</option><option value="dpp">DPP</option><option value="batch">Batch</option><option value="note">Note</option></select><input class="in" name="title" placeholder="Title" required maxlength="100"></div><div class="fr"><select class="in" name="bn"><option value="">No batch</option>${batchesOf(st).map((b) => `<option value="${esc(b.name)}">${esc(b.name)}</option>`).join('')}</select><input class="in" name="prog" type="number" min="0" max="100" placeholder="%" style="flex:0 1 65px"><input class="in" name="url" type="url" placeholder="URL (opt)"></div><div class="fr" style="justify-content:flex-end"><button class="bt" type="button" data-a="la">Cancel</button><button class="bt p" type="submit">Save</button></div></form>` : '';
    return `<div class="fr"><input class="in" type="search" data-hs="1" value="${esc(ui.hQuery)}" placeholder="Search history..."><button type="button" class="bt p" data-a="la">${ic('plus', 11)} Log</button>${st.history.length ? `<button type="button" class="bt d" data-a="clr">Clear</button>` : ''}</div>${lf}
<div class="st">${[['all', 'All'], ['lecture', 'Lectures'], ['dpp', 'DPPs'], ['batch', 'Batches'], ['note', 'Notes']].map(([k, l]) => pill(l, ui.hFilter === k, `data-hf="${k}"`)).join('')}</div>
<div data-hl="1" style="display:flex;flex-direction:column;gap:9px">${histHtml(st)}</div>`;
  }
  function renderSchedule(st) {
    const td = today(); if (!DAYS.includes(ui.day)) ui.day = td;
    const g = kpis(st), bs = batchesOf(st);
    const sf = ui.slotForm ? `<form class="cd" data-f="as" style="display:flex;flex-direction:column;gap:6px"><div class="fr"><select class="in" name="day" style="flex:0 1 78px">${DAYS.map((d) => `<option value="${d}"${d === ui.day ? ' selected' : ''}>${d}</option>`).join('')}</select><input class="in" name="time" type="time" value="09:00" style="flex:0 1 108px" required><select class="in" name="type" style="flex:0 1 100px"><option value="lecture">Lecture</option><option value="dpp">DPP</option><option value="revision">Revision</option><option value="test">Test</option></select></div><div class="fr"><input class="in" name="title" placeholder="Slot title" required maxlength="90"><input class="in" name="sub" placeholder="Subject (opt)" maxlength="40"></div><div class="fr"><select class="in" name="bid"><option value="">No batch</option>${bs.map((b) => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('')}</select><button class="bt" type="button" data-a="as">Cancel</button><button class="bt p" type="submit">Add</button></div></form>` : '';
    const body = ui.weekView
      ? `<div class="wg">${DAYS.map((d) => {
          const sl = slotsOf(st, d);
          return `<div class="wc${d === td ? ' td' : ''}"><div class="wh" data-jd="${d}"><span>${d === td ? '<i class="dt"></i> ' : ''}${d}</span><span class="ht">${sl.filter((x) => x.done).length}/${sl.length}</span></div>${sl.length ? sl.map((x) => `<div style="display:flex;gap:5px;font-size:.76em;opacity:${x.done ? '.56' : '1'}"><button type="button" class="ck${x.done ? ' on' : ''}" style="width:14px;height:14px;min-width:14px;margin-top:2px" data-ts="${esc(x.id)}" data-d="${d}">${x.done ? ic('check', 8) : ''}</button><span style="${x.done ? 'text-decoration:line-through' : ''}"><b style="color:var(--pwsp-accent,#38bdf8)">${esc(x.time)}</b> ${esc(x.title)}</span></div>`).join('') : '<span class="ht">No slots</span>'}</div>`;
        }).join('')}</div>`
      : (() => {
          const sl = slotsOf(st, ui.day);
          return sl.length ? `<div class="ls">${sl.map((x) => {
            const lb = x.batchId ? bs.find((b) => b.id === x.batchId) : null;
            return `<div class="rw${x.done ? ' dn' : ''}"><button type="button" class="ck${x.done ? ' on' : ''}" data-ts="${esc(x.id)}" data-d="${ui.day}">${x.done ? ic('check', 10) : ''}</button><span class="tg" style="color:var(--pwsp-accent,#38bdf8)">${esc(fmt12(x.time))}</span><div class="bd"><div class="tt">${esc(x.title)}</div><div class="mt"><span class="tg ${x.type}">${x.type}</span>${x.subject ? `<span class="tg">${esc(x.subject)}</span>` : ''}${lb ? `<button type="button" class="tg batch" data-fb="${esc(lb.id)}">${esc(lb.name)}</button>` : x.batchName ? `<span class="tg">${esc(x.batchName)}</span>` : ''}</div></div><button type="button" class="x" data-ds="${esc(x.id)}" data-d="${ui.day}">${ic('trash', 12)}</button></div>`;
          }).join('')}</div>` : `<div class="cd em">Nothing scheduled for ${FULL[ui.day]}.<button type="button" class="bt p" data-a="as">${ic('plus', 11)} Add Slot</button></div>`;
        })();
    return `<div class="cd" style="padding:8px 11px">${bar('Weekly Progress', `${g.wD}/${g.wT} (${g.wPct}%)`, g.wPct)}</div>
<div class="ds">${DAYS.map((d) => { const n = slotsOf(st, d).length; return `<button type="button" class="dy${!ui.weekView && ui.day === d ? ' on' : ''}" data-sd="${d}"><span>${d}</span><span style="display:flex;gap:3px;align-items:center;height:9px;font-size:.8em">${d === td ? '<i class="dt"></i>' : ''}${n || ''}</span></button>`; }).join('')}</div>
<div class="fr" style="justify-content:space-between"><b>${ui.weekView ? 'Full Week' : FULL[ui.day] + (ui.day === td ? ' · Today' : '')}</b><span class="fr">${pill(ui.weekView ? 'Day' : 'Week', ui.weekView, 'data-a="wv"')}<button type="button" class="bt p" data-a="as">${ic('plus', 11)} Slot</button></span></div>${sf}${body}`;
  }

  function paint(c) {
    if (!c) return;
    injectStyles();
    const st = stateOf(), g = kpis(st);
    const body = ui.subTab === 'history' ? renderHistory(st) : ui.subTab === 'schedule' ? renderSchedule(st) : renderProgress(st);
    c.innerHTML = `<div class="pwsp-tr" data-tr-root="1">
<div class="sg">${[['progress', 'Progress', 'chart'], ['history', 'History', 'history'], ['schedule', 'Schedule', 'calendar']].map(([k, l, i]) => `<button type="button" class="${ui.subTab === k ? 'on' : ''}" data-tab="${k}">${ic(i, 12)} ${l}</button>`).join('')}</div>
<div class="ks"><div class="kp"><small>Overall</small><b style="color:var(--pwsp-accent,#38bdf8)">${g.pct}%</b></div><div class="kp"><small>Lectures</small><b>${g.lD}/${g.lT}</b></div><div class="kp"><small>DPPs</small><b>${g.dD}/${g.dT}</b></div><div class="kp"><small>Today</small><b>${g.tD}/${g.tT}</b></div></div>
${body}</div>`;
    bind(c);
  }

  function bind(c) {
    const root = c.querySelector('[data-tr-root="1"]'); if (!root) return;
    const hs = root.querySelector('[data-hs="1"]');
    if (hs) {
      const ref = U().debounce(() => { const el = c.querySelector('[data-hl="1"]'); if (el) el.innerHTML = histHtml(stateOf()); }, 110);
      hs.addEventListener('input', (e) => { ui.hQuery = e.target.value || ''; ref(); });
    }
    const cs = root.querySelector('[data-chs="1"]');
    if (cs) cs.addEventListener('input', (e) => { ui.chQuery = e.target.value || ''; paint(c); const n = c.querySelector('[data-chs="1"]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } });
    const ta = root.querySelector('textarea[name="title"]');
    if (ta) ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const f = ta.closest('form'); f && (f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))); } });

    root.addEventListener('click', (e) => {
      const t = e.target.closest('button,[data-jd]'); if (!t || !root.contains(t)) return;
      const store = S(), ds = t.dataset;
      if (TABS.includes(ds.tab)) { ui.subTab = ds.tab; return paint(c); }
      if (ds.vm) { ui.viewMode = ds.vm; return paint(c); }
      if (ds.b) { ui.batchId = ds.b; ui.level = 'subjects'; ui.subjId = ''; ui.chId = ''; paint(c); return fetchSubjects(c, false); }
      if (ds.os) return openSubject(c, ds.os, ds.on || 'Subject', false);
      if (ds.oc) return openChapter(c, ds.oc, ds.cn || 'Chapter', false);
      if (ds.lf) { ui.lecFilter = ds.lf; return paint(c); }
      if (ds.a === 'go-subjs') { ui.level = 'subjects'; ui.chId = ''; return paint(c); }
      if (ds.a === 'go-chs') { ui.level = 'chapters'; ui.chId = ''; return paint(c); }
      if (ds.a === 'exp-ref') {
        if (ui.level === 'subjects') return fetchSubjects(c, true);
        if (ui.level === 'chapters') return openSubject(c, ui.subjId, ui.subjName, true);
        return openChapter(c, ui.chId, ui.chName, true);
      }
      if (ds.lck) {
        const bid = effectiveBatchId(stateOf()), kind = ds.lk || 'lecture', id = ds.lck;
        run(() => {
          const b = batchesOf(stateOf()).find((x) => x.id === bid);
          store?.ensureTrackerBatch?.(bid, b?.name || 'Tracked Batch');
          const ex = itemsOf(stateOf(), bid).all.find((x) => x.id === id);
          if (ex) store?.toggleTrackerItem?.(bid, kind, id);
          else store?.addTrackerItem?.(bid, kind, { id, title: ds.lt || 'Item', subject: ui.chName || ui.subjName || '', url: ds.lu || '', done: true });
        });
        return paint(c);
      }
      if (ds.a === 'imp-ch') {
        const st = stateOf(), bid = effectiveBatchId(st), cc = cacheOf(st, bid).contents[ui.chId];
        if (!cc) return;
        const dm = doneMap(st, bid);
        run(() => {
          const b = batchesOf(st).find((x) => x.id === bid);
          store?.ensureTrackerBatch?.(bid, b?.name || 'Tracked Batch');
          (cc.lectures || []).forEach((l) => { if (!dm.hasOwnProperty(l.id)) { const wp = B().getWatchedProgress?.(l.id, l.schId); store?.addTrackerItem?.(bid, 'lecture', { id: l.id, title: l.title, subject: ui.chName, url: l.url, done: !!wp?.done }); } });
          (cc.dppPdfs || []).forEach((d) => { if (!dm.hasOwnProperty(d.id)) store?.addTrackerItem?.(bid, 'dpp', { id: d.id, title: d.title, subject: ui.chName, url: d.pdfUrl }); });
        });
        UI().toast(`Imported "${ui.chName}" to Checklist`, 'success'); return paint(c);
      }
      if (ds.fb) return focusBatch(ds.fb);
      if (ds.pf) { ui.filter = ds.pf; return paint(c); }
      if (ds.ak) { ui.kind = ds.ak; return paint(c); }
      if (ds.hf) { ui.hFilter = ds.hf; return paint(c); }
      if (ds.sd || ds.jd) { ui.day = ds.sd || ds.jd; ui.weekView = false; return paint(c); }
      if (ds.ti) { run(() => store?.toggleTrackerItem?.(ds.bi, ds.k, ds.ti)); return paint(c); }
      if (ds.di) { run(() => store?.removeTrackerItem?.(ds.bi, ds.k, ds.di)); UI().toast('Removed item', 'info'); return paint(c); }
      if (ds.ts) { run(() => store?.toggleScheduleItem?.(ds.d, ds.ts)); return paint(c); }
      if (ds.ds) { run(() => store?.removeScheduleItem?.(ds.d, ds.ds)); UI().toast('Deleted slot', 'info'); return paint(c); }
      if (ds.ch) {
        let lb = '', lk = '', li = '';
        run(() => {
          store?.update?.((d) => {
            const f = Array.isArray(d.history) && d.history.find((h, i) => h && (h.id ? String(h.id) : `hist_${i}_${h.ts || 0}`) === ds.ch);
            if (f) { f.meta = f.meta || {}; f.meta.completed = true; if (typeof f.meta.progress === 'number') f.meta.progress = 100; lb = f.batchId || f.meta.batchId || ''; lk = f.meta.itemKind || ''; li = f.meta.itemId || ''; }
          });
          if (lb && li && /^(lecture|dpp)$/.test(lk)) { const it = itemsOf(stateOf(), lb).all.find((x) => x.id === li && x.kind === lk); if (it && !it.done) store.toggleTrackerItem(lb, lk, li); }
        });
        UI().toast('Marked complete', 'success'); return paint(c);
      }
      if (ds.a === 'nb') { ui.newBatch = !ui.newBatch; return paint(c); }
      if (ds.a === 'la') { ui.logForm = !ui.logForm; return paint(c); }
      if (ds.a === 'as') { ui.slotForm = !ui.slotForm; return paint(c); }
      if (ds.a === 'wv') { ui.weekView = !ui.weekView; return paint(c); }
      if (ds.a === 'clr') UI().confirmModal('Clear History?', 'Remove all history entries?', () => { run(() => store?.clearHistory?.()); UI().toast('History cleared', 'info'); paint(c); });
    });

    root.addEventListener('submit', (e) => {
      const f = e.target.closest('form[data-f]'); if (!f) return; e.preventDefault();
      const store = S(), fd = new FormData(f), fk = f.dataset.f;
      if (fk === 'nb') {
        const name = String(fd.get('name') || '').trim(), sub = String(fd.get('sub') || '').trim(), id = U().uid('batch');
        if (!name) return;
        run(() => { store?.ensureTrackerBatch?.(id, name); if (sub) store?.update?.((d) => { if (d.tracker.batches[id]) d.tracker.batches[id].subject = sub; }); });
        ui.batchId = id; ui.viewMode = 'manual'; ui.newBatch = false; UI().toast(`Created "${name}"`, 'success'); return paint(c);
      }
      if (fk === 'ai') {
        const bi = f.dataset.bi || ui.batchId, sub = String(fd.get('sub') || '').trim(), p = parseBulk(fd.get('title'), ui.kind);
        if (!bi || !p.titles.length) return;
        ui.subject = sub;
        run(() => {
          const b = batchesOf(stateOf()).find((x) => x.id === bi);
          store?.ensureTrackerBatch?.(bi, b?.name || 'Tracked Batch');
          p.titles.forEach((title) => store?.addTrackerItem?.(bi, ui.kind, { title, subject: sub }));
        });
        UI().toast(`Added ${p.titles.length} ${ui.kind === 'dpp' ? 'DPP' : 'lecture'}${p.titles.length > 1 ? 's' : ''}${p.cap ? ' (max 100)' : ''}`, p.cap ? 'warn' : 'success');
        return paint(c);
      }
      if (fk === 'la') {
        const type = String(fd.get('type') || 'lecture'), title = String(fd.get('title') || '').trim(), bn = String(fd.get('bn') || '').trim();
        const pr = String(fd.get('prog') || '').trim(), rawU = String(fd.get('url') || '').trim();
        if (!title) return;
        if (rawU && !safeUrl(rawU)) return UI().toast('Invalid http/https URL', 'error');
        const mb = bn ? batchesOf(stateOf()).find((b) => b.name === bn) : null;
        run(() => store?.addHistory?.({ id: U().uid('hist'), kind: type, title, subtitle: bn, batchId: mb?.id || '', url: safeUrl(rawU), ts: Date.now(), meta: { type, batchName: bn, progress: pr !== '' ? U().clamp(+pr || 0, 0, 100) : null, completed: false } }));
        ui.logForm = false; UI().toast('Activity logged', 'success'); return paint(c);
      }
      if (fk === 'as') {
        const day = normDay(fd.get('day')), time = normTime(fd.get('time')), type = String(fd.get('type') || 'lecture');
        const title = String(fd.get('title') || '').trim(), sub = String(fd.get('sub') || '').trim(), bid = String(fd.get('bid') || '').trim();
        if (!title) return;
        const b = bid ? batchesOf(stateOf()).find((x) => x.id === bid) : null;
        run(() => {
          const rec = store?.addScheduleItem?.(day, { time, title, subject: sub, batchId: b?.id || '' });
          if (rec?.id) store?.update?.((d) => { const x = d.schedule[day]?.find?.((it) => it && String(it.id) === String(rec.id)); if (x) { x.type = type; if (b) x.batchName = b.name; } });
        });
        ui.day = day; ui.slotForm = false; UI().toast('Added to ' + FULL[day], 'success'); return paint(c);
      }
    });
  }

  function init() {
    if (!ui.day) ui.day = today();
    injectStyles();
    if (!ui.init && S()?.subscribe) {
      ui.init = true;
      S().subscribe(() => {
        if (ui.sup > 0 || !ui.container || !document.body.contains(ui.container)) return;
        if (ui.container.getAttribute('data-pwsp-tab') !== 'tracker' || S()?.getState?.().activeTab !== 'tracker') return;
        const a = document.activeElement;
        if (a && ui.container.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
        paint(ui.container);
      });
    }
  }
  function render(c) {
    if (!c) return;
    ui.container = c;
    if (!ui.init) init();
    paint(c);
    const bid = effectiveBatchId(stateOf());
    if (bid && ui.autoLoadedFor !== bid && ui.subTab === 'progress' && ui.viewMode === 'explorer') {
      ui.autoLoadedFor = bid;
      if (!cacheOf(stateOf(), bid).subjects.length) fetchSubjects(c, false);
    }
  }
  function focusBatch(id) {
    if (!id) return;
    const k = String(id), mb = stateOf().myBatches.find((b) => b && String(b.id) === k);
    S()?.ensureTrackerBatch?.(k, mb?.name || mb?.title || 'Tracked Batch');
    ui.batchId = k; ui.subTab = 'progress'; ui.viewMode = 'explorer'; ui.level = 'subjects'; ui.filter = 'all';
    if (ui.container && ui.container.getAttribute('data-pwsp-tab') === 'tracker' && document.body.contains(ui.container)) render(ui.container);
  }
  function openSubTab(t) {
    const k = String(t || '').toLowerCase();
    if (TABS.includes(k)) { ui.subTab = k; if (ui.container && ui.container.getAttribute('data-pwsp-tab') === 'tracker' && document.body.contains(ui.container)) paint(ui.container); }
  }

  PWSP.TrackerPanel = { init, render, focusBatch, openSubTab };
})();

/* === src/05-settings-panel.js === */
(function () {
  'use strict';
  const PWSP = (window.PWSP = window.PWSP || {});
  const STYLE_ID = 'pwsp-settings-styles', MAX_IMG = 1.5 * 1024 * 1024;
  const CATS = [['theme','Theme','palette'],['background','Background','image'],['player','Player','play'],['dock','Dock','sliders'],['tools','Tools','compass'],['backup','Backup','download']];
  const SWATCHES = ['#38bdf8','#60a5fa','#a855f7','#f472b6','#34d399','#fb923c','#f43f5e','#facc15','#22d3ee'];
  const SPEEDS = [0.5,0.75,1,1.25,1.5,1.75,2,2.25,2.5], SKIPS = [5,10,15,20,30], INTERVALS = [1,2,5,10,15,30,60], QUALS = ['auto','1080p','720p','480p','360p','240p'];
  const DEF_THEME = { preset:'liquid-dark', accent:'#38bdf8', accent2:'#a855f7', liquidGlass:true, glassBlur:24, glassTint:0.14, glassBorderOpacity:0.22, fontScale:1, siteScale:100 };
  const DEF_DOCK = { position:'bottom-center', offsetX:0, offsetY:16, scale:1, opacity:0.16, blur:24, radius:9999, showLabels:false, compact:false, autoHide:false, fullWidth:false, hideLegacySidebar:true, locked:false, avatarUrl:'' };
  const DEF_BG = { mode:'default', presetId:'japan-4k', customUrls:[], activeIndex:0, shuffleEnabled:false, shuffleIntervalMin:5, overlayDim:0.42, bgBlur:0 };
  const DEF_PLAYER = { defaultSpeed:1, rememberSpeed:true, autoplayNext:true, skipSeconds:10, defaultVolume:1, defaultQuality:'auto', playerAccent:'#38bdf8', theaterMode:false, hideWatermark:false, doubleTapSeek:true, keyboardShortcuts:true };
  const FB_THEMES = {
    'liquid-dark':{ name:'Liquid Dark', solid:'#111622', accent:'#38bdf8', accent2:'#a855f7' },
    'midnight-blue':{ name:'Midnight Blue', solid:'#0b1834', accent:'#60a5fa', accent2:'#22d3ee' },
    'amoled':{ name:'AMOLED', solid:'#050507', accent:'#22d3ee', accent2:'#f472b6' },
    'violet-glass':{ name:'Violet Glass', solid:'#1c1030', accent:'#c084fc', accent2:'#f472b6' },
    'emerald':{ name:'Emerald', solid:'#0c221d', accent:'#34d399', accent2:'#2dd4bf' },
    'sunset':{ name:'Sunset', solid:'#28131a', accent:'#fb923c', accent2:'#f43f5e' },
    'light-frosted':{ name:'Light Frosted', solid:'#f1f5f9', accent:'#0284c7', accent2:'#7c3aed' },
  };
  const FB_WPS = {
    'japan-4k':{ name:'Japan 4K', fallbackGradient:'linear-gradient(135deg,#1e1b4b,#701a75 50%,#f97316)' },
    'tokyo-night':{ name:'Tokyo Night', fallbackGradient:'linear-gradient(135deg,#090d1f,#1d2671 50%,#c33764)' },
    'aurora':{ name:'Aurora', fallbackGradient:'linear-gradient(135deg,#061826,#0f766e 45%,#8b5cf6)' },
    'dark-mesh':{ name:'Dark Mesh', fallbackGradient:'radial-gradient(at 20% 20%,#312e81,#0f172a 60%,#020617)' },
    'minimalist-slate':{ name:'Slate', fallbackGradient:'linear-gradient(145deg,#0f172a,#1e293b,#334155)' },
    'ocean-mist':{ name:'Ocean Mist', fallbackGradient:'linear-gradient(135deg,#082f49,#0369a1 50%,#2dd4bf)' },
  };

  let tab = 'theme', rootEl = null, draftJson = '', showExport = false;
  const S = () => PWSP.Store?.getState?.() || {};
  const icon = (n, s = 15) => { try { return PWSP.Icons?.get?.(n, s) || ''; } catch { return ''; } };
  const toast = (m, t = 'info') => PWSP.UI?.toast?.(m, t);
  const confirmBox = (t, m, fn) => (PWSP.UI?.confirmModal ? PWSP.UI.confirmModal(t, m, fn) : (window.confirm(`${t}\n${m}`) && fn()));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));
  const safeCall = (fn, ...args) => { try { if (typeof fn === 'function') return fn(...args); } catch {} };
  const validImg = (u) => {
    const s = String(u || '').trim();
    return /^data:image\/(png|jpe?g|webp|gif|svg\+xml|avif);base64,/i.test(s) || (PWSP.Utils?.isValidUrl ? PWSP.Utils.isValidUrl(s) : /^https?:\/\//i.test(s));
  };

  function h(tag, props, kids) {
    const el = document.createElement(tag);
    if (props) for (const [k, v] of Object.entries(props)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'checked' || k === 'disabled') el[k] = Boolean(v);
      else el.setAttribute(k, String(v));
    }
    if (kids != null) for (const c of Array.isArray(kids) ? kids : [kids]) {
      if (c != null && c !== false) el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }

  function applyAll(next) {
    safeCall(PWSP.Theme?.applyTheme, next);
    safeCall(PWSP.Theme?.applyBackground, next);
    next.bg?.shuffleEnabled ? safeCall(PWSP.Theme?.startShuffleTimer) : safeCall(PWSP.Theme?.stopShuffleTimer);
    safeCall(PWSP.Dock?.applyDockStyle, next.dock || {});
    safeCall(PWSP.PlayerHook?.applyPlayerDefaults, next);
  }

  function patch(sec, data, opts = {}) {
    if (!PWSP.Store?.update) return;
    PWSP.Store.update((prev) => ({ ...prev, [sec]: { ...(prev[sec] || {}), ...(typeof data === 'function' ? data(prev[sec] || {}) : data) } }));
    const next = S();
    if (sec === 'theme') safeCall(PWSP.Theme?.applyTheme, next);
    if (sec === 'bg') {
      safeCall(PWSP.Theme?.applyBackground, next);
      if (opts.shuffle) next.bg?.shuffleEnabled ? safeCall(PWSP.Theme?.startShuffleTimer) : safeCall(PWSP.Theme?.stopShuffleTimer);
    }
    if (sec === 'dock') safeCall(PWSP.Dock?.applyDockStyle, next.dock || {});
    if (sec === 'player') safeCall(PWSP.PlayerHook?.applyPlayerDefaults, next);
    if (opts.rerender && rootEl) render(rootEl);
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent =
      '.ps-wrap{--pa:var(--pwsp-accent,#38bdf8);--pa2:var(--pwsp-accent2,#a855f7);--pt:var(--pwsp-text,#f8fafc);--pm:var(--pwsp-text-muted,rgba(241,245,249,.62));--pb:var(--pwsp-border,rgba(255,255,255,.16));display:flex;flex-direction:column;gap:12px;color:var(--pt);font-size:calc(13px * var(--pwsp-font-scale,1));line-height:1.4}' +
      '.ps-wrap *{box-sizing:border-box}' +
      '.ps-tabs{display:flex;gap:5px;overflow-x:auto;padding:2px 0 6px;scrollbar-width:none;position:sticky;top:0;z-index:2}.ps-tabs::-webkit-scrollbar{display:none}' +
      '.ps-tab{appearance:none;border:1px solid var(--pb);background:rgba(255,255,255,.06);color:var(--pm);border-radius:999px;padding:6px 12px;font-size:.86em;font-weight:600;display:inline-flex;align-items:center;gap:5px;white-space:nowrap;cursor:pointer;transition:.18s ease}' +
      '.ps-tab:hover{color:var(--pt);background:rgba(255,255,255,.12)}.ps-tab.on{color:#fff;border-color:transparent;background:linear-gradient(135deg,var(--pa),var(--pa2));box-shadow:0 4px 14px rgba(0,0,0,.22)}' +
      '.ps-grp{background:rgba(255,255,255,.055);border:1px solid var(--pb);border-radius:16px;overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,.12)}' +
      '.ps-lbl{font-size:.72em;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--pm);padding:0 6px;margin:2px 0 -6px;display:flex;justify-content:space-between;align-items:center}' +
      '.ps-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 13px;border-bottom:1px solid rgba(255,255,255,.07)}.ps-row:last-child{border-bottom:0}.ps-row.col{flex-direction:column;align-items:stretch;gap:8px}' +
      '.ps-info{min-width:0;flex:1}.ps-t{font-size:.9em;font-weight:600;color:var(--pt)}.ps-d{font-size:.76em;color:var(--pm);margin-top:1px}' +
      '.ps-sw{position:relative;display:inline-flex;width:40px;height:23px;flex-shrink:0;cursor:pointer}.ps-sw input{opacity:0;width:0;height:0}' +
      '.ps-sw span{position:absolute;inset:0;border-radius:999px;background:rgba(148,163,184,.3);border:1px solid var(--pb);transition:.2s}' +
      '.ps-sw span:before{content:"";position:absolute;top:2px;left:2px;width:17px;height:17px;border-radius:50%;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.35);transition:.2s cubic-bezier(.22,1,.36,1)}' +
      '.ps-sw input:checked+span{background:linear-gradient(135deg,var(--pa),var(--pa2));border-color:transparent}.ps-sw input:checked+span:before{transform:translateX(17px)}' +
      '.ps-rng{display:flex;align-items:center;gap:10px;width:100%}.ps-rng input[type=range]{-webkit-appearance:none;appearance:none;flex:1;height:5px;border-radius:999px;background:rgba(148,163,184,.28);outline:none;cursor:pointer}' +
      '.ps-rng input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;border-radius:50%;background:#fff;border:2px solid var(--pa);box-shadow:0 1px 6px rgba(0,0,0,.35)}' +
      '.ps-val{font-size:.78em;font-weight:700;color:var(--pa);min-width:44px;text-align:right;font-variant-numeric:tabular-nums}' +
      '.ps-chips{display:flex;flex-wrap:wrap;gap:6px}.ps-chip{appearance:none;border:1px solid var(--pb);background:rgba(255,255,255,.05);color:var(--pm);border-radius:999px;padding:4px 10px;font-size:.78em;font-weight:600;cursor:pointer;transition:.15s}' +
      '.ps-chip:hover{color:var(--pt)}.ps-chip.on{color:#fff;border-color:transparent;background:linear-gradient(135deg,var(--pa),var(--pa2))}' +
      '.ps-seg{display:flex;gap:4px;padding:3px;border-radius:11px;background:rgba(0,0,0,.18);border:1px solid var(--pb);flex-wrap:wrap}' +
      '.ps-seg button{flex:1;min-width:70px;appearance:none;border:0;border-radius:8px;padding:6px 8px;background:transparent;color:var(--pm);font-size:.79em;font-weight:600;cursor:pointer}.ps-seg button.on{background:linear-gradient(135deg,var(--pa),var(--pa2));color:#fff}' +
      '.ps-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px}' +
      '.ps-th{appearance:none;border:1px solid var(--pb);border-radius:12px;padding:7px;background:rgba(0,0,0,.18);color:var(--pt);cursor:pointer;text-align:left;display:flex;flex-direction:column;gap:5px;transition:.16s}.ps-th:hover{transform:translateY(-1px)}.ps-th.on{border-color:var(--pa);box-shadow:0 0 0 1px var(--pa)}' +
      '.ps-th-bar{height:24px;border-radius:7px;display:flex;align-items:flex-end;gap:4px;padding:4px}.ps-dot{width:11px;height:11px;border-radius:50%;border:1px solid rgba(255,255,255,.6)}' +
      '.ps-wp{appearance:none;border:1px solid var(--pb);border-radius:11px;padding:0;overflow:hidden;background:rgba(0,0,0,.22);color:var(--pt);cursor:pointer;text-align:left}.ps-wp.on{border-color:var(--pa);box-shadow:0 0 0 1.5px var(--pa)}' +
      '.ps-wp-im{height:52px;background-size:cover;background-position:center}.ps-wp-im img{width:100%;height:100%;object-fit:cover;display:block}.ps-wp-n{font-size:.74em;font-weight:600;padding:5px 7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.ps-sws{display:flex;gap:5px;flex-wrap:wrap;align-items:center}.ps-swc{width:20px;height:20px;border-radius:50%;border:2px solid rgba(255,255,255,.28);cursor:pointer;padding:0}.ps-swc.on{border-color:#fff;box-shadow:0 0 0 2px var(--pa)}' +
      '.ps-col-in{width:26px;height:26px;border:0;padding:0;border-radius:50%;background:transparent;cursor:pointer}' +
      '.ps-btn{appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:5px;border:1px solid var(--pb);background:rgba(255,255,255,.08);color:var(--pt);border-radius:10px;padding:6px 11px;font-size:.8em;font-weight:600;cursor:pointer;transition:.16s;white-space:nowrap}' +
      '.ps-btn:hover{background:rgba(255,255,255,.15)}.ps-btn.pri{border-color:transparent;color:#fff;background:linear-gradient(135deg,var(--pa),var(--pa2))}.ps-btn.dng{border-color:rgba(244,63,94,.45);color:#fda4af;background:rgba(244,63,94,.14)}.ps-btn.sm{padding:4px 8px;font-size:.74em;border-radius:8px}.ps-btn:disabled{opacity:.4;cursor:not-allowed}' +
      '.ps-btns{display:flex;flex-wrap:wrap;gap:6px;align-items:center}' +
      '.ps-in,.ps-ta{width:100%;border:1px solid var(--pb);border-radius:10px;background:rgba(0,0,0,.22);color:var(--pt);font:inherit;font-size:.82em;padding:7px 10px;outline:none}.ps-in:focus,.ps-ta:focus{border-color:var(--pa)}' +
      '.ps-ta{min-height:66px;resize:vertical}.ps-ta.mono{font-family:ui-monospace,Consolas,monospace;font-size:.75em;min-height:92px}' +
      '.ps-item{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:10px;border:1px solid var(--pb);background:rgba(255,255,255,.04)}.ps-item.on{border-color:var(--pa);background:rgba(56,189,248,.12)}.ps-item img{width:42px;height:28px;border-radius:6px;object-fit:cover;flex-shrink:0}' +
      '.ps-tools{display:grid;grid-template-columns:repeat(auto-fill,minmax(155px,1fr));gap:8px}.ps-tool{appearance:none;display:flex;align-items:center;gap:9px;padding:9px 10px;border-radius:12px;border:1px solid var(--pb);background:rgba(255,255,255,.05);color:var(--pt);cursor:pointer;text-align:left;transition:.16s}.ps-tool:hover{background:rgba(255,255,255,.11);transform:translateY(-1px)}' +
      '.ps-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}.ps-stat{padding:8px;border-radius:11px;border:1px solid var(--pb);background:rgba(0,0,0,.16);text-align:center}.ps-stat b{display:block;font-size:1.05em}.ps-stat span{font-size:.7em;color:var(--pm)}' +
      '.ps-kbd{font:700 .74em ui-monospace,Consolas,monospace;padding:2px 6px;border-radius:5px;border:1px solid var(--pb);background:rgba(255,255,255,.1)}' +
      'body.pwsp-no-glass .ps-grp,body.pwsp-no-glass .ps-tab{background:var(--pwsp-bg-surface,#141926);backdrop-filter:none!important}' +
      '@media(min-width:641px) and (max-width:1024px){.ps-tools{grid-template-columns:repeat(2,1fr)}.ps-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.ps-btn{min-height:36px;padding:7px 12px}}' +
      '@media(max-width:640px){.ps-tabs{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding-bottom:2px}.ps-tabs::-webkit-scrollbar{display:none}.ps-tab{flex-shrink:0;padding:8px 13px}.ps-stats{grid-template-columns:repeat(2,1fr)}.ps-tools{grid-template-columns:1fr}.ps-in,.ps-ta{font-size:16px}.ps-btn{min-height:36px;padding:7px 12px}}';
    (document.head || document.documentElement).appendChild(style);
  }

  const group = (label, rows, action) => [label ? h('div', { class: 'ps-lbl' }, [h('span', { text: label }), action || null]) : null, h('div', { class: 'ps-grp' }, rows)];
  const togRow = (title, desc, checked, onChange) => h('label', { class: 'ps-row' }, [
    h('div', { class: 'ps-info' }, [h('div', { class: 'ps-t', text: title }), desc ? h('div', { class: 'ps-d', text: desc }) : null]),
    h('span', { class: 'ps-sw' }, [h('input', { type: 'checkbox', checked, onChange: (e) => onChange(e.target.checked) }), h('span')]),
  ]);
  const rngRow = (title, val, min, max, step, fmt, onInput) => {
    const out = h('span', { class: 'ps-val', text: fmt(val) });
    const inp = h('input', { type: 'range', min, max, step, value: val, onInput: (e) => { const v = +e.target.value; out.textContent = fmt(v); onInput(v); } });
    const row = h('div', { class: 'ps-row col' }, [h('div', { class: 'ps-t', text: title }), h('div', { class: 'ps-rng' }, [inp, out])]);
    row.set = (v) => { inp.value = String(v); out.textContent = fmt(v); };
    return row;
  };
  const colorRow = (title, val, onPick, extra) => {
    const inp = h('input', { type: 'color', class: 'ps-col-in', value: /^#[0-9a-f]{6}$/i.test(val) ? val : '#38bdf8', onInput: (e) => onPick(e.target.value) });
    return h('div', { class: 'ps-row col' }, [
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' } }, [h('span', { class: 'ps-t', text: title }), h('div', { class: 'ps-btns' }, [extra || null, inp])]),
      h('div', { class: 'ps-sws' }, SWATCHES.map((c) => h('button', { type: 'button', class: `ps-swc${String(val).toLowerCase() === c ? ' on' : ''}`, style: { background: c }, title: c, onClick: () => { inp.value = c; onPick(c); if (rootEl) render(rootEl); } }))),
    ]);
  };
  const chipGroup = (items, activeVal, onPick, fn = (x) => String(x)) => h('div', { class: 'ps-chips' }, items.map((x) => h('button', { type: 'button', class: `ps-chip${activeVal === x ? ' on' : ''}`, text: fn(x), onClick: () => onPick(x) })));
  const segGroup = (items, activeId, onPick) => h('div', { class: 'ps-seg' }, items.map(([id, lbl]) => h('button', { type: 'button', class: activeId === id ? 'on' : '', text: lbl, onClick: () => onPick(id) })));
  const btn = (text, onClick, cls = '', ic) => h('button', { type: 'button', class: `ps-btn ${cls}`.trim(), onClick }, [ic ? h('span', { html: icon(ic, 13), style: { display: 'inline-flex' } }) : null, text]);
  const storageKb = () => { try { return `${((localStorage.getItem('pwsp_dock_state_v1') || '').length / 1024).toFixed(1)} KB`; } catch { return '0 KB'; } };

  function copyJson(str) {
    if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(str).catch(() => {});
    const t = h('textarea', { style: { position: 'fixed', left: '-9999px' } });
    t.value = str; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch {} t.remove();
  }
  function downloadJson(name, str) {
    try { const a = h('a', { href: URL.createObjectURL(new Blob([str], { type: 'application/json' })), download: name }); document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 200); } catch {}
  }
  function compressDataUrl(url) {
    return new Promise((res) => {
      const img = new Image();
      img.onload = () => { try { const r = Math.min(1, 1600 / Math.max(img.width, img.height)); const c = h('canvas', { width: Math.round(img.width * r), height: Math.round(img.height * r) }); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.78)); } catch { res(url); } };
      img.onerror = () => res(url);
      img.src = url;
    });
  }

  function viewTheme(st) {
    const t = { ...DEF_THEME, ...(st.theme || {}) }, ext = PWSP.Theme?.presets || {};
    const presets = Object.keys(FB_THEMES).map((id) => ({ id, ...FB_THEMES[id], ...(ext[id] || {}) }));
    return [
      ...group('Liquid Glass & Theme', [
        togRow('Liquid Glass Mode', t.liquidGlass ? 'Translucent frosted refraction' : 'Crisp solid theme surfaces', t.liquidGlass, (v) => patch('theme', { liquidGlass: v }, { rerender: true })),
        h('div', { class: 'ps-row col' }, h('div', { class: 'ps-grid' }, presets.map((p) => h('button', {
          type: 'button', class: `ps-th${t.preset === p.id ? ' on' : ''}`,
          onClick: () => { patch('theme', { preset: p.id, accent: p.accent, accent2: p.accent2 }, { rerender: true }); safeCall(window.toggleDarkMode, p.id !== 'light-frosted'); },
        }, [h('div', { class: 'ps-th-bar', style: { background: p.solid || p.bgSurface || '#111827' } }, [h('span', { class: 'ps-dot', style: { background: p.accent } }), h('span', { class: 'ps-dot', style: { background: p.accent2 } })]), h('span', { style: { fontSize: '.78em', fontWeight: '700' }, text: p.name })])))),
      ], btn('Reset', () => { patch('theme', { ...DEF_THEME }, { rerender: true }); toast('Theme reset'); }, 'sm', 'reset')),
      ...group('Colors', [colorRow('Primary Accent', t.accent, (c) => patch('theme', { accent: c })), colorRow('Secondary Accent', t.accent2, (c) => patch('theme', { accent2: c }))]),
      ...group('Glass Optics & Scale', [
        rngRow('Glass Blur', t.glassBlur, 0, 40, 1, (v) => `${v}px`, (v) => patch('theme', { glassBlur: v })),
        rngRow('Glass Tint', Math.round((t.glassTint ?? 0.14) * 100), 0, 60, 1, (v) => `${v}%`, (v) => patch('theme', { glassTint: +(v / 100).toFixed(2) })),
        rngRow('Border Opacity', Math.round((t.glassBorderOpacity ?? 0.22) * 100), 0, 60, 1, (v) => `${v}%`, (v) => patch('theme', { glassBorderOpacity: +(v / 100).toFixed(2) })),
        rngRow('Font Scale', t.fontScale, 0.85, 1.2, 0.05, (v) => `${v.toFixed(2)}x`, (v) => patch('theme', { fontScale: +v.toFixed(2) })),
        rngRow('Site Layout Scale', t.siteScale ?? 100, 65, 100, 5, (v) => `${v}%`, (v) => { patch('theme', { siteScale: v }); typeof window.adjustLayoutScale === 'function' ? safeCall(window.adjustLayoutScale, v) : document.documentElement.style.setProperty('--app-scale', String(v / 100)); }),
      ]),
    ];
  }

  function viewBg(st) {
    const b = { ...DEF_BG, ...(st.bg || {}) }, urls = Array.isArray(b.customUrls) ? b.customUrls : [];
    const extWp = PWSP.Theme?.wallpapers || {}, wps = Object.keys(FB_WPS).map((id) => ({ id, ...FB_WPS[id], ...(extWp[id] || {}) }));
    const ta = h('textarea', { class: 'ps-ta', placeholder: 'Paste image URLs (comma or newline separated)' });
    const file = h('input', { type: 'file', accept: 'image/*', multiple: true, style: { display: 'none' } });
    file.addEventListener('change', async () => {
      const added = [];
      for (const f of Array.from(file.files || [])) {
        if (!f.type.startsWith('image/')) continue;
        const raw = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result || '')); r.readAsDataURL(f); });
        const out = f.size > MAX_IMG ? await compressDataUrl(raw) : raw;
        if (out.length * 0.75 > MAX_IMG) toast(`"${f.name}" >1.5MB; localStorage may fill up.`, 'warning');
        added.push(out);
      }
      file.value = '';
      if (added.length) { patch('bg', { customUrls: [...urls, ...added], mode: b.mode === 'shuffle' ? 'shuffle' : 'custom' }, { rerender: true }); toast(`Added ${added.length} image(s)`, 'success'); }
    });
    const addUrls = () => {
      const ok = ta.value.split(/[\n,]+/).map((x) => x.trim()).filter(validImg);
      if (!ok.length) return toast('No valid image URLs found', 'error');
      patch('bg', { customUrls: [...urls, ...ok], mode: b.mode === 'shuffle' ? 'shuffle' : 'custom' }, { rerender: true });
      toast(`Added ${ok.length} URL(s)`, 'success');
    };
    const move = (i, d) => {
      const j = i + d; if (j < 0 || j >= urls.length) return;
      const copy = [...urls]; [copy[i], copy[j]] = [copy[j], copy[i]];
      patch('bg', { customUrls: copy, activeIndex: b.activeIndex === i ? j : b.activeIndex === j ? i : b.activeIndex }, { rerender: true });
    };
    const poolLen = (b.mode === 'custom' || b.mode === 'shuffle') ? urls.length : wps.length;
    const idxTxt = b.mode === 'default' ? 'Site Default' : poolLen ? `${clamp(b.activeIndex, 0, poolLen - 1) + 1} / ${poolLen}` : '0 / 0';
    return [
      ...group('Background Mode', [h('div', { class: 'ps-row col' }, segGroup([['default','Default'],['preset','Presets'],['custom','Custom'],['shuffle','Shuffle']], b.mode, (m) => patch('bg', { mode: m }, { shuffle: true, rerender: true })))]),
      ...group('Preset Wallpapers', [h('div', { class: 'ps-row col' }, h('div', { class: 'ps-grid' }, wps.map((w) => h('button', { type: 'button', class: `ps-wp${b.mode === 'preset' && b.presetId === w.id ? ' on' : ''}`, onClick: () => patch('bg', { mode: 'preset', presetId: w.id }, { shuffle: true, rerender: true }) }, [
        h('div', { class: 'ps-wp-im', style: { backgroundImage: w.fallbackGradient || w.gradient } }, w.url ? h('img', { src: w.url, alt: w.name, loading: 'lazy', onError: (e) => { e.target.style.display = 'none'; } }) : null),
        h('div', { class: 'ps-wp-n', text: w.name }),
      ]))))]),
      ...group(`Custom URLs (${urls.length})`, [h('div', { class: 'ps-row col' }, [
        ta,
        h('div', { class: 'ps-btns' }, [btn('Add URL(s)', addUrls, 'pri', 'plus'), btn('Upload Image', () => file.click(), '', 'upload'), file]),
        urls.length ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, urls.map((u, i) => h('div', { class: `ps-item${(b.mode === 'custom' || b.mode === 'shuffle') && b.activeIndex === i ? ' on' : ''}` }, [
          h('img', { src: u, alt: `#${i + 1}`, onError: (e) => { e.target.style.opacity = '0.25'; } }),
          h('div', { class: 'ps-info', style: { fontSize: '.76em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, text: u.startsWith('data:') ? `Local image #${i + 1}` : u }),
          btn('Use', () => patch('bg', { mode: b.mode === 'shuffle' ? 'shuffle' : 'custom', activeIndex: i }, { rerender: true }), 'sm'),
          btn('↑', () => move(i, -1), 'sm'), btn('↓', () => move(i, 1), 'sm'),
          btn('', () => patch('bg', { customUrls: urls.filter((_, k) => k !== i), activeIndex: Math.max(0, Math.min(b.activeIndex, urls.length - 2)) }, { rerender: true }), 'sm dng', 'trash'),
        ]))) : h('div', { class: 'ps-d', text: 'No custom backgrounds saved yet.' }),
      ])]),
      ...group('Shuffle & Atmosphere', [
        togRow('Auto-Shuffle Playlist', 'Rotate backgrounds automatically', b.shuffleEnabled, (v) => patch('bg', { shuffleEnabled: v }, { shuffle: true, rerender: true })),
        h('div', { class: 'ps-row col' }, [h('div', { class: 'ps-t', text: 'Shuffle Interval' }), chipGroup(INTERVALS, Number(b.shuffleIntervalMin), (m) => patch('bg', { shuffleIntervalMin: m }, { shuffle: true, rerender: true }), (m) => `${m}m`)]),
        h('div', { class: 'ps-row' }, [h('div', { class: 'ps-btns' }, [
          btn('Prev', () => { safeCall(PWSP.Theme?.prevBackground); if (rootEl) render(rootEl); }, 'sm', 'chevronLeft'),
          btn('Shuffle', () => { safeCall(PWSP.Theme?.shuffleBackgroundNow); if (rootEl) render(rootEl); }, 'sm pri', 'shuffle'),
          btn('Next', () => { safeCall(PWSP.Theme?.nextBackground); if (rootEl) render(rootEl); }, 'sm', 'chevronRight'),
        ]), h('span', { class: 'ps-val', text: idxTxt })]),
        rngRow('Overlay Dim', Math.round((b.overlayDim ?? 0.42) * 100), 0, 85, 1, (v) => `${v}%`, (v) => patch('bg', { overlayDim: +(v / 100).toFixed(2) })),
        rngRow('Background Blur', b.bgBlur ?? 0, 0, 20, 1, (v) => `${v}px`, (v) => patch('bg', { bgBlur: v })),
      ]),
    ];
  }

  function viewPlayer(st) {
    const p = { ...DEF_PLAYER, ...(st.player || {}) };
    const syncLQ = (obj) => safeCall(PWSP.Bridge?.syncPlayerPrefs, { ...p, ...obj });
    let spdRow;
    const setSpd = (v) => { const r = +Number(v).toFixed(2); patch('player', { defaultSpeed: r }); safeCall(window.updateDefaultSpeed, r); syncLQ({ defaultSpeed: r }); spdRow?.set(r); };
    spdRow = rngRow('Custom Speed (up to 6x)', p.defaultSpeed, 0.25, 6, 0.05, (v) => `${v.toFixed(2)}x`, setSpd);
    const curAuto = p.autoNextMode || (localStorage.getItem('lq_autonext_mode') || 'last-slide');
    const curPre = p.preloadMode || (localStorage.getItem('lq_preload_mode') || 'ultra');
    return [
      ...group('Playback Defaults (Synced with Player)', [
        h('div', { class: 'ps-row col' }, [h('div', { class: 'ps-t', text: 'Default Speed' }), chipGroup(SPEEDS, Number(p.defaultSpeed), (v) => { setSpd(v); render(rootEl); }, (v) => `${v}x`)]),
        spdRow,
        h('div', { class: 'ps-row col' }, [h('div', { class: 'ps-t', text: 'Default Quality' }), chipGroup(QUALS, p.defaultQuality || 'auto', (q) => { patch('player', { defaultQuality: q }, { rerender: true }); safeCall(window.updateDefaultQuality, q === 'auto' ? 'auto' : q.replace('p', '')); }, (q) => (q === 'auto' ? 'Auto' : q))]),
        h('div', { class: 'ps-row col' }, [h('div', { class: 'ps-t', text: 'Auto Next Prompt' }), chipGroup(['last-slide', '5min', '2min', '35s', 'off'], curAuto, (m) => { patch('player', { autoNextMode: m }, { rerender: true }); syncLQ({ autoNextMode: m }); }, (m) => ({ 'last-slide': 'Last Slide', '5min': '5m', '2min': '2m', '35s': '35s', off: 'Off' }[m]))]),
        h('div', { class: 'ps-row col' }, [h('div', { class: 'ps-t', text: 'Turbo Preload' }), chipGroup(['max', 'ultra', 'normal', 'low'], curPre, (m) => { patch('player', { preloadMode: m }, { rerender: true }); syncLQ({ preloadMode: m }); }, (m) => ({ max: '35s', ultra: '25s', normal: '18s', low: '10s' }[m]))]),
        rngRow('Default Volume', Math.round((p.defaultVolume ?? 1) * 100), 0, 100, 1, (v) => `${v}%`, (v) => patch('player', { defaultVolume: +(v / 100).toFixed(2) })),
        h('div', { class: 'ps-row col' }, [h('div', { class: 'ps-t', text: 'Skip Seconds' }), chipGroup(SKIPS, Number(p.skipSeconds), (v) => patch('player', { skipSeconds: v }, { rerender: true }), (v) => `${v}s`)]),
      ], btn('Apply Now', () => { safeCall(PWSP.PlayerHook?.applyPlayerDefaults, S()); syncLQ({}); toast('Applied & synced with Player', 'success'); }, 'sm pri', 'zap')),
      ...group('Behavior & Shortcuts', [
        togRow('Remember Last Speed', 'Persist speed across lectures', p.rememberSpeed, (v) => patch('player', { rememberSpeed: v })),
        togRow('Autoplay Next Lecture', 'Advance automatically on end', p.autoplayNext, (v) => patch('player', { autoplayNext: v })),
        togRow('Theater Mode', 'Wider distraction-free player', p.theaterMode, (v) => patch('player', { theaterMode: v })),
        togRow('Double-Tap Seek', `Jump ${p.skipSeconds}s on double-tap`, p.doubleTapSeek, (v) => patch('player', { doubleTapSeek: v })),
        togRow('Keyboard Shortcuts', 'Space • J/L • M • F • [ / ]', p.keyboardShortcuts, (v) => patch('player', { keyboardShortcuts: v })),
        h('div', { class: 'ps-row', style: { gap: '5px', flexWrap: 'wrap', justifyContent: 'flex-start' } }, ['Space Play','J/L Seek','M Mute','F Full','[ / ] Speed'].map((k) => h('span', { class: 'ps-kbd', text: k }))),
        togRow('Hide Watermark', 'Dim floating player watermark', p.hideWatermark, (v) => patch('player', { hideWatermark: v })),
      ]),
      ...group('Player Theme', [colorRow('Player Accent', p.playerAccent, (c) => patch('player', { playerAccent: c }), btn('Match App', () => patch('player', { playerAccent: S().theme?.accent || '#38bdf8' }, { rerender: true }), 'sm'))]),
    ];
  }

  function viewDock(st) {
    const d = { ...DEF_DOCK, ...(st.dock || {}) };
    const avIn = h('input', { type: 'url', class: 'ps-in', placeholder: 'https://... (optional circle icon for Settings)', value: d.avatarUrl || '', onChange: (e) => patch('dock', { avatarUrl: e.target.value.trim() }) });
    return [
      ...group('Position & Optics', [
        h('div', { class: 'ps-row col' }, segGroup([['bottom-left','Left'],['bottom-center','Center'],['bottom-right','Right']], d.position, (v) => patch('dock', { position: v }, { rerender: true }))),
        rngRow('Scale', d.scale, 0.75, 1.3, 0.05, (v) => `${v.toFixed(2)}x`, (v) => patch('dock', { scale: +v.toFixed(2) })),
        rngRow('Glass Opacity', Math.round(d.opacity * 100), 10, 100, 2, (v) => `${v}%`, (v) => patch('dock', { opacity: +(v / 100).toFixed(2) })),
        rngRow('Blur', d.blur, 0, 40, 1, (v) => `${v}px`, (v) => patch('dock', { blur: v })),
        rngRow('Corner Radius', d.radius > 40 ? 40 : d.radius, 0, 40, 1, (v) => (v >= 40 ? 'Pill' : `${v}px`), (v) => patch('dock', { radius: v >= 40 ? 9999 : v })),
        rngRow('Offset X', d.offsetX, -300, 300, 2, (v) => `${v}px`, (v) => patch('dock', { offsetX: v })),
        rngRow('Offset Y', d.offsetY, 0, 120, 2, (v) => `${v}px`, (v) => patch('dock', { offsetY: v })),
      ], btn('Reset Dock', () => { patch('dock', { ...DEF_DOCK }, { rerender: true }); toast('Dock reset to iOS pill defaults'); }, 'sm', 'reset')),
      ...group('Layout & Behavior', [
        togRow('Show Labels', 'Off = sleek icons-only capsule', d.showLabels, (v) => patch('dock', { showLabels: v })),
        togRow('Compact Mode', 'Tighter pill spacing', d.compact, (v) => patch('dock', { compact: v })),
        togRow('Full-Width Bar', 'Stretch across bottom viewport', d.fullWidth, (v) => patch('dock', { fullWidth: v })),
        togRow('Auto-Hide Dock', 'Collapse to mini pill', d.autoHide, (v) => patch('dock', { autoHide: v })),
        togRow('Lock Drag', 'Disable dragging the capsule', d.locked, (v) => patch('dock', { locked: v })),
        togRow('Hide Legacy 3-Dots Sidebar', 'Off restores the original site menu anytime', d.hideLegacySidebar, (v) => patch('dock', { hideLegacySidebar: v })),
        h('div', { class: 'ps-row col' }, [h('div', { class: 'ps-t', text: 'Settings Avatar URL' }), avIn]),
      ]),
    ];
  }

  function viewTools(st) {
    const br = PWSP.Bridge || {};
    const tools = [
      ['plus', '+ Add Batch (In-App)', () => safeCall(PWSP.BatchesPanel?.openAddBatchModal)],
      ['external', 'Open Add.html', () => (br.openAddBatch ? br.openAddBatch() : window.open('Add.html', '_self'))],
      ['chart', 'Study Dashboard', () => safeCall(br.openStudyDashboard)],
      ['timer', 'Study Timer', () => safeCall(br.openTimer)],
      ['support', 'Contact & Support', () => safeCall(br.openContact)],
      ['tv', 'Launch PRO OTT', () => (br.openProOtt ? br.openProOtt() : window.open('https://pi.studyparcham.site', '_blank', 'noopener'))],
      ['home', 'Legacy Sidebar', () => { safeCall(br.toggleMenu); toast('Toggled legacy sidebar'); }],
      ['settings', 'Legacy Settings', () => safeCall(br.openLegacySettings)],
      ['zap', 'Refresh Token', () => (typeof window.forceTokenRefresh === 'function' ? (window.forceTokenRefresh(), toast('Token refresh triggered', 'success')) : toast('Not available on this page', 'warning'))],
    ];
    return [
      ...group('Overview', [h('div', { class: 'ps-row col' }, h('div', { class: 'ps-stats' }, [
        h('div', { class: 'ps-stat' }, [h('b', { text: String((st.myBatches || []).length) }), h('span', { text: 'Batches' })]),
        h('div', { class: 'ps-stat' }, [h('b', { text: String(Object.keys(st.tracker?.batches || {}).length) }), h('span', { text: 'Tracked' })]),
        h('div', { class: 'ps-stat' }, [h('b', { text: String((st.history || []).length) }), h('span', { text: 'History' })]),
        h('div', { class: 'ps-stat' }, [h('b', { text: storageKb() }), h('span', { text: 'Storage' })]),
      ]))]),
      ...group('Quick Actions & Legacy Tools', [h('div', { class: 'ps-row col' }, h('div', { class: 'ps-tools' }, tools.map(([ic, lbl, fn]) => h('button', { type: 'button', class: 'ps-tool', onClick: () => safeCall(fn) }, [
        h('span', { html: icon(ic, 16), style: { color: 'var(--pa)', display: 'inline-flex' } }),
        h('span', { style: { fontSize: '.82em', fontWeight: '600' }, text: lbl }),
      ]))))]),
    ];
  }

  function viewBackup() {
    const getExp = () => (PWSP.Store?.exportJSON ? PWSP.Store.exportJSON() : JSON.stringify(S(), null, 2));
    const pre = h('textarea', { class: 'ps-ta mono', readonly: 'readonly', style: { display: showExport ? 'block' : 'none' } });
    if (showExport) pre.value = getExp();
    const impTa = h('textarea', { class: 'ps-ta mono', placeholder: 'Paste exported JSON here...', onInput: (e) => { draftJson = e.target.value; } });
    impTa.value = draftJson;
    const doImport = (raw) => {
      try {
        const parsed = JSON.parse(String(raw || '').trim());
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Expected JSON object');
        PWSP.Store?.importJSON ? PWSP.Store.importJSON(JSON.stringify(parsed)) : PWSP.Store?.update?.(() => parsed);
        applyAll(S()); draftJson = ''; toast('Config imported!', 'success'); render(rootEl);
      } catch (e) { toast(`Invalid JSON: ${e.message}`, 'error'); }
    };
    const file = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' }, onChange: () => {
      const f = file.files?.[0]; if (!f) return;
      const r = new FileReader(); r.onload = () => doImport(r.result); r.readAsText(f); file.value = '';
    } });
    return [
      ...group('Export', [h('div', { class: 'ps-row col' }, [h('div', { class: 'ps-btns' }, [
        btn('Export JSON', () => { const j = getExp(); pre.value = j; copyJson(j); downloadJson('pwsp-dock-config.json', j); toast('Copied & downloaded pwsp-dock-config.json', 'success'); }, 'pri', 'download'),
        btn(showExport ? 'Hide' : 'Preview', () => { showExport = !showExport; render(rootEl); }),
      ]), pre])]),
      ...group('Import', [h('div', { class: 'ps-row col' }, [impTa, h('div', { class: 'ps-btns' }, [btn('Import JSON', () => doImport(impTa.value), 'pri', 'check'), btn('Upload .json', () => file.click(), '', 'upload'), file])])]),
      ...group('Danger Zone', [h('div', { class: 'ps-row' }, [
        h('div', { class: 'ps-info' }, [h('div', { class: 'ps-t', text: 'Reset All Data' }), h('div', { class: 'ps-d', text: `Using ${storageKb()} in localStorage` })]),
        btn('Reset All', () => confirmBox('Reset All Settings?', 'Clears all local dock settings, batches, tracker & schedule.', () => { safeCall(PWSP.Store?.reset); applyAll(S()); draftJson = ''; toast('All settings reset', 'success'); render(rootEl); }), 'dng', 'trash'),
      ])]),
    ];
  }

  function render(container) {
    if (!container) return;
    injectStyles();
    rootEl = container;
    container.innerHTML = '';
    const views = { theme: viewTheme, background: viewBg, player: viewPlayer, dock: viewDock, tools: viewTools, backup: viewBackup };
    const nav = h('div', { class: 'ps-tabs' }, CATS.map(([id, lbl, ic]) => h('button', { type: 'button', class: `ps-tab${tab === id ? ' on' : ''}`, onClick: () => { tab = id; render(container); } }, [h('span', { html: icon(ic, 13), style: { display: 'inline-flex' } }), lbl])));
    container.appendChild(h('div', { class: 'ps-wrap', id: 'pwsp-settings-root' }, [nav, ...(views[tab] || viewTheme)(S())]));
  }

  PWSP.SettingsPanel = { init: injectStyles, render };
})();

/* Bootstrapper: wait politely for host shell before initializing (max 30s) */
(function bootstrapPWSP() {
  'use strict';

  var HOST_READY_SELECTOR = '#home-view, #sidebar, #all-batch-grid';
  var POLL_MS = 300;
  var MAX_TRIES = 100; // 30s
  var tries = 0;
  var timer = null;

  function initAll() {
    if (/\/player|player\.html|[?&](videoid|vurl|lectureid)=/i.test(window.location.href || '') || document.getElementById('custom-player-hub')) return;
    var PWSP = window.PWSP;
    if (!PWSP || PWSP.__pwspBootstrapped) return;
    PWSP.__pwspBootstrapped = true;

    var state = PWSP.Store && typeof PWSP.Store.getState === 'function'
      ? PWSP.Store.getState()
      : null;

    var order = ['Theme', 'Dock', 'BatchesPanel', 'TrackerPanel', 'SettingsPanel', 'PlayerHook'];
    for (var i = 0; i < order.length; i++) {
      var name = order[i];
      var mod = PWSP[name];
      if (!mod) continue;
      try {
        if (typeof mod.init === 'function') {
          mod.init(state);
        } else if (name === 'Theme') {
          if (typeof mod.applyTheme === 'function' && state) mod.applyTheme(state);
          if (typeof mod.applyBackground === 'function' && state) mod.applyBackground(state);
          if (typeof mod.startShuffleTimer === 'function') mod.startShuffleTimer();
        }
      } catch (err) {
        console.error('[PWSP] Init failed for ' + name + ':', err);
      }
    }
  }

  function tryBoot() {
    if (document.querySelector(HOST_READY_SELECTOR)) {
      if (timer) { clearInterval(timer); timer = null; }
      initAll();
      return true;
    }
    if (++tries >= MAX_TRIES && timer) {
      clearInterval(timer);
      timer = null;
    }
    return false;
  }

  function start() {
    if (tryBoot()) return;
    timer = setInterval(tryBoot, POLL_MS);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();

})();
