/* =========================================================
   동구 생활 계산기 — 공통 앱 (라우팅 · 최근 도구 · 복사)
   ========================================================= */
(function () {
  'use strict';

  /* ── GA4 이벤트 도우미 (태그가 없거나 차단돼도 오류 없이 통과) ── */
  function gaEvent(name, params) {
    try {
      if (typeof window.gtag === 'function') window.gtag('event', name, params || {});
    } catch (e) {}
  }

  var tools = [];
  var cleanups = [];
  var RECENT_KEY = 'donggu-tools-recent';
  var DEFAULT_TITLE = '동구 생활 계산기 — 1인 사업자·직장인 무료 계산기 11종 (2027년 기준)';
  var toastTimer = null;

  /* ── 홈 도구 분류 (탭) ── */
  var CATEGORIES = [
    { id: 'all', label: '전체', icon: '' },
    { id: 'business', label: '사업·판매', icon: '💼' },
    { id: 'payroll', label: '급여·세금', icon: '💰' },
    { id: 'finance', label: '금융·일정', icon: '🏦' },
    { id: 'life', label: '생활·변환', icon: '🛠️' }
  ];
  var TOOL_CATS = {
    'margin': 'business',
    'vat': 'business',
    'salary': 'payroll',
    'severance': 'payroll',
    'yearend-tax': 'payroll',
    'weekly-unemployment': 'payroll',
    'loan': 'finance',
    'business-days': 'finance',
    'percent': 'life',
    'unit-convert': 'life',
    'image-compress': 'life'
  };
  var TOOL_ORDER = ['margin', 'vat', 'salary', 'severance', 'yearend-tax', 'weekly-unemployment',
    'loan', 'business-days', 'percent', 'unit-convert', 'image-compress'];
  var activeCat = 'all';

  /* ── 포맷 도우미 ── */
  var fmt = {
    won: function (n) {
      var v = Number.isFinite(n) ? Math.round(n) : 0;
      return (v < 0 ? '-' : '') + Math.abs(v).toLocaleString('ko-KR') + '원';
    },
    num: function (n, maxDigits) {
      var v = Number.isFinite(n) ? n : 0;
      var d = typeof maxDigits === 'number' ? maxDigits : 0;
      return v.toLocaleString('ko-KR', { maximumFractionDigits: d });
    },
    pct: function (n, digits) {
      var v = Number.isFinite(n) ? n : 0;
      var d = typeof digits === 'number' ? digits : 1;
      return v.toFixed(d) + '%';
    },
    bytes: function (b) {
      if (!Number.isFinite(b) || b < 0) return '-';
      if (b < 1024) return b + ' B';
      if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
      return (b / 1024 / 1024).toFixed(2) + ' MB';
    }
  };

  function numVal(el) {
    if (!el) return 0;
    var n = parseFloat(String(el.value).replace(/,/g, '').trim());
    return Number.isFinite(n) ? n : 0;
  }

  /* ── 토스트 & 복사 ── */
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('is-show');
    }, 2200);
  }

  function copyText(text) {
    if (!text) return Promise.resolve(false);
    var done = function (ok) {
      toast(ok ? '결과를 복사했어요' : '복사에 실패했어요 — 길게 눌러 복사해 주세요');
      return ok;
    };
    try {
      if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text).then(function () {
          return done(true);
        }).catch(function () {
          return done(legacyCopy(text));
        });
      }
    } catch (e) { /* fall through */ }
    return Promise.resolve(done(legacyCopy(text)));
  }

  function legacyCopy(text) {
    var ok = false;
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.left = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      ok = document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (e) { ok = false; }
    return ok;
  }

  function bindCopy(btn, getText) {
    if (!btn) return;
    btn.addEventListener('click', function () {
      var text = '';
      try { text = getText(); } catch (e) { text = ''; }
      copyText(String(text || ''));
    });
  }

  function onCleanup(fn) {
    if (typeof fn === 'function') cleanups.push(fn);
  }

  function runCleanups() {
    while (cleanups.length) {
      var fn = cleanups.pop();
      try { fn(); } catch (e) { /* ignore */ }
    }
  }

  /* ── 도구 등록 ── */
  function register(tool) {
    if (tool && tool.id) tools.push(tool);
  }

  /* ── 최근 사용 도구 (localStorage) ── */
  function readRecent() {
    try {
      var raw = localStorage.getItem(RECENT_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return [];
      return arr.filter(function (id) {
        return tools.some(function (t) { return t.id === id; });
      });
    } catch (e) { return []; }
  }

  function addRecent(id) {
    var list = readRecent().filter(function (x) { return x !== id; });
    list.unshift(id);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 6))); } catch (e) { /* ignore */ }
  }

  function renderRecent() {
    var section = document.getElementById('recent-section');
    var strip = document.getElementById('recent-strip');
    if (!section || !strip) return;
    var ids = readRecent();
    if (!ids.length) {
      section.hidden = true;
      strip.innerHTML = '';
      return;
    }
    strip.innerHTML = '';
    ids.forEach(function (id) {
      var t = tools.filter(function (x) { return x.id === id; })[0];
      if (!t) return;
      var a = document.createElement('a');
      a.className = 'recent-chip';
      a.href = '#/tool/' + t.id;
      a.innerHTML = '<span class="r-ico" aria-hidden="true">' + t.icon + '</span><span>' + t.name + '</span>';
      strip.appendChild(a);
    });
    section.hidden = false;
  }

  /* ── 홈 도구 카드 ── */
  function catOf(tool) {
    return TOOL_CATS[tool.id] || 'life';
  }

  function makeCard(t) {
    var a = document.createElement('a');
    a.className = 'tool-card';
    a.href = '#/tool/' + t.id;
    a.dataset.id = t.id;
    a.dataset.cat = catOf(t);
    a.dataset.search = [t.name, t.tag || '', t.desc || '', t.keywords || ''].join(' ').toLowerCase();
    a.innerHTML =
      '<div class="card-top">' +
        '<span class="t-icon" aria-hidden="true">' + t.icon + '</span>' +
        '<span class="tag">' + t.tag + '</span>' +
      '</div>' +
      '<h3>' + t.name + '</h3>' +
      '<p>' + t.desc + '</p>';
    return a;
  }

  /* ── 홈: 분류 탭 + 카테고리별 카드 그룹 ── */
  function buildTabs() {
    var bar = document.getElementById('cat-tabs');
    if (!bar) return;
    bar.innerHTML = '';
    CATEGORIES.forEach(function (cat) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cat-tab';
      btn.dataset.cat = cat.id;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', cat.id === activeCat ? 'true' : 'false');
      if (cat.id === activeCat) btn.classList.add('is-active');
      btn.innerHTML = (cat.icon ? '<span class="c-ico" aria-hidden="true">' + cat.icon + '</span>' : '') + cat.label;
      btn.addEventListener('click', function () {
        setActiveCat(cat.id);
        gaEvent('select_category', { category_id: cat.id, category_name: cat.label });
      });
      bar.appendChild(btn);
    });
  }

  function buildGroups() {
    var wrap = document.getElementById('tool-groups');
    if (!wrap) return;
    wrap.innerHTML = '';
    CATEGORIES.forEach(function (cat) {
      if (cat.id === 'all') return;
      var list = tools.filter(function (t) { return catOf(t) === cat.id; }).sort(function (a, b) {
        return TOOL_ORDER.indexOf(a.id) - TOOL_ORDER.indexOf(b.id);
      });
      if (!list.length) return;
      var section = document.createElement('section');
      section.className = 'tool-group';
      section.dataset.cat = cat.id;
      section.setAttribute('aria-label', cat.label);
      var head = document.createElement('div');
      head.className = 'group-head';
      head.innerHTML = '<h3 class="group-title"><span class="g-ico" aria-hidden="true">' + cat.icon + '</span>' + cat.label + '</h3>';
      var grid = document.createElement('div');
      grid.className = 'tool-grid';
      list.forEach(function (t) { grid.appendChild(makeCard(t)); });
      section.appendChild(head);
      section.appendChild(grid);
      wrap.appendChild(section);
    });
  }

  function syncTabs() {
    document.querySelectorAll('#cat-tabs .cat-tab').forEach(function (btn) {
      var on = btn.dataset.cat === activeCat;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  function setActiveCat(id) {
    activeCat = id;
    var input = document.getElementById('tool-search');
    if (input && input.value.trim()) input.value = '';
    syncTabs();
    applyFilter();
  }

  function currentQuery() {
    var input = document.getElementById('tool-search');
    return input ? input.value.trim().toLowerCase() : '';
  }

  function applyFilter() {
    var q = currentQuery();
    var shown = 0;
    document.querySelectorAll('#tool-groups .tool-card').forEach(function (card) {
      var match = (!q || (card.dataset.search || '').indexOf(q) !== -1) &&
        (activeCat === 'all' || card.dataset.cat === activeCat);
      card.hidden = !match;
      if (match) shown++;
    });
    document.querySelectorAll('#tool-groups .tool-group').forEach(function (group) {
      var any = false;
      group.querySelectorAll('.tool-card').forEach(function (card) { if (!card.hidden) any = true; });
      group.hidden = !any;
      var head = group.querySelector('.group-head');
      if (head) head.hidden = activeCat !== 'all';
    });
    var empty = document.getElementById('search-empty');
    if (empty) empty.hidden = shown !== 0;
  }

  function bindSearch() {
    var input = document.getElementById('tool-search');
    if (!input) return;
    input.addEventListener('input', function () {
      if (input.value.trim() && activeCat !== 'all') {
        activeCat = 'all';
        syncTabs();
      }
      applyFilter();
    });
  }

  /* ── 스크롤 도우미 ── */
  function scrollTopInstant() {
    var html = document.documentElement;
    var prev = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);
    html.style.scrollBehavior = prev;
  }

  /* ── 라우팅 ── */
  function showHome() {
    runCleanups();
    var home = document.getElementById('home-view');
    var view = document.getElementById('tool-view');
    if (home) home.hidden = false;
    if (view) view.hidden = true;
    document.title = DEFAULT_TITLE;
    renderRecent();
    scrollTopInstant();
  }

  function showTool(tool) {
    runCleanups();
    var home = document.getElementById('home-view');
    var view = document.getElementById('tool-view');
    var head = document.getElementById('tool-head');
    var body = document.getElementById('tool-body');
    if (!view || !head || !body) return;
    gaEvent('select_tool', { tool_id: tool.id, tool_name: tool.name });
    if (home) home.hidden = true;
    view.hidden = false;

    document.title = tool.name + ' · 동구 생활 계산기';
    head.innerHTML =
      '<span class="th-icon" aria-hidden="true">' + tool.icon + '</span>' +
      '<div><h1>' + tool.name + '</h1><p>' + tool.desc + '</p></div>';
    body.innerHTML = '';

    addRecent(tool.id);

    try {
      tool.render(body, api);
    } catch (e) {
      body.innerHTML = '<div class="panel"><div class="warn-box">도구를 불러오는 중 문제가 생겼어요. 새로고침 후 다시 시도해 주세요.</div></div>';
      if (window.console && console.error) console.error(e);
    }
    scrollTopInstant();
  }

  function route() {
    var hash = location.hash || '#/';
    var m = hash.match(/^#\/tool\/([A-Za-z0-9_-]+)/);
    var tool = null;
    if (m) {
      tool = tools.filter(function (t) { return t.id === m[1]; })[0] || null;
    }
    if (tool) showTool(tool);
    else showHome();
  }

  function init() {
    buildTabs();
    buildGroups();
    bindSearch();
    document.querySelectorAll('[data-scroll="tools"]').forEach(function (a) {
      a.addEventListener('click', function () {
        setTimeout(function () {
          var home = document.getElementById('home-view');
          var el = document.getElementById('tools');
          if (el && home && !home.hidden) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 90);
      });
    });
    window.addEventListener('hashchange', route);
    window.addEventListener('beforeunload', runCleanups);
    route();
  }

  var api = {
    fmt: fmt,
    numVal: numVal,
    copy: copyText,
    toast: toast,
    bindCopy: bindCopy,
    onCleanup: onCleanup
  };

  window.DongguTools = {
    register: register,
    getTools: function () { return tools.slice(); },
    fmt: fmt,
    copy: copyText,
    toast: toast,
    bindCopy: bindCopy,
    onCleanup: onCleanup
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
