/* 연말정산 공제 · 환급 계산기 (2027년 귀속 기준 기본 · 2026년 귀속 선택 가능 · 모의 계산) */
(function () {
  'use strict';
  var T = window.DongguTools;
  var f = T.fmt;

  /* 2026년 귀속 세율 구간 (소득세법 제55조) */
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

  /* 국민연금 기준소득월액 상한 (2026.7~2027.6 적용, 2027.7부터는 2027.3 고시 예정) */
  var PENSION_MAX_MONTHLY = 6590000;
  /* 귀속 연도별 국민연금 근로자 부담률: 2026년 4.75% → 2027년 5.0% (전체 9.5% → 10.0%) */
  var PENSION_RATE_BY_YEAR = { '2027': 0.05, '2026': 0.0475 };

  var YEAR_HINTS = {
    '2027': '2027년 1~12월 소득 기준(2028년 초 정산). 2027년 1~2월에 하는 이번 연말정산은 2026년 귀속이에요 — 2026년을 고르세요.',
    '2026': '2026년 1~12월 소득 기준(2027년 1~2월 정산). 국민연금 4.75%·고향사랑기부금 2026년 기준을 써요.'
  };

  var INFO_HTML = {
    '2027':
      '<strong>2027년 귀속 기준을 반영했어요</strong>' +
      '<ul>' +
        '<li><strong>국민연금</strong>: 근로자 5.0%(2026년 4.75%)로 자동 추정 — 실제 공제액은 급여명세서의 국민연금 납입액을 확인하세요.</li>' +
        '<li><strong>연금저축·IRP</strong>: 연금저축 600만 + IRP 300만 = 최대 900만 원, 총급여 5,500만 원 이하 16.5% · 초과 13.2% (지방소득세 포함). 2027년부터 청년은 소득과 관계없이 15%(지방세 포함 16.5%) — 이 계산기는 일반 공제율로 계산해요.</li>' +
        '<li><strong>신용카드·체크카드</strong>: 사용액 합계가 총급여의 25%를 넘는 부분부터 신용 15% · 체크·현금 30%, 기본한도 300만 원(총급여 7천만 원 초과 250만 원). 2027년부터 대중교통 40% 별도 공제는 없어져요.</li>' +
        '<li><strong>고향사랑기부금</strong>: 10만 원까지 전액, 10~20만 원 44%, 20만 원 초과 16.5% (지방소득세 포함, 연 2,000만 원 한도). 2027년부터 지방우대권역(3·4권역)은 공제율이 더 높아요 — 이 계산기는 1·2권역 기준이에요.</li>' +
        '<li><strong>부양가족 기본공제</strong>: 1인 150만 원(2027년부터 소득 요건 소득금액 300만 원·총급여 750만 원 이하).</li>' +
      '</ul>',
    '2026':
      '<strong>2026년 귀속 기준을 반영했어요</strong>' +
      '<ul>' +
        '<li><strong>연금저축·IRP</strong>: 연금저축 600만 + IRP 300만 = 최대 900만 원, 총급여 5,500만 원 이하 16.5% · 초과 13.2% (지방소득세 포함)</li>' +
        '<li><strong>신용카드·체크카드</strong>: 사용액 합계가 총급여의 25%를 넘는 부분부터 신용 15% · 체크·현금 30%, 한도 300만 원(총급여 7천만 원 초과 250만 원)</li>' +
        '<li><strong>고향사랑기부금</strong>: 10만 원까지 전액, 10~20만 원 44%, 20만 원 초과 16.5% (지방소득세 포함, 연 2,000만 원 한도)</li>' +
      '</ul>'
  };

  var NOTE_HTML = {
    '2027': '근로소득만 있는 직장인 기준 <strong>모의 계산</strong>이에요. 의료비·교육비·보장성보험료·월세 등 다른 공제와 회사 급여 구성에 따라 실제 환급액은 달라질 수 있어요. 국민연금은 총급여의 5.0%로 자동 추정했고, 표준세액공제(13만 원)는 다른 특별세액공제를 받지 않는 경우를 가정했어요.',
    '2026': '근로소득만 있는 직장인 기준 <strong>모의 계산</strong>이에요. 의료비·교육비·보장성보험료·월세 등 다른 공제와 회사 급여 구성에 따라 실제 환급액은 달라질 수 있어요. 국민연금은 총급여의 4.75%로 자동 추정했고, 표준세액공제(13만 원)는 다른 특별세액공제를 받지 않는 경우를 가정했어요.'
  };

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

  function bracketTax(base) {
    if (base <= 0) return 0;
    var br = BRACKETS.filter(function (b) { return base <= b.upTo; })[0] || BRACKETS[BRACKETS.length - 1];
    return Math.max(0, base * br.rate - br.cut);
  }

  /* 근로소득세액공제 (산출세액 기준) */
  function earnedTaxCredit(san, gross) {
    var credit = san <= 1300000 ? san * 0.55 : 1300000 * 0.55 + (san - 1300000) * 0.3;
    var cap;
    if (gross <= 33000000) cap = 740000;
    else if (gross <= 70000000) cap = 660000;
    else if (gross <= 120000000) cap = 500000;
    else cap = 200000;
    return Math.min(credit, cap);
  }

  /* 신용카드 등 사용금액 소득공제 (신용 15%, 체크·현금 30%, 최저사용금액 총급여 25%) */
  function cardDeductionInfo(gross, card, check) {
    var threshold = gross * 0.25;
    var baseLimit = gross <= 70000000 ? 3000000 : 2500000;
    var total = card + check;
    var info = {
      threshold: threshold, baseLimit: baseLimit, total: total,
      over: Math.max(0, total - threshold), deduction: 0, raw: 0,
      baseCard: 0, baseCheck: 0, limited: false, eligible: total > threshold && gross > 0
    };
    if (!info.eligible) return info;

    /* 최저사용금액은 신용카드 사용분부터 차감한 뒤 체크·현금 사용분에 적용 */
    var remaining = threshold;
    var usedCard = Math.min(card, remaining);
    remaining -= usedCard;
    var usedCheck = Math.min(check, remaining);

    info.baseCard = card - usedCard;
    info.baseCheck = check - usedCheck;
    info.raw = info.baseCard * 0.15 + info.baseCheck * 0.30;
    info.deduction = Math.min(info.raw, baseLimit);
    info.limited = info.raw > baseLimit;
    return info;
  }

  /* 고향사랑기부금 세액공제 (소득세분).
     2026년 기부금부터: 10만 원까지 전액(소득세 공제율 100/110), 10~20만 원 40%, 20만 원 초과 15%.
     지방소득세 10%를 더하면 각각 100% · 44% · 16.5% 효과. */
  function hometownCredit(donation) {
    var d = Math.min(Math.max(0, donation), 20000000);
    var c = 0;
    c += Math.min(d, 100000) * (100 / 110);
    if (d > 100000) c += Math.min(d - 100000, 100000) * 0.40;
    if (d > 200000) c += Math.min(d - 200000, 19800000) * 0.15;
    return c;
  }

  function compute(p) {
    var gross = Math.max(0, p.gross);
    var dependents = Math.max(1, Math.min(20, Math.round(p.dependents)));
    var pensionRate = PENSION_RATE_BY_YEAR[p.year] || PENSION_RATE_BY_YEAR['2027'];

    /* 1) 근로소득공제 */
    var earned = earnedDeduction(gross);
    var earnedIncome = Math.max(0, gross - earned);

    /* 2) 국민연금 보험료 소득공제 (근로자 5.0% / 2026년 4.75%, 기준소득월액 상한 659만 원으로 추정) */
    var monthly = gross / 12;
    var pensionBaseMonthly = Math.min(monthly, PENSION_MAX_MONTHLY);
    var nationalPension = pensionBaseMonthly * pensionRate * 12;

    /* 3) 기본공제 (1인 150만 원) */
    var personal = dependents * 1500000;

    /* 4) 신용카드 등 소득공제 */
    var card = cardDeductionInfo(gross, p.card, p.check);
    var cardDed = card.deduction;

    /* 5) 과세표준 · 산출세액 */
    var taxBase = Math.max(0, earnedIncome - nationalPension - personal - cardDed);
    var san = bracketTax(taxBase);
    var laborCredit = earnedTaxCredit(san, gross);

    /* 6) 연금계좌 세액공제: 연금저축 600만 + IRP 300만 = 합산 최대 900만 */
    var pEligible = Math.min(Math.max(0, p.pensionSave), 6000000);
    var iEligible = Math.min(Math.max(0, p.irp), 9000000);
    var pensionEligible = Math.min(pEligible + iEligible, 9000000);
    var pensionRate = gross <= 55000000 ? 0.15 : 0.12; /* 소득세 기준 (지방세 포함 시 16.5% / 13.2%) */
    var pensionCreditRaw = pensionEligible * pensionRate;

    /* 7) 고향사랑기부금 세액공제 */
    var donation = Math.min(Math.max(0, p.hometown), 20000000);
    var hometownCreditRaw = hometownCredit(donation);

    /* 8) 세액공제 적용 (산출세액 한도) */
    var standardCredit = 130000; /* 표준세액공제 — 보험료·의료비 등 특별세액공제를 반영하지 않은 가정 */
    var afterLabor = Math.max(0, san - laborCredit);
    var stdApplied = Math.min(standardCredit, afterLabor);
    var leftAfterStd = afterLabor - stdApplied;
    var pensionApplied = Math.min(pensionCreditRaw, leftAfterStd);
    var leftAfterPension = leftAfterStd - pensionApplied;
    var hometownApplied = Math.min(hometownCreditRaw, leftAfterPension);

    var decided = Math.max(0, san - laborCredit - stdApplied - pensionApplied - hometownApplied);
    var decidedRounded = Math.round(decided);
    var localTax = floor10(decidedRounded * 0.1);
    var totalTax = decidedRounded + localTax;

    return {
      gross: gross, dependents: dependents, earned: earned, earnedIncome: earnedIncome,
      nationalPension: nationalPension, personal: personal, card: card, cardDed: cardDed,
      taxBase: taxBase, san: san, laborCredit: laborCredit,
      standardCredit: standardCredit, stdApplied: stdApplied,
      pEligible: pEligible, iEligible: iEligible, pensionEligible: pensionEligible,
      pensionRate: pensionRate, pensionCreditRaw: pensionCreditRaw, pensionApplied: pensionApplied,
      donation: donation, hometownCreditRaw: hometownCreditRaw, hometownApplied: hometownApplied,
      decided: decidedRounded, localTax: localTax, totalTax: totalTax
    };
  }

  function statRows(rows) {
    return rows.map(function (r) {
      var cls = 'stat-row' + (r[0].indexOf('= ') === 0 ? ' total' : '');
      return '<div class="' + cls + '"><span class="k">' + r[0] + '</span><span class="v ' + (r[2] || '') + '">' + r[1] + '</span></div>';
    }).join('');
  }
  function pctText(rate) {
    return (rate * 100).toFixed(rate * 100 % 1 === 0 ? 0 : 1) + '%';
  }

  T.register({
    id: 'yearend-tax',
    icon: '🧾',
    name: '연말정산 공제·환급 계산기',
    tag: '세금·연말정산',
    desc: '총급여와 기납부세액을 넣으면 연금저축·IRP, 신용·체크카드, 고향사랑기부금 공제를 반영해 2027년 귀속 기준 예상 환급액을 계산해요.',
    keywords: '연말정산 환급 세액공제 소득공제 연금저축 IRP 신용카드 체크카드 고향사랑기부금 13월의월급',
    render: function (root, api) {
      root.innerHTML =
        '<div class="tool-layout">' +
          '<div class="panel">' +
            '<h2>연말정산 정보 입력</h2>' +
            '<div class="field">' +
              '<label>귀속 연도</label>' +
              '<div class="segmented" id="yt-year" role="group" aria-label="귀속 연도">' +
                '<button type="button" class="seg-btn is-active" data-year="2027">2027년 귀속</button>' +
                '<button type="button" class="seg-btn" data-year="2026">2026년 귀속</button>' +
              '</div>' +
              '<span class="hint" id="yt-year-hint"></span>' +
            '</div>' +
            '<div class="field">' +
              '<label for="yt-gross">총급여 (연간, 비과세 제외)</label>' +
              '<input type="number" id="yt-gross" inputmode="numeric" min="0" step="1000000" value="48000000" />' +
              '<span class="hint">원천징수영수증·근로소득 지급명세서의 총급여액이에요.</span>' +
            '</div>' +
            '<div class="field">' +
              '<label for="yt-prepaid">기납부세액 (소득세 + 지방소득세 합계)</label>' +
              '<input type="number" id="yt-prepaid" inputmode="numeric" min="0" step="10000" value="0" placeholder="예: 2790720" />' +
              '<span class="hint">올해 급여명세서에서 뗀 소득세·지방소득세를 다 더한 금액이에요. 모르면 비워 두세요.</span>' +
            '</div>' +
            '<div class="field-grid">' +
              '<div class="field">' +
                '<label for="yt-dep">부양가족 수 (본인 포함)</label>' +
                '<input type="number" id="yt-dep" inputmode="numeric" min="1" max="20" step="1" value="1" />' +
                '<span class="hint">1인당 기본공제 150만 원</span>' +
              '</div>' +
              '<div class="field">' +
                '<label for="yt-pension">연금저축 납입액 (연간)</label>' +
                '<input type="number" id="yt-pension" inputmode="numeric" min="0" step="100000" value="3000000" />' +
                '<span class="hint">세액공제 한도 600만 원</span>' +
              '</div>' +
              '<div class="field">' +
                '<label for="yt-irp">IRP·퇴직연금 추가 납입액 (연간)</label>' +
                '<input type="number" id="yt-irp" inputmode="numeric" min="0" step="100000" value="0" />' +
                '<span class="hint">연금저축과 합쳐 최대 900만 원</span>' +
              '</div>' +
              '<div class="field">' +
                '<label for="yt-hometown">고향사랑기부금 (연간)</label>' +
                '<input type="number" id="yt-hometown" inputmode="numeric" min="0" step="10000" value="100000" />' +
                '<span class="hint">10만 원까지 전액 세액공제</span>' +
              '</div>' +
              '<div class="field">' +
                '<label for="yt-card">신용카드 연간 사용액</label>' +
                '<input type="number" id="yt-card" inputmode="numeric" min="0" step="100000" value="12000000" />' +
                '<span class="hint">공제율 15%</span>' +
              '</div>' +
              '<div class="field">' +
                '<label for="yt-check">체크카드·현금영수증 연간 사용액</label>' +
                '<input type="number" id="yt-check" inputmode="numeric" min="0" step="100000" value="3000000" />' +
                '<span class="hint">공제율 30%</span>' +
              '</div>' +
            '</div>' +
            '<div class="info-box" id="yt-info"></div>' +
          '</div>' +
          '<div class="result-card">' +
            '<div class="result-main">' +
              '<div class="result-label" id="yt-main-label">예상 결정세액 (지방세 포함)</div>' +
              '<div class="result-value" id="yt-main">-</div>' +
              '<div class="result-sub" id="yt-sub">-</div>' +
            '</div>' +
            '<div class="stat-list" id="yt-stats"></div>' +
            '<div id="yt-warn"></div>' +
            '<div id="yt-tips"></div>' +
            '<button type="button" class="btn btn-primary copy-btn" id="yt-copy">결과 복사</button>' +
            '<div class="note-small" id="yt-note"></div>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var els = {
        gross: $('yt-gross'), prepaid: $('yt-prepaid'), dep: $('yt-dep'),
        pension: $('yt-pension'), irp: $('yt-irp'), hometown: $('yt-hometown'),
        card: $('yt-card'), check: $('yt-check'),
        mainLabel: $('yt-main-label'), main: $('yt-main'), sub: $('yt-sub'),
        stats: $('yt-stats'), warn: $('yt-warn'), tips: $('yt-tips'),
        yearHint: $('yt-year-hint'), info: $('yt-info'), note: $('yt-note')
      };
      var year = '2027';
      var last = null;

      function applyYear() {
        els.info.innerHTML = INFO_HTML[year];
        els.note.innerHTML = NOTE_HTML[year];
        els.yearHint.textContent = YEAR_HINTS[year];
        root.querySelectorAll('#yt-year [data-year]').forEach(function (b) {
          b.classList.toggle('is-active', b.getAttribute('data-year') === year);
        });
      }

      function readParams() {
        return {
          year: year,
          gross: Math.max(0, api.numVal(els.gross)),
          prepaid: Math.max(0, api.numVal(els.prepaid)),
          dependents: Math.max(1, Math.min(20, Math.round(api.numVal(els.dep)) || 1)),
          pensionSave: Math.max(0, api.numVal(els.pension)),
          irp: Math.max(0, api.numVal(els.irp)),
          hometown: Math.max(0, api.numVal(els.hometown)),
          card: Math.max(0, api.numVal(els.card)),
          check: Math.max(0, api.numVal(els.check))
        };
      }

      function calc() {
        var p = readParams();
        var r = compute(p);

        if (p.gross <= 0) {
          els.mainLabel.textContent = '예상 결정세액 (지방세 포함)';
          els.main.textContent = '-';
          els.main.className = 'result-value';
          els.sub.textContent = '총급여를 입력하면 계산돼요.';
          els.stats.innerHTML = '';
          els.warn.innerHTML = '';
          els.tips.innerHTML = '';
          last = null;
          return;
        }

        var refund = p.prepaid - r.totalTax;
        if (p.prepaid > 0) {
          if (refund >= 0) {
            els.mainLabel.textContent = '예상 환급액';
            els.main.textContent = f.won(refund);
            els.main.className = 'result-value pos';
            els.sub.textContent = '총 납부세액 ' + f.won(r.totalTax) + ' · 기납부세액 ' + f.won(p.prepaid);
          } else {
            els.mainLabel.textContent = '예상 추가 납부액';
            els.main.textContent = f.won(Math.abs(refund));
            els.main.className = 'result-value neg';
            els.sub.textContent = '총 납부세액 ' + f.won(r.totalTax) + ' · 기납부세액 ' + f.won(p.prepaid);
          }
        } else {
          els.mainLabel.textContent = '예상 결정세액 (지방세 포함)';
          els.main.textContent = f.won(r.totalTax);
          els.main.className = 'result-value';
          els.sub.textContent = '기납부세액을 입력하면 환급·추가 납부액을 알려드려요.';
        }

        var rows = [
          ['총급여', f.won(p.gross)],
          ['− 근로소득공제', f.won(r.earned)],
          ['− 국민연금 보험료 공제 (추정)', f.won(r.nationalPension)],
          ['− 기본공제 (' + r.dependents + '명)', f.won(r.personal)],
          ['− 신용카드 등 소득공제', f.won(r.cardDed)],
          ['= 과세표준', f.won(r.taxBase)],
          ['산출세액 (기본세율)', f.won(r.san)],
          ['− 근로소득세액공제', f.won(r.laborCredit)],
          ['− 표준세액공제', f.won(r.stdApplied)],
          ['− 연금저축·IRP 세액공제 (소득세분)', f.won(r.pensionApplied)],
          ['− 고향사랑기부금 세액공제 (소득세분)', f.won(r.hometownApplied)],
          ['= 결정세액 (소득세)', f.won(r.decided)],
          ['+ 지방소득세 (결정세액의 10%)', f.won(r.localTax)],
          ['= 총 납부세액 (지방세 포함)', f.won(r.totalTax)]
        ];
        if (p.prepaid > 0) {
          rows.push(['기납부세액', f.won(p.prepaid)]);
          rows.push([
            refund >= 0 ? '= 예상 환급액' : '= 예상 추가 납부액',
            f.won(Math.abs(refund)),
            refund >= 0 ? 'pos' : 'neg'
          ]);
        }
        els.stats.innerHTML = statRows(rows);

        /* 경고·안내 */
        var warn = '';
        if (p.pensionSave > 6000000) {
          warn = '연금저축은 연 600만 원까지만 세액공제 대상이에요. 초과분은 IRP로 납입하면 합산 900만 원까지 한도를 늘릴 수 있어요.';
        }
        if (p.pensionSave + p.irp > 9000000) {
          warn = '연금계좌 세액공제 한도(합산 900만 원)를 넘어 초과 납입분은 공제되지 않아요.';
        }
        if (r.pensionCreditRaw > 0 && r.pensionApplied < r.pensionCreditRaw - 1) {
          warn = '공제할 세금(산출세액)이 부족해 연금 세액공제가 일부만 적용됐어요.';
        }
        if (p.hometown > 20000000) {
          warn = '고향사랑기부금은 연 2,000만 원까지만 세액공제 대상이에요.';
        }
        els.warn.innerHTML = warn ? '<div class="warn-box">' + warn + '</div>' : '';

        /* 공제 항목별 효과 */
        var tips = [];
        if (r.pensionEligible > 0) {
          var noPension = compute({
            year: p.year, gross: p.gross, dependents: p.dependents, pensionSave: 0, irp: 0,
            hometown: p.hometown, card: p.card, check: p.check, prepaid: 0
          });
          var pensionSaving = Math.max(0, noPension.totalTax - r.totalTax);
          tips.push('<li><strong>연금저축·IRP</strong>: 공제 대상 ' + f.won(r.pensionEligible) + ' × ' + pctText(r.pensionRate * 1.1) +
            ' → 절세 효과 ' + f.won(pensionSaving) + '</li>');
        }
        if (p.card > 0 || p.check > 0) {
          var noCard = compute({
            year: p.year, gross: p.gross, dependents: p.dependents, pensionSave: p.pensionSave, irp: p.irp,
            hometown: p.hometown, card: 0, check: 0, prepaid: 0
          });
          var cardSaving = Math.max(0, noCard.totalTax - r.totalTax);
          if (r.card.eligible) {
            tips.push('<li><strong>신용카드 등</strong>: 최저사용금액 ' + f.won(r.card.threshold) + ' 초과분에서 소득공제 ' +
              f.won(r.cardDed) + (r.card.limited ? ' (한도 ' + f.won(r.card.baseLimit) + ' 적용)' : '') +
              ' → 절세 효과 ' + f.won(cardSaving) + '</li>');
          } else {
            tips.push('<li><strong>신용카드 등</strong>: 사용액 합계 ' + f.won(r.card.total) + '이 최저사용금액(총급여의 25%) ' +
              f.won(r.card.threshold) + '을 넘지 않아 소득공제가 없어요.</li>');
          }
        }
        if (r.donation > 0) {
          var noHome = compute({
            year: p.year, gross: p.gross, dependents: p.dependents, pensionSave: p.pensionSave, irp: p.irp,
            hometown: 0, card: p.card, check: p.check, prepaid: 0
          });
          var homeSaving = Math.max(0, noHome.totalTax - r.totalTax);
          tips.push('<li><strong>고향사랑기부금</strong>: 세액공제 효과 ' + f.won(homeSaving) + ' (지방소득세 포함)</li>');
        }
        els.tips.innerHTML = tips.length ? '<div class="info-box"><strong>공제 항목별 절세 효과</strong><ul>' + tips.join('') + '</ul></div>' : '';

        last = { p: p, r: r, refund: refund };
      }

      [els.gross, els.prepaid, els.dep, els.pension, els.irp, els.hometown, els.card, els.check].forEach(function (el) {
        el.addEventListener('input', calc);
        el.addEventListener('change', calc);
      });
      root.querySelectorAll('#yt-year [data-year]').forEach(function (b) {
        b.addEventListener('click', function () {
          year = b.getAttribute('data-year');
          applyYear();
          calc();
        });
      });

      api.bindCopy($('yt-copy'), function () {
        if (!last) return '';
        var p = last.p, r = last.r;
        var out = '【연말정산 예상 세액】\n' +
          '총급여: ' + f.won(p.gross) + ' / 부양가족 ' + r.dependents + '명\n' +
          '과세표준: ' + f.won(r.taxBase) + '\n' +
          '산출세액: ' + f.won(r.san) + '\n' +
          '근로소득세액공제: ' + f.won(r.laborCredit) + ' / 표준세액공제: ' + f.won(r.stdApplied) + '\n' +
          '연금저축·IRP 세액공제(소득세분): ' + f.won(r.pensionApplied) + ' / 고향사랑기부금 세액공제(소득세분): ' + f.won(r.hometownApplied) + '\n' +
          '결정세액(소득세): ' + f.won(r.decided) + ' / 지방소득세: ' + f.won(r.localTax) + '\n' +
          '총 납부세액: ' + f.won(r.totalTax) + '\n';
        if (p.prepaid > 0) {
          out += '기납부세액: ' + f.won(p.prepaid) + '\n' +
            (last.refund >= 0 ? '예상 환급액: ' : '예상 추가 납부액: ') + f.won(Math.abs(last.refund)) + '\n';
        } else {
          out += '기납부세액을 입력하면 환급·추가 납부액이 계산돼요.\n';
        }
        return out + '(' + p.year + '년 귀속 기준 모의 계산 · 동구 실무·생활 계산기)';
      });

      applyYear();
      calc();
    }
  });
})();
