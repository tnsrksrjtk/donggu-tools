/* 대출 이자 & 적금 만기 계산기 */
(function () {
  'use strict';
  var T = window.DongguTools;
  var f = T.fmt;

  function loanCalc(principal, annualRate, months, method) {
    var r = annualRate / 100 / 12;
    var n = Math.max(0, Math.floor(months));
    var res = { first: 0, last: 0, totalInterest: 0, totalPayment: 0, monthly: 0 };
    if (principal <= 0 || n <= 0) return res;

    if (method === 'equal-payment') {
      var pay = r === 0 ? principal / n : (principal * r) / (1 - Math.pow(1 + r, -n));
      res.monthly = pay;
      res.first = pay;
      res.last = pay;
      res.totalPayment = pay * n;
      res.totalInterest = res.totalPayment - principal;
    } else if (method === 'equal-principal') {
      var pr = principal / n;
      var firstInt = principal * r;
      var lastInt = pr * r;
      res.first = pr + firstInt;
      res.last = pr + lastInt;
      res.monthly = pr;
      res.totalInterest = principal * r * (n + 1) / 2;
      res.totalPayment = principal + res.totalInterest;
    } else { // 만기일시
      var int = principal * r;
      res.first = int;
      res.last = principal + int;
      res.monthly = int;
      res.totalInterest = int * n;
      res.totalPayment = principal + res.totalInterest;
    }
    return res;
  }

  var METHODS = [
    { id: 'equal-payment', label: '원리금균등' },
    { id: 'equal-principal', label: '원금균등' },
    { id: 'bullet', label: '만기일시' }
  ];

  T.register({
    id: 'loan',
    icon: '🏦',
    name: '대출 이자 & 적금 만기 계산기',
    tag: '돈 계산',
    desc: '대출 상환방식 3가지를 한눈에 비교하고, 적금 만기 금액도 함께 계산해요.',
    keywords: '대출 이자 원리금균등 원금균등 만기일시 적금 예금 만기 이자율',
    render: function (root, api) {
      root.innerHTML =
        '<div class="tabbar" role="tablist" aria-label="계산 종류">' +
          '<button type="button" class="tab-btn is-active" role="tab" data-tab="loan" aria-selected="true">대출 이자</button>' +
          '<button type="button" class="tab-btn" role="tab" data-tab="save" aria-selected="false">적금 만기</button>' +
        '</div>' +
        '<div id="tab-loan"></div>' +
        '<div id="tab-save" hidden></div>';

      var loanRoot = root.querySelector('#tab-loan');
      var saveRoot = root.querySelector('#tab-save');

      /* ───────── 대출 ───────── */
      loanRoot.innerHTML =
        '<div class="tool-layout">' +
          '<div class="panel">' +
            '<h2>대출 조건 입력</h2>' +
            '<div class="field">' +
              '<label for="ln-amount">대출 금액</label>' +
              '<input type="number" id="ln-amount" inputmode="numeric" min="0" step="1000000" value="30000000" />' +
            '</div>' +
            '<div class="field-grid">' +
              '<div class="field">' +
                '<label for="ln-rate">연 이자율 (%)</label>' +
                '<input type="number" id="ln-rate" inputmode="decimal" min="0" max="100" step="0.01" value="5.2" />' +
              '</div>' +
              '<div class="field">' +
                '<label for="ln-months">기간 (개월)</label>' +
                '<input type="number" id="ln-months" inputmode="numeric" min="1" max="600" step="1" value="36" />' +
                '<span class="hint" id="ln-years-hint"></span>' +
              '</div>' +
            '</div>' +
            '<div class="field">' +
              '<label>상환 방식</label>' +
              '<div class="segmented" id="ln-method" role="group" aria-label="상환 방식">' +
                METHODS.map(function (m, i) {
                  return '<button type="button" class="seg-btn' + (i === 0 ? ' is-active' : '') + '" data-method="' + m.id + '">' + m.label + '</button>';
                }).join('') +
              '</div>' +
              '<span class="hint" id="ln-method-hint"></span>' +
            '</div>' +
            '<div class="preset-row" aria-label="기간 빠른 선택">' +
              '<button type="button" class="preset-chip" data-months="12">1년</button>' +
              '<button type="button" class="preset-chip" data-months="36">3년</button>' +
              '<button type="button" class="preset-chip" data-months="60">5년</button>' +
              '<button type="button" class="preset-chip" data-months="120">10년</button>' +
            '</div>' +
          '</div>' +
          '<div class="result-card">' +
            '<div class="result-main">' +
              '<div class="result-label" id="ln-pay-label">월 납입금</div>' +
              '<div class="result-value" id="ln-pay">-</div>' +
              '<div class="result-sub" id="ln-pay-sub">-</div>' +
            '</div>' +
            '<div class="stat-list" id="ln-stats"></div>' +
            '<div class="table-wrap">' +
              '<table class="compare-table" id="ln-table">' +
                '<thead><tr><th>상환 방식</th><th>첫 달 납입</th><th>총 이자</th><th>총 상환액</th></tr></thead>' +
                '<tbody></tbody>' +
              '</table>' +
            '</div>' +
            '<button type="button" class="btn btn-primary copy-btn" id="ln-copy">결과 복사</button>' +
            '<div class="note-small">은행별로 이자 계산일·중도상환수수료·인지세 등이 달라 실제와 차이가 있을 수 있어요. 참고용으로만 사용하세요.</div>' +
          '</div>' +
        '</div>';

      var q = function (id) { return loanRoot.querySelector('#' + id); };
      var amount = q('ln-amount'), rate = q('ln-rate'), months = q('ln-months');
      var method = 'equal-payment';
      var payEl = q('ln-pay'), paySub = q('ln-pay-sub'), payLabel = q('ln-pay-label');
      var statsEl = q('ln-stats'), tableBody = q('ln-table').querySelector('tbody'), methodHint = q('ln-method-hint');
      var yearsHint = q('ln-years-hint');
      var lastLoan = null;

      var METHOD_HINTS = {
        'equal-payment': '매달 같은 금액(원금+이자)을 내는 가장 흔한 방식이에요. 초기엔 이자 비중이 커요.',
        'equal-principal': '매달 원금을 똑같이 나눠 내고 이자는 남은 잔액에 붙어요. 첫 달 부담이 가장 크지만 총 이자가 적어요.',
        'bullet': '매달 이자만 내다가 만기에 원금을 한꺼번에 갚는 방식이에요. 총 이자가 가장 많아요.'
      };

      function calcLoan() {
        var p = Math.max(0, api.numVal(amount));
        var r = Math.max(0, api.numVal(rate));
        var n = Math.max(0, Math.floor(api.numVal(months)));
        yearsHint.textContent = n > 0 ? (n / 12).toFixed(1) + '년' : '';
        methodHint.textContent = METHOD_HINTS[method] || '';

        var cur = loanCalc(p, r, n, method);
        if (method === 'bullet') {
          payLabel.textContent = '매달 내는 이자';
        } else if (method === 'equal-principal') {
          payLabel.textContent = '첫 달 납입금 (가장 많음)';
        } else {
          payLabel.textContent = '매달 내는 금액';
        }

        if (p <= 0 || n <= 0) {
          payEl.textContent = '-';
          paySub.textContent = '금액과 기간을 입력해 주세요.';
          statsEl.innerHTML = '';
        } else {
          payEl.textContent = f.won(cur.first);
          paySub.textContent = method === 'equal-principal'
            ? '마지막 달 ' + f.won(cur.last) + ' · 총 이자 ' + f.won(cur.totalInterest)
            : (method === 'bullet'
              ? '만기에 원금 ' + f.won(p) + ' 별도 상환'
              : '총 이자 ' + f.won(cur.totalInterest) + ' · 총 상환액 ' + f.won(cur.totalPayment));

          var rows = [
            ['대출 금액', f.won(p)],
            ['연 이자율', r.toFixed(2) + '%'],
            ['기간', n + '개월 (' + (n / 12).toFixed(1) + '년)']
          ];
          if (method === 'equal-principal') rows.push(['월 원금 상환액', f.won(p / n)]);
          rows.push(['총 이자', f.won(cur.totalInterest)]);
          rows.push(['= 총 상환액', f.won(cur.totalPayment)]);
          statsEl.innerHTML = rows.map(function (row) {
            var cls = 'stat-row' + (row[0].indexOf('= ') === 0 ? ' total' : '');
            return '<div class="' + cls + '"><span class="k">' + row[0] + '</span><span class="v">' + row[1] + '</span></div>';
          }).join('');
        }

        tableBody.innerHTML = METHODS.map(function (m) {
          var c = loanCalc(p, r, n, m.id);
          return '<tr class="' + (m.id === method ? 'is-active' : '') + '">' +
            '<td>' + m.label + '</td>' +
            '<td>' + (p > 0 && n > 0 ? f.won(c.first) : '-') + '</td>' +
            '<td>' + (p > 0 && n > 0 ? f.won(c.totalInterest) : '-') + '</td>' +
            '<td>' + (p > 0 && n > 0 ? f.won(c.totalPayment) : '-') + '</td>' +
            '</tr>';
        }).join('');

        lastLoan = { p: p, r: r, n: n, method: method, cur: cur };
      }

      loanRoot.querySelectorAll('[data-method]').forEach(function (b) {
        b.addEventListener('click', function () {
          method = b.getAttribute('data-method');
          loanRoot.querySelectorAll('[data-method]').forEach(function (x) {
            x.classList.toggle('is-active', x === b);
          });
          calcLoan();
        });
      });
      loanRoot.querySelectorAll('[data-months]').forEach(function (b) {
        b.addEventListener('click', function () {
          months.value = b.getAttribute('data-months');
          calcLoan();
        });
      });
      [amount, rate, months].forEach(function (el) {
        el.addEventListener('input', calcLoan);
        el.addEventListener('change', calcLoan);
      });

      api.bindCopy(q('ln-copy'), function () {
        if (!lastLoan) return '';
        var mLabel = (METHODS.filter(function (m) { return m.id === lastLoan.method; })[0] || {}).label || '';
        return '【대출 이자 계산 · ' + mLabel + '】\n' +
          '대출금액: ' + f.won(lastLoan.p) + ' / 연 ' + lastLoan.r.toFixed(2) + '% / ' + lastLoan.n + '개월\n' +
          '첫 달 납입: ' + f.won(lastLoan.cur.first) + '\n' +
          '총 이자: ' + f.won(lastLoan.cur.totalInterest) + '\n' +
          '총 상환액: ' + f.won(lastLoan.cur.totalPayment) + '\n' +
          '(출처: 동구 실무·생활 계산기)';
      });

      /* ───────── 적금 ───────── */
      saveRoot.innerHTML =
        '<div class="tool-layout">' +
          '<div class="panel">' +
            '<h2>적금 조건 입력</h2>' +
            '<div class="field-grid">' +
              '<div class="field">' +
                '<label for="sv2-monthly">매달 납입액</label>' +
                '<input type="number" id="sv2-monthly" inputmode="numeric" min="0" step="10000" value="300000" />' +
              '</div>' +
              '<div class="field">' +
                '<label for="sv2-rate">연 이자율 (%)</label>' +
                '<input type="number" id="sv2-rate" inputmode="decimal" min="0" max="100" step="0.01" value="3.5" />' +
                '<span class="hint">세전 금리</span>' +
              '</div>' +
              '<div class="field">' +
                '<label for="sv2-months">기간 (개월)</label>' +
                '<input type="number" id="sv2-months" inputmode="numeric" min="1" max="120" step="1" value="12" />' +
              '</div>' +
              '<div class="field">' +
                '<label for="sv2-tax">이자 과세</label>' +
                '<select id="sv2-tax">' +
                  '<option value="15.4">일반 과세 (15.4%)</option>' +
                  '<option value="9.5">세금우대 (9.5%)</option>' +
                  '<option value="0">비과세 (0%)</option>' +
                '</select>' +
              '</div>' +
            '</div>' +
            '<div class="field">' +
              '<label>이자 계산 방식</label>' +
              '<div class="segmented" id="sv2-comp" role="group" aria-label="이자 계산 방식">' +
                '<button type="button" class="seg-btn is-active" data-comp="simple">단리</button>' +
                '<button type="button" class="seg-btn" data-comp="monthly">월복리</button>' +
              '</div>' +
              '<span class="hint">적금은 보통 단리예요. 복리 상품이면 월복리를 골라 주세요.</span>' +
            '</div>' +
            '<div class="info-box">' +
              '<strong>적금 이자 계산</strong>' +
              '<ul>' +
                '<li>단리: 매달 넣은 돈마다 남은 개월만큼 이자가 붙어요.</li>' +
                '<li>세금은 이자에만 붙어요 (이자소득세 14% + 지방소득세 1.4%).</li>' +
              '</ul>' +
            '</div>' +
          '</div>' +
          '<div class="result-card">' +
            '<div class="result-main">' +
              '<div class="result-label">만기 수령액 (세후)</div>' +
              '<div class="result-value pos" id="sv2-total">-</div>' +
              '<div class="result-sub" id="sv2-total-sub">-</div>' +
            '</div>' +
            '<div class="stat-list" id="sv2-stats"></div>' +
            '<button type="button" class="btn btn-primary copy-btn" id="sv2-copy">결과 복사</button>' +
            '<div class="note-small">우대금리·중도해지 이율·이자 지급 방식에 따라 실제 만기 금액은 달라질 수 있어요.</div>' +
          '</div>' +
        '</div>';

      var s = function (id) { return saveRoot.querySelector('#' + id); };
      var monthly = s('sv2-monthly'), srate = s('sv2-rate'), smonths = s('sv2-months'), stax = s('sv2-tax');
      var comp = 'simple';
      var sTotal = s('sv2-total'), sTotalSub = s('sv2-total-sub'), sStats = s('sv2-stats');
      var lastSave = null;

      function calcSave() {
        var m = Math.max(0, api.numVal(monthly));
        var rAnnual = Math.max(0, api.numVal(srate));
        var n = Math.max(0, Math.floor(api.numVal(smonths)));
        var taxRate = Math.max(0, api.numVal(stax));
        var r = rAnnual / 100 / 12;

        if (m <= 0 || n <= 0) {
          sTotal.textContent = '-';
          sTotalSub.textContent = '납입액과 기간을 입력해 주세요.';
          sStats.innerHTML = '';
          lastSave = null;
          return;
        }

        var principal = m * n;
        var interest;
        if (comp === 'simple') {
          interest = m * r * (n * (n + 1) / 2);
        } else {
          // 매월 말 납입, 월복리
          interest = m * ((Math.pow(1 + r, n) - 1) / r) - principal;
        }
        if (!Number.isFinite(interest) || interest < 0) interest = 0;
        var tax = interest * (taxRate / 100);
        var netInterest = interest - tax;
        var total = principal + netInterest;

        sTotal.textContent = f.won(total);
        sTotalSub.textContent = '이자 ' + f.won(netInterest) + ' (세후) · 세금 ' + f.won(tax);

        var rows = [
          ['매달 납입액', f.won(m)],
          ['기간', n + '개월'],
          ['원금 합계', f.won(principal)],
          ['세전 이자', f.won(interest)],
          ['이자 과세 (' + taxRate.toFixed(1) + '%)', '− ' + f.won(tax)],
          ['= 만기 수령액', f.won(total)],
          ['실질 수익률 (연)', f.pct((netInterest / principal) * (12 / n) * 100, 2)]
        ];
        sStats.innerHTML = rows.map(function (row) {
          var cls = 'stat-row' + (row[0].indexOf('= ') === 0 ? ' total' : '');
          return '<div class="' + cls + '"><span class="k">' + row[0] + '</span><span class="v">' + row[1] + '</span></div>';
        }).join('');

        lastSave = { m: m, n: n, rAnnual: rAnnual, principal: principal, interest: interest, tax: tax, netInterest: netInterest, total: total };
      }

      saveRoot.querySelectorAll('[data-comp]').forEach(function (b) {
        b.addEventListener('click', function () {
          comp = b.getAttribute('data-comp');
          saveRoot.querySelectorAll('[data-comp]').forEach(function (x) {
            x.classList.toggle('is-active', x === b);
          });
          calcSave();
        });
      });
      [monthly, srate, smonths].forEach(function (el) {
        el.addEventListener('input', calcSave);
        el.addEventListener('change', calcSave);
      });
      stax.addEventListener('change', calcSave);

      api.bindCopy(s('sv2-copy'), function () {
        if (!lastSave) return '';
        return '【적금 만기 계산】\n' +
          '매달 ' + f.won(lastSave.m) + ' × ' + lastSave.n + '개월 / 연 ' + lastSave.rAnnual.toFixed(2) + '%\n' +
          '원금: ' + f.won(lastSave.principal) + '\n' +
          '세전 이자: ' + f.won(lastSave.interest) + ' / 세금: ' + f.won(lastSave.tax) + '\n' +
          '만기 수령액(세후): ' + f.won(lastSave.total) + '\n' +
          '(출처: 동구 실무·생활 계산기)';
      });

      /* ───────── 탭 전환 ───────── */
      root.querySelectorAll('[data-tab]').forEach(function (b) {
        b.addEventListener('click', function () {
          var tab = b.getAttribute('data-tab');
          root.querySelectorAll('[data-tab]').forEach(function (x) {
            var on = x === b;
            x.classList.toggle('is-active', on);
            x.setAttribute('aria-selected', on ? 'true' : 'false');
          });
          loanRoot.hidden = tab !== 'loan';
          saveRoot.hidden = tab !== 'save';
        });
      });

      calcLoan();
      calcSave();
    }
  });
})();
