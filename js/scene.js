/* 장면 정의와 SVG 렌더러 (v2: 풍성한 배경, 세부 모양 변형). 브라우저와 Node에서 함께 씁니다. */
(function (root) {
  'use strict';

  var W = 800, H = 500;
  var PALETTE = ['#e74c3c', '#f39c12', '#f1c40f', '#27ae60', '#2e86de', '#8e44ad', '#ff6fa8', '#8d5a3b', '#f5f5f5', '#34495e', '#1abc9c'];

  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.max(0, Math.min(255, (n >> 16) + amt));
    var g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    var b = Math.max(0, Math.min(255, (n & 255) + amt));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  function f1(n) { return (Math.round(n * 10) / 10).toString(); }
  var OUT = ' stroke="#2b2b2b" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"';
  var THIN = ' stroke="#2b2b2b" stroke-width="1.4" stroke-linecap="round"';
  function circ(x, y, r, fill, extra) { return '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(r) + '" fill="' + fill + '"' + (extra || '') + '/>'; }
  function rect(x, y, w, h, fill, extra, rx) { return '<rect x="' + f1(x) + '" y="' + f1(y) + '" width="' + f1(w) + '" height="' + f1(h) + '"' + (rx ? ' rx="' + rx + '"' : '') + ' fill="' + fill + '"' + (extra || '') + '/>'; }
  function path(d, fill, extra) { return '<path d="' + d + '" fill="' + fill + '"' + (extra || '') + '/>'; }
  function line(x1, y1, x2, y2, color, w) { return '<line x1="' + f1(x1) + '" y1="' + f1(y1) + '" x2="' + f1(x2) + '" y2="' + f1(y2) + '" stroke="' + color + '" stroke-width="' + (w || 2) + '" stroke-linecap="round"/>'; }
  function star(cx, cy, n, r1, r2, fill, extra) {
    var p = [];
    for (var i = 0; i < n * 2; i++) {
      var a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r2 : r1;
      p.push(f1(cx + Math.cos(a) * rr) + ',' + f1(cy + Math.sin(a) * rr));
    }
    return '<polygon points="' + p.join(' ') + '" fill="' + fill + '"' + (extra || '') + '/>';
  }
  function hands(h, m, len1, len2) {
    var a1 = (h % 12 + m / 60) / 12 * Math.PI * 2 - Math.PI / 2, a2 = m / 60 * Math.PI * 2 - Math.PI / 2;
    return line(0, 0, Math.cos(a1) * len1, Math.sin(a1) * len1, '#222', 3.2) + line(0, 0, Math.cos(a2) * len2, Math.sin(a2) * len2, '#222', 2.2) + circ(0, 0, 2.2, '#222');
  }

  // 물건 정의: zone(위/아래), r(반지름), flip(좌우 반전이 보이는지), v(세부 모양 가짓수), draw(색, 세부모양)
  var OBJECTS = {
    // ======== 마을
    house: { zone: 'down', r: 56, v: 3, draw: function (c, v) {
      var s = '';
      if (v !== 0) s += rect(18, -52, 12, 22, '#a1887f', OUT) + (v === 2 ? circ(28, -62, 5, '#cfd8dc', ' opacity=".9"') + circ(34, -72, 7, '#cfd8dc', ' opacity=".7"') : '');
      s += rect(-40, -10, 80, 55, c, OUT);
      for (var i = 0; i < 4; i++) s += line(-40, 2 + i * 11, 40, 2 + i * 11, shade(c, -25), 1);
      s += path('M-50,-8 L0,-55 L50,-8 Z', shade(c, -80), OUT);
      s += line(-34, -20, 34, -20, shade(c, -110), 1.2) + line(-22, -32, 22, -32, shade(c, -110), 1.2);
      s += rect(-11, 14, 22, 31, '#6d4c41', OUT) + circ(6, 30, 2, '#ffd54f');
      s += rect(-14, 44, 28, 5, '#9e9e9e', THIN);
      var win = v === 1 ? '#fff59d' : '#bbdefb';
      s += rect(17, 2, 16, 16, win, OUT) + line(25, 2, 25, 18, '#2b2b2b', 1.4) + line(17, 10, 33, 10, '#2b2b2b', 1.4);
      if (v !== 2) s += rect(-33, 2, 16, 16, win, OUT) + line(-25, 2, -25, 18, '#2b2b2b', 1.4) + line(-33, 10, -17, 10, '#2b2b2b', 1.4);
      else s += circ(-25, 10, 8, win, OUT);
      return s;
    } },
    tree: { zone: 'down', r: 56, v: 3, draw: function (c, v) {
      var s = rect(-7, 8, 14, 47, '#8d5a3b', OUT) + path('M-2,30 L-12,20', 'none', ' stroke="#6d4c41" stroke-width="4"');
      s += circ(0, -18, 32, c, OUT) + circ(-24, 4, 20, c, OUT) + circ(24, 4, 20, c, OUT);
      s += circ(-10, -28, 10, shade(c, 35), ' opacity=".6"') + circ(14, -6, 7, shade(c, 35), ' opacity=".6"');
      if (v === 1) s += circ(-16, -14, 4.5, '#e53935', THIN) + circ(12, -24, 4.5, '#e53935', THIN) + circ(22, 6, 4.5, '#e53935', THIN) + circ(-26, 8, 4.5, '#e53935', THIN) + circ(2, -2, 4.5, '#e53935', THIN);
      if (v === 2) s += path('M-12,30 Q-4,24 4,30 Z', '#6d4c41', THIN) + circ(-6, 24, 4, '#ffca28', THIN) + circ(-3, 23, 1, '#111');
      return s;
    } },
    car: { zone: 'down', r: 50, flip: true, v: 3, draw: function (c, v) {
      var s = '';
      if (v === 2) s += rect(-14, -28, 30, 5, '#555', THIN) + rect(-10, -36, 22, 8, '#ff8a65', THIN);
      s += path('M-46,18 L-46,0 L-26,0 L-13,-21 L18,-21 L31,0 L46,4 L46,18 Z', c, OUT);
      s += path('M-9,-16 L1,-16 L1,-2 L-18,-2 Z', '#bbdefb', OUT) + path('M5,-16 L15,-16 L23,-2 L5,-2 Z', '#bbdefb', OUT);
      s += line(3, 0, 3, 16, shade(c, -70), 1.5) + rect(8, 4, 6, 2.5, shade(c, -70));
      if (v === 1) s += rect(-46, 7, 92, 5, '#fff', ' opacity=".85"');
      s += circ(43, 8, 3.5, '#fff59d', THIN) + rect(-47, 6, 4, 5, '#e53935');
      s += circ(-25, 20, 10, '#333') + circ(25, 20, 10, '#333') + circ(-25, 20, 4.5, '#bbb') + circ(25, 20, 4.5, '#bbb');
      return s;
    } },
    flower: { zone: 'down', r: 40, v: 3, draw: function (c, v) {
      var s = path('M0,0 Q5,20 0,40', 'none', ' stroke="#2e7d32" stroke-width="5"');
      s += '<ellipse cx="9" cy="24" rx="10" ry="4" fill="#43a047" transform="rotate(-30 9 24)"/>';
      s += '<ellipse cx="-8" cy="30" rx="9" ry="3.5" fill="#43a047" transform="rotate(30 -8 30)"/>';
      var n = [5, 6, 4][v];
      for (var i = 0; i < n; i++) {
        var a = i * Math.PI * 2 / n - Math.PI / 2;
        s += '<ellipse cx="' + f1(Math.cos(a) * 13) + '" cy="' + f1(-12 + Math.sin(a) * 13) + '" rx="10" ry="8" fill="' + c + '"' + OUT + ' transform="rotate(' + f1(a * 180 / Math.PI) + ' ' + f1(Math.cos(a) * 13) + ' ' + f1(-12 + Math.sin(a) * 13) + ')"/>';
      }
      return s + circ(0, -12, 7.5, '#ffd54f', OUT) + circ(-2, -14, 2, '#fff8e1');
    } },
    mushroom: { zone: 'down', r: 34, v: 3, draw: function (c, v) {
      var s = rect(-10, 0, 20, 30, '#fff3e0', OUT, 6) + line(-6, 12, 6, 12, '#d7ccc8', 1.5);
      s += path('M-34,4 Q-34,-32 0,-32 Q34,-32 34,4 Q0,10 -34,4 Z', c, OUT);
      var dots = [[[-14, -14, 6], [12, -20, 5], [18, -4, 4]], [[-14, -14, 6], [12, -20, 5], [18, -4, 4], [-22, -2, 3.5], [0, -6, 4.5]], []][v];
      dots.forEach(function (d) { s += circ(d[0], d[1], d[2], '#fff'); });
      if (v === 2) s += path('M-26,-8 Q0,-26 26,-8', 'none', ' stroke="#fff" stroke-width="4"');
      return s;
    } },
    sign: { zone: 'down', r: 42, flip: true, v: 3, draw: function (c, v) {
      var s = rect(-4, -10, 8, 52, '#8d5a3b', OUT);
      s += path('M-34,-34 L22,-34 L37,-20 L22,-6 L-34,-6 Z', c, OUT) + circ(-28, -20, 1.8, '#2b2b2b');
      if (v === 0) s += path('M-20,-20 L12,-20 M4,-26 L12,-20 L4,-14', 'none', ' stroke="#fff" stroke-width="4" stroke-linecap="round"');
      if (v === 1) s += line(-20, -25, 14, -25, '#fff', 3) + line(-20, -15, 6, -15, '#fff', 3);
      if (v === 2) s += star(-4, -20, 5, 9, 4, '#fff');
      return s;
    } },
    mailbox: { zone: 'down', r: 40, flip: true, v: 2, draw: function (c, v) {
      var s = rect(-4, 0, 8, 40, '#795548', OUT);
      s += path('M-24,4 L-24,-16 Q-24,-30 -8,-30 L24,-30 L24,4 Z', c, OUT) + path('M-24,-16 Q-24,-30 -8,-30 Q8,-30 8,-16 L8,4 L-24,4 Z', shade(c, -30), OUT);
      s += v === 0 ? rect(14, -46, 4, 20, '#e53935', THIN) + rect(14, -46, 12, 8, '#e53935', THIN) : rect(14, -26, 4, 18, '#e53935', THIN) + rect(14, -12, 12, 6, '#e53935', THIN);
      return s;
    } },
    streetlamp: { zone: 'down', r: 56, v: 2, draw: function (c, v) {
      var s = '';
      if (v === 1) s += circ(0, -40, 20, '#fff59d', ' opacity=".55"');
      s += rect(-3.5, -34, 7, 88, c, OUT) + rect(-9, 48, 18, 6, shade(c, -40), THIN);
      s += path('M-12,-34 L12,-34 L8,-50 L-8,-50 Z', v === 1 ? '#fff59d' : '#eceff1', OUT) + path('M-11,-50 L11,-50 L0,-58 Z', c, OUT);
      return s;
    } },
    cloud: { zone: 'up', r: 50, v: 2, draw: function (c, v) {
      var s = '<g fill="' + c + '"' + OUT + '><ellipse cx="0" cy="6" rx="48" ry="18"/><circle cx="-18" cy="-6" r="18"/><circle cx="10" cy="-12" r="22"/>' + (v === 1 ? '<circle cx="32" cy="-2" r="14"/>' : '') + '</g>';
      return s + '<ellipse cx="0" cy="9" rx="42" ry="12" fill="' + c + '"/>' + (v === 1 ? circ(32, 2, 10, c) : '') + path('M-30,6 Q-10,12 12,6', 'none', ' stroke="' + shade(c, -30) + '" stroke-width="2" opacity=".6"');
    } },
    sun: { zone: 'up', r: 42, v: 2, draw: function (c, v) {
      var s = '', n = v === 0 ? 8 : 12;
      for (var i = 0; i < n; i++) { var a = i * Math.PI * 2 / n; s += line(Math.cos(a) * 28, Math.sin(a) * 28, Math.cos(a) * 41, Math.sin(a) * 41, c, 5); }
      s += circ(0, 0, 23, c, OUT) + circ(-8, -4, 2.5, '#5d4037') + circ(8, -4, 2.5, '#5d4037');
      return s + path('M-8,6 Q0,13 8,6', 'none', ' stroke="#5d4037" stroke-width="2.2"') + circ(-13, 4, 3.5, '#ff8a80', ' opacity=".6"') + circ(13, 4, 3.5, '#ff8a80', ' opacity=".6"');
    } },
    balloon: { zone: 'up', r: 42, v: 2, draw: function (c, v) {
      var s = path('M0,24 Q7,33 -2,44', 'none', ' stroke="#555" stroke-width="1.8"');
      s += '<ellipse cx="0" cy="-6" rx="22" ry="28" fill="' + c + '"' + OUT + '/>';
      if (v === 1) s += path('M-21,-12 Q0,-2 21,-12 L21,-2 Q0,8 -21,-2 Z', shade(c, 60), ' opacity=".9"');
      return s + path('M-4,24 L4,24 L0,19 Z', c, OUT) + '<ellipse cx="-8" cy="-17" rx="5" ry="9" fill="#fff" opacity=".5"/>';
    } },
    kite: { zone: 'up', r: 46, flip: true, v: 3, draw: function (c, v) {
      var s = path('M0,22 Q10,34 2,44 Q-8,52 4,62', 'none', ' stroke="#555" stroke-width="1.6"');
      for (var i = 0; i < v + 2; i++) s += path('M' + (2 + i * 2) + ',' + (32 + i * 9) + ' l-6,-3 l0,6 z M' + (2 + i * 2) + ',' + (32 + i * 9) + ' l6,-3 l0,6 z', PALETTE[(i * 3) % PALETTE.length]);
      s += path('M0,-34 L22,-4 L0,22 L-22,-4 Z', c, OUT) + path('M0,-34 L0,22 M-22,-4 L22,-4', 'none', ' stroke="#2b2b2b" stroke-width="1.4"');
      return s + path('M0,-34 L22,-4 L0,-4 Z', shade(c, 40), ' opacity=".7"');
    } },
    // ======== 방
    clock: { zone: 'up', r: 34, v: 3, draw: function (c, v) {
      var s = circ(0, 0, 32, c, OUT) + circ(0, 0, 25, '#fff', OUT);
      for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6; s += line(Math.cos(a) * 20, Math.sin(a) * 20, Math.cos(a) * (i % 3 ? 22 : 23.5), Math.sin(a) * (i % 3 ? 22 : 23.5), '#555', i % 3 ? 1.2 : 2.4); }
      var t = [[10, 10], [3, 0], [7, 30]][v];
      return s + hands(t[0], t[1], 12, 18);
    } },
    frame: { zone: 'up', r: 46, v: 3, draw: function (c, v) {
      var s = rect(-44, -32, 88, 64, c, OUT) + rect(-35, -23, 70, 46, '#e3f2fd', OUT);
      if (v === 0) s += path('M-35,23 L-12,-8 L2,8 L14,-4 L35,23 Z', '#66bb6a') + circ(20, -12, 5, '#ffca28');
      if (v === 1) s += rect(-35, 6, 70, 17, '#4fc3f7') + path('M-12,6 L12,6 L8,12 L-8,12 Z', '#8d6e63') + path('M0,6 L0,-16 L12,2 Z', '#fff', THIN);
      if (v === 2) s += circ(0, 2, 13, '#ffca28', THIN) + circ(-5, -1, 1.8, '#333') + circ(5, -1, 1.8, '#333') + path('M-5,6 Q0,10 5,6', 'none', ' stroke="#333" stroke-width="1.5"');
      return s + line(-20, -32, 0, -46, '#555', 1.5) + line(20, -32, 0, -46, '#555', 1.5) + circ(0, -46, 2.5, '#555');
    } },
    shelf: { zone: 'up', r: 50, v: 3, draw: function (c, v) {
      var s = rect(-48, 14, 96, 7, c, OUT) + path('M-36,21 L-30,34 L-24,21 M24,21 L30,34 L36,21', 'none', ' stroke="#2b2b2b" stroke-width="2"');
      var cols = ['#e74c3c', '#2e86de', '#f1c40f', '#27ae60', '#8e44ad'];
      var n = [4, 3, 5][v];
      for (var i = 0; i < n; i++) s += rect(-44 + i * 9, -14 + (i % 2) * 3, 8, 28 - (i % 2) * 3, cols[i], THIN);
      s += path('M18,14 Q16,2 22,-6 L30,-6 Q36,2 34,14 Z', '#90caf9', OUT) + (v === 2 ? '' : circ(26, -12, 5, '#ff6fa8', THIN));
      return s;
    } },
    window: { zone: 'up', r: 56, v: 2, draw: function (c, v) {
      var s = rect(-40, -40, 80, 80, '#b3e5fc', OUT) + circ(18, -18, 8, '#fff59d') + path('M-40,22 Q-10,8 40,24 L40,40 L-40,40 Z', '#a5d6a7');
      s += line(0, -40, 0, 40, '#fff', 5) + line(-40, 0, 40, 0, '#fff', 5) + rect(-40, -40, 80, 80, 'none', OUT);
      s += v === 0 ? path('M-46,-46 L-20,-46 Q-28,0 -40,46 L-46,46 Z', c, OUT) + path('M46,-46 L20,-46 Q28,0 40,46 L46,46 Z', c, OUT)
                   : path('M-46,-46 L0,-46 Q-10,0 -26,46 L-46,46 Z', c, OUT) + path('M46,-46 L20,-46 Q28,0 40,46 L46,46 Z', c, OUT);
      return s + rect(-50, -50, 100, 6, '#8d6e63', OUT) + rect(-46, 40, 92, 6, '#bcaaa4', OUT);
    } },
    lamp: { zone: 'down', r: 54, flip: true, v: 2, draw: function (c, v) {
      var s = rect(-20, 44, 40, 8, '#555', THIN, 3) + path('M0,44 L0,-5 L18,-22', 'none', ' stroke="#555" stroke-width="5"');
      s += path('M4,-50 L34,-50 L46,-18 L-8,-18 Z', c, OUT);
      if (v === 1) s += path('M7,-42 L38,-42 M2,-30 L42,-30', 'none', ' stroke="' + shade(c, -60) + '" stroke-width="3"');
      return s + circ(19, -14, 4, '#fff59d', THIN);
    } },
    plant: { zone: 'down', r: 50, v: 3, draw: function (c, v) {
      var s = path('M0,10 Q-30,-20 -26,-46 Q-6,-26 0,10 Q4,-36 16,-50 Q24,-20 0,10 Q20,-14 38,-20 Q30,0 0,10', '#43a047', OUT);
      if (v === 1) s += path('M0,10 Q-36,0 -40,-14 Q-16,-12 0,10', '#66bb6a', OUT);
      if (v === 2) s += circ(16, -50, 7, '#ff6fa8', OUT) + circ(16, -50, 2.5, '#ffeb3b');
      s += path('M-24,8 L24,8 L18,46 L-18,46 Z', c, OUT) + rect(-27, 4, 54, 8, shade(c, -30), OUT);
      return s + line(-14, 24, 14, 24, shade(c, 40), 2);
    } },
    books: { zone: 'down', r: 42, v: 3, draw: function (c, v) {
      var s = rect(-38, 18, 76, 16, c, OUT) + line(-30, 26, 26, 26, shade(c, 70), 1.5);
      s += rect(-32, 2, 66, 16, shade(c, -60), OUT) + line(-26, 10, 28, 10, shade(c, 20), 1.5);
      s += rect(-36, -14, 70, 16, shade(c, 60), OUT);
      if (v >= 1) s += rect(-30, -30, 60, 16, '#ffd54f', OUT);
      if (v === 2) s += path('M14,-30 L14,-42 L20,-38 L26,-42 L26,-30', '#e53935', THIN);
      return s;
    } },
    cup: { zone: 'down', r: 32, flip: true, v: 3, draw: function (c, v) {
      var s = path('M18,-6 Q34,-6 34,8 Q34,22 16,22', 'none', ' stroke="#2b2b2b" stroke-width="7"') + path('M18,-6 Q34,-6 34,8 Q34,22 16,22', 'none', ' stroke="' + c + '" stroke-width="3"');
      s += path('M-22,-14 L22,-14 L18,30 L-18,30 Z', c, OUT) + '<ellipse cx="0" cy="-14" rx="22" ry="4" fill="#6d4c41"' + THIN + '/>';
      if (v === 0) s += path('M-8,-22 Q-14,-30 -8,-36 M6,-22 Q0,-30 6,-36', 'none', ' stroke="#999" stroke-width="3"');
      if (v === 1) s += path('M0,14 C-10,4 -6,-4 0,2 C6,-4 10,4 0,14 Z', '#fff');
      if (v === 2) s += circ(-6, 6, 3, '#fff') + circ(6, 12, 3, '#fff') + circ(4, -2, 3, '#fff');
      return s;
    } },
    ball: { zone: 'down', r: 28, v: 3, draw: function (c, v) {
      var s = circ(0, 0, 26, c, OUT);
      if (v === 0) s += path('M-26,0 Q0,-14 26,0', 'none', ' stroke="#fff" stroke-width="5"') + path('M-24,9 Q0,-4 24,9', 'none', ' stroke="#fff" stroke-width="3" opacity=".7"');
      if (v === 1) s += star(0, 0, 5, 12, 5, '#fff');
      if (v === 2) s += circ(-10, -8, 5, '#fff') + circ(10, -6, 5, '#fff') + circ(0, 10, 5, '#fff');
      return s + circ(-9, -12, 5, '#fff', ' opacity=".35"');
    } },
    chair: { zone: 'down', r: 52, flip: true, v: 2, draw: function (c, v) {
      var s = rect(-30, -48, 10, 96, shade(c, -50), OUT) + rect(20, 4, 8, 44, shade(c, -50), OUT);
      s += rect(-32, -4, 64, 12, c, OUT) + rect(-34, -50, 14, 46, c, OUT);
      if (v === 1) s += rect(-28, -12, 54, 9, '#ff8a65', OUT, 4);
      return s + line(-30, -30, -22, -30, shade(c, 40), 2) + line(-30, -20, -22, -20, shade(c, 40), 2);
    } },
    cat: { zone: 'down', r: 40, flip: true, v: 3, draw: function (c, v) {
      var s = path('M20,20 Q46,18 40,-6', 'none', ' stroke="#2b2b2b" stroke-width="9"') + path('M20,20 Q46,18 40,-6', 'none', ' stroke="' + c + '" stroke-width="5"');
      s += '<ellipse cx="6" cy="16" rx="26" ry="18" fill="' + c + '"' + OUT + '/>';
      s += path('M-28,-18 L-24,-36 L-14,-24 Z M-2,-24 L4,-36 L8,-18 Z', c, OUT) + circ(-11, -12, 17, c, OUT);
      s += v === 1 ? path('M-20,-14 Q-17,-11 -14,-14 M-8,-14 Q-5,-11 -2,-14', 'none', ' stroke="#222" stroke-width="2"') : circ(-17, -14, 2.6, '#222') + circ(-5, -14, 2.6, '#222');
      s += path('M-13,-8 L-9,-8 L-11,-6 Z', '#ff8a80') + line(-24, -7, -34, -9, '#555', 1) + line(-24, -4, -34, -2, '#555', 1);
      if (v === 2) s += path('M-24,0 L2,0 L-6,6 L-14,8 L-20,6 Z', '#e53935', THIN) + circ(-11, 7, 2.5, '#ffd54f', THIN);
      return s;
    } },
    teddy: { zone: 'down', r: 40, v: 2, draw: function (c, v) {
      var s = circ(-16, 26, 9, c, OUT) + circ(16, 26, 9, c, OUT) + '<ellipse cx="0" cy="14" rx="20" ry="18" fill="' + c + '"' + OUT + '/>' + '<ellipse cx="0" cy="16" rx="11" ry="10" fill="' + shade(c, 50) + '"/>';
      s += circ(-17, -26, 8, c, OUT) + circ(17, -26, 8, c, OUT) + circ(0, -12, 18, c, OUT) + '<ellipse cx="0" cy="-6" rx="8" ry="6" fill="' + shade(c, 60) + '"/>';
      s += circ(-7, -16, 2.4, '#222') + circ(7, -16, 2.4, '#222') + circ(0, -8, 2.6, '#222');
      if (v === 1) s += path('M-12,2 L0,6 L12,2 L12,10 L0,6 L-12,10 Z', '#2e86de', THIN);
      return s;
    } },
    // ======== 바다
    fish: { zone: 'up', r: 40, flip: true, v: 3, draw: function (c, v) {
      var s = path('M22,0 L42,-18 L38,0 L42,18 Z', shade(c, -40), OUT) + path('M-4,-20 Q6,-32 14,-18 Z', shade(c, -40), OUT);
      s += '<ellipse cx="-4" cy="0" rx="32" ry="20" fill="' + c + '"' + OUT + '/>';
      if (v === 0) s += path('M2,-18 Q8,0 2,18 M12,-15 Q17,0 12,15', 'none', ' stroke="' + shade(c, -50) + '" stroke-width="3"');
      if (v === 1) s += circ(4, -6, 3.5, shade(c, 60)) + circ(12, 6, 3, shade(c, 60)) + circ(-2, 8, 3, shade(c, 60)) + circ(16, -6, 2.5, shade(c, 60));
      if (v === 2) s += path('M4,-19 Q12,0 4,19', 'none', ' stroke="#fff" stroke-width="5"');
      return s + circ(-20, -5, 5, '#fff', THIN) + circ(-21, -5, 2.4, '#111') + path('M-34,4 Q-30,8 -26,5', 'none', ' stroke="#2b2b2b" stroke-width="1.6"');
    } },
    jelly: { zone: 'up', r: 42, v: 2, draw: function (c, v) {
      var xs = v === 0 ? [-20, -6, 8, 20] : [-20, -10, 0, 10, 20], s = '';
      xs.forEach(function (x, i) { s += path('M' + x + ',4 Q' + (x + (i % 2 ? 6 : -6)) + ',22 ' + x + ',40', 'none', ' stroke="' + c + '" stroke-width="3.5" opacity=".85"'); });
      s += path('M-30,6 Q-30,-34 0,-34 Q30,-34 30,6 Q15,0 0,6 Q-15,0 -30,6 Z', c, OUT + ' opacity=".92"');
      return s + '<ellipse cx="-10" cy="-18" rx="7" ry="5" fill="#fff" opacity=".45"/>' + circ(-8, -6, 2.2, '#2b2b2b') + circ(8, -6, 2.2, '#2b2b2b');
    } },
    turtle: { zone: 'up', r: 46, flip: true, v: 2, draw: function (c, v) {
      var s = '<ellipse cx="-36" cy="-4" rx="12" ry="10" fill="#66bb6a"' + OUT + '/>';
      s += '<ellipse cx="-18" cy="20" rx="12" ry="6" fill="#66bb6a"' + OUT + '/><ellipse cx="22" cy="20" rx="12" ry="6" fill="#66bb6a"' + OUT + '/>' + '<ellipse cx="-14" cy="-18" rx="10" ry="5" fill="#66bb6a"' + OUT + '/>';
      s += '<ellipse cx="0" cy="2" rx="30" ry="20" fill="' + c + '"' + OUT + '/>';
      s += v === 0 ? path('M-14,-8 L0,-14 L14,-8 L14,8 L0,14 L-14,8 Z', 'none', ' stroke="' + shade(c, -60) + '" stroke-width="3"')
                   : circ(-10, -4, 5, shade(c, -50)) + circ(8, -6, 5, shade(c, -50)) + circ(0, 9, 5, shade(c, -50)) + circ(16, 6, 3.5, shade(c, -50));
      return s + circ(-39, -7, 2.4, '#111');
    } },
    octopus: { zone: 'up', r: 44, v: 2, draw: function (c, v) {
      var s = '';
      for (var i = 0; i < 5; i++) { var x = -22 + i * 11; s += path('M' + x + ',6 Q' + (x - 8) + ',26 ' + (x + 4) + ',38', 'none', ' stroke="#2b2b2b" stroke-width="9"') + path('M' + x + ',6 Q' + (x - 8) + ',26 ' + (x + 4) + ',38', 'none', ' stroke="' + c + '" stroke-width="5.5"'); }
      s += '<ellipse cx="0" cy="-10" rx="26" ry="24" fill="' + c + '"' + OUT + '/>';
      s += circ(-9, -10, 5, '#fff', THIN) + circ(9, -10, 5, '#fff', THIN) + circ(-9, -9, 2.4, '#111') + circ(9, -9, 2.4, '#111');
      if (v === 1) s += '<ellipse cx="0" cy="-32" rx="16" ry="5" fill="#34495e"' + THIN + '/>' + rect(-10, -46, 20, 14, '#34495e', THIN);
      return s + path('M-5,2 Q0,6 5,2', 'none', ' stroke="#2b2b2b" stroke-width="1.8"');
    } },
    submarine: { zone: 'up', r: 52, flip: true, v: 3, draw: function (c, v) {
      var s = rect(-6, -36, 6, 14, '#555', THIN) + rect(-6, -38, 14, 5, '#555', THIN);
      s += rect(-20, -26, 30, 14, c, OUT, 5) + '<ellipse cx="0" cy="0" rx="48" ry="18" fill="' + c + '"' + OUT + '/>' + path('M44,-8 L54,-14 L54,14 L44,8 Z', shade(c, -40), OUT);
      var n = v + 2;
      for (var i = 0; i < n; i++) s += circ(-26 + i * (52 / Math.max(1, n - 1)) * (n > 1 ? 1 : 0), 0, 6, '#b3e5fc', OUT);
      return s + circ(-44, -4, 2.5, '#fff59d');
    } },
    chest: { zone: 'down', r: 38, v: 2, draw: function (c, v) {
      var s = rect(-32, -4, 64, 34, c, OUT) + rect(-32, 6, 64, 5, '#ffca28', THIN) + rect(-5, -2, 10, 12, '#ffca28', THIN);
      if (v === 0) s += path('M-32,-4 Q-32,-26 0,-26 Q32,-26 32,-4 Z', shade(c, -20), OUT) + path('M-12,-24 L-12,-4 M12,-24 L12,-4', 'none', ' stroke="#ffca28" stroke-width="3"');
      else s += path('M-32,-6 L-28,-40 Q0,-50 28,-40 L32,-6 Z', shade(c, -20), OUT) + circ(-12, -8, 5, '#ffd54f', THIN) + circ(0, -10, 5, '#ffd54f', THIN) + circ(12, -8, 5, '#ffd54f', THIN) + star(6, -18, 4, 6, 2, '#fff');
      return s;
    } },
    starfish: { zone: 'down', r: 32, v: 2, draw: function (c, v) {
      var s = star(0, 0, 5, 30, 12, c, OUT);
      if (v === 0) s += circ(0, -14, 2.2, '#fff') + circ(13, -4, 2.2, '#fff') + circ(8, 12, 2.2, '#fff') + circ(-8, 12, 2.2, '#fff') + circ(-13, -4, 2.2, '#fff');
      return s + circ(0, 0, 4, shade(c, 50));
    } },
    shell: { zone: 'down', r: 30, v: 2, draw: function (c, v) {
      var s = path('M0,22 L-28,-4 Q-20,-30 0,-30 Q20,-30 28,-4 Z', c, OUT);
      s += v === 0 ? path('M0,22 L-14,-26 M0,22 L0,-30 M0,22 L14,-26', 'none', ' stroke="' + shade(c, -60) + '" stroke-width="2.4"')
                   : path('M0,22 L-20,-20 M0,22 L-8,-28 M0,22 L8,-28 M0,22 L20,-20', 'none', ' stroke="' + shade(c, -60) + '" stroke-width="2.4"');
      return s + rect(-8, 20, 16, 7, shade(c, -40), THIN, 2);
    } },
    seaweed: { zone: 'down', r: 48, v: 2, draw: function (c, v) {
      var s = path('M-12,48 Q-24,20 -12,0 Q0,-20 -12,-44', 'none', ' stroke="' + c + '" stroke-width="9" stroke-linecap="round"');
      s += path('M10,48 Q22,24 10,6 Q0,-12 12,-30', 'none', ' stroke="' + shade(c, -40) + '" stroke-width="9" stroke-linecap="round"');
      if (v === 1) s += path('M0,48 Q-6,30 2,18', 'none', ' stroke="' + shade(c, 40) + '" stroke-width="8" stroke-linecap="round"');
      return s;
    } },
    coral: { zone: 'down', r: 44, v: 2, draw: function (c, v) {
      var s = path('M0,40 L0,0 M0,10 L-18,-12 L-18,-30 M-18,-12 L-30,-20 M0,4 L18,-16 L16,-36 M18,-16 L32,-24', 'none', ' stroke="#2b2b2b" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"');
      s += path('M0,40 L0,0 M0,10 L-18,-12 L-18,-30 M-18,-12 L-30,-20 M0,4 L18,-16 L16,-36 M18,-16 L32,-24', 'none', ' stroke="' + c + '" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"');
      if (v === 1) s += circ(-18, -32, 5, '#fff59d', THIN) + circ(16, -38, 5, '#fff59d', THIN);
      return s;
    } },
    rock: { zone: 'down', r: 38, v: 2, draw: function (c, v) {
      var s = path('M-38,26 Q-40,-6 -16,-20 Q6,-34 26,-14 Q42,2 36,26 Z', c, OUT) + path('M-14,-6 Q0,-14 12,-6', 'none', ' stroke="' + shade(c, 50) + '" stroke-width="4"');
      if (v === 1) s += path('M-30,26 Q-28,4 -20,0', 'none', ' stroke="#43a047" stroke-width="4"') + path('M24,26 Q26,10 32,6', 'none', ' stroke="#43a047" stroke-width="4"');
      return s;
    } },
    crab: { zone: 'down', r: 40, v: 2, draw: function (c, v) {
      var s = path('M-24,14 L-36,26 M-18,18 L-26,30 M24,14 L36,26 M18,18 L26,30', 'none', ' stroke="' + shade(c, -40) + '" stroke-width="4"');
      s += v === 0 ? circ(-34, -14, 10, c, OUT) + circ(34, -14, 10, c, OUT) : path('M-42,-10 L-34,-26 L-26,-12 Z', c, OUT) + path('M42,-10 L34,-26 L26,-12 Z', c, OUT);
      s += path('M-22,0 L-32,-8 M22,0 L32,-8', 'none', ' stroke="' + c + '" stroke-width="5"');
      s += line(-7, -6, -7, -16, '#2b2b2b', 2) + line(7, -6, 7, -16, '#2b2b2b', 2);
      s += '<ellipse cx="0" cy="6" rx="26" ry="16" fill="' + c + '"' + OUT + '/>' + circ(-7, -17, 3.5, '#fff', THIN) + circ(7, -17, 3.5, '#fff', THIN) + circ(-7, -17, 1.6, '#111') + circ(7, -17, 1.6, '#111');
      return s + path('M-6,10 Q0,14 6,10', 'none', ' stroke="#2b2b2b" stroke-width="1.6"');
    } },
    // ======== 우주
    rocket: { zone: 'up', r: 54, v: 3, draw: function (c, v) {
      var s = '';
      if (v !== 2) s += path('M-8,34 Q0,58 8,34 Z', '#ff9800') + path('M-4,34 Q0,48 4,34 Z', '#fff59d');
      s += path('M-18,20 L-28,36 L-14,32 Z M18,20 L28,36 L14,32 Z', '#e53935', OUT);
      s += path('M0,-50 Q20,-30 16,34 L-16,34 Q-20,-30 0,-50 Z', c, OUT) + path('M0,-50 Q10,-40 12,-30 L-12,-30 Q-10,-40 0,-50 Z', '#e53935', OUT);
      s += circ(0, -8, 8, '#81d4fa', OUT);
      if (v === 1) s += circ(0, 14, 5, '#81d4fa', OUT);
      return s;
    } },
    planet: { zone: 'up', r: 50, v: 2, draw: function (c, v) {
      var s = '';
      if (v === 0) s += '<ellipse cx="0" cy="0" rx="48" ry="11" fill="none" stroke="' + shade(c, 60) + '" stroke-width="5" transform="rotate(-18)"/>';
      s += circ(0, 0, 28, c, OUT) + path('M-26,-8 Q0,-2 26,-12', 'none', ' stroke="' + shade(c, -40) + '" stroke-width="4"') + path('M-24,10 Q0,16 26,6', 'none', ' stroke="' + shade(c, 40) + '" stroke-width="4"');
      if (v === 0) s += '<path d="M-46,8 A48,11 0 0 0 46,-8" fill="none" stroke="' + shade(c, 60) + '" stroke-width="5" transform="rotate(-18)"/>';
      if (v === 1) s += circ(40, -26, 8, '#cfd8dc', OUT);
      return s;
    } },
    ufo: { zone: 'up', r: 50, v: 3, draw: function (c, v) {
      var s = '';
      if (v === 2) s += path('M-14,16 L-26,52 L26,52 L14,16 Z', '#fff59d', ' opacity=".45"');
      s += path('M-18,-4 Q-18,-30 0,-30 Q18,-30 18,-4 Z', '#b3e5fc', OUT + ' opacity=".9"');
      s += '<ellipse cx="0" cy="4" rx="46" ry="14" fill="' + c + '"' + OUT + '/>' + '<ellipse cx="0" cy="0" rx="30" ry="6" fill="' + shade(c, 40) + '"/>';
      var n = v === 1 ? 5 : 3;
      for (var i = 0; i < n; i++) s += circ(-30 + i * (60 / (n - 1)), 8, 3.5, '#fff59d', THIN);
      return s;
    } },
    moon: { zone: 'up', r: 40, v: 2, draw: function (c, v) {
      var s = v === 0 ? circ(0, 0, 32, c, OUT) : path('M10,-32 A32,32 0 1 0 10,32 A24,24 0 1 1 10,-32 Z', c, OUT);
      s += circ(-12, -8, 6, shade(c, -30)) + circ(-6, 14, 4, shade(c, -30));
      if (v === 0) s += circ(12, 6, 7, shade(c, -30)) + circ(14, -16, 3.5, shade(c, -30));
      return s;
    } },
    satellite: { zone: 'down', r: 48, flip: true, v: 2, draw: function (c, v) {
      var s = rect(-46, -10, 28, 20, '#1565c0', OUT) + rect(18, -10, 28, 20, '#1565c0', OUT);
      s += line(-32, -10, -32, 10, '#90caf9', 1.5) + line(32, -10, 32, 10, '#90caf9', 1.5) + line(-18, 0, -12, 0, '#555', 3) + line(12, 0, 18, 0, '#555', 3);
      s += rect(-12, -14, 24, 28, c, OUT, 3) + path('M0,-14 L0,-26', 'none', ' stroke="#555" stroke-width="2"');
      s += v === 0 ? circ(0, -28, 4, '#e53935', THIN) : path('M-8,-26 Q0,-36 8,-26 Z', '#eceff1', OUT);
      return s;
    } },
    astronaut: { zone: 'down', r: 46, flip: true, v: 2, draw: function (c, v) {
      var s = rect(-14, 26, 10, 18, '#eceff1', OUT, 3) + rect(4, 26, 10, 18, '#eceff1', OUT, 3);
      s += rect(-26, -4, 12, 26, '#eceff1', OUT, 5) + rect(14, -4, 12, 26, '#eceff1', OUT, 5);
      s += rect(-18, -6, 36, 36, '#eceff1', OUT, 8) + rect(-8, 4, 16, 10, c, THIN, 2);
      s += circ(0, -22, 20, '#eceff1', OUT) + '<ellipse cx="2" cy="-22" rx="13" ry="10" fill="' + (v === 0 ? '#263238' : '#ffb74d') + '"' + THIN + '/>' + '<ellipse cx="-3" cy="-26" rx="4" ry="2.5" fill="#fff" opacity=".7"/>';
      return s;
    } },
    comet: { zone: 'up', r: 46, flip: true, v: 2, draw: function (c, v) {
      var s = path('M-46,-10 L8,-6 L8,6 L-46,10 Z', c, ' opacity=".35"') + path('M-40,-4 L8,-3 L8,3 L-40,4 Z', c, ' opacity=".6"');
      if (v === 1) s += path('M-36,-22 L6,-8 L4,-2 Z', c, ' opacity=".4"');
      return s + circ(14, 0, 14, c, OUT) + circ(10, -4, 4, '#fff', ' opacity=".7"');
    } }
  };

  // 배경 장식(문제와 무관, 두 그림에 똑같이 그려짐)
  var DECO = {
    tuft: function () { return path('M-8,0 Q-6,-10 -3,0 Q0,-14 3,0 Q6,-10 8,0 Z', '#558b2f'); },
    pebble: function () { return '<ellipse cx="0" cy="0" rx="7" ry="4" fill="#9e9e9e" stroke="#616161" stroke-width="1"/>'; },
    dotflower: function () { return line(0, 0, 0, 8, '#558b2f', 1.5) + circ(0, -1, 3.5, '#fff') + circ(0, -1, 1.5, '#ffca28'); },
    bird: function () { return path('M-8,0 Q-4,-5 0,0 Q4,-5 8,0', 'none', ' stroke="#37474f" stroke-width="2"'); },
    bubble: function () { return circ(0, 0, 5, 'none', ' stroke="#e1f5fe" stroke-width="1.6" opacity=".8"') + circ(-1.5, -1.5, 1.2, '#fff', ' opacity=".8"'); },
    sandgrass: function () { return path('M-4,0 Q-6,-12 -2,-18 M2,0 Q4,-10 0,-14', 'none', ' stroke="#2e7d32" stroke-width="2"'); },
    twinkle: function () { return star(0, 0, 4, 4, 1.2, '#fffde7'); },
    dot: function () { return circ(0, 0, 1.6, '#ffffff', ' opacity=".8"'); },
    rugdot: function () { return circ(0, 0, 3, '#a1887f', ' opacity=".6"'); }
  };

  var THEMES = {
    town: {
      name: '마을',
      zones: { up: [40, 180], down: [255, 470] },
      objects: { house: '#ffcc80', tree: '#43a047', car: '#e74c3c', flower: '#ff6fa8', mushroom: '#e74c3c', sign: '#2e86de', mailbox: '#2e86de', streetlamp: '#34495e', cloud: '#f5f5f5', sun: '#f1c40f', balloon: '#8e44ad', kite: '#f39c12' },
      deco: { tuft: [240, 495, 26], pebble: [300, 495, 8], dotflower: [250, 495, 14], bird: [30, 170, 4] },
      bg: '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6ec6f5"/><stop offset="1" stop-color="#e1f5fe"/></linearGradient></defs>' +
        '<rect width="800" height="500" fill="url(#sky)"/>' +
        '<path d="M0,215 L90,150 L170,205 L260,130 L360,210 L450,160 L540,215 L640,140 L720,200 L800,165 L800,240 L0,240 Z" fill="#9fa8da" opacity=".55"/>' +
        '<path d="M245,145 L260,130 L276,147 Z M625,155 L640,140 L656,156 Z" fill="#fff" opacity=".8"/>' +
        '<path d="M0,230 Q200,198 400,222 Q600,248 800,212 L800,500 L0,500 Z" fill="#9ccc65"/>' +
        '<path d="M0,300 Q300,280 800,310 L800,500 L0,500 Z" fill="#8bc34a"/>' +
        '<path d="M330,500 Q380,380 420,300 L452,300 Q450,390 470,500 Z" fill="#d7ccc8" opacity=".9"/>' +
        '<path d="M390,500 Q410,400 436,302" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="12 12" opacity=".8"/>' +
        '<g stroke="#a1887f" stroke-width="3"><line x1="0" y1="258" x2="300" y2="250"/><line x1="0" y1="272" x2="300" y2="264"/></g>' +
        '<g fill="#bcaaa4" stroke="#8d6e63" stroke-width="1.5">' + [0, 30, 60, 90, 120, 150, 180, 210, 240, 270].map(function (x) { return '<rect x="' + x + '" y="' + (246 - x * 0.027) + '" width="9" height="34" rx="2"/>'; }).join('') + '</g>'
    },
    room: {
      name: '방',
      zones: { up: [60, 210], down: [300, 465] },
      objects: { clock: '#8d5a3b', frame: '#f39c12', shelf: '#8d6e63', window: '#e57373', lamp: '#f1c40f', plant: '#e74c3c', books: '#2e86de', cup: '#f5f5f5', ball: '#ff6fa8', chair: '#27ae60', cat: '#f39c12', teddy: '#a1887f' },
      deco: { rugdot: [320, 490, 0] },
      bg: '<defs><pattern id="wp" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#fff3e0"/><rect width="20" height="40" fill="#ffe0b2" opacity=".55"/><circle cx="30" cy="20" r="2.2" fill="#ffcc80"/></pattern>' +
        '<pattern id="fl" width="80" height="30" patternUnits="userSpaceOnUse"><rect width="80" height="30" fill="#bcaaa4"/><line x1="0" y1="29" x2="80" y2="29" stroke="#a1887f" stroke-width="2"/><line x1="40" y1="0" x2="40" y2="29" stroke="#a1887f" stroke-width="1.5"/></pattern></defs>' +
        '<rect width="800" height="270" fill="url(#wp)"/><rect y="262" width="800" height="238" fill="url(#fl)"/><rect y="258" width="800" height="12" fill="#8d6e63"/>' +
        '<ellipse cx="420" cy="420" rx="300" ry="58" fill="#7986cb" opacity=".55"/><ellipse cx="420" cy="420" rx="250" ry="42" fill="none" stroke="#c5cae9" stroke-width="5" opacity=".8"/>' +
        '<rect x="752" y="196" width="18" height="26" rx="3" fill="#f5f5f5" stroke="#9e9e9e" stroke-width="1.5"/><circle cx="761" cy="205" r="2" fill="#757575"/><circle cx="761" cy="214" r="2" fill="#757575"/>'
    },
    sea: {
      name: '바다',
      zones: { up: [50, 330], down: [405, 472] },
      objects: { fish: '#f39c12', jelly: '#ff6fa8', turtle: '#8d5a3b', octopus: '#8e44ad', submarine: '#f1c40f', chest: '#8d5a3b', starfish: '#e74c3c', shell: '#f5f5f5', seaweed: '#27ae60', coral: '#ff6fa8', rock: '#607d8b', crab: '#e74c3c' },
      deco: { bubble: [20, 380, 26], pebble: [420, 495, 10], sandgrass: [410, 495, 10] },
      bg: '<defs><linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4fc3f7"/><stop offset="1" stop-color="#01579b"/></linearGradient></defs>' +
        '<rect width="800" height="500" fill="url(#sea)"/>' +
        '<g fill="#e1f5fe" opacity=".12"><path d="M80,0 L150,0 L60,420 L20,420 Z"/><path d="M300,0 L350,0 L300,420 L250,420 Z"/><path d="M560,0 L640,0 L620,420 L560,420 Z"/></g>' +
        '<path d="M0,12 Q50,4 100,12 T200,12 T300,12 T400,12 T500,12 T600,12 T700,12 T800,12" fill="none" stroke="#e1f5fe" stroke-width="3" opacity=".5"/>' +
        '<path d="M0,370 Q120,340 220,372 L220,420 L0,420 Z M560,380 Q680,340 800,362 L800,420 L560,420 Z" fill="#01579b" opacity=".5"/>' +
        '<path d="M0,410 Q200,385 400,405 Q600,425 800,395 L800,500 L0,500 Z" fill="#ffe082"/>' +
        '<path d="M40,450 Q80,444 120,450 M260,470 Q300,464 340,470 M520,452 Q560,446 600,452 M680,480 Q720,474 760,480" fill="none" stroke="#ffca28" stroke-width="2.5"/>'
    },
    space: {
      name: '우주',
      zones: { up: [40, 300], down: [330, 470] },
      objects: { rocket: '#eceff1', planet: '#ff8a65', ufo: '#9575cd', moon: '#fff59d', comet: '#80deea', satellite: '#b0bec5', astronaut: '#e53935' },
      deco: { twinkle: [10, 490, 18], dot: [10, 490, 60] },
      bg: '<defs><radialGradient id="neb" cx=".3" cy=".3" r=".8"><stop offset="0" stop-color="#5e35b1"/><stop offset=".6" stop-color="#1a237e"/><stop offset="1" stop-color="#0b0d2b"/></radialGradient></defs>' +
        '<rect width="800" height="500" fill="url(#neb)"/>' +
        '<ellipse cx="560" cy="140" rx="200" ry="60" fill="#f06292" opacity=".12" transform="rotate(-20 560 140)"/>' +
        '<path d="M0,420 Q160,380 330,410 Q520,440 800,395 L800,500 L0,500 Z" fill="#90a4ae"/>' +
        '<ellipse cx="160" cy="455" rx="40" ry="10" fill="#78909c"/><ellipse cx="600" cy="460" rx="55" ry="12" fill="#78909c"/><ellipse cx="420" cy="430" rx="22" ry="6" fill="#78909c"/>'
    }
  };

  function drawObj(o) {
    var def = OBJECTS[o.t];
    if (!def) return '';
    var sx = o.s * (o.f ? -1 : 1);
    return '<g transform="translate(' + f1(o.x) + ',' + f1(o.y) + ') scale(' + sx.toFixed(3) + ',' + o.s.toFixed(3) + ')">' + def.draw(o.c, o.v || 0) + '</g>';
  }
  function drawDeco(d) {
    var fn = DECO[d.t];
    if (!fn) return '';
    return '<g transform="translate(' + f1(d.x) + ',' + f1(d.y) + ') scale(' + (d.s || 1).toFixed(2) + ')">' + fn() + '</g>';
  }

  function marksSvg(marks) {
    var s = '';
    marks = marks || [];
    for (var j = 0; j < marks.length; j++) {
      var m = marks[j];
      s += '<circle cx="' + f1(m.x) + '" cy="' + f1(m.y) + '" r="' + f1(m.r) + '" fill="none" stroke="#fff" stroke-width="9"/>' +
        '<circle cx="' + f1(m.x) + '" cy="' + f1(m.y) + '" r="' + f1(m.r) + '" fill="none" stroke="' + (m.color || '#e53935') + '" stroke-width="5"' + (m.dash ? ' stroke-dasharray="10 8"' : '') + '/>';
      if (m.label) {
        s += circ(m.x + m.r * 0.72, m.y - m.r * 0.72, 14, m.color || '#e53935', ' stroke="#fff" stroke-width="3"') +
          '<text x="' + f1(m.x + m.r * 0.72) + '" y="' + f1(m.y - m.r * 0.72 + 6) + '" text-anchor="middle" font-size="17" font-weight="700" fill="#fff" font-family="sans-serif">' + String(m.label).replace(/[^0-9A-Za-z]/g, '') + '</text>';
      }
    }
    return s;
  }

  var renderCount = 0;
  // objs: 물건 목록(장식은 d:1). opts.marks: [{x,y,r,color,label,dash}]
  function render(theme, objs, opts) {
    opts = opts || {};
    if (theme === 'painting' && root.Painting) return root.Painting.render(objs[0] || {}, marksSvg(opts.marks));
    var th = THEMES[theme];
    var uid = 's' + (++renderCount);
    var bg = th.bg.replace(/id="(\w+)"/g, 'id="$1-' + uid + '"').replace(/url\(#(\w+)\)/g, 'url(#$1-' + uid + ')');
    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" class="scene">' + bg;
    var decos = objs.filter(function (o) { return o.d; });
    var items = objs.filter(function (o) { return !o.d; }).sort(function (a, b) { return a.y - b.y; });
    for (var k = 0; k < decos.length; k++) s += drawDeco(decos[k]);
    for (var i = 0; i < items.length; i++) s += drawObj(items[i]);
    s += marksSvg(opts.marks);
    return s + '</svg>';
  }

  var api = { W: W, H: H, PALETTE: PALETTE, OBJECTS: OBJECTS, DECO: DECO, THEMES: THEMES, render: render };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Scene = api;
})(this);
