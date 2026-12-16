/* 글자수 세기 */
(function () {
  'use strict';
  var T = window.DongguTools;
  var f = T.fmt;

  var SAMPLE = '자기소개서를 쓰다 보면 글자수가 몇 자인지 헷갈릴 때가 많아요.\n이 계산기에 붙여 넣으면 공백 포함·제외 글자수와 단어 수, 원고지 매수까지 바로 나옵니다.';

  T.register({
    id: 'char-count',
    icon: '✏️',
    name: '글자수 세기',
    tag: '문서·글쓰기',
    desc: '붙여 넣기만 하면 공백 포함·제외 글자수, 단어 수, 줄 수, 원고지 매수를 실시간으로 세요.',
    keywords: '글자수 자소서 원고지 공백 단어수 바이트 세기 카운터',
    render: function (root, api) {
      root.innerHTML =
        '<div class="tool-layout">' +
          '<div class="panel">' +
            '<h2>글 붙여 넣기</h2>' +
            '<textarea class="textarea" id="cc-text" placeholder="여기에 글을 입력하거나 붙여 넣으세요 (Ctrl+V)" aria-label="글자수를 셀 글"></textarea>' +
            '<div class="btn-row">' +
              '<button type="button" class="btn btn-ghost" id="cc-sample">예시 넣기</button>' +
              '<button type="button" class="btn btn-ghost" id="cc-clear">전체 지우기</button>' +
            '</div>' +
            '<div class="note-small">입력한 글은 어디로도 전송되지 않고 이 화면 안에서만 세요.</div>' +
          '</div>' +
          '<div class="result-card">' +
            '<div class="result-main">' +
              '<div class="result-label">공백 포함 글자수</div>' +
              '<div class="result-value" id="cc-all">0</div>' +
              '<div class="result-sub" id="cc-sub">공백 제외 0자</div>' +
            '</div>' +
            '<div class="stat-cards">' +
              '<div class="stat-card"><div class="sc-label">공백 제외</div><div class="sc-value" id="cc-nospace">0<small>자</small></div></div>' +
              '<div class="stat-card"><div class="sc-label">단어 수</div><div class="sc-value" id="cc-words">0<small>개</small></div></div>' +
              '<div class="stat-card"><div class="sc-label">줄 수</div><div class="sc-value" id="cc-lines">0<small>줄</small></div></div>' +
              '<div class="stat-card"><div class="sc-label">원고지 (200자)</div><div class="sc-value" id="cc-paper">0<small>매</small></div></div>' +
              '<div class="stat-card wide"><div class="sc-label">UTF-8 바이트 (이력서·관공서 양식 기준)</div><div class="sc-value" id="cc-bytes">0<small>bytes</small></div></div>' +
            '</div>' +
            '<div class="stat-list" id="cc-stats"></div>' +
            '<button type="button" class="btn btn-primary copy-btn" id="cc-copy">결과 복사</button>' +
            '<div class="note-small">원고지 매수는 200자 원고지 기준이에요. 줄바꿈·문단 나누기는 세는 방식에 따라 달라질 수 있어요.</div>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var text = $('cc-text');
      var all = $('cc-all'), nospace = $('cc-nospace'), words = $('cc-words');
      var lines = $('cc-lines'), paper = $('cc-paper'), bytes = $('cc-bytes');
      var sub = $('cc-sub'), stats = $('cc-stats');
      var last = null;

      function byteLength(str) {
        if (window.TextEncoder) return new TextEncoder().encode(str).length;
        var b = 0;
        for (var i = 0; i < str.length; i++) {
          var c = str.charCodeAt(i);
          b += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0xd800 ? 3 : 2;
        }
        return b;
      }

      function count() {
        var v = text.value;
        var charsAll = Array.from(v).length;
        var noSpace = Array.from(v.replace(/\s/g, '')).length;
        var wordCount = v.trim() ? v.trim().split(/\s+/).filter(Boolean).length : 0;
        var lineCount = v === '' ? 0 : v.split('\n').length;
        var paperCount = charsAll / 200;
        var byteCount = byteLength(v);
        var noSpaceBytes = byteLength(v.replace(/\s/g, ''));

        all.textContent = f.num(charsAll);
        sub.textContent = '공백 제외 ' + f.num(noSpace) + '자 · 단어 ' + f.num(wordCount) + '개';
        nospace.innerHTML = f.num(noSpace) + '<small>자</small>';
        words.innerHTML = f.num(wordCount) + '<small>개</small>';
        lines.innerHTML = f.num(lineCount) + '<small>줄</small>';
        paper.innerHTML = (charsAll ? paperCount.toFixed(1) : '0') + '<small>매</small>';
        bytes.innerHTML = f.num(byteCount) + '<small>bytes</small>';

        var rows = [
          ['줄바꿈(엔터) 수', f.num(v === '' ? 0 : v.split('\n').length - 1) + '개'],
          ['공백 제외 바이트', f.num(noSpaceBytes) + ' bytes'],
          ['1000자 기준 남은 글자', f.num(Math.max(0, 1000 - charsAll)) + '자'],
          ['2000자 기준 남은 글자', f.num(Math.max(0, 2000 - charsAll)) + '자']
        ];
        stats.innerHTML = rows.map(function (r) {
          return '<div class="stat-row"><span class="k">' + r[0] + '</span><span class="v">' + r[1] + '</span></div>';
        }).join('');

        last = { charsAll: charsAll, noSpace: noSpace, wordCount: wordCount, lineCount: lineCount, paperCount: paperCount, byteCount: byteCount };
      }

      text.addEventListener('input', count);
      $('cc-sample').addEventListener('click', function () {
        text.value = SAMPLE;
        count();
      });
      $('cc-clear').addEventListener('click', function () {
        text.value = '';
        count();
        text.focus();
      });

      api.bindCopy($('cc-copy'), function () {
        if (!last) return '';
        return '【글자수】\n' +
          '공백 포함: ' + f.num(last.charsAll) + '자\n' +
          '공백 제외: ' + f.num(last.noSpace) + '자\n' +
          '단어: ' + f.num(last.wordCount) + '개 / 줄: ' + f.num(last.lineCount) + '줄\n' +
          '원고지: ' + last.paperCount.toFixed(1) + '매 (200자 기준)\n' +
          '(출처: 동구 실무·생활 계산기)';
      });

      count();
    }
  });
})();
