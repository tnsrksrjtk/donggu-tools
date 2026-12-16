/* 퇴직금 계산기 */
(function () {
  'use strict';
  var T = window.DongguTools;
  var f = T.fmt;

  function toDate(str) {
    if (!str) return null;
    var p = String(str).split('-');
    if (p.length !== 3) return null;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d.getTime()) ? null : d;
  }
  function daysBetween(a, b) {
    var ms = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    return Math.round(ms / 86400000);
  }
  function iso(d) {
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }
  function addMonthsClamped(d, months) {
    var y = d.getFullYear();
    var m = d.getMonth() + months;
    var target = new Date(y, m, 1);
    var lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    return new Date(target.getFullYear(), target.getMonth(), Math.min(d.getDate(), lastDay));
  }

  T.register({
    id: 'severance',
    icon: '📦',
    name: '퇴직금 계산기',
    tag: '직장·급여',
    desc: '입사일·퇴사일과 최근 3개월 급여로 법정 퇴직금(1일 평균임금 × 30일)을 계산해요.',
    keywords: '퇴직금 퇴사 퇴직 평균임금 근속연수 퇴직소득',
    render: function (root, api) {
      var today = new Date();
      var defQuit = iso(today);
      var defJoin = iso(new Date(today.getFullYear() - 3, today.getMonth(), today.getDate()));

      root.innerHTML =
        '<div class="tool-layout">' +
          '<div class="panel">' +
            '<h2>근무 정보 입력</h2>' +
            '<div class="field-grid">' +
              '<div class="field">' +
                '<label for="sv-join">입사일</label>' +
                '<input type="date" id="sv-join" value="' + defJoin + '" />' +
              '</div>' +
              '<div class="field">' +
                '<label for="sv-quit">퇴사일 (마지막 근무일)</label>' +
                '<input type="date" id="sv-quit" value="' + defQuit + '" />' +
              '</div>' +
            '</div>' +
            '<div class="field">' +
              '<label for="sv-pay">월 급여 (세전, 최근 기준)</label>' +
              '<input type="number" id="sv-pay" inputmode="numeric" min="0" step="100000" value="3000000" />' +
              '<span class="hint">기본급 + 각종 수당. 상여금·연차수당은 3개월 합계에 직접 더해 주세요.</span>' +
            '</div>' +
            '<div class="field">' +
              '<label for="sv-sum">최근 3개월 임금 총액</label>' +
              '<input type="number" id="sv-sum" inputmode="numeric" min="0" step="100000" />' +
              '<span class="hint" id="sv-sum-hint">월 급여 × 3으로 자동 입력돼요. 실제 금액이 다르면 고쳐 주세요.</span>' +
            '</div>' +
            '<div class="info-box">' +
              '<strong>퇴직금은 이렇게 계산해요</strong>' +
              '<ul>' +
                '<li>1일 평균임금 = 최근 3개월 임금 총액 ÷ 그 기간의 달력 일수</li>' +
                '<li>퇴직금 = 1일 평균임금 × 30일 × (재직일수 ÷ 365)</li>' +
                '<li>1주 15시간 이상 일하고 1년 이상 계속 근무했다면 법으로 받을 수 있어요.</li>' +
              '</ul>' +
            '</div>' +
          '</div>' +
          '<div class="result-card">' +
            '<div class="result-main">' +
              '<div class="result-label">예상 퇴직금</div>' +
              '<div class="result-value pos" id="sv-total">-</div>' +
              '<div class="result-sub" id="sv-total-sub">-</div>' +
            '</div>' +
            '<div class="stat-list" id="sv-stats"></div>' +
            '<div id="sv-warn"></div>' +
            '<button type="button" class="btn btn-primary copy-btn" id="sv-copy">결과 복사</button>' +
            '<div class="note-small">퇴직소득세·지방소득세는 빠진 금액이에요. 실제 수령액은 세금과 회사 규정에 따라 달라지니 참고용으로만 사용하세요.</div>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var join = $('sv-join'), quit = $('sv-quit'), pay = $('sv-pay'), sum = $('sv-sum');
      var total = $('sv-total'), totalSub = $('sv-total-sub'), stats = $('sv-stats'), warn = $('sv-warn');
      var sumHint = $('sv-sum-hint');
      var sumTouched = false;
      var last = null;

      function syncSum() {
        if (sumTouched) return;
        var p = Math.max(0, api.numVal(pay));
        sum.value = p > 0 ? String(Math.round(p * 3)) : '';
      }

      function calc() {
        var d1 = toDate(join.value);
        var d2 = toDate(quit.value);
        var monthly = Math.max(0, api.numVal(pay));
        var threeMonth = Math.max(0, api.numVal(sum));

        if (!d1 || !d2) {
          total.textContent = '-'; totalSub.textContent = '-';
          stats.innerHTML = ''; warn.innerHTML = '';
          return;
        }
        var workDays = daysBetween(d1, d2) + 1;
        if (workDays <= 0) {
          total.textContent = '-';
          totalSub.textContent = '-';
          stats.innerHTML = '';
          warn.innerHTML = '<div class="warn-box">퇴사일이 입사일보다 빨라요. 날짜를 확인해 주세요.</div>';
          return;
        }
        if (threeMonth <= 0) {
          total.textContent = '-';
          totalSub.textContent = '최근 3개월 임금 총액을 입력해 주세요.';
          stats.innerHTML = '';
          warn.innerHTML = '';
          return;
        }

        var start3 = addMonthsClamped(d2, -3);
        var periodDays = daysBetween(start3, d2);
        if (periodDays <= 0) periodDays = 91;
        var avgDaily = threeMonth / periodDays;
        var severance = avgDaily * 30 * (workDays / 365);
        var years = workDays / 365;

        total.textContent = f.won(severance);
        totalSub.textContent = '재직 ' + f.num(workDays) + '일 (약 ' + years.toFixed(2) + '년) · 1일 평균임금 ' + f.won(avgDaily);

        var rows = [
          ['재직일수', f.num(workDays) + '일'],
          ['최근 3개월 임금 총액', f.won(threeMonth)],
          ['3개월 기간 일수', f.num(periodDays) + '일'],
          ['1일 평균임금', f.won(avgDaily)],
          ['계산식', '평균임금 × 30 × ' + f.num(workDays) + '/365'],
          ['= 예상 퇴직금', f.won(severance)]
        ];
        stats.innerHTML = rows.map(function (r) {
          var cls = 'stat-row' + (r[0].indexOf('= ') === 0 ? ' total' : '');
          return '<div class="' + cls + '"><span class="k">' + r[0] + '</span><span class="v">' + r[1] + '</span></div>';
        }).join('');

        var w = '';
        if (workDays < 365) {
          w = '재직 기간이 1년 미만(' + f.num(workDays) + '일)이라 법정 퇴직금이 발생하지 않을 수 있어요. (1주 15시간 미만 근무도 해당)';
        } else if (monthly > 0 && threeMonth < monthly * 3) {
          w = '최근 3개월 임금 총액이 월 급여 × 3보다 적어요. 휴직·무급휴가 기간이 있다면 실제 정산 금액과 달라질 수 있어요.';
        }
        warn.innerHTML = w ? '<div class="warn-box">' + w + '</div>' : '';

        last = {
          workDays: workDays, years: years, threeMonth: threeMonth, periodDays: periodDays,
          avgDaily: avgDaily, severance: severance
        };
      }

      pay.addEventListener('input', function () { syncSum(); calc(); });
      sum.addEventListener('input', function () { sumTouched = sum.value.trim() !== ''; calc(); });
      [join, quit].forEach(function (el) {
        el.addEventListener('input', calc);
        el.addEventListener('change', calc);
      });

      api.bindCopy($('sv-copy'), function () {
        if (!last) return '';
        return '【퇴직금 계산】\n' +
          '입사일: ' + join.value + ' / 퇴사일: ' + quit.value + '\n' +
          '재직일수: ' + f.num(last.workDays) + '일 (약 ' + last.years.toFixed(2) + '년)\n' +
          '최근 3개월 임금: ' + f.won(last.threeMonth) + ' / ' + f.num(last.periodDays) + '일\n' +
          '1일 평균임금: ' + f.won(last.avgDaily) + '\n' +
          '예상 퇴직금(세전): ' + f.won(last.severance) + '\n' +
          '(출처: 동구 실무·생활 계산기)';
      });

      sumHint.textContent = '월 급여 × 3으로 자동 입력돼요. 실제 금액이 다르면 고쳐 주세요.';
      syncSum();
      calc();
    }
  });
})();
