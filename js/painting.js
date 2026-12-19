/* 명화 모드: 저작권이 끝난 명화 위에 프로그램으로 변화를 줘서 문제를 만듭니다.
   변화는 원본 이미지 위에 SVG 층(색 바꿈, 좌우 뒤집기, 주변으로 덮어 지우기, 일부 복사, 밝기)으로 얹고,
   가장자리를 부드럽게 흐려서 자연스럽게 섞습니다. 문제를 만들 때 실제 픽셀을 비교해서
   눈에 보이는 변화만 고릅니다. */
(function (root) {
  'use strict';

  // 그림 목록: file은 사이트 기준 경로, w/h는 이미지 원본 크기(비율 계산용)
  // 그림 목록은 js/paintings-list.js(PaintingList)에 있어요. 없으면 기본 3장.
  var LIST_SRC = (typeof module !== 'undefined' && module.exports) ? (function () { try { return require('./paintings-list.js'); } catch (e) { return null; } })() : root.PaintingList;
  var PAINTINGS = LIST_SRC || [
    { id: 'lastsupper', title: '최후의 만찬', artist: '레오나르도 다빈치', year: '1498', file: 'paintings/lastsupper.jpg', w: 1280, h: 696 },
    { id: 'hunters', title: '눈 속의 사냥꾼', artist: '피터르 브뤼헐', year: '1565', file: 'paintings/hunters.jpg', w: 1280, h: 911 },
    { id: 'bedroom', title: '아를의 침실', artist: '빈센트 반 고흐', year: '1888', file: 'paintings/bedroom.jpg', w: 1280, h: 1016 }
  ];
  var VW = 800;           // 화면 좌표계 가로 폭 (세로는 그림 비율대로)
  var AW = 320;           // 분석용 축소 폭
  var byId = {};
  PAINTINGS.forEach(function (p) { byId[p.id] = p; });
  var analysis = {};      // id -> { w, h, data(Uint8ClampedArray), scale(뷰→분석) }

  function vh(p) { return Math.round(VW * p.h / p.w); }
  function f1(n) { return (Math.round(n * 10) / 10).toString(); }

  // ---------- 불러오기 (브라우저)
  function load(list) {
    list = list || PAINTINGS;
    return Promise.all(list.map(function (p) {
      return new Promise(function (resolve) {
        var img = new Image();
        img.onload = function () {
          p.w = img.naturalWidth; p.h = img.naturalHeight;
          var cw = AW, ch = Math.round(AW * p.h / p.w);
          var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
          var ctx = cv.getContext('2d');
          ctx.drawImage(img, 0, 0, cw, ch);
          try {
            analysis[p.id] = withPalette({ w: cw, h: ch, data: ctx.getImageData(0, 0, cw, ch).data, scale: cw / VW });
          } catch (e) { /* 다른 사이트 이미지라 픽셀을 못 읽으면 이 그림은 건너뜀 */ }
          resolve();
        };
        img.onerror = function () { resolve(); };
        img.src = p.file;
      });
    })).then(function () { return ready(); });
  }
  // Node(테스트)에서 분석 데이터를 직접 넣을 때
  function setAnalysis(id, w, h, data, natW, natH) {
    var p = byId[id];
    if (natW) { p.w = natW; p.h = natH; }
    analysis[id] = withPalette({ w: w, h: h, data: data, scale: w / VW });
  }
  // 그림에 실제로 쓰인 색 몇백 개를 뽑아 둠: 바뀐 색이 그림에 어울리는지 확인용
  function withPalette(A) {
    A.palette = [];
    for (var i = 0; i < 700; i++) {
      var j = (Math.floor(Math.random() * A.w * A.h)) * 4;
      A.palette.push([A.data[j], A.data[j + 1], A.data[j + 2]]);
    }
    return A;
  }
  function inPalette(A, c, tol) {
    for (var i = 0; i < A.palette.length; i++) if (diff(A.palette[i], c) < tol) return true;
    return false;
  }
  function ready() { return PAINTINGS.filter(function (p) { return !!analysis[p.id]; }).map(function (p) { return p.id; }); }
  function ids() { return PAINTINGS.map(function (p) { return p.id; }); }
  function isReady(id) { return !!analysis[id]; }
  // 한 장만 불러와 분석 (100장을 한꺼번에 받지 않도록). 최근 8장만 메모리에 둠.
  var pending = {}, recent = [];
  function prepare(id) {
    if (analysis[id]) return Promise.resolve(true);
    if (pending[id]) return pending[id];
    var p = byId[id];
    if (!p) return Promise.resolve(false);
    pending[id] = load([p]).then(function () {
      delete pending[id];
      recent.push(id);
      while (recent.length > 8) { var old = recent.shift(); delete analysis[old]; }
      return !!analysis[id];
    });
    return pending[id];
  }
  // 폰에서 미리 받아 두기 (분석 없이 브라우저 캐시에만)
  var preloaded = {};
  function preload(id) {
    var p = byId[id];
    if (!p || preloaded[id] || typeof Image === 'undefined') return;
    preloaded[id] = true;
    var img = new Image(); img.src = p.file;
  }

  // ---------- 픽셀 도구 (분석 이미지 좌표)
  function px(A, x, y) {
    x = Math.max(0, Math.min(A.w - 1, Math.round(x))); y = Math.max(0, Math.min(A.h - 1, Math.round(y)));
    var i = (y * A.w + x) * 4;
    return [A.data[i], A.data[i + 1], A.data[i + 2]];
  }
  // 원 영역 안의 점들을 고르게 훑으며 fn(x, y, 가중치) 호출 (뷰 좌표)
  function sample(cx, cy, r, fn) {
    var step = Math.max(2, r / 7);
    for (var y = -r; y <= r; y += step) for (var x = -r; x <= r; x += step) {
      var d = Math.sqrt(x * x + y * y) / r;
      if (d <= 1) fn(cx + x, cy + y, d < 0.7 ? 1 : (1 - d) / 0.3);
    }
  }
  function diff(c1, c2) { return (Math.abs(c1[0] - c2[0]) + Math.abs(c1[1] - c2[1]) + Math.abs(c1[2] - c2[2])) / 3; }

  function hueMatrix(deg) {
    var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return [0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
            0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283,
            0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072];
  }
  function applyHue(m, c) {
    return [m[0] * c[0] + m[1] * c[1] + m[2] * c[2], m[3] * c[0] + m[4] * c[1] + m[5] * c[2], m[6] * c[0] + m[7] * c[1] + m[8] * c[2]].map(function (v) { return Math.max(0, Math.min(255, v)); });
  }

  // 변화 전후의 평균 차이(=눈에 띄는 정도)와 영역의 복잡도
  function measure(A, e) {
    var k = A.scale, tot = 0, wsum = 0, mean = [0, 0, 0], vals = [], nmean = [0, 0, 0];
    var m = e.type === 'hue' ? hueMatrix(e.deg) : null;
    sample(e.x, e.y, e.r, function (x, y, w) {
      var orig = px(A, x * k, y * k), now;
      if (e.type === 'hue') now = applyHue(m, orig);
      else if (e.type === 'bright') now = orig.map(function (v) { return Math.min(255, v * e.k); });
      else if (e.type === 'flip') now = px(A, (2 * e.x - x) * k, y * k);
      else now = px(A, (x - e.x + e.sx) * k, (y - e.y + e.sy) * k); // erase/dup: 원천 위치에서 복사
      tot += diff(orig, now) * w; wsum += w;
      nmean[0] += now[0]; nmean[1] += now[1]; nmean[2] += now[2];
      vals.push(orig); mean[0] += orig[0]; mean[1] += orig[1]; mean[2] += orig[2];
    });
    var n = vals.length || 1;
    mean = mean.map(function (v) { return v / n; });
    var vari = 0;
    vals.forEach(function (c) { vari += diff(c, mean); });
    return { change: tot / (wsum || 1), detail: vari / n, newMean: nmean.map(function (v) { return v / n; }) };
  }
  function detailAt(A, x, y, r) {
    var k = A.scale, mean = [0, 0, 0], vals = [];
    sample(x, y, r, function (sx, sy) { var c = px(A, sx * k, sy * k); vals.push(c); mean[0] += c[0]; mean[1] += c[1]; mean[2] += c[2]; });
    var n = vals.length || 1, v = 0;
    mean = mean.map(function (q) { return q / n; });
    vals.forEach(function (c) { v += diff(c, mean); });
    return v / n;
  }

  // 원(가장자리 띠) 주변 색이 원천과 목적지에서 얼마나 비슷한지: 낮을수록 경계가 티 안 남
  function ringDiff(A, x, y, sx, sy, r) {
    var k = A.scale, tot = 0, n = 0;
    for (var i = 0; i < 24; i++) {
      var a = i * Math.PI / 12;
      for (var f = 0.82; f <= 1.0; f += 0.09) {
        var dx = Math.cos(a) * r * f, dy = Math.sin(a) * r * f;
        tot += diff(px(A, (x + dx) * k, (y + dy) * k), px(A, (sx + dx) * k, (sy + dy) * k)); n++;
      }
    }
    return tot / n;
  }

  var LEVEL = {
    easy:   { r: [44, 58], minChange: 34, kinds: { hue: 3, erase: 3, dup: 2, flip: 2, bright: 1 } },
    normal: { r: [32, 44], minChange: 28, kinds: { hue: 3, erase: 3, dup: 2, flip: 2, bright: 1 } },
    hard:   { r: [22, 32], minChange: 24, kinds: { hue: 2, erase: 3, dup: 3, flip: 3, bright: 1 } }
  };
  var KIND_NAMES = { hue: '색 바뀜', erase: '사라짐', dup: '생김', flip: '뒤집힘', bright: '밝기 바뀜' };

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function weighted(map) {
    var keys = Object.keys(map), tot = 0, i;
    for (i = 0; i < keys.length; i++) tot += map[keys[i]];
    var r = Math.random() * tot;
    for (i = 0; i < keys.length; i++) { r -= map[keys[i]]; if (r <= 0) return keys[i]; }
    return keys[0];
  }

  function tryEdit(A, p, kind, r) {
    var H = vh(p), m = r + 6;
    var x = rnd(m, VW - m), y = rnd(m, H - m);
    var e = { type: kind, x: x, y: y, r: r };
    if (kind === 'hue') e.deg = Math.round(rnd(45, 150)) * (Math.random() < 0.5 ? 1 : -1);
    if (kind === 'bright') e.k = Math.random() < 0.5 ? 0.7 : 1.25;
    if (kind === 'erase' || kind === 'dup') {
      // erase: 조용한(단순한) 주변 무늬로 덮기 / dup: 복잡한 무늬를 가져와 붙이기
      var best = null;
      for (var i = 0; i < 14; i++) {
        var ang = Math.random() * Math.PI * 2, dist = kind === 'erase' ? rnd(r * 2.1, r * 3.2) : rnd(r * 2.5, VW * 0.45);
        var sx = x + Math.cos(ang) * dist, sy = y + Math.sin(ang) * dist;
        if (sx < m || sx > VW - m || sy < m || sy > H - m) continue;
        var d = detailAt(A, sx, sy, r), ring = ringDiff(A, x, y, sx, sy, r);
        if (ring > 32) continue; // 주변 색이 너무 다르면 동그란 자국이 보임
        var score = (kind === 'erase' ? -d : d) - ring * 0.8;
        if (!best || score > best.score) best = { sx: sx, sy: sy, score: score };
      }
      if (!best) return null;
      e.sx = best.sx; e.sy = best.sy;
    }
    var ms = measure(A, e);
    // erase는 지울 곳이 복잡해야(무언가 있어야) 의미 있음
    if (kind === 'erase' && ms.detail < 14) return null;
    // 색·밝기·뒤집기는 무언가 그려진 곳에만 (단색 하늘에 얼룩이 생기는 것 방지)
    if ((kind === 'hue' || kind === 'bright' || kind === 'flip') && ms.detail < 16) return null;
    // 생김은 원래 단순한 곳에 붙여야 새로 생긴 것처럼 보임
    if (kind === 'dup' && detailAt(A, x, y, r) > 22) return null;
    // 바뀐 색이 그림 속 어딘가에 있는 색이어야 자연스러움 (형광 얼룩 방지)
    if ((kind === 'hue' || kind === 'bright') && !inPalette(A, ms.newMean, 16)) return null;
    // 원래 밝은 곳을 더 밝히면 빛 번짐처럼 보여서 제외
    if (kind === 'bright' && e.k > 1 && Math.max.apply(null, ms.newMean) > 200) return null;
    e.score = ms.change;
    return e;
  }

  function generate(id, level, n) {
    var p = byId[id], A = analysis[id];
    if (!p || !A) throw new Error('그림이 아직 준비되지 않았어요');
    var L = LEVEL[level] || LEVEL.normal;
    var edits = [], guard = 0, min = L.minChange;
    while (edits.length < n && guard++ < 1800) {
      if (guard % 300 === 0) min *= 0.8; // 너무 안 찾아지면 기준을 조금 낮춤
      var kind = weighted(L.kinds);
      var r = rnd(L.r[0], L.r[1]);
      var e = tryEdit(A, p, kind, r);
      if (!e || e.score < min) continue;
      var clash = edits.some(function (o) {
        if (Math.hypot(o.x - e.x, o.y - e.y) < o.r + e.r + 14) return true;
        // 다른 변화가 이 변화의 원천을 덮거나, 이 변화가 다른 원천 위에 놓이면 결과가 꼬이니 피함
        if (o.sx !== undefined && Math.hypot(o.sx - e.x, o.sy - e.y) < o.r + e.r) return true;
        if (e.sx !== undefined && Math.hypot(e.sx - o.x, e.sy - o.y) < o.r + e.r) return true;
        return false;
      });
      if (clash) continue;
      edits.push(e);
    }
    if (edits.length < n) throw new Error('변화를 충분히 만들지 못했어요');
    edits = edits.map(function (e) {
      var o = { type: e.type, x: Math.round(e.x), y: Math.round(e.y), r: Math.round(e.r) };
      ['deg', 'k'].forEach(function (k) { if (e[k] !== undefined) o[k] = e[k]; });
      if (e.sx !== undefined) { o.sx = Math.round(e.sx); o.sy = Math.round(e.sy); }
      return o;
    });
    return {
      theme: 'painting', themeName: p.title + ' · ' + p.artist,
      a: [{ p: id, e: [] }], b: [{ p: id, e: edits }],
      diffs: edits.map(function (e) { return { kind: e.type, regions: [{ x: e.x, y: e.y, r: Math.round(e.r + 10) }] }; })
    };
  }

  // ---------- 그리기 (SVG)
  var count = 0;
  function render(spec, marksSvg) {
    var p = byId[spec.p];
    if (!p) return '<svg viewBox="0 0 800 500"></svg>';
    var H = vh(p), u = 'pt' + (++count);
    var img = function (extra) { return '<image href="' + p.file + '" x="0" y="0" width="' + VW + '" height="' + H + '" preserveAspectRatio="none"' + (extra || '') + '/>'; };
    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + VW + ' ' + H + '" preserveAspectRatio="xMidYMid meet" class="scene">';
    s += '<defs><radialGradient id="' + u + 'f"><stop offset="0" stop-color="#fff"/><stop offset=".72" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>';
    var layers = '';
    (spec.e || []).forEach(function (e, i) {
      var id = u + 'm' + i;
      s += '<mask id="' + id + '" maskUnits="userSpaceOnUse" x="0" y="0" width="' + VW + '" height="' + H + '"><circle cx="' + e.x + '" cy="' + e.y + '" r="' + e.r + '" fill="url(#' + u + 'f)"/></mask>';
      var inner;
      if (e.type === 'hue') {
        s += '<filter id="' + id + 'h" color-interpolation-filters="sRGB"><feColorMatrix type="hueRotate" values="' + e.deg + '"/><feColorMatrix type="saturate" values="0.95"/></filter>';
        inner = img(' filter="url(#' + id + 'h)"');
      } else if (e.type === 'bright') {
        s += '<filter id="' + id + 'h" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="linear" slope="' + e.k + '"/><feFuncG type="linear" slope="' + e.k + '"/><feFuncB type="linear" slope="' + e.k + '"/></feComponentTransfer></filter>';
        inner = img(' filter="url(#' + id + 'h)"');
      } else if (e.type === 'flip') {
        inner = '<g transform="translate(' + (2 * e.x) + ',0) scale(-1,1)">' + img() + '</g>';
      } else {
        inner = '<g transform="translate(' + f1(e.x - e.sx) + ',' + f1(e.y - e.sy) + ')">' + img() + '</g>';
      }
      layers += '<g mask="url(#' + id + ')">' + inner + '</g>';
    });
    s += '</defs>' + img() + layers + (marksSvg || '') + '</svg>';
    return s;
  }

  var api = { PAINTINGS: PAINTINGS, KIND_NAMES: KIND_NAMES, load: load, setAnalysis: setAnalysis, ready: ready, ids: ids, isReady: isReady, prepare: prepare, preload: preload, info: function (id) { return byId[id]; }, generate: generate, render: render, viewHeight: function (id) { return vh(byId[id]); } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Painting = api;
})(this);
