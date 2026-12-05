/* 장면 정의와 SVG 렌더러. 브라우저와 Node(서버의 문제 생성기)에서 함께 씁니다. */
(function (root) {
  'use strict';

  var W = 800, H = 500;

  // 색 팔레트: 서로 확실히 구분되는 색만 둡니다.
  var PALETTE = ['#e74c3c', '#f39c12', '#f1c40f', '#27ae60', '#2e86de', '#8e44ad', '#ff6fa8', '#8d5a3b', '#f5f5f5', '#34495e'];

  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.max(0, Math.min(255, (n >> 16) + amt));
    var g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    var b = Math.max(0, Math.min(255, (n & 255) + amt));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  var OUT = ' stroke="#2b2b2b" stroke-width="2.5" stroke-linejoin="round"';

  // 각 물건: zone(위/아래 구역), r(기본 반지름), flip(좌우 반전이 눈에 보이는지), draw(색)
  var OBJECTS = {
    // ---- 마을
    house: { zone: 'down', r: 55, draw: function (c) {
      return '<rect x="-40" y="-10" width="80" height="55" fill="' + c + '"' + OUT + '/>' +
        '<polygon points="-50,-8 0,-55 50,-8" fill="' + shade(c, -70) + '"' + OUT + '/>' +
        '<rect x="-10" y="15" width="20" height="30" fill="#6d4c41"' + OUT + '/>' +
        '<rect x="18" y="2" width="15" height="15" fill="#bbdefb"' + OUT + '/>';
    } },
    tree: { zone: 'down', r: 55, draw: function (c) {
      return '<rect x="-7" y="10" width="14" height="45" fill="#8d5a3b"' + OUT + '/>' +
        '<circle cx="0" cy="-15" r="32" fill="' + c + '"' + OUT + '/>' +
        '<circle cx="-22" cy="5" r="20" fill="' + c + '"' + OUT + '/>' +
        '<circle cx="22" cy="5" r="20" fill="' + c + '"' + OUT + '/>';
    } },
    car: { zone: 'down', r: 48, flip: true, draw: function (c) {
      return '<path d="M-45,18 L-45,0 L-25,0 L-12,-20 L18,-20 L30,0 L45,4 L45,18 Z" fill="' + c + '"' + OUT + '/>' +
        '<path d="M-8,-15 L14,-15 L22,-1 L-17,-1 Z" fill="#bbdefb"' + OUT + '/>' +
        '<circle cx="-25" cy="20" r="10" fill="#333"/><circle cx="25" cy="20" r="10" fill="#333"/>' +
        '<circle cx="-25" cy="20" r="4" fill="#bbb"/><circle cx="25" cy="20" r="4" fill="#bbb"/>';
    } },
    flower: { zone: 'down', r: 38, draw: function (c) {
      var s = '<path d="M0,0 Q5,20 0,38" stroke="#2e7d32" stroke-width="5" fill="none"/>' +
        '<ellipse cx="9" cy="22" rx="9" ry="4" fill="#43a047" transform="rotate(-30 9 22)"/>';
      for (var i = 0; i < 5; i++) {
        var a = i * Math.PI * 2 / 5;
        s += '<circle cx="' + (Math.cos(a) * 13).toFixed(1) + '" cy="' + (-10 + Math.sin(a) * 13).toFixed(1) + '" r="10" fill="' + c + '"' + OUT + '/>';
      }
      return s + '<circle cx="0" cy="-10" r="8" fill="#ffd54f"' + OUT + '/>';
    } },
    mushroom: { zone: 'down', r: 34, draw: function (c) {
      return '<rect x="-10" y="0" width="20" height="30" rx="6" fill="#fff3e0"' + OUT + '/>' +
        '<path d="M-34,4 Q-34,-32 0,-32 Q34,-32 34,4 Z" fill="' + c + '"' + OUT + '/>' +
        '<circle cx="-14" cy="-14" r="6" fill="#fff"/><circle cx="12" cy="-20" r="5" fill="#fff"/><circle cx="18" cy="-4" r="4" fill="#fff"/>';
    } },
    sign: { zone: 'down', r: 40, flip: true, draw: function (c) {
      return '<rect x="-4" y="-10" width="8" height="50" fill="#8d5a3b"' + OUT + '/>' +
        '<path d="M-32,-32 L22,-32 L36,-19 L22,-6 L-32,-6 Z" fill="' + c + '"' + OUT + '/>' +
        '<path d="M-20,-19 L12,-19 M4,-25 L12,-19 L4,-13" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>';
    } },
    cloud: { zone: 'up', r: 48, draw: function (c) {
      return '<g fill="' + c + '"' + OUT + '><ellipse cx="0" cy="5" rx="46" ry="18"/><circle cx="-16" cy="-6" r="18"/><circle cx="12" cy="-12" r="22"/></g>' +
        '<ellipse cx="0" cy="8" rx="40" ry="12" fill="' + c + '"/>';
    } },
    sun: { zone: 'up', r: 40, draw: function (c) {
      var s = '';
      for (var i = 0; i < 8; i++) {
        var a = i * Math.PI / 4;
        s += '<line x1="' + (Math.cos(a) * 28).toFixed(1) + '" y1="' + (Math.sin(a) * 28).toFixed(1) + '" x2="' + (Math.cos(a) * 40).toFixed(1) + '" y2="' + (Math.sin(a) * 40).toFixed(1) + '" stroke="' + c + '" stroke-width="5" stroke-linecap="round"/>';
      }
      return s + '<circle r="22" fill="' + c + '"' + OUT + '/>';
    } },
    balloon: { zone: 'up', r: 40, draw: function (c) {
      return '<path d="M0,22 Q6,32 -2,42" stroke="#555" stroke-width="2" fill="none"/>' +
        '<ellipse cx="0" cy="-6" rx="22" ry="28" fill="' + c + '"' + OUT + '/>' +
        '<polygon points="-4,22 4,22 0,17" fill="' + c + '"' + OUT + '/>' +
        '<ellipse cx="-8" cy="-16" rx="5" ry="8" fill="#fff" opacity=".5"/>';
    } },
    // ---- 방
    clock: { zone: 'up', r: 34, draw: function (c) {
      return '<circle r="32" fill="' + c + '"' + OUT + '/><circle r="24" fill="#fff"' + OUT + '/>' +
        '<line x1="0" y1="0" x2="0" y2="-16" stroke="#222" stroke-width="3.5" stroke-linecap="round"/>' +
        '<line x1="0" y1="0" x2="11" y2="5" stroke="#222" stroke-width="3.5" stroke-linecap="round"/>';
    } },
    frame: { zone: 'up', r: 44, draw: function (c) {
      return '<rect x="-42" y="-30" width="84" height="60" fill="' + c + '"' + OUT + '/>' +
        '<rect x="-32" y="-20" width="64" height="40" fill="#e3f2fd"' + OUT + '/>' +
        '<polygon points="-32,20 -10,-8 4,8 14,-2 32,20" fill="#66bb6a"/><circle cx="18" cy="-10" r="5" fill="#ffca28"/>';
    } },
    lamp: { zone: 'down', r: 52, flip: true, draw: function (c) {
      return '<rect x="-20" y="44" width="40" height="8" rx="3" fill="#555"/>' +
        '<path d="M0,44 L0,-5 L18,-22" stroke="#555" stroke-width="5" fill="none"/>' +
        '<polygon points="4,-50 34,-50 46,-18 -8,-18" fill="' + c + '"' + OUT + '/>';
    } },
    plant: { zone: 'down', r: 48, draw: function (c) {
      return '<path d="M0,10 Q-30,-20 -26,-46 Q-6,-26 0,10 Q4,-36 16,-50 Q24,-20 0,10 Q20,-14 38,-20 Q30,0 0,10" fill="#43a047"' + OUT + '/>' +
        '<polygon points="-24,8 24,8 18,46 -18,46" fill="' + c + '"' + OUT + '/>';
    } },
    books: { zone: 'down', r: 40, draw: function (c) {
      return '<rect x="-38" y="18" width="76" height="16" fill="' + c + '"' + OUT + '/>' +
        '<rect x="-32" y="2" width="66" height="16" fill="' + shade(c, -60) + '"' + OUT + '/>' +
        '<rect x="-36" y="-14" width="70" height="16" fill="' + shade(c, 60) + '"' + OUT + '/>';
    } },
    cup: { zone: 'down', r: 32, flip: true, draw: function (c) {
      return '<path d="M18,-6 Q34,-6 34,8 Q34,22 16,22" stroke="#2b2b2b" stroke-width="7" fill="none"/>' +
        '<path d="M18,-6 Q34,-6 34,8 Q34,22 16,22" stroke="' + c + '" stroke-width="3" fill="none"/>' +
        '<path d="M-22,-14 L22,-14 L18,30 L-18,30 Z" fill="' + c + '"' + OUT + '/>' +
        '<path d="M-8,-20 Q-14,-28 -8,-34 M6,-20 Q0,-28 6,-34" stroke="#999" stroke-width="3" fill="none"/>';
    } },
    ball: { zone: 'down', r: 28, draw: function (c) {
      return '<circle r="26" fill="' + c + '"' + OUT + '/>' +
        '<path d="M-26,0 Q0,-14 26,0" stroke="#fff" stroke-width="5" fill="none"/>' +
        '<path d="M-24,9 Q0,-4 24,9" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/>';
    } },
    chair: { zone: 'down', r: 50, flip: true, draw: function (c) {
      return '<rect x="-30" y="-48" width="10" height="96" fill="' + shade(c, -50) + '"' + OUT + '/>' +
        '<rect x="20" y="4" width="8" height="44" fill="' + shade(c, -50) + '"' + OUT + '/>' +
        '<rect x="-32" y="-4" width="64" height="12" fill="' + c + '"' + OUT + '/>' +
        '<rect x="-34" y="-50" width="14" height="46" fill="' + c + '"' + OUT + '/>';
    } },
    // ---- 바다
    fish: { zone: 'up', r: 40, flip: true, draw: function (c) {
      return '<polygon points="22,0 42,-18 42,18" fill="' + shade(c, -40) + '"' + OUT + '/>' +
        '<ellipse cx="-4" cy="0" rx="32" ry="20" fill="' + c + '"' + OUT + '/>' +
        '<circle cx="-20" cy="-5" r="5" fill="#fff"/><circle cx="-21" cy="-5" r="2.5" fill="#111"/>' +
        '<path d="M2,-12 Q8,0 2,12" stroke="' + shade(c, -40) + '" stroke-width="3" fill="none"/>';
    } },
    jelly: { zone: 'up', r: 40, draw: function (c) {
      return '<path d="M-20,4 Q-24,24 -16,40 M-6,4 Q-2,24 -8,40 M8,4 Q4,24 10,40 M20,4 Q24,22 18,38" stroke="' + c + '" stroke-width="4" fill="none" opacity=".8"/>' +
        '<path d="M-30,6 Q-30,-34 0,-34 Q30,-34 30,6 Q15,0 0,6 Q-15,0 -30,6 Z" fill="' + c + '"' + OUT + ' opacity=".9"/>';
    } },
    turtle: { zone: 'up', r: 44, flip: true, draw: function (c) {
      return '<ellipse cx="-36" cy="-4" rx="12" ry="10" fill="#66bb6a"' + OUT + '/>' +
        '<ellipse cx="-18" cy="20" rx="12" ry="6" fill="#66bb6a"' + OUT + '/><ellipse cx="22" cy="20" rx="12" ry="6" fill="#66bb6a"' + OUT + '/>' +
        '<ellipse cx="0" cy="2" rx="30" ry="20" fill="' + c + '"' + OUT + '/>' +
        '<path d="M-14,-8 L0,-14 L14,-8 L14,8 L0,14 L-14,8 Z" fill="none" stroke="' + shade(c, -60) + '" stroke-width="3"/>' +
        '<circle cx="-39" cy="-7" r="2.5" fill="#111"/>';
    } },
    starfish: { zone: 'down', r: 32, draw: function (c) {
      var p = [];
      for (var i = 0; i < 10; i++) {
        var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 12 : 30;
        p.push((Math.cos(a) * rr).toFixed(1) + ',' + (Math.sin(a) * rr).toFixed(1));
      }
      return '<polygon points="' + p.join(' ') + '" fill="' + c + '"' + OUT + '/>';
    } },
    shell: { zone: 'down', r: 30, draw: function (c) {
      return '<path d="M0,22 L-28,-4 Q-20,-30 0,-30 Q20,-30 28,-4 Z" fill="' + c + '"' + OUT + '/>' +
        '<path d="M0,22 L-14,-26 M0,22 L0,-30 M0,22 L14,-26" stroke="' + shade(c, -60) + '" stroke-width="2.5"/>' +
        '<rect x="-8" y="20" width="16" height="7" rx="2" fill="' + shade(c, -40) + '"' + OUT + '/>';
    } },
    seaweed: { zone: 'down', r: 46, draw: function (c) {
      return '<path d="M-12,46 Q-24,20 -12,0 Q0,-20 -12,-44" stroke="' + c + '" stroke-width="9" fill="none" stroke-linecap="round"/>' +
        '<path d="M10,46 Q22,24 10,6 Q0,-12 12,-30" stroke="' + shade(c, -40) + '" stroke-width="9" fill="none" stroke-linecap="round"/>';
    } },
    rock: { zone: 'down', r: 38, draw: function (c) {
      return '<path d="M-38,26 Q-40,-6 -16,-20 Q6,-34 26,-14 Q42,2 36,26 Z" fill="' + c + '"' + OUT + '/>' +
        '<path d="M-14,-6 Q0,-14 12,-6" stroke="' + shade(c, 50) + '" stroke-width="4" fill="none"/>';
    } },
    crab: { zone: 'down', r: 40, draw: function (c) {
      return '<path d="M-24,14 L-36,26 M-18,18 L-26,30 M24,14 L36,26 M18,18 L26,30" stroke="' + shade(c, -40) + '" stroke-width="4"/>' +
        '<circle cx="-34" cy="-14" r="10" fill="' + c + '"' + OUT + '/><circle cx="34" cy="-14" r="10" fill="' + c + '"' + OUT + '/>' +
        '<path d="M-22,0 L-32,-8 M22,0 L32,-8" stroke="' + c + '" stroke-width="5"/>' +
        '<ellipse cx="0" cy="6" rx="26" ry="16" fill="' + c + '"' + OUT + '/>' +
        '<circle cx="-7" cy="-4" r="3" fill="#111"/><circle cx="7" cy="-4" r="3" fill="#111"/>';
    } }
  };

  // 테마: 배경, 구역(물건이 놓일 y 범위), 쓰는 물건과 기본 색
  var THEMES = {
    town: {
      name: '마을',
      zones: { up: [40, 190], down: [250, 470] },
      objects: { house: '#ffcc80', tree: '#43a047', car: '#e74c3c', flower: '#ff6fa8', mushroom: '#e74c3c', sign: '#2e86de', cloud: '#f5f5f5', sun: '#f1c40f', balloon: '#8e44ad' },
      bg: '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#81d4fa"/><stop offset="1" stop-color="#e1f5fe"/></linearGradient></defs>' +
        '<rect width="800" height="500" fill="url(#sky)"/><path d="M0,230 Q200,200 400,225 Q600,250 800,215 L800,500 L0,500 Z" fill="#9ccc65"/>' +
        '<path d="M0,300 Q300,280 800,310 L800,500 L0,500 Z" fill="#8bc34a"/>'
    },
    room: {
      name: '방',
      zones: { up: [60, 220], down: [300, 465] },
      objects: { clock: '#8d5a3b', frame: '#f39c12', lamp: '#f1c40f', plant: '#e74c3c', books: '#2e86de', cup: '#f5f5f5', ball: '#ff6fa8', chair: '#27ae60' },
      bg: '<rect width="800" height="500" fill="#fff3e0"/><rect y="0" width="800" height="500" fill="url(#stripe)"/>' +
        '<defs><pattern id="stripe" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="20" height="40" fill="#ffe0b2" opacity=".5"/></pattern></defs>' +
        '<rect y="268" width="800" height="232" fill="#bcaaa4"/><rect y="262" width="800" height="10" fill="#8d6e63"/>' +
        '<path d="M0,330 L800,330 M0,400 L800,400" stroke="#a1887f" stroke-width="2"/>'
    },
    sea: {
      name: '바다',
      zones: { up: [50, 330], down: [400, 470] },
      objects: { fish: '#f39c12', jelly: '#ff6fa8', turtle: '#8d5a3b', starfish: '#e74c3c', shell: '#f5f5f5', seaweed: '#27ae60', rock: '#34495e', crab: '#e74c3c' },
      bg: '<defs><linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4fc3f7"/><stop offset="1" stop-color="#0277bd"/></linearGradient></defs>' +
        '<rect width="800" height="500" fill="url(#sea)"/><path d="M0,410 Q200,385 400,405 Q600,425 800,395 L800,500 L0,500 Z" fill="#ffe082"/>' +
        '<circle cx="120" cy="120" r="5" fill="none" stroke="#e1f5fe" stroke-width="2" opacity=".6"/><circle cx="660" cy="80" r="7" fill="none" stroke="#e1f5fe" stroke-width="2" opacity=".6"/>'
    }
  };

  function drawObj(o) {
    var def = OBJECTS[o.t];
    var sx = o.s * (o.f ? -1 : 1);
    return '<g transform="translate(' + o.x.toFixed(1) + ',' + o.y.toFixed(1) + ') scale(' + sx.toFixed(3) + ',' + o.s.toFixed(3) + ')">' + def.draw(o.c) + '</g>';
  }

  var renderCount = 0;
  // opts.marks: [{x,y,r,color,label}] 정답/오답 표시
  function render(theme, objs, opts) {
    opts = opts || {};
    var th = THEMES[theme];
    var sorted = objs.slice().sort(function (a, b) { return a.y - b.y; });
    // 한 페이지에 그림이 여러 장 있어도 그라데이션/패턴 ID가 겹치지 않게
    var uid = 's' + (++renderCount);
    var bg = th.bg.replace(/id="(\w+)"/g, 'id="$1-' + uid + '"').replace(/url\(#(\w+)\)/g, 'url(#$1-' + uid + ')');
    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" class="scene">' + bg;
    for (var i = 0; i < sorted.length; i++) s += drawObj(sorted[i]);
    var marks = opts.marks || [];
    for (var j = 0; j < marks.length; j++) {
      var m = marks[j];
      s += '<circle cx="' + m.x.toFixed(1) + '" cy="' + m.y.toFixed(1) + '" r="' + m.r.toFixed(1) + '" fill="none" stroke="#fff" stroke-width="9"/>' +
        '<circle cx="' + m.x.toFixed(1) + '" cy="' + m.y.toFixed(1) + '" r="' + m.r.toFixed(1) + '" fill="none" stroke="' + (m.color || '#e53935') + '" stroke-width="5"' + (m.dash ? ' stroke-dasharray="10 8"' : '') + '/>';
      if (m.label) {
        s += '<circle cx="' + (m.x + m.r * 0.72).toFixed(1) + '" cy="' + (m.y - m.r * 0.72).toFixed(1) + '" r="14" fill="' + (m.color || '#e53935') + '" stroke="#fff" stroke-width="3"/>' +
          '<text x="' + (m.x + m.r * 0.72).toFixed(1) + '" y="' + (m.y - m.r * 0.72 + 6).toFixed(1) + '" text-anchor="middle" font-size="17" font-weight="700" fill="#fff" font-family="sans-serif">' + String(m.label).replace(/[^0-9A-Za-z]/g, '') + '</text>';
      }
    }
    return s + '</svg>';
  }

  var api = { W: W, H: H, PALETTE: PALETTE, OBJECTS: OBJECTS, THEMES: THEMES, render: render };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Scene = api;
})(this);
