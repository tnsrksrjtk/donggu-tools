/* 판매자 마진·수수료 계산기 */
(function () {
  'use strict';
  var T = window.DongguTools;
  var f = T.fmt;

  var PRESETS = {
    coupang: { label: '쿠팡', fee: 10.8, ship: 3000, note: '쿠팡 판매자 기준 — 카테고리별 판매 수수료(대략 4~11%)의 평균적인 값으로 잡았어요. 실제 수수료는 카테고리·판매 방식에 따라 다릅니다.' },
    smart: { label: '스마트스토어', fee: 5.63, ship: 3000, note: '스마트스토어 기준 — 네이버쇼핑 매출연동 수수료(2%)와 결제·매출 연동 비용을 합친 대략적인 기본값입니다. 실제 요율은 판매 방식·연동 채널에 따라 다릅니다.' },
    marpple: { label: '마플샵', fee: 0, ship: 0, note: '마플샵 기준 — 판매가에서 제작 원가를 뺀 금액이 크리에이터 수익이에요. 원가 칸에 제작 원가를 넣고 수수료율은 0으로 두면 됩니다. (배송비는 고객 부담이 기본)' },
    etc: { label: '직접 입력', fee: 0, ship: 0, note: '수수료율과 배송비를 직접 넣어 계산하세요.' }
  };

  T.register({
    id: 'margin',
    icon: '💰',
    name: '판매자 마진·수수료 계산기',
    tag: '판매·부업',
    desc: '판매가·원가·수수료·배송비를 넣으면 순이익과 마진율, 손익분기 판매수량까지 바로 계산해요.',
    keywords: '쿠팡 스마트스토어 마플샵 수수료 마진 순이익 부업 판매',
    render: function (root, api) {
      root.innerHTML =
        '<div class="tool-layout">' +
          '<div class="panel">' +
            '<h2>판매 조건 입력</h2>' +
            '<div class="field">' +
              '<label>판매 채널</label>' +
              '<select id="mg-preset" aria-label="판매 채널 선택">' +
                '<option value="coupang">쿠팡 (판매자)</option>' +
                '<option value="smart">스마트스토어</option>' +
                '<option value="marpple">마플샵 (크리에이터)</option>' +
                '<option value="etc">직접 입력</option>' +
              '</select>' +
              '<span class="hint" id="mg-note"></span>' +
            '</div>' +
            '<div class="field-grid">' +
              '<div class="field">' +
                '<label for="mg-price">판매가 (개당)</label>' +
                '<input type="number" id="mg-price" inputmode="numeric" min="0" step="100" value="19900" />' +
              '</div>' +
              '<div class="field">' +
                '<label for="mg-cost">원가 · 매입가 (개당)</label>' +
                '<input type="number" id="mg-cost" inputmode="numeric" min="0" step="100" value="8900" />' +
              '</div>' +
              '<div class="field">' +
                '<label for="mg-fee">판매 수수료율 (%)</label>' +
                '<input type="number" id="mg-fee" inputmode="decimal" min="0" max="100" step="0.01" value="10.8" />' +
              '</div>' +
              '<div class="field">' +
                '<label for="mg-ship">내가 부담하는 배송비</label>' +
                '<input type="number" id="mg-ship" inputmode="numeric" min="0" step="100" value="3000" />' +
              '</div>' +
              '<div class="field">' +
                '<label for="mg-etc">기타 비용 (포장·광고 등)</label>' +
                '<input type="number" id="mg-etc" inputmode="numeric" min="0" step="100" value="0" />' +
              '</div>' +
              '<div class="field">' +
                '<label for="mg-fixed">월 고정비 (선택)</label>' +
                '<input type="number" id="mg-fixed" inputmode="numeric" min="0" step="1000" value="0" />' +
                '<span class="hint">손익분기 판매수량 계산에 써요.</span>' +
              '</div>' +
            '</div>' +
            '<label class="check-line" for="mg-vat">' +
              '<input type="checkbox" id="mg-vat" checked />' +
              '<span>판매가에 부가세(10%)가 포함되어 있어요 <span class="hint" style="display:inline;margin:0;">— 체크하면 공급가액 기준으로 계산해요.</span></span>' +
            '</label>' +
            '<div class="btn-row">' +
              '<button type="button" class="btn btn-ghost" id="mg-reset">기본값으로</button>' +
            '</div>' +
          '</div>' +
          '<div class="result-card">' +
            '<div class="result-main">' +
              '<div class="result-label">개당 순이익</div>' +
              '<div class="result-value pos" id="mg-profit">-</div>' +
              '<div class="result-sub" id="mg-margin-sub">-</div>' +
            '</div>' +
            '<div class="stat-list" id="mg-stats"></div>' +
            '<div id="mg-warn"></div>' +
            '<button type="button" class="btn btn-primary copy-btn" id="mg-copy">결과 복사</button>' +
            '<div class="note-small">수수료율·배송비는 채널마다, 카테고리마다 달라요. 실제 정산 금액과 다를 수 있으니 참고용으로만 사용하세요.</div>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var els = {
        preset: $('mg-preset'), note: $('mg-note'),
        price: $('mg-price'), cost: $('mg-cost'), fee: $('mg-fee'),
        ship: $('mg-ship'), etc: $('mg-etc'), fixed: $('mg-fixed'), vat: $('mg-vat'),
        profit: $('mg-profit'), marginSub: $('mg-margin-sub'), stats: $('mg-stats'),
        warn: $('mg-warn')
      };

      var last = null;

      function applyPreset(key) {
        var p = PRESETS[key] || PRESETS.etc;
        els.note.textContent = p.note;
        els.fee.value = String(p.fee);
        els.ship.value = String(p.ship);
        calc();
      }

      function calc() {
        var price = Math.max(0, api.numVal(els.price));
        var cost = Math.max(0, api.numVal(els.cost));
        var feeRate = Math.min(100, Math.max(0, api.numVal(els.fee))) / 100;
        var ship = Math.max(0, api.numVal(els.ship));
        var etc = Math.max(0, api.numVal(els.etc));
        var fixed = Math.max(0, api.numVal(els.fixed));
        var vatIncluded = els.vat.checked;

        var supply = vatIncluded ? price / 1.1 : price;
        var vat = vatIncluded ? price - supply : supply * 0.1;
        var fee = supply * feeRate;
        var expense = cost + fee + ship + etc;
        var profit = supply - expense;
        var marginRate = price > 0 ? (profit / price) * 100 : 0;
        var supplyMarginRate = supply > 0 ? (profit / supply) * 100 : 0;
        var bepQty = profit > 0 && fixed > 0 ? Math.ceil(fixed / profit) : null;
        // 손익분기 판매가 (수수료 반영)
        var minPriceBeforeVat = (cost + ship + etc) / (1 - feeRate);
        var minPrice = vatIncluded ? minPriceBeforeVat * 1.1 : minPriceBeforeVat;

        els.profit.textContent = f.won(profit);
        els.profit.className = 'result-value ' + (profit > 0 ? 'pos' : profit < 0 ? 'neg' : '');
        els.marginSub.textContent = '마진율 ' + f.pct(marginRate, 1) + ' · 공급가액 기준 ' + f.pct(supplyMarginRate, 1);

        var rows = [
          ['판매가' + (vatIncluded ? ' (부가세 포함)' : ''), f.won(price)],
          ['공급가액', f.won(supply)],
          ['부가세 (10%)', f.won(vat)],
          ['− 원가', f.won(cost)],
          ['− 판매 수수료 (' + f.pct(feeRate * 100, 2) + ')', f.won(fee)]
        ];
        if (ship > 0) rows.push(['− 내가 부담한 배송비', f.won(ship)]);
        if (etc > 0) rows.push(['− 기타 비용', f.won(etc)]);
        rows.push(['= 개당 순이익', f.won(profit), profit >= 0 ? 'pos' : 'neg']);
        if (price > 0) rows.push(['원가율', f.pct((cost / price) * 100, 1)]);
        if (bepQty !== null) rows.push(['손익분기 판매수량 (월 고정비 기준)', f.num(bepQty) + '개', '']);
        rows.push(['최소 판매가 (이익 0원)', f.won(minPrice)]);

        els.stats.innerHTML = rows.map(function (r) {
          var cls = 'stat-row' + (r[0].indexOf('= ') === 0 ? ' total' : '');
          return '<div class="' + cls + '"><span class="k">' + r[0] + '</span><span class="v ' + (r[2] || '') + '">' + r[1] + '</span></div>';
        }).join('');

        var warn = '';
        if (price <= 0) warn = '판매가를 입력하면 계산돼요.';
        else if (profit < 0) warn = '개당 ' + f.won(Math.abs(profit)) + '씩 손해예요. 판매가를 올리거나 원가·수수료를 낮춰야 해요.';
        else if (marginRate < 10) warn = '마진율이 10% 미만이에요. 반품·교환 비용까지 생각하면 남는 게 거의 없을 수 있어요.';
        els.warn.innerHTML = warn ? '<div class="warn-box">' + warn + '</div>' : '';

        last = {
          price: price, supply: supply, profit: profit, marginRate: marginRate, bepQty: bepQty
        };
      }

      els.preset.addEventListener('change', function () { applyPreset(els.preset.value); });
      [els.price, els.cost, els.fee, els.ship, els.etc, els.fixed].forEach(function (el) {
        el.addEventListener('input', calc);
        el.addEventListener('change', calc);
      });
      els.vat.addEventListener('change', calc);
      $('mg-reset').addEventListener('click', function () {
        els.preset.value = 'coupang';
        els.price.value = '19900';
        els.cost.value = '8900';
        els.etc.value = '0';
        els.fixed.value = '0';
        els.vat.checked = true;
        applyPreset('coupang');
        api.toast('기본값으로 되돌렸어요');
      });

      api.bindCopy($('mg-copy'), function () {
        if (!last) return '';
        return '【판매 마진 계산】\n' +
          '판매가: ' + f.won(last.price) + '\n' +
          '공급가액: ' + f.won(last.supply) + '\n' +
          '개당 순이익: ' + f.won(last.profit) + '\n' +
          '마진율: ' + f.pct(last.marginRate, 1) + '\n' +
          (last.bepQty !== null ? '손익분기 판매수량: ' + f.num(last.bepQty) + '개\n' : '') +
          '(출처: 동구 실무·생활 계산기)';
      });

      els.note.textContent = PRESETS.coupang.note;
      calc();
    }
  });
})();
