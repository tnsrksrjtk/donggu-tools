/* 영업일(근무일수) 계산기 — 2026~2027년 한국 법정 공휴일 반영 */
(function () {
  'use strict';
  var T = window.DongguTools;
  var f = T.fmt;

  /* 2026년 관공서 공휴일 (대체공휴일·지방선거일 포함) */
  var HOLIDAYS_2026 = {
    '2026-01-01': '신정',
    '2026-02-16': '설날 연휴',
    '2026-02-17': '설날',
    '2026-02-18': '설날 연휴',
    '2026-03-01': '삼일절',
    '2026-03-02': '대체공휴일(삼일절)',
    '2026-05-01': '노동절',
    '2026-05-05': '어린이날',
    '2026-05-24': '부처님오신날',
    '2026-05-25': '대체공휴일(부처님오신날)',
    '2026-06-03': '전국동시지방선거일',
    '2026-06-06': '현충일',
    '2026-07-17': '제헌절',
    '2026-08-15': '광복절',
    '2026-08-17': '대체공휴일(광복절)',
    '2026-09-24': '추석 연휴',
    '2026-09-25': '추석',
    '2026-09-26': '추석 연휴',
    '2026-10-03': '개천절',
    '2026-10-05': '대체공휴일(개천절)',
    '2026-10-09': '한글날',
    '2026-12-25': '성탄절'
  };

  /* 2027년 관공서 공휴일 (우주항공청 「2027년 월력요항」, 24일 · 대체공휴일 7일) */
  var HOLIDAYS_2027 = {
    '2027-01-01': '신정',
    '2027-02-06': '설날 연휴',
    '2027-02-07': '설날',
    '2027-02-08': '설날 연휴',
    '2027-02-09': '대체공휴일(설날)',
    '2027-03-01': '삼일절',
    '2027-05-01': '노동절',
    '2027-05-03': '대체공휴일(노동절)',
    '2027-05-05': '어린이날',
    '2027-05-13': '부처님오신날',
    '2027-06-06': '현충일',
    '2027-07-17': '제헌절',
    '2027-07-19': '대체공휴일(제헌절)',
    '2027-08-15': '광복절',
    '2027-08-16': '대체공휴일(광복절)',
    '2027-09-14': '추석 연휴',
    '2027-09-15': '추석',
    '2027-09-16': '추석 연휴',
    '2027-10-03': '개천절',
    '2027-10-04': '대체공휴일(개천절)',
    '2027-10-09': '한글날',
    '2027-10-11': '대체공휴일(한글날)',
    '2027-12-25': '기독탄신일',
    '2027-12-27': '대체공휴일(기독탄신일)'
  };

  var HOLIDAYS = {};
  [HOLIDAYS_2026, HOLIDAYS_2027].forEach(function (h) {
    Object.keys(h).forEach(function (k) { HOLIDAYS[k] = h[k]; });
  });

  function toDate(str) {
    if (!str) return null;
    var p = String(str).split('-');
    if (p.length !== 3) return null;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d.getTime()) ? null : d;
  }
  function iso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function addDays(d, n) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() + n);
    return x;
  }
  var WD = ['일', '월', '화', '수', '목', '금', '토'];

  T.register({
    id: 'business-days',
    icon: '📅',
    name: '영업일(근무일수) 계산기',
    tag: '업무',
    desc: '시작일부터 종료일까지 주말과 법정 공휴일(2026~2027년)을 뺀 실제 영업일 수를 세어 줘요.',
    keywords: '영업일 근무일 워크데이 공휴일 주말 날짜 계산 납기',
    render: function (root, api) {
      var today = new Date();
      var defStart = iso(today);
      var defEnd = iso(addDays(today, 14));

      root.innerHTML =
        '<div class="tool-layout">' +
          '<div class="panel">' +
            '<h2>기간 선택</h2>' +
            '<div class="field-grid">' +
              '<div class="field">' +
                '<label for="bd-start">시작일</label>' +
                '<input type="date" id="bd-start" value="' + defStart + '" />' +
              '</div>' +
              '<div class="field">' +
                '<label for="bd-end">종료일</label>' +
                '<input type="date" id="bd-end" value="' + defEnd + '" />' +
              '</div>' +
            '</div>' +
            '<div class="preset-row" aria-label="기간 빠른 선택">' +
              '<button type="button" class="preset-chip" data-days="7">1주일</button>' +
              '<button type="button" class="preset-chip" data-days="30">한 달</button>' +
              '<button type="button" class="preset-chip" data-days="90">3개월</button>' +
              '<button type="button" class="preset-chip" data-days="365">1년</button>' +
            '</div>' +
            '<label class="check-line" for="bd-include-start">' +
              '<input type="checkbox" id="bd-include-start" checked />' +
              '<span>시작일도 근무일로 세기 (보통 체크)</span>' +
            '</label>' +
            '<label class="check-line" for="bd-holiday">' +
              '<input type="checkbox" id="bd-holiday" checked />' +
              '<span>법정 공휴일 제외 (2026~2027년)</span>' +
            '</label>' +
            '<label class="check-line" for="bd-sat">' +
              '<input type="checkbox" id="bd-sat" />' +
              '<span>토요일도 근무일로 계산 (주 6일 근무)</span>' +
            '</label>' +
            '<div class="info-box">' +
              '<strong>2026~2027년 법정 공휴일을 반영했어요</strong>' +
              '<ul>' +
                '<li>2027년: 공휴일 24일 중 평일 공휴일 15일(대체공휴일 7일 포함) — 설 연휴 2/6~9, 추석 연휴 9/14~16</li>' +
                '<li>2026년: 공휴일 22일 중 평일 공휴일 16일(대체공휴일 4일·6/3 지방선거일 포함)</li>' +
                '<li>2028년 이후 날짜는 공휴일 없이 주말만 제외해 계산해요.</li>' +
              '</ul>' +
            '</div>' +
          '</div>' +
          '<div class="result-card">' +
            '<div class="result-main">' +
              '<div class="result-label">영업일 수</div>' +
              '<div class="result-value pos" id="bd-count">-</div>' +
              '<div class="result-sub" id="bd-sub">-</div>' +
            '</div>' +
            '<div class="stat-list" id="bd-stats"></div>' +
            '<div id="bd-holiday-list"></div>' +
            '<button type="button" class="btn btn-primary copy-btn" id="bd-copy">결과 복사</button>' +
            '<div class="note-small">주말·공휴일만 뺀 계산이에요. 회사 휴무일·연차·임시공휴일은 반영되지 않으니 납기 약속 전에 한 번 더 확인하세요.</div>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var startEl = $('bd-start'), endEl = $('bd-end');
      var incStart = $('bd-include-start'), useHoliday = $('bd-holiday'), satWork = $('bd-sat');
      var countEl = $('bd-count'), subEl = $('bd-sub'), stats = $('bd-stats'), hList = $('bd-holiday-list');
      var last = null;

      function calc() {
        var s = toDate(startEl.value);
        var e = toDate(endEl.value);
        if (!s || !e) {
          countEl.textContent = '-';
          subEl.textContent = '시작일과 종료일을 선택해 주세요.';
          stats.innerHTML = '';
          hList.innerHTML = '';
          return;
        }
        if (e < s) {
          countEl.textContent = '-';
          subEl.textContent = '종료일이 시작일보다 빨라요.';
          stats.innerHTML = '';
          hList.innerHTML = '';
          return;
        }

        var totalDays = 0;
        var weekendDays = 0;
        var holidayDays = 0;
        var business = 0;
        var excluded = [];
        var cur = new Date(s.getFullYear(), s.getMonth(), s.getDate());
        while (cur <= e) {
          var key = iso(cur);
          var wd = cur.getDay();
          var isWeekend = wd === 0 || (wd === 6 && !satWork.checked);
          var isHoliday = useHoliday.checked && !!HOLIDAYS[key];
          var counts = incStart.checked || cur.getTime() !== s.getTime();

          if (counts) {
            totalDays++;
            if (isWeekend) weekendDays++;
            else if (isHoliday) {
              holidayDays++;
              excluded.push(key + ' ' + HOLIDAYS[key]);
            } else business++;
          }
          cur = addDays(cur, 1);
        }

        countEl.textContent = f.num(business) + '일';
        subEl.textContent = startEl.value + ' (' + WD[s.getDay()] + ') ~ ' + endEl.value + ' (' + WD[e.getDay()] + ')';
        var rows = [
          ['전체 날짜 수', f.num(totalDays) + '일'],
          ['주말' + (satWork.checked ? '(일요일만)' : ''), f.num(weekendDays) + '일'],
          ['공휴일 (평일)', f.num(holidayDays) + '일'],
          ['= 영업일', f.num(business) + '일']
        ];
        stats.innerHTML = rows.map(function (r) {
          var cls = 'stat-row' + (r[0].indexOf('= ') === 0 ? ' total' : '');
          return '<div class="' + cls + '"><span class="k">' + r[0] + '</span><span class="v">' + r[1] + '</span></div>';
        }).join('');

        if (excluded.length) {
          hList.innerHTML = '<div style="margin-top:14px"><div class="result-label">이 기간에 낀 평일 공휴일</div><div class="holiday-chips">' +
            excluded.map(function (x) { return '<span class="holiday-chip">' + x.replace(/^\d{4}-/, '') + '</span>'; }).join('') +
            '</div></div>';
        } else {
          hList.innerHTML = '';
        }

        last = { start: startEl.value, end: endEl.value, total: totalDays, weekend: weekendDays, holiday: holidayDays, business: business };
      }

      [startEl, endEl].forEach(function (el) {
        el.addEventListener('input', calc);
        el.addEventListener('change', calc);
      });
      [incStart, useHoliday, satWork].forEach(function (el) { el.addEventListener('change', calc); });
      root.querySelectorAll('[data-days]').forEach(function (b) {
        b.addEventListener('click', function () {
          var s = toDate(startEl.value) || new Date();
          endEl.value = iso(addDays(s, Number(b.getAttribute('data-days')) - 1));
          calc();
        });
      });

      api.bindCopy($('bd-copy'), function () {
        if (!last) return '';
        return '【영업일 계산】\n' +
          last.start + ' ~ ' + last.end + '\n' +
          '전체 ' + f.num(last.total) + '일 중 주말 ' + f.num(last.weekend) + '일, 공휴일 ' + f.num(last.holiday) + '일 제외\n' +
          '영업일: ' + f.num(last.business) + '일\n' +
          '(출처: 동구 실무·생활 계산기)';
      });

      calc();
    }
  });
})();
