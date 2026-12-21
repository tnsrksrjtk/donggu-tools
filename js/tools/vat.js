/* 부가세 · 공급가액 계산기 */
(function () {
  'use strict';
  var T = window.DongguTools;
  var f = T.fmt;

  function roundWon(n) { return Math.round(n); }

  T.register({
    id: 'vat',
    icon: '🧮',
    name: '부가세 · 공급가액 계산기',
    tag: '사업·세무',
    desc: '합계액 ↔ 공급가액·부가세 양방향 계산',
    keywords: '부가세 VAT 공급가액 합계액 세금계산서 계산서 10%',
    render: function (root, api) {
      root.innerHTML =
        '<div class="tool-layout">' +
          '<div class="panel">' +
            '<h2>금액 입력</h2>' +
            '<div class="field">' +
              '<label for="vt-total">합계액 (부가세 포함)</label>' +
              '<input type="number" id="vt-total" inputmode="numeric" min="0" step="1000" value="1100000" />' +
            '</div>' +
            '<div class="field">' +
              '<label for="vt-supply">공급가액 (부가세 제외)</label>' +
              '<input type="number" id="vt-supply" inputmode="numeric" min="0" step="1000" value="1000000" />' +
              '<span class="hint">어느 쪽을 고쳐도 반대쪽 자동 계산</span>' +
            '</div>' +
            '<div class="field">' +
              '<label for="vt-rate">부가세율 (%)</label>' +
              '<input type="number" id="vt-rate" inputmode="decimal" min="0" max="100" step="0.1" value="10" />' +
              '<div class="preset-row">' +
                '<button type="button" class="preset-chip" data-rate="10">일반 10%</button>' +
                '<button type="button" class="preset-chip" data-rate="0">면세 0%</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="result-card">' +
            '<div class="result-main">' +
              '<div class="result-label">부가세</div>' +
              '<div class="result-value" id="vt-vat">-</div>' +
              '<div class="result-sub" id="vt-vat-sub">-</div>' +
            '</div>' +
            '<div class="stat-list" id="vt-stats"></div>' +
            '<button type="button" class="btn btn-primary copy-btn" id="vt-copy">결과 복사</button>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var totalEl = $('vt-total'), supplyEl = $('vt-supply'), rateEl = $('vt-rate');
      var vatEl = $('vt-vat'), vatSub = $('vt-vat-sub'), stats = $('vt-stats');
      var last = null;

      function setBoth(supply) {
        var rate = Math.max(0, api.numVal(rateEl)) / 100;
        supply = Math.max(0, supply);
        var vat = roundWon(supply * rate);
        var total = supply + vat;
        supplyEl.value = supply > 0 ? String(roundWon(supply)) : '';
        totalEl.value = total > 0 ? String(total) : '';
        render(supply, vat, total, rate);
      }

      function fromTotal(total) {
        var rate = Math.max(0, api.numVal(rateEl)) / 100;
        total = Math.max(0, total);
        var supply = rate > 0 ? roundWon(total / (1 + rate)) : total;
        var vat = total - supply;
        supplyEl.value = supply > 0 ? String(supply) : '';
        render(supply, vat, total, rate);
      }

      function render(supply, vat, total, rate) {
        vatEl.textContent = f.won(vat);
        vatSub.textContent = '합계액 ' + f.won(total) + ' · 공급가액 ' + f.won(supply);
        var rows = [
          ['공급가액', f.won(supply)],
          ['부가세 (' + (rate * 100).toFixed(rate * 100 % 1 === 0 ? 0 : 1) + '%)', f.won(vat)],
          ['= 합계액', f.won(total)]
        ];
        stats.innerHTML = rows.map(function (r) {
          var cls = 'stat-row' + (r[0].indexOf('= ') === 0 ? ' total' : '');
          return '<div class="' + cls + '"><span class="k">' + r[0] + '</span><span class="v">' + r[1] + '</span></div>';
        }).join('');
        last = { supply: supply, vat: vat, total: total, rate: rate };
      }

      totalEl.addEventListener('input', function () {
        fromTotal(api.numVal(totalEl));
      });
      supplyEl.addEventListener('input', function () {
        setBoth(api.numVal(supplyEl));
      });
      rateEl.addEventListener('input', function () {
        if (totalEl.value.trim() !== '' && supplyEl.value.trim() === '') {
          fromTotal(api.numVal(totalEl));
        } else if (supplyEl.value.trim() !== '') {
          setBoth(api.numVal(supplyEl));
        }
      });
      root.querySelectorAll('[data-rate]').forEach(function (b) {
        b.addEventListener('click', function () {
          rateEl.value = b.getAttribute('data-rate');
          if (document.activeElement === totalEl || supplyEl.value.trim() === '') fromTotal(api.numVal(totalEl));
          else setBoth(api.numVal(supplyEl));
        });
      });

      api.bindCopy($('vt-copy'), function () {
        if (!last) return '';
        return '【부가세 계산】\n' +
          '공급가액: ' + f.won(last.supply) + '\n' +
          '부가세: ' + f.won(last.vat) + '\n' +
          '합계액: ' + f.won(last.total) + '\n' +
          '(출처: 동구 생활 계산기)';
      });

      setBoth(1000000);
    }
  });
})();
