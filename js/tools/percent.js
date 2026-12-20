/* 퍼센트 · 증감률 · 할인율 계산기 */
(function () {
  'use strict';
  var T = window.DongguTools;
  var f = T.fmt;

  function plain(n) {
    var v = Number.isFinite(n) ? n : 0;
    return v.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
  }
  function signed(n) {
    var v = Number.isFinite(n) ? n : 0;
    var s = v.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
    return (v > 0 ? '+' : '') + s;
  }
  function statRows(rows) {
    return rows.map(function (r) {
      var cls = 'stat-row' + (r[0].indexOf('= ') === 0 ? ' total' : '');
      return '<div class="' + cls + '"><span class="k">' + r[0] + '</span><span class="v ' + (r[2] || '') + '">' + r[1] + '</span></div>';
    }).join('');
  }

  T.register({
    id: 'percent',
    icon: '📊',
    name: '퍼센트·증감률·할인율 계산기',
    tag: '생활 계산',
    desc: 'A의 B%, A에서 B로 몇 % 증감했는지, 정가에서 할인가까지 한 번에 계산해요.',
    keywords: '퍼센트 증감률 증가율 감소율 할인율 할인가 정가 비율 프로모션 세일',
    render: function (root, api) {
      root.innerHTML =
        '<div class="tabbar" role="tablist" aria-label="계산 종류">' +
          '<button type="button" class="tab-btn is-active" role="tab" data-tab="of" aria-selected="true">A의 B%</button>' +
          '<button type="button" class="tab-btn" role="tab" data-tab="change" aria-selected="false">증감률</button>' +
          '<button type="button" class="tab-btn" role="tab" data-tab="discount" aria-selected="false">할인가</button>' +
        '</div>' +
        '<div id="tab-of"></div>' +
        '<div id="tab-change" hidden></div>' +
        '<div id="tab-discount" hidden></div>';

      var ofRoot = root.querySelector('#tab-of');
      var changeRoot = root.querySelector('#tab-change');
      var discountRoot = root.querySelector('#tab-discount');

      /* ───────── ① A의 B% ───────── */
      ofRoot.innerHTML =
        '<div class="tool-layout">' +
          '<div class="panel">' +
            '<h2>값 입력</h2>' +
            '<div class="field-grid">' +
              '<div class="field">' +
                '<label for="pc-of-a">A (기준 값)</label>' +
                '<input type="number" id="pc-of-a" inputmode="decimal" min="0" step="1000" value="50000" />' +
              '</div>' +
              '<div class="field">' +
                '<label for="pc-of-b">B (%)</label>' +
                '<input type="number" id="pc-of-b" inputmode="decimal" min="0" step="1" value="15" />' +
              '</div>' +
            '</div>' +
            '<div class="preset-row" aria-label="퍼센트 빠른 선택">' +
              '<button type="button" class="preset-chip" data-pct="5">5%</button>' +
              '<button type="button" class="preset-chip" data-pct="10">10%</button>' +
              '<button type="button" class="preset-chip" data-pct="15">15%</button>' +
              '<button type="button" class="preset-chip" data-pct="20">20%</button>' +
              '<button type="button" class="preset-chip" data-pct="50">50%</button>' +
            '</div>' +
            '<div class="info-box">' +
              '<strong>이렇게 계산해요</strong>' +
              '<ul>' +
                '<li>A의 B% = A × B ÷ 100</li>' +
                '<li>B% 더한 값 = A × (1 + B ÷ 100)</li>' +
                '<li>B% 뺀 값 = A × (1 − B ÷ 100)</li>' +
              '</ul>' +
            '</div>' +
          '</div>' +
          '<div class="result-card">' +
            '<div class="result-main">' +
              '<div class="result-label" id="pc-of-label">A의 B%</div>' +
              '<div class="result-value" id="pc-of-main">-</div>' +
              '<div class="result-sub" id="pc-of-sub">-</div>' +
            '</div>' +
            '<div class="stat-list" id="pc-of-stats"></div>' +
            '<button type="button" class="btn btn-primary copy-btn" id="pc-of-copy">결과 복사</button>' +
            '<div class="note-small">원 단위·소수점 반올림은 화면에 표시된 자릿수를 기준으로 한 참고값이에요.</div>' +
          '</div>' +
        '</div>';

      var ofA = ofRoot.querySelector('#pc-of-a');
      var ofB = ofRoot.querySelector('#pc-of-b');
      var ofMain = ofRoot.querySelector('#pc-of-main');
      var ofSub = ofRoot.querySelector('#pc-of-sub');
      var ofLabel = ofRoot.querySelector('#pc-of-label');
      var ofStats = ofRoot.querySelector('#pc-of-stats');
      var lastOf = null;

      function calcOf() {
        var a = api.numVal(ofA);
        var b = api.numVal(ofB);
        var part = a * b / 100;
        var plus = a + part;
        var minus = a - part;

        ofLabel.textContent = plain(a) + '의 ' + plain(b) + '%';
        ofMain.textContent = plain(part);
        ofMain.className = 'result-value';
        ofSub.textContent = plain(a) + '의 ' + plain(b) + '%는 ' + plain(part) + '예요';
        ofStats.innerHTML = statRows([
          ['A (기준 값)', plain(a)],
          ['B (%)', plain(b) + '%'],
          ['A의 B%', plain(part)],
          ['A + B% (더한 값)', plain(plus)],
          ['A − B% (뺀 값)', plain(Math.max(0, minus))],
          ['= A의 B%', plain(part), 'pos']
        ]);
        lastOf = { a: a, b: b, part: part, plus: plus, minus: minus };
      }

      [ofA, ofB].forEach(function (el) {
        el.addEventListener('input', calcOf);
        el.addEventListener('change', calcOf);
      });
      ofRoot.querySelectorAll('[data-pct]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          ofB.value = btn.getAttribute('data-pct');
          calcOf();
        });
      });
      api.bindCopy(ofRoot.querySelector('#pc-of-copy'), function () {
        if (!lastOf) return '';
        return '【퍼센트 계산】\n' +
          plain(lastOf.a) + '의 ' + plain(lastOf.b) + '% = ' + plain(lastOf.part) + '\n' +
          '+ ' + plain(lastOf.b) + '%: ' + plain(lastOf.plus) + '\n' +
          '- ' + plain(lastOf.b) + '%: ' + plain(Math.max(0, lastOf.minus)) + '\n' +
          '(출처: 동구 실무·생활 계산기)';
      });

      /* ───────── ② 증감률 ───────── */
      changeRoot.innerHTML =
        '<div class="tool-layout">' +
          '<div class="panel">' +
            '<h2>값 입력</h2>' +
            '<div class="field-grid">' +
              '<div class="field">' +
                '<label for="pc-ch-a">A (이전 값)</label>' +
                '<input type="number" id="pc-ch-a" inputmode="decimal" step="100" value="8000" />' +
              '</div>' +
              '<div class="field">' +
                '<label for="pc-ch-b">B (이후 값)</label>' +
                '<input type="number" id="pc-ch-b" inputmode="decimal" step="100" value="10000" />' +
              '</div>' +
            '</div>' +
            '<div class="info-box">' +
              '<strong>이렇게 계산해요</strong>' +
              '<ul>' +
                '<li>증감률 (%) = (B − A) ÷ A × 100</li>' +
                '<li>차이가 +(플러스)면 증가율, −(마이너스)면 감소율이에요.</li>' +
                '<li>가격·매출·단가·수량 등 무엇이든 같은 방식으로 계산돼요.</li>' +
              '</ul>' +
            '</div>' +
          '</div>' +
          '<div class="result-card">' +
            '<div class="result-main">' +
              '<div class="result-label">증감률</div>' +
              '<div class="result-value" id="pc-ch-main">-</div>' +
              '<div class="result-sub" id="pc-ch-sub">-</div>' +
            '</div>' +
            '<div class="stat-list" id="pc-ch-stats"></div>' +
            '<div id="pc-ch-warn"></div>' +
            '<button type="button" class="btn btn-primary copy-btn" id="pc-ch-copy">결과 복사</button>' +
            '<div class="note-small">증감률은 이전 값(A)을 기준으로 계산해요. A가 0이면 계산할 수 없어요.</div>' +
          '</div>' +
        '</div>';

      var chA = changeRoot.querySelector('#pc-ch-a');
      var chB = changeRoot.querySelector('#pc-ch-b');
      var chMain = changeRoot.querySelector('#pc-ch-main');
      var chSub = changeRoot.querySelector('#pc-ch-sub');
      var chStats = changeRoot.querySelector('#pc-ch-stats');
      var chWarn = changeRoot.querySelector('#pc-ch-warn');
      var lastCh = null;

      function calcChange() {
        var a = api.numVal(chA);
        var b = api.numVal(chB);
        var diff = b - a;

        if (a === 0) {
          chMain.textContent = '-';
          chMain.className = 'result-value';
          chSub.textContent = '이전 값(A)이 0이면 증감률을 계산할 수 없어요.';
          chStats.innerHTML = statRows([
            ['A (이전 값)', plain(a)],
            ['B (이후 값)', plain(b)],
            ['차이 (B − A)', signed(diff)]
          ]);
          chWarn.innerHTML = '<div class="warn-box">이전 값(A)에 0이 아닌 값을 넣어 주세요.</div>';
          lastCh = null;
          return;
        }

        var rate = (diff / Math.abs(a)) * 100;
        var dir = diff > 0 ? '증가' : diff < 0 ? '감소' : '변화 없음';
        chMain.textContent = Math.abs(rate).toFixed(2).replace(/\.00$/, '') + '% ' + dir;
        chMain.className = 'result-value ' + (diff > 0 ? 'pos' : diff < 0 ? 'neg' : '');
        chSub.textContent = plain(a) + ' → ' + plain(b) + ' · 차이 ' + signed(diff) +
          (diff === 0 ? '' : ' (' + Math.abs(rate).toFixed(2).replace(/\.00$/, '') + '% ' + dir + ')');

        var ratio = (b / a) * 100;
        chStats.innerHTML = statRows([
          ['A (이전 값)', plain(a)],
          ['B (이후 값)', plain(b)],
          ['차이 (B − A)', signed(diff), diff > 0 ? 'pos' : diff < 0 ? 'neg' : ''],
          ['증감률', (rate > 0 ? '+' : '') + rate.toFixed(2).replace(/\.00$/, '') + '%'],
          ['B는 A의 몇 %', ratio.toFixed(2).replace(/\.00$/, '') + '%'],
          ['= ' + dir, (diff > 0 ? '+' : '') + Math.abs(rate).toFixed(2).replace(/\.00$/, '') + '%', diff > 0 ? 'pos' : diff < 0 ? 'neg' : '']
        ]);
        chWarn.innerHTML = '';
        lastCh = { a: a, b: b, diff: diff, rate: rate, dir: dir };
      }

      [chA, chB].forEach(function (el) {
        el.addEventListener('input', calcChange);
        el.addEventListener('change', calcChange);
      });
      api.bindCopy(changeRoot.querySelector('#pc-ch-copy'), function () {
        if (!lastCh) return '';
        return '【증감률 계산】\n' +
          plain(lastCh.a) + ' → ' + plain(lastCh.b) + '\n' +
          '차이: ' + signed(lastCh.diff) + '\n' +
          '증감률: ' + (lastCh.rate > 0 ? '+' : '') + lastCh.rate.toFixed(2).replace(/\.00$/, '') + '% (' + lastCh.dir + ')\n' +
          '(출처: 동구 실무·생활 계산기)';
      });

      /* ───────── ③ 할인가 ───────── */
      discountRoot.innerHTML =
        '<div class="tool-layout">' +
          '<div class="panel">' +
            '<h2>정가·할인율 입력</h2>' +
            '<div class="field-grid">' +
              '<div class="field">' +
                '<label for="pc-dc-price">정가 (할인 전 가격)</label>' +
                '<input type="number" id="pc-dc-price" inputmode="numeric" min="0" step="1000" value="39900" />' +
              '</div>' +
              '<div class="field">' +
                '<label for="pc-dc-rate">할인율 (%)</label>' +
                '<input type="number" id="pc-dc-rate" inputmode="decimal" min="0" max="100" step="1" value="30" />' +
              '</div>' +
            '</div>' +
            '<div class="preset-row" aria-label="할인율 빠른 선택">' +
              '<button type="button" class="preset-chip" data-rate="10">10%</button>' +
              '<button type="button" class="preset-chip" data-rate="20">20%</button>' +
              '<button type="button" class="preset-chip" data-rate="30">30%</button>' +
              '<button type="button" class="preset-chip" data-rate="50">50%</button>' +
              '<button type="button" class="preset-chip" data-rate="70">70%</button>' +
            '</div>' +
            '<div class="info-box">' +
              '<strong>이렇게 계산해요</strong>' +
              '<ul>' +
                '<li>할인 금액 = 정가 × 할인율 ÷ 100</li>' +
                '<li>할인가 = 정가 − 할인 금액 = 정가 × (1 − 할인율 ÷ 100)</li>' +
                '<li>쿠폰·세일·정율 인하 등에 그대로 써 볼 수 있어요.</li>' +
              '</ul>' +
            '</div>' +
          '</div>' +
          '<div class="result-card">' +
            '<div class="result-main">' +
              '<div class="result-label">할인 후 가격</div>' +
              '<div class="result-value pos" id="pc-dc-main">-</div>' +
              '<div class="result-sub" id="pc-dc-sub">-</div>' +
            '</div>' +
            '<div class="stat-list" id="pc-dc-stats"></div>' +
            '<div id="pc-dc-warn"></div>' +
            '<button type="button" class="btn btn-primary copy-btn" id="pc-dc-copy">결과 복사</button>' +
            '<div class="note-small">배송비·쿠폰 중복 할인·부가세 포함 여부에 따라 실제 결제 금액은 달라질 수 있어요.</div>' +
          '</div>' +
        '</div>';

      var dcPrice = discountRoot.querySelector('#pc-dc-price');
      var dcRate = discountRoot.querySelector('#pc-dc-rate');
      var dcMain = discountRoot.querySelector('#pc-dc-main');
      var dcSub = discountRoot.querySelector('#pc-dc-sub');
      var dcStats = discountRoot.querySelector('#pc-dc-stats');
      var dcWarn = discountRoot.querySelector('#pc-dc-warn');
      var lastDc = null;

      function calcDiscount() {
        var price = Math.max(0, api.numVal(dcPrice));
        var rateRaw = api.numVal(dcRate);
        var over = rateRaw < 0 || rateRaw > 100;
        var rate = Math.min(100, Math.max(0, rateRaw));
        var saved = price * rate / 100;
        var finalPrice = price - saved;

        dcMain.textContent = f.won(finalPrice);
        dcMain.className = 'result-value pos';
        dcSub.textContent = '절약 금액 ' + f.won(saved) + ' (정가의 ' + rate.toFixed(rate % 1 === 0 ? 0 : 2) + '%)';
        dcStats.innerHTML = statRows([
          ['정가', f.won(price)],
          ['할인율', rate.toFixed(rate % 1 === 0 ? 0 : 2) + '%'],
          ['− 할인 금액 (절약)', f.won(saved)],
          ['= 할인가 (결제 금액)', f.won(finalPrice), 'pos'],
          ['정가 대비 결제 비율', (price > 0 ? (finalPrice / price) * 100 : 0).toFixed(1) + '%']
        ]);
        dcWarn.innerHTML = over ? '<div class="warn-box">할인율은 0~100% 사이로 입력해 주세요.</div>' : '';
        lastDc = { price: price, rate: rate, saved: saved, finalPrice: finalPrice };
      }

      [dcPrice, dcRate].forEach(function (el) {
        el.addEventListener('input', calcDiscount);
        el.addEventListener('change', calcDiscount);
      });
      discountRoot.querySelectorAll('[data-rate]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          dcRate.value = btn.getAttribute('data-rate');
          calcDiscount();
        });
      });
      api.bindCopy(discountRoot.querySelector('#pc-dc-copy'), function () {
        if (!lastDc) return '';
        return '【할인가 계산】\n' +
          '정가: ' + f.won(lastDc.price) + ' / 할인율: ' + lastDc.rate.toFixed(lastDc.rate % 1 === 0 ? 0 : 2) + '%\n' +
          '절약 금액: ' + f.won(lastDc.saved) + '\n' +
          '할인가: ' + f.won(lastDc.finalPrice) + '\n' +
          '(출처: 동구 실무·생활 계산기)';
      });

      /* ───────── 탭 전환 ───────── */
      root.querySelectorAll('[data-tab]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var tab = btn.getAttribute('data-tab');
          root.querySelectorAll('[data-tab]').forEach(function (x) {
            var on = x === btn;
            x.classList.toggle('is-active', on);
            x.setAttribute('aria-selected', on ? 'true' : 'false');
          });
          ofRoot.hidden = tab !== 'of';
          changeRoot.hidden = tab !== 'change';
          discountRoot.hidden = tab !== 'discount';
        });
      });

      calcOf();
      calcChange();
      calcDiscount();
    }
  });
})();
