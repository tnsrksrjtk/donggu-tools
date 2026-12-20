/* 단위 변환기 — 면적 · 길이 · 무게 · 온도 */
(function () {
  'use strict';
  var T = window.DongguTools;

  var AREA_FACTOR = {
    pyeong: 400 / 121,   /* 1평 = 3.305785... ㎡ */
    sqm: 1,
    sqft: 0.09290304,
    ha: 10000
  };
  var LENGTH_FACTOR = {
    mm: 0.001,
    cm: 0.01,
    m: 1,
    km: 1000,
    inch: 0.0254,
    ft: 0.3048
  };
  var WEIGHT_FACTOR = {
    kg: 1,
    g: 0.001,
    lb: 0.45359237,
    oz: 0.028349523125
  };

  var CATS = {
    area: {
      label: '면적',
      defFrom: 'pyeong',
      defTo: 'sqm',
      defVal: 24,
      units: [
        { id: 'pyeong', sym: '평', label: '평' },
        { id: 'sqm', sym: '㎡', label: '㎡ (제곱미터)' },
        { id: 'sqft', sym: 'ft²', label: 'ft² (제곱피트)' },
        { id: 'ha', sym: 'ha', label: 'ha (헥타르)' }
      ],
      factor: AREA_FACTOR,
      guide: ['1평 = 3.305785㎡ (정확히 400/121㎡)', '1㎡ = 0.3025평', '1ft² = 0.09290304㎡']
    },
    length: {
      label: '길이',
      defFrom: 'inch',
      defTo: 'cm',
      defVal: 1,
      units: [
        { id: 'mm', sym: 'mm', label: 'mm (밀리미터)' },
        { id: 'cm', sym: 'cm', label: 'cm (센티미터)' },
        { id: 'm', sym: 'm', label: 'm (미터)' },
        { id: 'km', sym: 'km', label: 'km (킬로미터)' },
        { id: 'inch', sym: 'inch', label: 'inch (인치)' },
        { id: 'ft', sym: 'ft', label: 'ft (피트)' }
      ],
      factor: LENGTH_FACTOR,
      guide: ['1inch = 2.54cm = 25.4mm', '1ft = 30.48cm = 12inch', '1m = 100cm = 1,000mm']
    },
    weight: {
      label: '무게',
      defFrom: 'kg',
      defTo: 'lb',
      defVal: 1,
      units: [
        { id: 'kg', sym: 'kg', label: 'kg (킬로그램)' },
        { id: 'g', sym: 'g', label: 'g (그램)' },
        { id: 'lb', sym: 'lb', label: 'lb (파운드)' },
        { id: 'oz', sym: 'oz', label: 'oz (온스)' }
      ],
      factor: WEIGHT_FACTOR,
      guide: ['1kg = 2.20462lb = 1,000g', '1lb = 453.59237g = 16oz', '1oz = 28.3495g']
    },
    temp: {
      label: '온도',
      defFrom: 'c',
      defTo: 'f',
      defVal: 25,
      units: [
        { id: 'c', sym: '°C', label: '°C (섭씨)' },
        { id: 'f', sym: '°F', label: '°F (화씨)' },
        { id: 'k', sym: 'K', label: 'K (켈빈)' }
      ],
      special: true,
      guide: ['0°C = 32°F = 273.15K', '100°C = 212°F', '°F = °C × 1.8 + 32']
    }
  };
  var CAT_ORDER = ['area', 'length', 'weight', 'temp'];

  function tempToC(unit, v) {
    if (unit === 'c') return v;
    if (unit === 'f') return (v - 32) * 5 / 9;
    return v - 273.15;
  }
  function tempFromC(unit, c) {
    if (unit === 'c') return c;
    if (unit === 'f') return c * 9 / 5 + 32;
    return c + 273.15;
  }
  function convert(catId, fromId, toId, value) {
    var cat = CATS[catId];
    if (cat.special) return tempFromC(toId, tempToC(fromId, value));
    var base = value * cat.factor[fromId];
    return base / cat.factor[toId];
  }
  function fmtUnit(v) {
    if (!Number.isFinite(v)) return '-';
    var a = Math.abs(v);
    var d = a >= 1000 ? 2 : a >= 1 ? 4 : 6;
    var s = v.toLocaleString('ko-KR', { maximumFractionDigits: d });
    /* 아주 작은 값이 0으로 반올림되면 유효숫자로 다시 표시 */
    if (v !== 0 && Number(s.replace(/,/g, '')) === 0) {
      s = v.toPrecision(4).replace(/\.?0+$/, '');
    }
    return s;
  }
  function unitSym(catId, unitId) {
    var list = CATS[catId].units;
    for (var i = 0; i < list.length; i++) if (list[i].id === unitId) return list[i].sym;
    return '';
  }
  function statRows(rows) {
    return rows.map(function (r) {
      return '<div class="stat-row"><span class="k">' + r[0] + '</span><span class="v ' + (r[2] || '') + '">' + r[1] + '</span></div>';
    }).join('');
  }

  T.register({
    id: 'unit-convert',
    icon: '📐',
    name: '단위 변환기',
    tag: '생활 변환',
    desc: '평 ↔ ㎡, inch ↔ cm ↔ mm ↔ m, kg ↔ g ↔ lb ↔ oz와 온도까지 실무·생활에서 바로 바꿔 보세요.',
    keywords: '단위 변환 평수 평 ㎡ 제곱미터 인치 cm mm m 무게 kg g lb oz 파운드 온스 온도 화씨 섭씨 켈빈',
    render: function (root, api) {
      var catId = 'area';

      root.innerHTML =
        '<div class="segmented" id="uc-cats" role="group" aria-label="단위 종류" style="margin-bottom:16px;max-width:560px;">' +
          CAT_ORDER.map(function (id, i) {
            return '<button type="button" class="seg-btn' + (i === 0 ? ' is-active' : '') + '" data-cat="' + id + '">' + CATS[id].label + '</button>';
          }).join('') +
        '</div>' +
        '<div class="tool-layout">' +
          '<div class="panel">' +
            '<h2>변환할 값 입력</h2>' +
            '<div class="field">' +
              '<label for="uc-value">값</label>' +
              '<input type="number" id="uc-value" inputmode="decimal" step="any" value="24" />' +
            '</div>' +
            '<div class="field-grid">' +
              '<div class="field">' +
                '<label for="uc-from">변환 전 단위</label>' +
                '<select id="uc-from"></select>' +
              '</div>' +
              '<div class="field">' +
                '<label for="uc-to">변환 후 단위</label>' +
                '<select id="uc-to"></select>' +
              '</div>' +
            '</div>' +
            '<div class="btn-row">' +
              '<button type="button" class="btn btn-ghost" id="uc-swap">⇄ 단위 방향 바꾸기</button>' +
            '</div>' +
            '<div class="info-box" id="uc-guide"></div>' +
          '</div>' +
          '<div class="result-card">' +
            '<div class="result-main">' +
              '<div class="result-label" id="uc-label">변환 결과</div>' +
              '<div class="result-value" id="uc-main">-</div>' +
              '<div class="result-sub" id="uc-sub">-</div>' +
            '</div>' +
            '<div class="stat-list" id="uc-stats"></div>' +
            '<button type="button" class="btn btn-primary copy-btn" id="uc-copy">결과 복사</button>' +
            '<div class="note-small">환산 계수는 국제표준 기준이에요. 1평 = 400/121㎡(약 3.305785㎡), 1inch = 2.54cm, 1lb = 0.45359237kg.</div>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var catsEl = $('uc-cats'), valEl = $('uc-value'), fromEl = $('uc-from'), toEl = $('uc-to');
      var mainEl = $('uc-main'), subEl = $('uc-sub'), labelEl = $('uc-label'), statsEl = $('uc-stats'), guideEl = $('uc-guide');
      var last = null;

      function fillUnits() {
        var cat = CATS[catId];
        var opts = cat.units.map(function (u) {
          return '<option value="' + u.id + '">' + u.label + '</option>';
        }).join('');
        fromEl.innerHTML = opts;
        toEl.innerHTML = opts;
        fromEl.value = cat.defFrom;
        toEl.value = cat.defTo === cat.defFrom ? cat.units[1].id : cat.defTo;
        guideEl.innerHTML = '<strong>' + cat.label + ' 자주 쓰는 환산</strong><ul>' +
          cat.guide.map(function (g) { return '<li>' + g + '</li>'; }).join('') + '</ul>';
      }

      function swapIfSame() {
        if (fromEl.value === toEl.value) {
          var other = CATS[catId].units.filter(function (u) { return u.id !== fromEl.value; })[0];
          if (other) toEl.value = other.id;
        }
      }

      function calc() {
        var cat = CATS[catId];
        swapIfSame();
        var fromId = fromEl.value, toId = toEl.value;
        var raw = valEl.value;
        var value = parseFloat(String(raw).replace(/,/g, '').trim());
        if (!Number.isFinite(value)) value = 0;

        var result = convert(catId, fromId, toId, value);
        var fromSym = unitSym(catId, fromId), toSym = unitSym(catId, toId);

        labelEl.textContent = cat.label + ' 변환 결과';
        mainEl.textContent = fmtUnit(result) + ' ' + toSym;
        subEl.textContent = fmtUnit(value) + ' ' + fromSym + ' = ' + fmtUnit(result) + ' ' + toSym;

        var rows = cat.units.map(function (u) {
          var v = u.id === fromId ? value : convert(catId, fromId, u.id, value);
          var extra = u.id === fromId ? '  ← 입력값' : '';
          return [u.label + extra, fmtUnit(v) + ' ' + u.sym, u.id === toId ? 'pos' : ''];
        });
        statsEl.innerHTML = statRows(rows);

        last = { cat: cat.label, value: value, fromSym: fromSym, toSym: toSym, result: result, rows: rows };
      }

      catsEl.querySelectorAll('[data-cat]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var prevCat = catId;
          catId = btn.getAttribute('data-cat');
          if (catId === prevCat) return;
          catsEl.querySelectorAll('[data-cat]').forEach(function (x) {
            x.classList.toggle('is-active', x === btn);
          });
          fillUnits();
          if (String(valEl.value).trim() === String(CATS[prevCat].defVal)) valEl.value = String(CATS[catId].defVal);
          calc();
        });
      });

      valEl.addEventListener('input', calc);
      valEl.addEventListener('change', calc);
      fromEl.addEventListener('change', calc);
      toEl.addEventListener('change', calc);
      $('uc-swap').addEventListener('click', function () {
        var a = fromEl.value;
        fromEl.value = toEl.value;
        toEl.value = a;
        calc();
        api.toast('변환 방향을 바꿨어요');
      });

      api.bindCopy($('uc-copy'), function () {
        if (!last) return '';
        return '【단위 변환 · ' + last.cat + '】\n' +
          fmtUnit(last.value) + ' ' + last.fromSym + ' = ' + fmtUnit(last.result) + ' ' + last.toSym + '\n' +
          last.rows.filter(function (r) { return r[0].indexOf('입력값') === -1; }).map(function (r) {
            return '· ' + r[0] + ': ' + r[1];
          }).join('\n') + '\n' +
          '(출처: 동구 실무·생활 계산기)';
      });

      fillUnits();
      calc();
    }
  });
})();
