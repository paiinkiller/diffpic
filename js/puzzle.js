// 문제 생성기: 원본 장면(a)과 달라진 장면(b), 그리고 정답 영역을 만듭니다.
(function (root) {
'use strict';
const Scene = (typeof module !== 'undefined' && module.exports) ? require('./scene.js') : root.Scene;

const LEVELS = {
  easy:   { count: 12, scale: [0.85, 1.15], kinds: { remove: 2, add: 2, color: 3, swap: 2, detail: 1 } },
  normal: { count: 16, scale: [0.75, 1.05], kinds: { remove: 2, add: 2, color: 3, swap: 2, size: 1, move: 1, detail: 3 } },
  hard:   { count: 20, scale: [0.65, 0.95], kinds: { remove: 1, add: 1, color: 2, swap: 2, size: 1, move: 1, flip: 1, detail: 5 } }
};
const randV = (t) => Math.floor(Math.random() * (Scene.OBJECTS[t].v || 1));

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rad = (o) => Scene.OBJECTS[o.t].r * o.s;

function weighted(map) {
  const entries = Object.entries(map);
  let total = entries.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of entries) { if ((r -= w) <= 0) return k; }
  return entries[0][0];
}

function fits(o, others, theme) {
  const th = Scene.THEMES[theme];
  const r = rad(o);
  const [y0, y1] = th.zones[Scene.OBJECTS[o.t].zone];
  if (o.x - r < 6 || o.x + r > Scene.W - 6 || o.y < y0 || o.y > y1) return false;
  if (o.y - r < 4 || o.y + r > Scene.H - 4) return false;
  for (const p of others) {
    if (p === o || p.id === o.id) continue;
    if (dist(o, p) < (r + rad(p)) * 0.85) return false;
  }
  return true;
}

function randomSpot(o, others, theme, tries = 200, near) {
  const th = Scene.THEMES[theme];
  const [y0, y1] = th.zones[Scene.OBJECTS[o.t].zone];
  for (let i = 0; i < tries; i++) {
    const c = Object.assign({}, o, { x: rand(10, Scene.W - 10), y: rand(y0, y1) });
    if (near) {
      const d = dist(c, near);
      if (d < near.min || d > near.max) continue;
    }
    if (fits(c, others, theme)) return c;
  }
  return null;
}

function otherColor(c) {
  const opts = Scene.PALETTE.filter((p) => p !== c);
  return pick(opts);
}

function region(o, extra = 12) {
  return { x: o.x, y: o.y, r: Math.max(30, rad(o) + extra) };
}

function tryGenerate(level, nDiffs) {
  const L = LEVELS[level] || LEVELS.normal;
  const themeKey = pick(Object.keys(Scene.THEMES));
  const th = Scene.THEMES[themeKey];
  const types = Object.keys(th.objects);
  const used = {};
  const a = [];
  let id = 1;

  for (let i = 0; i < L.count * 4 && a.length < L.count; i++) {
    const t = pick(types);
    if ((used[t] || 0) >= (types.length < 10 ? 3 : 2)) continue;
    const base = { id: id, t, v: randV(t), s: rand(L.scale[0], L.scale[1]), c: Math.random() < 0.55 ? th.objects[t] : pick(Scene.PALETTE), f: Math.random() < 0.5, x: 0, y: 0 };
    const placed = randomSpot(base, a, themeKey, 120);
    if (placed) { a.push(placed); used[t] = (used[t] || 0) + 1; id++; }
  }
  if (a.length < L.count - 3) return null;

  const b = a.map((o) => Object.assign({}, o));
  const diffs = [];
  const touched = new Set();
  const kindCount = {};
  const maxSame = Math.ceil(nDiffs / 2);

  const clashes = (rs) => diffs.some((d) => d.regions.some((r1) => rs.some((r2) => dist(r1, r2) < r1.r + r2.r + 4)));

  let guard = 0;
  while (diffs.length < nDiffs && guard++ < 300) {
    const kind = weighted(L.kinds);
    if ((kindCount[kind] || 0) >= maxSame) continue;

    if (kind === 'add') {
      const t = pick(types);
      const base = { id: id, t, v: randV(t), s: rand(L.scale[0], L.scale[1]), c: pick(Scene.PALETTE), f: Math.random() < 0.5, x: 0, y: 0 };
      const spot = randomSpot(base, b.concat(a), themeKey, 200);
      if (!spot) continue;
      const rs = [region(spot)];
      if (clashes(rs)) continue;
      b.push(spot); id++;
      diffs.push({ kind, regions: rs });
      kindCount[kind] = (kindCount[kind] || 0) + 1;
      continue;
    }

    const candidates = b.filter((o) => !touched.has(o.id) && a.some((x) => x.id === o.id));
    if (!candidates.length) break;
    const o = pick(candidates);
    const def = Scene.OBJECTS[o.t];
    let rs;

    if (kind === 'remove') {
      rs = [region(o)];
      if (clashes(rs)) continue;
      b.splice(b.indexOf(o), 1);
    } else if (kind === 'color') {
      rs = [region(o)];
      if (clashes(rs)) continue;
      o.c = otherColor(o.c);
    } else if (kind === 'swap') {
      const same = types.filter((t) => t !== o.t && Scene.OBJECTS[t].zone === def.zone);
      if (!same.length) continue;
      const nt = pick(same);
      const trial = Object.assign({}, o, { t: nt, v: randV(nt) });
      if (!fits(trial, b, themeKey)) continue;
      rs = [region(o), region(trial)].sort((p, q) => q.r - p.r).slice(0, 1);
      if (clashes(rs)) continue;
      o.t = nt; o.v = trial.v;
    } else if (kind === 'size') {
      const ns = o.s < 1 ? o.s * 1.5 : o.s * 0.62;
      const trial = Object.assign({}, o, { s: ns });
      if (!fits(trial, b, themeKey)) continue;
      rs = [region(o.s > ns ? o : trial)];
      if (clashes(rs)) continue;
      o.s = ns;
    } else if (kind === 'move') {
      const moved = randomSpot(o, b, themeKey, 300, { x: o.x, y: o.y, min: 110, max: 260 });
      if (!moved) continue;
      if (a.some((p) => p.id !== o.id && dist(moved, p) < (rad(moved) + rad(p)) * 0.85)) continue;
      rs = [region(o), region(moved)];
      if (clashes(rs)) continue;
      o.x = moved.x; o.y = moved.y;
    } else if (kind === 'detail') {
      const nv = def.v || 1;
      if (nv < 2) continue;
      rs = [region(o)];
      if (clashes(rs)) continue;
      let v2 = Math.floor(Math.random() * (nv - 1));
      if (v2 >= (o.v || 0)) v2++;
      o.v = v2;
    } else if (kind === 'flip') {
      if (!def.flip) continue;
      rs = [region(o)];
      if (clashes(rs)) continue;
      o.f = !o.f;
    }
    touched.add(o.id);
    diffs.push({ kind, regions: rs });
    kindCount[kind] = (kindCount[kind] || 0) + 1;
  }
  if (diffs.length < nDiffs) return null;

  // 배경 장식: 두 그림에 똑같이 들어가고 정답과는 상관없음
  const deco = th.deco || {};
  Object.keys(deco).forEach((t) => {
    const [y0, y1, n] = deco[t];
    for (let i = 0; i < n; i++) {
      const d = { d: 1, t, x: Math.round(rand(10, Scene.W - 10)), y: Math.round(rand(y0, y1)), s: Math.round(rand(0.8, 1.4) * 100) / 100 };
      a.push(d); b.push(Object.assign({}, d));
    }
  });

  const round1 = (o) => Object.assign(o, { x: Math.round(o.x * 10) / 10, y: Math.round(o.y * 10) / 10, s: Math.round(o.s * 1000) / 1000 });
  a.filter((o) => !o.d).forEach(round1); b.filter((o) => !o.d).forEach(round1);
  diffs.forEach((d) => d.regions.forEach((r) => { r.x = Math.round(r.x); r.y = Math.round(r.y); r.r = Math.round(r.r); }));
  return { theme: themeKey, themeName: th.name, a, b, diffs };
}

function generate(level = 'normal', nDiffs = 5) {
  for (let i = 0; i < 80; i++) {
    const p = tryGenerate(level, nDiffs);
    if (p) return p;
  }
  throw new Error('문제를 만들지 못했어요');
}

// 터치 좌표가 몇 번째 차이에 해당하는지 (-1: 없음)
function hitTest(puzzle, x, y, tolerance = 0) {
  for (let i = 0; i < puzzle.diffs.length; i++) {
    for (const r of puzzle.diffs[i].regions) {
      if (Math.hypot(x - r.x, y - r.y) <= r.r + tolerance) return i;
    }
  }
  return -1;
}

const KIND_NAMES = { detail: '모양 일부 바뀜', remove: '사라짐', add: '생김', color: '색 바뀜', swap: '다른 물건', size: '크기 바뀜', move: '자리 이동', flip: '방향 바뀜' };

const api = { generate, hitTest, LEVELS, KIND_NAMES };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Puzzle = api;
})(this);
