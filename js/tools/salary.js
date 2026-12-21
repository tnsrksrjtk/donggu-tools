/* 연봉 실수령액 계산기 (2027년 요율 기준 기본 · 2026년 선택 가능 · 모의 계산) */
(function () {
  'use strict';
  var T = window.DongguTools;
  var f = T.fmt;

  /* 연도별 근로자 부담 요율 */
  var RATES = {
    '2027': {
      pension: 0.05,         // 국민연금 근로자 5.0% (전체 10.0%, 2026년 4.75% → 2027년 5.0%)
      health: 0.03595,       // 건강보험 근로자 3.595% (전체 7.19%, 동결)
      ltcareOfHealth: 0.1390,// 장기요양 = 건강보험료 × 13.90% (요율 0.9994% ÷ 7.19%, 2026년 13.14%)
      employ: 0.009,         // 고용보험(실업급여) 근로자 0.9% (1.0% 인상안은 공포 전)
      pensionLabel: '5.0%',
      healthLabel: '3.595%',
      ltcareLabel: '13.90%',
      employLabel: '0.9%'
    },
    '2026': {
      pension: 0.0475,       // 국민연금 근로자 4.75% (전체 9.5%)
      health: 0.03595,       // 건강보험 근로자 3.595% (전체 7.19%)
      ltcareOfHealth: 0.1314,// 장기요양 = 건강보험료 × 13.14% (요율 0.9448% ÷ 7.19%)
      employ: 0.009,         // 고용보험(실업급여) 근로자 0.9%
      pensionLabel: '4.75%',
      healthLabel: '3.595%',
      ltcareLabel: '13.14%',
      employLabel: '0.9%'
    }
  };
  var PENSION_MIN = 410000;   // 2026.7~2027.6 기준소득월액 하한 (2027.7부터는 2027.3 고시 예정)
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

  var INFO_HTML = {
    '2027':
      '<strong>2027년 근로자 부담 요율을 썼어요</strong>' +
      '<ul>' +
        '<li>국민연금 5.0% (2026년 4.75% → 2027년 5.0%, 전체 10%) · 건강보험 3.595%(동결) · 장기요양(건강보험료의 13.90%, 2026년 13.14%) · 고용보험 0.9%</li>' +
        '<li>국민연금 기준소득월액 상한 659만 원 / 하한 41만 원 (2026.7~2027.6 적용 · 2027.7부터는 2027년 3월 고시 예정)</li>' +
        '<li>고용보험(실업급여)은 2027년 1.0% 인상안이 입법예고됐지만 아직 공포 전이라 현행 0.9%로 계산해요.</li>' +
        '<li>산재보험은 전액 회사 부담이라 빠져 있어요.</li>' +
      '</ul>',
    '2026':
      '<strong>2026년 근로자 부담 요율을 썼어요</strong>' +
      '<ul>' +
        '<li>국민연금 4.75% · 건강보험 3.595% · 장기요양(건강보험료의 13.14%) · 고용보험 0.9%</li>' +
        '<li>국민연금 기준소득월액 상한 659만 원 / 하한 41만 원 (2026.7~2027.6)</li>' +
        '<li>산재보험은 전액 회사 부담이라 빠져 있어요.</li>' +
      '</ul>'
  };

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
    desc: '연봉과 부양가족 수를 넣으면 4대보험과 소득세를 빼고 매달 손에 쥐는 금액을 2027년 요율로 계산해요.',
    keywords: '연봉 월급 실수령액 4대보험 소득세 공제 급여명세서 2027 국민연금',
    render: function (root, api) {
      root.innerHTML =
        '<div class="tool-layout">' +
          '<div class="panel">' +
            '<h2>급여 조건 입력</h2>' +
            '<div class="field">' +
              '<label>기준 연도</label>' +
              '<div class="segmented" id="sl-year" role="group" aria-label="기준 연도">' +
                '<button type="button" class="seg-btn is-active" data-year="2027">2027년</button>' +
                '<button type="button" class="seg-btn" data-year="2026">2026년</button>' +
              '</div>' +
              '<span class="hint" id="sl-year-hint"></span>' +
            '</div>' +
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
            '<div class="info-box" id="sl-info"></div>' +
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
      var yearHint = $('sl-year-hint'), infoBox = $('sl-info');
      var year = '2027';
      var last = null;

      function applyYear() {
        var r = RATES[year];
        infoBox.innerHTML = INFO_HTML[year];
        yearHint.textContent = year === '2027'
          ? '2027년 1월부터 국민연금 5.0% · 장기요양 13.90%가 적용돼요. 2026년 귀속 정산·2026년 급여는 2026년을 고르세요.'
          : '2026년 요율(국민연금 4.75% · 장기요양 13.14%)로 계산해요.';
        root.querySelectorAll('#sl-year [data-year]').forEach(function (b) {
          b.classList.toggle('is-active', b.getAttribute('data-year') === year);
        });
        void r;
      }

      function calc() {
        var r = RATES[year];
        var annualPay = Math.max(0, api.numVal(annual));
        var monthly = annualPay / 12;
        var nonTax = Math.min(monthly, Math.max(0, api.numVal(nontax)));
        var dependents = Math.max(1, Math.min(20, Math.round(api.numVal(dep))));
        var taxable = Math.max(0, monthly - nonTax);

        var pensionBase = Math.floor(taxable / 1000) * 1000;
        pensionBase = Math.max(monthly > 0 ? PENSION_MIN : 0, Math.min(PENSION_MAX, pensionBase));
        var pension = floor10(pensionBase * r.pension);
        var health = floorWon(taxable * r.health);
        var ltcare = floor10(health * r.ltcareOfHealth);
        var employ = floor10(taxable * r.employ);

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
          ['− 국민연금 (' + r.pensionLabel + ')', f.won(pension)],
          ['− 건강보험 (' + r.healthLabel + ')', f.won(health)],
          ['− 장기요양보험', f.won(ltcare)],
          ['− 고용보험 (' + r.employLabel + ')', f.won(employ)],
          ['− 소득세', f.won(incomeTax)],
          ['− 지방소득세 (소득세의 10%)', f.won(localTax)],
          ['= 월 실수령액', f.won(netPay)],
          ['4대보험 합계', f.won(pension + health + ltcare + employ)],
          ['연간 실수령액 (예상)', f.won(netAnnual)]
        ];
        stats.innerHTML = rows.map(function (row) {
          var cls = 'stat-row' + (row[0].indexOf('= ') === 0 ? ' total' : '');
          return '<div class="' + cls + '"><span class="k">' + row[0] + '</span><span class="v">' + row[1] + '</span></div>';
        }).join('');

        last = {
          year: year, monthly: monthly, taxable: taxable, pension: pension, health: health, ltcare: ltcare,
          employ: employ, incomeTax: incomeTax, localTax: localTax, netPay: netPay, netAnnual: netAnnual,
          dependents: dependents
        };
      }

      [annual, nontax, dep].forEach(function (el) {
        el.addEventListener('input', calc);
        el.addEventListener('change', calc);
      });
      root.querySelectorAll('#sl-year [data-year]').forEach(function (b) {
        b.addEventListener('click', function () {
          year = b.getAttribute('data-year');
          applyYear();
          calc();
        });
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
          '(' + last.year + '년 요율 기준 모의 계산 · 동구 실무·생활 계산기)';
      });

      applyYear();
      calc();
    }
  });
})();
