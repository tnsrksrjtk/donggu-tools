/* 이미지 용량 줄이기 · 크기 변환기 (브라우저 안에서만 처리) */
(function () {
  'use strict';
  var T = window.DongguTools;
  var f = T.fmt;

  var MIME = { jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png' };
  var EXT = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' };

  T.register({
    id: 'image-compress',
    icon: '🖼️',
    name: '이미지 용량 줄이기 / 크기 변환',
    tag: '사진·파일',
    desc: '사진을 올리면 브라우저 안에서 JPG·WebP로 압축하고 크기를 줄여 바로 내려받아요. 업로드 없음.',
    keywords: '이미지 압축 사진 용량 줄이기 리사이즈 크기 변환 jpg webp png',
    render: function (root, api) {
      root.innerHTML =
        '<div class="tool-layout">' +
          '<div class="panel">' +
            '<h2>사진 선택</h2>' +
            '<div class="dropzone" id="ic-drop" tabindex="0" role="button" aria-label="사진 선택 또는 끌어다 놓기">' +
              '<span class="dz-icon" aria-hidden="true">🖼️</span>' +
              '<strong>사진을 끌어다 놓거나 눌러서 선택</strong>' +
              '<span class="hint" style="margin:0">JPG · PNG · WebP · GIF(첫 장) · 보통 20MB 이하</span>' +
              '<input type="file" id="ic-file" accept="image/*" hidden />' +
            '</div>' +
            '<div class="field-grid">' +
              '<div class="field">' +
                '<label for="ic-format">저장 형식</label>' +
                '<select id="ic-format">' +
                  '<option value="jpg">JPG (사진에 적합)</option>' +
                  '<option value="webp">WebP (가장 작음)</option>' +
                  '<option value="png">PNG (투명 배경 유지)</option>' +
                '</select>' +
              '</div>' +
              '<div class="field">' +
                '<label for="ic-size">최대 긴 변 (px)</label>' +
                '<input type="number" id="ic-size" inputmode="numeric" min="40" max="8000" step="10" value="1280" />' +
                '<span class="hint">원본이 더 작으면 그대로 둬요.</span>' +
              '</div>' +
            '</div>' +
            '<div class="field">' +
              '<label for="ic-quality">압축 품질 <strong id="ic-quality-val" style="color:var(--primary)">80</strong>%</label>' +
              '<input type="range" id="ic-quality" min="10" max="100" step="5" value="80" />' +
              '<span class="hint">70~85%면 눈으로 구분하기 어려울 만큼 작아져요. PNG는 품질 설정이 적용되지 않아요.</span>' +
            '</div>' +
            '<div class="preset-row" aria-label="크기 빠른 선택">' +
              '<button type="button" class="preset-chip" data-size="1920">1920px (FHD)</button>' +
              '<button type="button" class="preset-chip" data-size="1280">1280px</button>' +
              '<button type="button" class="preset-chip" data-size="800">800px</button>' +
              '<button type="button" class="preset-chip" data-size="500">500px</button>' +
            '</div>' +
            '<div class="btn-row">' +
              '<button type="button" class="btn btn-primary" id="ic-run" disabled>압축 · 변환하기</button>' +
              '<button type="button" class="btn btn-ghost" id="ic-clear" disabled>비우기</button>' +
            '</div>' +
            '<div class="note-small">사진은 서버로 올라가지 않고 이 브라우저 안에서만 처리돼요. 창을 닫으면 남는 파일이 없어요.</div>' +
          '</div>' +
          '<div class="result-card">' +
            '<div class="result-main">' +
              '<div class="result-label">결과 용량</div>' +
              '<div class="result-value small" id="ic-out-size">-</div>' +
              '<div class="result-sub" id="ic-out-sub">사진을 먼저 선택해 주세요.</div>' +
            '</div>' +
            '<div class="stat-list" id="ic-stats"></div>' +
            '<div class="preview-grid">' +
              '<div class="preview-box">' +
                '<span class="pv-label">원본</span>' +
                '<img id="ic-img-orig" alt="원본 미리보기" hidden />' +
                '<span class="pv-info" id="ic-info-orig">-</span>' +
              '</div>' +
              '<div class="preview-box">' +
                '<span class="pv-label">변환 결과</span>' +
                '<img id="ic-img-new" alt="변환 결과 미리보기" hidden />' +
                '<span class="pv-info" id="ic-info-new">-</span>' +
              '</div>' +
            '</div>' +
            '<button type="button" class="btn btn-primary copy-btn" id="ic-download" disabled>내려받기</button>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var drop = $('ic-drop'), fileInput = $('ic-file');
      var formatEl = $('ic-format'), sizeEl = $('ic-size'), qualityEl = $('ic-quality'), qualityVal = $('ic-quality-val');
      var runBtn = $('ic-run'), clearBtn = $('ic-clear'), dlBtn = $('ic-download');
      var outSize = $('ic-out-size'), outSub = $('ic-out-sub'), stats = $('ic-stats');
      var imgOrig = $('ic-img-orig'), imgNew = $('ic-img-new');
      var infoOrig = $('ic-info-orig'), infoNew = $('ic-info-new');

      var source = null;        // { name, type, size, width, height, bitmap|img }
      var origUrl = null;
      var newUrl = null;
      var outBlob = null;
      var busy = false;

      function revoke(url) { if (url) { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } } }

      api.onCleanup(function () {
        revoke(origUrl); revoke(newUrl);
      });

      function resetOutput() {
        revoke(newUrl);
        newUrl = null; outBlob = null;
        imgNew.hidden = true;
        imgNew.removeAttribute('src');
        infoNew.textContent = '-';
        outSize.textContent = '-';
        outSub.textContent = source ? '압축 · 변환하기를 눌러 주세요.' : '사진을 먼저 선택해 주세요.';
        stats.innerHTML = '';
        dlBtn.disabled = true;
      }

      function setFile(file) {
        if (!file) return;
        if (!/^image\//.test(file.type)) {
          api.toast('이미지 파일만 올릴 수 있어요');
          return;
        }
        resetOutput();
        revoke(origUrl);
        origUrl = URL.createObjectURL(file);
        imgOrig.src = origUrl;
        imgOrig.hidden = false;
        infoOrig.textContent = '불러오는 중…';

        var img = new Image();
        img.onload = function () {
          source = {
            name: file.name || 'image',
            type: file.type,
            size: file.size,
            width: img.naturalWidth,
            height: img.naturalHeight,
            img: img
          };
          infoOrig.textContent = file.name + '\n' + f.bytes(file.size) + ' · ' + img.naturalWidth + '×' + img.naturalHeight;
          // 기본 최대 크기를 원본보다 크게 잡지 않기
          var longSide = Math.max(img.naturalWidth, img.naturalHeight);
          if (Number(sizeEl.value) > longSide) sizeEl.value = String(longSide);
          runBtn.disabled = false;
          clearBtn.disabled = false;
          outSub.textContent = '압축 · 변환하기를 눌러 주세요.';
          api.toast('사진을 불러왔어요');
        };
        img.onerror = function () {
          source = null;
          runBtn.disabled = true;
          infoOrig.textContent = '사진을 읽지 못했어요. 다른 파일로 시도해 주세요.';
          api.toast('사진을 읽지 못했어요');
        };
        img.src = origUrl;
      }

      function targetSize(w, h, maxSide) {
        var longSide = Math.max(w, h);
        if (!maxSide || longSide <= maxSide) return { w: w, h: h, scaled: false };
        var ratio = maxSide / longSide;
        return { w: Math.max(1, Math.round(w * ratio)), h: Math.max(1, Math.round(h * ratio)), scaled: true };
      }

      function run() {
        if (!source || busy) return;
        busy = true;
        runBtn.disabled = true;
        outSub.textContent = '변환 중…';

        var fmt = formatEl.value;
        var mime = MIME[fmt] || 'image/jpeg';
        var quality = Math.max(0.1, Math.min(1, api.numVal(qualityEl) / 100));
        var maxSide = Math.max(40, Math.min(8000, Math.floor(api.numVal(sizeEl) || 1280)));
        var ts = targetSize(source.width, source.height, maxSide);

        var canvas = document.createElement('canvas');
        canvas.width = ts.w;
        canvas.height = ts.h;
        var ctx = canvas.getContext('2d');
        if (!ctx) {
          busy = false; runBtn.disabled = false;
          api.toast('이 브라우저에서는 변환을 지원하지 않아요');
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        if (mime === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, ts.w, ts.h);
        }
        ctx.drawImage(source.img, 0, 0, ts.w, ts.h);

        var finish = function (blob) {
          busy = false;
          runBtn.disabled = false;
          if (!blob) {
            outSub.textContent = '변환에 실패했어요. 형식을 바꿔 다시 시도해 주세요.';
            api.toast('변환에 실패했어요');
            return;
          }
          outBlob = blob;
          revoke(newUrl);
          newUrl = URL.createObjectURL(blob);
          imgNew.src = newUrl;
          imgNew.hidden = false;
          imgNew.alt = '변환 결과 미리보기';

          var ratio = source.size > 0 ? ((1 - blob.size / source.size) * 100) : 0;
          infoNew.textContent = '용량 ' + f.bytes(blob.size) + ' · ' + ts.w + '×' + ts.h;
          outSize.textContent = f.bytes(blob.size);
          outSub.textContent = ratio >= 0
            ? '원본 ' + f.bytes(source.size) + '에서 ' + ratio.toFixed(0) + '% 줄었어요'
            : '원본보다 ' + Math.abs(ratio).toFixed(0) + '% 커졌어요 (형식·품질을 바꿔 보세요)';

          var rows = [
            ['원본 용량', f.bytes(source.size)],
            ['결과 용량', f.bytes(blob.size)],
            ['원본 크기', source.width + '×' + source.height],
            ['결과 크기', ts.w + '×' + ts.h],
            ['형식', EXT[blob.type] ? EXT[blob.type].toUpperCase() : fmt.toUpperCase()],
            ['품질', fmt === 'png' ? '해당 없음' : api.numVal(qualityEl) + '%']
          ];
          stats.innerHTML = rows.map(function (r) {
            return '<div class="stat-row"><span class="k">' + r[0] + '</span><span class="v">' + r[1] + '</span></div>';
          }).join('');
          dlBtn.disabled = false;
          api.toast('변환 완료 — 내려받기를 눌러 저장하세요');
        };

        try {
          canvas.toBlob(function (blob) { finish(blob); }, mime, quality);
        } catch (e) {
          // WebP 미지원 브라우저 폴백
          canvas.toBlob(function (blob) { finish(blob); }, 'image/jpeg', quality);
        }
      }

      function download() {
        if (!outBlob || !source) return;
        var ext = EXT[outBlob.type] || 'jpg';
        var base = String(source.name).replace(/\.[^.]+$/, '');
        var a = document.createElement('a');
        a.href = newUrl;
        a.download = base + '-압축.' + ext;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        api.toast('파일을 내려받았어요');
      }

      drop.addEventListener('click', function () { fileInput.click(); });
      drop.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
      });
      fileInput.addEventListener('change', function () {
        if (fileInput.files && fileInput.files[0]) setFile(fileInput.files[0]);
      });
      ['dragenter', 'dragover'].forEach(function (ev) {
        drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-drag'); });
      });
      ['dragleave', 'drop'].forEach(function (ev) {
        drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('is-drag'); });
      });
      drop.addEventListener('drop', function (e) {
        var dt = e.dataTransfer;
        if (dt && dt.files && dt.files[0]) setFile(dt.files[0]);
      });

      qualityEl.addEventListener('input', function () {
        qualityVal.textContent = qualityEl.value;
      });
      formatEl.addEventListener('change', function () {
        if (outBlob) { outSub.textContent = '형식이 바뀌었어요. 다시 변환해 주세요.'; }
      });
      root.querySelectorAll('[data-size]').forEach(function (b) {
        b.addEventListener('click', function () {
          sizeEl.value = b.getAttribute('data-size');
          if (outBlob) outSub.textContent = '크기가 바뀌었어요. 다시 변환해 주세요.';
        });
      });

      runBtn.addEventListener('click', run);
      dlBtn.addEventListener('click', download);
      clearBtn.addEventListener('click', function () {
        resetOutput();
        revoke(origUrl); origUrl = null;
        source = null;
        imgOrig.hidden = true;
        imgOrig.removeAttribute('src');
        infoOrig.textContent = '-';
        runBtn.disabled = true;
        clearBtn.disabled = true;
        fileInput.value = '';
        api.toast('비웠어요');
      });

      // 외부에서 접근할 수 있게 (검증용)
      root.__imageTool = { setFile: setFile, run: run, state: function () { return { source: source, outBlob: outBlob }; } };
    }
  });
})();
