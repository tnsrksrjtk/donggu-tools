/* 주휴수당 · 실업급여 계산기 (2027년 기준 기본 · 2026년 선택 가능) */
(function () {
  'use strict';
  var T = window.DongguTools;
  var f = T.fmt;

  var MIN_WAGE_2027 = 10700;      /* 2027년 최저임금 (시간급, 고용노동부고시 제2026-60호) */
  var MIN_WAGE_2026 = 10320;      /* 2026년 최저임금 (시간급) */
  var WEEKS_PER_MONTH = 365 / 7 / 12; /* 약 4.345주 */

  /* 이직일 기준 연도별 구직급여 상·하한 (1일 8시간 기준) */
  var JOB_SEEK = {
    '2027': {
      cap: 68100,     /* 현행 고용보험법 시행령 제68조 (기초일액 상한 113,500원 × 60%). 하한 연동 개정안(약 70,568원)은 공포 전 */
      floor: 68480    /* 2027년 최저임금 10,700 × 80% × 8시간 */
    },
    '2026': {
      cap: 68100,     /* 2026.1.1 이후 이직자 1일 상한액 */
      floor: 66048    /* 2026년 최저임금 10,320 × 80% × 8시간 */
    }
  };

  var UNEMP_HINTS = {
    '2027': '2027년 1월 1일 이후 이직자 기준 — 하한 68,480원(최저임금 10,700원 × 80% × 8시간) · 현행 상한 68,100원',
    '2026': '2026년에 이직한 분 기준 — 상한 68,100원 · 하한 66,048원(최저임금 10,320원 × 80% × 8시간)'
  };

  var UNEMP_INFO = {
    '2027':
      '<strong>2027년 1월 1일 이후 이직자 기준</strong>' +
      '<ul>' +
        '<li>1일 구직급여 = 1일 평균임금의 60%. <strong>하한 68,480원</strong>(2027년 최저임금 10,700원 × 80% × 8시간) · 현행 <strong>상한 68,100원</strong></li>' +
        '<li>2027년은 하한이 현행 상한보다 380원 높아, 8시간 기준은 하한액(68,480원)이 우선 적용돼요(고용보험법 제46조 제2항).</li>' +
        '<li>상한을 최저임금에 연동(약 70,568원)하는 시행령 개정안은 2026년 12월 현재 공포 전이라 현행 68,100원 기준으로 계산해요.</li>' +
        '<li>소정급여일수: 1년 미만 120일 / 1~3년 150·180일 / 3~5년 180·210일 / 5~10년 210·240일 / 10년 이상 240·270일 (뒤 숫자는 50세 이상·장애인)</li>' +
      '</ul>',
    '2026':
      '<strong>2026년 1월 1일 이후 이직자 기준</strong>' +
      '<ul>' +
        '<li>1일 구직급여 = 1일 평균임금의 60% (상한 68,100원 · 하한 66,048원, 8시간 기준)</li>' +
        '<li>하한액 = 2026년 최저임금 10,320원 × 80% × 8시간. 1일 소정근로시간이 8시간 미만이면 하한액도 시간에 비례해 낮아져요.</li>' +
        '<li>소정급여일수: 1년 미만 120일 / 1~3년 150·180일 / 3~5년 180·210일 / 5~10년 210·240일 / 10년 이상 240·270일 (뒤 숫자는 50세 이상·장애인)</li>' +
      '</ul>'
  };

  /* 연령·고용보험 가입기간별 소정급여일수 (고용보험법 별표 1) */
  function benefitDays(years, is50) {
    var y = Math.max(0, years);
    if (y < 1) return 120;
    if (y < 3) return is50 ? 180 : 150;
    if (y < 5) return is50 ? 210 : 180;
    if (y < 10) return is50 ? 240 : 210;
    return is50 ? 270 : 240;
  }

  function statRows(rows) {
    return rows.map(function (r) {
      var cls = 'stat-row' + (r[0].indexOf('= ') === 0 ? ' total' : '');
      return '<div class="' + cls + '"><span class="k">' + r[0] + '</span><span class="v ' + (r[2] || '') + '">' + r[1] + '</span></div>';
    }).join('');
  }
  function numText(v, digits) {
    var d = typeof digits === 'number' ? digits : 1;
    return Number.isFinite(v) ? v.toLocaleString('ko-KR', { maximumFractionDigits: d }) : '0';
  }

  T.register({
    id: 'weekly-unemployment',
    icon: '💼',
    name: '주휴수당·실업급여 계산기',
    tag: '직장·급여',
    desc: '시급과 주간 근로시간으로 주휴수당·주급·월급을, 월 평균급여와 근속연수·나이로 실업급여를 계산해요.',
    keywords: '주휴수당 알바 아르바이트 시급 최저임금 주급 월급 실업급여 구직급여 수급일수 소정급여일수',
    render: function (root, api) {
      root.innerHTML =
        '<div class="tabbar" role="tablist" aria-label="계산 종류">' +
          '<button type="button" class="tab-btn is-active" role="tab" data-tab="weekly" aria-selected="true">주휴수당</button>' +
          '<button type="button" class="tab-btn" role="tab" data-tab="unemployment" aria-selected="false">실업급여</button>' +
        '</div>' +
        '<div id="wu-tab-weekly"></div>' +
        '<div id="wu-tab-unemployment" hidden></div>';

      var weeklyRoot = root.querySelector('#wu-tab-weekly');
      var unempRoot = root.querySelector('#wu-tab-unemployment');

      /* ───────── ① 주휴수당 ───────── */
      weeklyRoot.innerHTML =
        '<div class="tool-layout">' +
          '<div class="panel">' +
            '<h2>근무 조건 입력</h2>' +
            '<div class="field-grid">' +
              '<div class="field">' +
                '<label for="wu-wage">시급 (원)</label>' +
                '<input type="number" id="wu-wage" inputmode="numeric" min="0" step="10" value="10700" />' +
                '<span class="hint">2027년 최저임금은 10,700원이에요(월 환산 2,236,300원).</span>' +
              '</div>' +
              '<div class="field">' +
                '<label for="wu-hours">1주 소정근로시간 (시간)</label>' +
                '<input type="number" id="wu-hours" inputmode="decimal" min="0" max="80" step="1" value="40" />' +
                '<span class="hint">계약서 기준(연장근로 제외), 4주 평균 기준이에요.</span>' +
              '</div>' +
            '</div>' +
            '<div class="preset-row" aria-label="시급 빠른 선택">' +
              '<button type="button" class="preset-chip" data-wage="10700">최저시급 10,700</button>' +
              '<button type="button" class="preset-chip" data-wage="11000">11,000</button>' +
              '<button type="button" class="preset-chip" data-wage="12000">12,000</button>' +
              '<button type="button" class="preset-chip" data-wage="15000">15,000</button>' +
            '</div>' +
            '<div class="preset-row" aria-label="주간 근로시간 빠른 선택">' +
              '<button type="button" class="preset-chip" data-hours="15">15시간</button>' +
              '<button type="button" class="preset-chip" data-hours="20">20시간</button>' +
              '<button type="button" class="preset-chip" data-hours="30">30시간</button>' +
              '<button type="button" class="preset-chip" data-hours="40">40시간</button>' +
            '</div>' +
            '<label class="check-line" for="wu-attend">' +
              '<input type="checkbox" id="wu-attend" checked />' +
              '<span>이번 주 소정근로일을 모두 출근했어요 <span class="hint" style="display:inline;margin:0;">(개근)</span></span>' +
            '</label>' +
            '<div class="info-box">' +
              '<strong>주휴수당 조건과 계산식</strong>' +
              '<ul>' +
                '<li>4주 평균 1주 소정근로시간이 <strong>15시간 이상</strong>이고 소정근로일을 개근하면 주휴수당이 생겨요. (5인 미만 사업장도 적용)</li>' +
                '<li>주휴수당 = (1주 소정근로시간 ÷ 40) × 8시간 × 시급 (주 40시간을 넘어도 최대 8시간분)</li>' +
                '<li>월 환산은 1년 365일 ÷ 7일 ÷ 12개월 ≈ 4.345주 기준이에요.</li>' +
              '</ul>' +
            '</div>' +
          '</div>' +
          '<div class="result-card">' +
            '<div class="result-main">' +
              '<div class="result-label">1주 주휴수당</div>' +
              '<div class="result-value pos" id="wu-holiday">-</div>' +
              '<div class="result-sub" id="wu-holiday-sub">-</div>' +
            '</div>' +
            '<div class="stat-list" id="wu-stats"></div>' +
            '<div id="wu-warn"></div>' +
            '<button type="button" class="btn btn-primary copy-btn" id="wu-copy">결과 복사</button>' +
            '<div class="note-small">세전 금액이며 결근·지각 공제, 연장·야간·휴일 수당은 반영하지 않았어요. 월급제 근로자는 보통 월급에 주휴수당이 이미 포함되어 있어요.</div>' +
          '</div>' +
        '</div>';

      var $w = function (id) { return weeklyRoot.querySelector('#' + id); };
      var wWage = $w('wu-wage'), wHours = $w('wu-hours'), wAttend = $w('wu-attend');
      var wHoliday = $w('wu-holiday'), wHolidaySub = $w('wu-holiday-sub'), wStats = $w('wu-stats'), wWarn = $w('wu-warn');
      var lastWeekly = null;

      function calcWeekly() {
        var wage = Math.max(0, api.numVal(wWage));
        var hours = Math.max(0, api.numVal(wHours));
        var attended = wAttend.checked;
        var eligible = hours >= 15 && attended && wage > 0;

        var holidayHours = eligible ? (Math.min(hours, 40) / 40) * 8 : 0;
        var holidayPay = holidayHours * wage;
        var weeklyWorkPay = wage * hours;
        var weeklyTotal = weeklyWorkPay + holidayPay;
        var monthlyHoliday = holidayPay * WEEKS_PER_MONTH;
        var monthlyTotal = weeklyTotal * WEEKS_PER_MONTH;
        var includedWage = eligible ? wage * 1.2 : wage;

        wHoliday.textContent = f.won(holidayPay);
        wHoliday.className = 'result-value ' + (holidayPay > 0 ? 'pos' : '');
        if (hours <= 0) {
          wHolidaySub.textContent = '시급과 1주 소정근로시간을 입력해 주세요.';
        } else if (hours < 15) {
          wHolidaySub.textContent = '1주 소정근로시간 15시간 미만 — 주휴수당 없음';
        } else if (!attended) {
          wHolidaySub.textContent = '소정근로일 미개근 — 이번 주 주휴수당 없음';
        } else {
          wHolidaySub.textContent = '주휴시간 ' + numText(holidayHours, 2) + '시간 · 1주 급여(주휴 포함) ' + f.won(weeklyTotal);
        }

        wStats.innerHTML = statRows([
          ['시급', f.won(wage)],
          ['1주 소정근로시간', numText(hours, 2) + '시간'],
          ['주휴시간', numText(holidayHours, 2) + '시간'],
          ['1주 근로 임금', f.won(weeklyWorkPay)],
          ['+ 1주 주휴수당', f.won(holidayPay), holidayPay > 0 ? 'pos' : ''],
          ['= 1주 급여 합계 (주휴 포함)', f.won(weeklyTotal)],
          ['월 환산 주휴수당 (4.345주)', f.won(monthlyHoliday)],
          ['월 환산 급여 (주휴 포함)', f.won(monthlyTotal)],
          ['주휴 포함 시급 (환산)', f.won(includedWage)]
        ]);

        var warn = '';
        if (hours > 0 && hours < 15) {
          warn = '4주 평균 1주 소정근로시간이 15시간 미만이면 주휴수당이 없어요. (근로기준법 제18조 제3항)';
        } else if (hours >= 15 && !attended) {
          warn = '그 주의 소정근로일을 하나라도 결근하면 주휴수당이 생기지 않아요.';
        } else if (hours > 40) {
          warn = '주 40시간을 넘는 시간은 주휴수당 계산에서 최대 8시간분까지만 반영돼요.';
        }
        wWarn.innerHTML = warn ? '<div class="warn-box">' + warn + '</div>' : '';

        lastWeekly = {
          wage: wage, hours: hours, holidayHours: holidayHours, holidayPay: holidayPay,
          weeklyWorkPay: weeklyWorkPay, weeklyTotal: weeklyTotal,
          monthlyHoliday: monthlyHoliday, monthlyTotal: monthlyTotal, eligible: eligible, attended: attended
        };
      }

      [wWage, wHours].forEach(function (el) {
        el.addEventListener('input', calcWeekly);
        el.addEventListener('change', calcWeekly);
      });
      wAttend.addEventListener('change', calcWeekly);
      weeklyRoot.querySelectorAll('[data-wage]').forEach(function (btn) {
        btn.addEventListener('click', function () { wWage.value = btn.getAttribute('data-wage'); calcWeekly(); });
      });
      weeklyRoot.querySelectorAll('[data-hours]').forEach(function (btn) {
        btn.addEventListener('click', function () { wHours.value = btn.getAttribute('data-hours'); calcWeekly(); });
      });
      api.bindCopy($w('wu-copy'), function () {
        if (!lastWeekly) return '';
        return '【주휴수당 계산】\n' +
          '시급: ' + f.won(lastWeekly.wage) + ' / 1주 소정근로시간: ' + numText(lastWeekly.hours, 2) + '시간\n' +
          '주휴시간: ' + numText(lastWeekly.holidayHours, 2) + '시간\n' +
          '1주 주휴수당: ' + f.won(lastWeekly.holidayPay) + '\n' +
          '1주 급여(주휴 포함): ' + f.won(lastWeekly.weeklyTotal) + '\n' +
          '월 환산 주휴수당: ' + f.won(lastWeekly.monthlyHoliday) + '\n' +
          '월 환산 급여(주휴 포함): ' + f.won(lastWeekly.monthlyTotal) + '\n' +
          '(출처: 동구 실무·생활 계산기)';
      });

      /* ───────── ② 실업급여 ───────── */
      unempRoot.innerHTML =
        '<div class="tool-layout">' +
          '<div class="panel">' +
            '<h2>이직 정보 입력</h2>' +
            '<div class="field">' +
              '<label>이직일 기준</label>' +
              '<div class="segmented" id="wu-year" role="group" aria-label="이직일 기준">' +
                '<button type="button" class="seg-btn is-active" data-year="2027">2027년 이후 이직</button>' +
                '<button type="button" class="seg-btn" data-year="2026">2026년 이직</button>' +
              '</div>' +
              '<span class="hint" id="wu-year-hint"></span>' +
            '</div>' +
            '<div class="field">' +
              '<label for="wu-salary">월 평균급여 (퇴직 전 3개월 평균, 세전)</label>' +
              '<input type="number" id="wu-salary" inputmode="numeric" min="0" step="100000" value="3500000" />' +
              '<span class="hint">상여·비과세를 뺀 평균임금 기준이에요. 월급 ÷ 30일로 1일 평균임금을 계산해요.</span>' +
            '</div>' +
            '<div class="field-grid">' +
              '<div class="field">' +
                '<label for="wu-years">고용보험 가입기간 · 근속연수 (년)</label>' +
                '<input type="number" id="wu-years" inputmode="decimal" min="0" max="60" step="0.5" value="3" />' +
                '<span class="hint">1년 미만은 1보다 작게 입력하세요.</span>' +
              '</div>' +
              '<div class="field">' +
                '<label for="wu-age">이직일 현재 만 나이</label>' +
                '<input type="number" id="wu-age" inputmode="numeric" min="15" max="99" step="1" value="35" />' +
                '<span class="hint">50세 이상은 수급일수가 늘어나요.</span>' +
              '</div>' +
            '</div>' +
            '<label class="check-line" for="wu-disabled">' +
              '<input type="checkbox" id="wu-disabled" />' +
              '<span>장애인 등록자예요 <span class="hint" style="display:inline;margin:0;">— 나이와 관계없이 50세 이상과 같은 수급일수를 적용해요.</span></span>' +
            '</label>' +
            '<div class="info-box" id="wu-unemp-info"></div>' +
          '</div>' +
          '<div class="result-card">' +
            '<div class="result-main">' +
              '<div class="result-label">1일 구직급여액</div>' +
              '<div class="result-value pos" id="wu-daily">-</div>' +
              '<div class="result-sub" id="wu-daily-sub">-</div>' +
            '</div>' +
            '<div class="stat-list" id="wu-unemp-stats"></div>' +
            '<div id="wu-unemp-warn"></div>' +
            '<button type="button" class="btn btn-primary copy-btn" id="wu-unemp-copy">결과 복사</button>' +
            '<div class="note-small">실제 수급 자격은 비자발적 이직, 이직 전 18개월간 피보험단위기간 180일 이상, 재취업 활동 등의 요건을 따로 충족해야 해요. 실제 평균임금은 퇴직 전 3개월 임금총액 ÷ 그 기간 총일수로 계산되며, 이 계산기는 월급 ÷ 30일로 근사했어요.</div>' +
          '</div>' +
        '</div>';

      var $u = function (id) { return unempRoot.querySelector('#' + id); };
      var uSalary = $u('wu-salary'), uYears = $u('wu-years'), uAge = $u('wu-age'), uDisabled = $u('wu-disabled');
      var uDaily = $u('wu-daily'), uDailySub = $u('wu-daily-sub'), uStats = $u('wu-unemp-stats'), uWarn = $u('wu-unemp-warn');
      var uYearHint = $u('wu-year-hint'), uInfo = $u('wu-unemp-info');
      var unempYear = '2027';
      var lastUnemp = null;

      function applyUnempYear() {
        uInfo.innerHTML = UNEMP_INFO[unempYear];
        uYearHint.textContent = UNEMP_HINTS[unempYear];
        root.querySelectorAll('#wu-year [data-year]').forEach(function (b) {
          b.classList.toggle('is-active', b.getAttribute('data-year') === unempYear);
        });
      }

      function calcUnemp() {
        var J = JOB_SEEK[unempYear];
        var salary = Math.max(0, api.numVal(uSalary));
        var years = Math.max(0, api.numVal(uYears));
        var age = Math.max(0, Math.round(api.numVal(uAge)));
        var is50 = age >= 50 || uDisabled.checked;

        if (salary <= 0) {
          uDaily.textContent = '-';
          uDaily.className = 'result-value';
          uDailySub.textContent = '월 평균급여를 입력하면 계산돼요.';
          uStats.innerHTML = '';
          uWarn.innerHTML = '';
          lastUnemp = null;
          return;
        }

        var baseDaily = salary / 30;          /* 1일 평균임금 (근사) */
        var raw = baseDaily * 0.6;            /* 구직급여 기준 60% */
        /* 상한을 먼저 적용한 뒤, 그 금액이 하한보다 낮으면 하한(최저구직급여일액)을 지급 (고용보험법 제46조 제2항) */
        var cappedRaw = Math.min(J.cap, raw);
        var daily = Math.max(J.floor, cappedRaw);
        var capped = 'within';
        if (raw < J.floor) capped = 'floor';
        else if (J.floor > J.cap) capped = 'floor_over_cap';
        else if (raw > J.cap) capped = 'cap';
        var days = benefitDays(years, is50);
        var total = daily * days;
        var monthly = daily * 30;

        uDaily.textContent = f.won(daily);
        uDaily.className = 'result-value pos';
        uDailySub.textContent = '총 예상 수급액 ' + f.won(total) + ' · 소정급여일수 ' + days + '일';

        var capText;
        if (capped === 'cap') capText = '상한액 ' + f.won(J.cap) + ' 적용';
        else if (capped === 'floor') capText = '하한액 ' + f.won(J.floor) + ' 적용';
        else if (capped === 'floor_over_cap') capText = '하한액 ' + f.won(J.floor) + ' 적용 (현행 상한 ' + f.won(J.cap) + '보다 높아 하한 우선)';
        else capText = '상·하한 안에서 적용';

        uStats.innerHTML = statRows([
          ['월 평균급여 (세전)', f.won(salary)],
          ['1일 평균임금 (월급 ÷ 30)', f.won(baseDaily)],
          ['기본 60% 금액', f.won(raw)],
          ['상·하한 적용 결과', capText],
          ['1일 구직급여액', f.won(daily)],
          ['소정급여일수 (' + (is50 ? '50세 이상·장애인' : '50세 미만') + ')', days + '일'],
          ['월 환산 (30일 기준)', f.won(monthly)],
          ['= 총 예상 수급액 (세전)', f.won(total)]
        ]);

        var warn = '';
        if (capped === 'cap') warn = '평균임금의 60%가 1일 상한액(' + f.won(J.cap) + ')을 넘어 상한액이 적용됐어요.';
        else if (capped === 'floor') warn = '평균임금의 60%가 1일 하한액(' + f.won(J.floor) + ')보다 낮아 하한액이 적용됐어요.';
        else if (capped === 'floor_over_cap') warn = '2027년 하한액(' + f.won(J.floor) + ')이 현행 상한액(' + f.won(J.cap) + ')보다 380원 높아, 8시간 기준은 하한액이 우선 적용돼요. 상한 연동 시행령 개정안(약 70,568원)이 공포되면 달라질 수 있어요.';
        uWarn.innerHTML = warn ? '<div class="warn-box">' + warn + '</div>' : '';

        lastUnemp = { year: unempYear, salary: salary, years: years, age: age, is50: is50, baseDaily: baseDaily, raw: raw, daily: daily, days: days, total: total, capped: capped, cap: J.cap, floor: J.floor };
      }

      [uSalary, uYears, uAge].forEach(function (el) {
        el.addEventListener('input', calcUnemp);
        el.addEventListener('change', calcUnemp);
      });
      uDisabled.addEventListener('change', calcUnemp);
      root.querySelectorAll('#wu-year [data-year]').forEach(function (b) {
        b.addEventListener('click', function () {
          unempYear = b.getAttribute('data-year');
          applyUnempYear();
          calcUnemp();
        });
      });
      api.bindCopy($u('wu-unemp-copy'), function () {
        if (!lastUnemp) return '';
        return '【실업급여(구직급여) 계산】\n' +
          '월 평균급여: ' + f.won(lastUnemp.salary) + ' / 가입기간 ' + numText(lastUnemp.years, 1) + '년 / 만 ' + lastUnemp.age + '세\n' +
          '1일 구직급여액: ' + f.won(lastUnemp.daily) + ' (상한 ' + f.won(lastUnemp.cap) + ' · 하한 ' + f.won(lastUnemp.floor) + ')\n' +
          '소정급여일수: ' + lastUnemp.days + '일\n' +
          '총 예상 수급액: ' + f.won(lastUnemp.total) + '\n' +
          '(' + (lastUnemp.year === '2027' ? '2027.1.1 이후' : '2026년') + ' 이직자 기준 · 출처: 동구 실무·생활 계산기)';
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
          weeklyRoot.hidden = tab !== 'weekly';
          unempRoot.hidden = tab !== 'unemployment';
        });
      });

      applyUnempYear();
      calcWeekly();
      calcUnemp();
    }
  });
})();
