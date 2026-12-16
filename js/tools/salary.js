/* 연봉 실수령액 계산기 (2026년 요율 기준 모의 계산) */
(function () {
  'use strict';
  var T = window.DongguTools;
  var f = T.fmt;

  /* 2026년 근로자 부담 요율 */
  var RATE = {
    pension: 0.0475,       // 국민연금 근로자 4.75% (전체 9.5%)
    health: 0.03595,       // 건강보험 근로자 3.595% (전체 7.19%)
    ltcareOfHealth: 0.1314,// 장기요양 = 건강보험료 × 13.14% (요율 0.9448% ÷ 7.19%)
    employ: 0.009          // 고용보험(실업급여) 근로자 0.9%
  };
  var PENSION_MIN = 410000;   // 2026.7~2027.6 기준소득월액 하한
  var PENSION_MAX = 6590000;  // 2026.7~2027.6 기준소득월액 상한

  var BRACKETS = [
    { upTo: 14000000, rate: 0.06, cut: 0 },
    { upTo: 50000000, rate: 0.15, cut: 1260000 },
    { upTo: 88000000, rate: 0.24, cut: 5760000 },
    { upTo: 150000000, rate: 0.35, cut: 15440000 },
    { upTo: 300000000, rate: 0.38, cut: 19940000 },
    { upTo: 500000000, rate: 0.40, cut: 25940000 },
    { upTo: 1000000000, rate: 0.42, cut: 35940000 },
    { upTo: Infinity, rate: 0.45, cut: 65940000 }
  ];

  function floorWon(n) { return Math.floor(n); }
  function floor10(n) { return Math.floor(n / 10) * 10; }

  function earnedDeduction(gross) {
    var d;
    if (gross <= 5000000) d = gross * 0.7;
    else if (gross <= 15000000) d = 3500000 + (gross - 5000000) * 0.4;
    else if (gross <= 45000000) d = 7500000 + (gross - 15000000) * 0.15;
    else if (gross <= 100000000) d = 12000000 + (gross - 45000000) * 0.05;
    else d = 14750000 + (gross - 100000000) * 0.02;
    return Math.min(d, 20000000);
  }

  function taxCredit(san, gross) {
    var credit = san <= 1300000 ? san * 0.55 : 1300000 * 0.55 + (san - 1300000) * 0.3;
    var cap;
    if (gross <= 33000000) cap = 740000;
    else if (gross <= 70000000) cap = 660000;
    else if (gross <= 120000000) cap = 500000;
    else cap = 200000;
    return Math.min(credit, cap);
  }

  function calcAnnualTax(taxableGross, dependents, pensionAnnual) {
    var earned = earnedDeduction(taxableGross);
    var income = Math.max(0, taxableGross - earned);
    var personal = dependents * 1500000;
    var standardCredit = 130000; // 표준세액공제
    var base = Math.max(0, income - personal - pensionAnnual - standardCredit);
    var br = BRACKETS.filter(function (b) { return base <= b.upTo; })[0] || BRACKETS[BRACKETS.length - 1];
    var san = Math.max(0, base * br.rate - br.cut);
    var credit = taxCredit(san, taxableGross);
    var decided = Math.max(0, san - credit);
    return { base: base, san: san, decided: decided };
  }

  T.register({
    id: 'salary',
    icon: '🧾',
    name: '연봉 실수령액 계산기',
    tag: '직장·급여',
    desc: '연봉과 부양가족 수를 넣으면 4대보험과 소득세를 빼고 매달 손에 쥐는 금액을 계산해요.',
    keywords: '연봉 월급 실수령액 4대보험 소득세 공제 급여명세서',
    render: function (root, api) {
      root.innerHTML =
        '<div class="tool-layout">' +
          '<div class="panel">' +
            '<h2>급여 조건 입력</h2>' +
            '<div class="field">' +
              '<label for="sl-annual">연봉 (세전, 1년)</label>' +
              '<input type="number" id="sl-annual" inputmode="numeric" min="0" step="1000000" value="48000000" />' +
              '<span class="hint" id="sl-monthly-hint"></span>' +
            '</div>' +
            '<div class="field-grid">' +
              '<div class="field">' +
                '<label for="sl-nontax">월 비과세액</label>' +
                '<input type="number" id="sl-nontax" inputmode="numeric" min="0" step="10000" value="200000" />' +
                '<span class="hint">식대 등 비과세 항목 (월)</span>' +
              '</div>' +
              '<div class="field">' +
                '<label for="sl-dep">부양가족 수 (본인 포함)</label>' +
                '<input type="number" id="sl-dep" inputmode="numeric" min="1" max="20" step="1" value="1" />' +
              '</div>' +
            '</div>' +
            '<div class="preset-row" aria-label="비과세액 빠른 선택">' +
              '<button type="button" class="preset-chip" data-nontax="0">비과세 없음</button>' +
              '<button type="button" class="preset-chip" data-nontax="200000">식대 20만원</button>' +
              '<button type="button" class="preset-chip" data-nontax="240000">식대+차량 24만원</button>' +
            '</div>' +
            '<div class="info-box">' +
              '<strong>2026년 근로자 부담 요율을 썼어요</strong>' +
              '<ul>' +
                '<li>국민연금 4.75% · 건강보험 3.595% · 장기요양(건강보험료의 13.14%) · 고용보험 0.9%</li>' +
                '<li>국민연금 기준소득월액 상한 659만 원 / 하한 41만 원 (2026.7~2027.6)</li>' +
                '<li>산재보험은 전액 회사 부담이라 빠져 있어요.</li>' +
              '</ul>' +
            '</div>' +
          '</div>' +
          '<div class="result-card">' +
            '<div class="result-main">' +
              '<div class="result-label">월 실수령액 (예상)</div>' +
              '<div class="result-value pos" id="sl-net">-</div>' +
              '<div class="result-sub" id="sl-net-sub">-</div>' +
            '</div>' +
            '<div class="stat-list" id="sl-stats"></div>' +
            '<button type="button" class="btn btn-primary copy-btn" id="sl-copy">결과 복사</button>' +
            '<div class="note-small">국세청 근로소득 간이세액표 대신 연간 소득으로 계산한 <strong>모의 계산</strong>이에요. 부양가족·연말정산 공제·회사 규정에 따라 실제 급여명세서와 차이가 날 수 있어요.</div>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var annual = $('sl-annual'), nontax = $('sl-nontax'), dep = $('sl-dep');
      var net = $('sl-net'), netSub = $('sl-net-sub'), stats = $('sl-stats'), mHint = $('sl-monthly-hint');
      var last = null;

      function calc() {
        var annualPay = Math.max(0, api.numVal(annual));
        var monthly = annualPay / 12;
        var nonTax = Math.min(monthly, Math.max(0, api.numVal(nontax)));
        var dependents = Math.max(1, Math.min(20, Math.round(api.numVal(dep))));
        var taxable = Math.max(0, monthly - nonTax);

        var pensionBase = Math.floor(taxable / 1000) * 1000;
        pensionBase = Math.max(monthly > 0 ? PENSION_MIN : 0, Math.min(PENSION_MAX, pensionBase));
        var pension = floor10(pensionBase * RATE.pension);
        var health = floorWon(taxable * RATE.health);
        var ltcare = floor10(health * RATE.ltcareOfHealth);
        var employ = floor10(taxable * RATE.employ);

        var taxInfo = calcAnnualTax(taxable * 12, dependents, pension * 12);
        var incomeTax = floor10(taxInfo.decided / 12);
        var localTax = floor10(incomeTax * 0.1);

        var totalDeduct = pension + health + ltcare + employ + incomeTax + localTax;
        var netPay = Math.max(0, monthly - totalDeduct);
        var netAnnual = netPay * 12;

        mHint.textContent = '월 급여(세전) ' + f.won(monthly) + ' · 월 과세 대상 ' + f.won(taxable);
        net.textContent = f.won(netPay);
        netSub.textContent = '연간 약 ' + f.won(netAnnual) + ' · 공제 합계 ' + f.won(totalDeduct) + ' (월 급여의 ' +
          (monthly > 0 ? f.pct((totalDeduct / monthly) * 100, 1) : '0.0%') + ')';

        var rows = [
          ['월 급여 (세전)', f.won(monthly)],
          ['− 국민연금 (4.75%)', f.won(pension)],
          ['− 건강보험 (3.595%)', f.won(health)],
          ['− 장기요양보험', f.won(ltcare)],
          ['− 고용보험 (0.9%)', f.won(employ)],
          ['− 소득세', f.won(incomeTax)],
          ['− 지방소득세 (소득세의 10%)', f.won(localTax)],
          ['= 월 실수령액', f.won(netPay)],
          ['4대보험 합계', f.won(pension + health + ltcare + employ)],
          ['연간 실수령액 (예상)', f.won(netAnnual)]
        ];
        stats.innerHTML = rows.map(function (r) {
          var cls = 'stat-row' + (r[0].indexOf('= ') === 0 ? ' total' : '');
          return '<div class="' + cls + '"><span class="k">' + r[0] + '</span><span class="v">' + r[1] + '</span></div>';
        }).join('');

        last = {
          monthly: monthly, taxable: taxable, pension: pension, health: health, ltcare: ltcare,
          employ: employ, incomeTax: incomeTax, localTax: localTax, netPay: netPay, netAnnual: netAnnual,
          dependents: dependents
        };
      }

      [annual, nontax, dep].forEach(function (el) {
        el.addEventListener('input', calc);
        el.addEventListener('change', calc);
      });
      root.querySelectorAll('[data-nontax]').forEach(function (b) {
        b.addEventListener('click', function () {
          nontax.value = b.getAttribute('data-nontax');
          calc();
        });
      });

      api.bindCopy($('sl-copy'), function () {
        if (!last) return '';
        return '【연봉 실수령액 모의 계산】\n' +
          '월 급여(세전): ' + f.won(last.monthly) + '\n' +
          '국민연금: ' + f.won(last.pension) + ' / 건강보험: ' + f.won(last.health) +
          ' / 장기요양: ' + f.won(last.ltcare) + ' / 고용보험: ' + f.won(last.employ) + '\n' +
          '소득세: ' + f.won(last.incomeTax) + ' / 지방소득세: ' + f.won(last.localTax) + '\n' +
          '월 실수령액: ' + f.won(last.netPay) + '\n' +
          '연간 실수령액: ' + f.won(last.netAnnual) + '\n' +
          '(2026년 요율 기준 모의 계산 · 동구 실무·생활 계산기)';
      });

      calc();
    }
  });
})();
