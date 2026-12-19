/* 게임 진행 엔진: 큰 화면 브라우저 안에서 돌아가는 "서버" 역할 */
(function (root) {
  'use strict';
  var Puzzle = root.Puzzle;

  var SETTING_RULES = {
    rounds: [3, 5, 7, 10],
    diffs: [3, 5, 7],
    memSec: [5, 10, 15, 20],
    findSec: [45, 60, 90, 120],
    mode: ['memory', 'compare'],
    level: ['easy', 'normal', 'hard'],
    source: ['drawn', 'painting', 'mix']
  };
  var DEFAULTS = { rounds: 5, diffs: 5, memSec: 10, findSec: 60, mode: 'memory', level: 'normal', source: 'drawn' };
  var MAX_PLAYERS = 20;

  function rid(n) {
    var a = new Uint8Array(n), s = '';
    (window.crypto || window.msCrypto).getRandomValues(a);
    for (var i = 0; i < n; i++) s += ('0' + a[i].toString(16)).slice(-2);
    return s;
  }
  function now() { return Date.now(); }
  function cleanName(s) {
    return String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 10) || '플레이어';
  }

  function Engine(code, onChange) {
    this.code = code;
    this.onChange = onChange;
    this.settings = Object.assign({}, DEFAULTS);
    this.players = {};   // pid -> player
    this.order = [];
    this.phase = 'lobby';
    this.round = 0;
    this.puzzle = null;
    this.endsAt = 0;
    this.timer = null;
    this.firstFinder = [];
  }

  Engine.prototype.changed = function () { if (this.onChange) this.onChange(); };

  Engine.prototype.list = function () {
    var self = this;
    return this.order.map(function (pid) { return self.players[pid]; }).filter(Boolean);
  };

  Engine.prototype.leaderPid = function () {
    var l = this.list();
    for (var i = 0; i < l.length; i++) if (l[i].online) return l[i].pid;
    return l.length ? l[0].pid : null;
  };

  // ---- 참가자
  Engine.prototype.join = function (msg) {
    var p = msg.pid && this.players[msg.pid];
    if (p && p.token === msg.token) {
      if (msg.name) p.name = cleanName(msg.name);
      return { pid: p.pid, token: p.token, name: p.name };
    }
    if (msg.pid && !msg.name) return { error: 'expired' };
    if (this.order.length >= MAX_PLAYERS) return { error: 'full' };
    var name = cleanName(msg.name);
    var names = {};
    this.list().forEach(function (q) { names[q.name] = 1; });
    if (names[name]) { var n = 2; while (names[name + n]) n++; name = name + n; }
    p = { pid: rid(5), token: rid(12), name: name, score: 0, roundPts: 0, found: [], lockUntil: 0, doneAt: 0, online: false };
    this.players[p.pid] = p;
    this.order.push(p.pid);
    this.changed();
    return { pid: p.pid, token: p.token, name: p.name };
  };

  Engine.prototype.setOnline = function (pid, on) {
    var p = this.players[pid];
    if (p && p.online !== on) { p.online = on; this.changed(); }
  };

  Engine.prototype.remove = function (pid) {
    if (!this.players[pid]) return;
    delete this.players[pid];
    this.order = this.order.filter(function (x) { return x !== pid; });
    this.changed();
  };

  // ---- 상태
  Engine.prototype.publicPlayers = function () {
    var lead = this.leaderPid();
    return this.list().map(function (p) {
      return { pid: p.pid, name: p.name, score: p.score, found: p.found.length, roundPts: p.roundPts, online: p.online, leader: p.pid === lead, done: !!p.doneAt };
    });
  };

  Engine.prototype.base = function () {
    return {
      code: this.code, phase: this.phase, round: this.round, settings: this.settings,
      endsAt: this.endsAt, now: now(), players: this.publicPlayers(),
      diffCount: this.puzzle ? this.puzzle.diffs.length : this.settings.diffs,
      theme: this.puzzle ? this.puzzle.theme : null, themeName: this.puzzle ? this.puzzle.themeName : null,
      upcoming: this.phase === 'countdown' ? this.roundPainting || null : null
    };
  };

  Engine.prototype.revealInfo = function () {
    var self = this;
    return this.puzzle.diffs.map(function (d, i) {
      return {
        regions: d.regions, kind: (self.puzzle.theme === 'painting' && root.Painting ? root.Painting.KIND_NAMES[d.kind] : Puzzle.KIND_NAMES[d.kind]) || d.kind,
        finders: self.list().filter(function (p) { return p.found.indexOf(i) >= 0; }).map(function (p) { return p.name; })
      };
    });
  };

  Engine.prototype.hostState = function () {
    var s = this.base(), pz = this.puzzle;
    if (pz) {
      if (this.phase === 'memorize') s.scene = pz.a;
      if (this.phase === 'find' && this.settings.mode === 'compare') s.scene = pz.a;
      if (this.phase === 'reveal' || this.phase === 'final') { s.sceneA = pz.a; s.sceneB = pz.b; s.reveal = this.revealInfo(); }
    }
    return s;
  };

  Engine.prototype.playerState = function (pid) {
    var p = this.players[pid];
    if (!p) return null;
    var s = this.base(), pz = this.puzzle;
    s.you = { pid: p.pid, name: p.name, leader: this.leaderPid() === p.pid, lockUntil: p.lockUntil, found: p.found, score: p.score, roundPts: p.roundPts };
    if (pz && this.phase === 'find') {
      s.scene = pz.b;
      s.foundRegions = p.found.map(function (i) { return { i: i, regions: pz.diffs[i].regions }; });
    }
    if (pz && (this.phase === 'reveal' || this.phase === 'final') && this.round > 0) {
      s.scene = pz.b;
      s.reveal = this.revealInfo();
    }
    return s;
  };

  // ---- 진행
  Engine.prototype.setPhase = function (phase, ms, next) {
    clearTimeout(this.timer);
    this.phase = phase;
    this.endsAt = ms ? now() + ms : 0;
    if (ms && next) this.timer = setTimeout(next, ms);
    this.changed();
  };

  Engine.prototype.start = function () {
    if (!this.order.length) return { error: 'no-players' };
    this.usedPaintings = {};
    if (this.nextPainting) this.usedPaintings[this.nextPainting] = true;
    this.list().forEach(function (p) { p.score = 0; p.roundPts = 0; p.found = []; p.doneAt = 0; });
    this.round = 0;
    this.beginRound();
    return { ok: true };
  };

  Engine.prototype.beginRound = function () {
    var self = this;
    this.round += 1;
    this.puzzle = null;
    this.list().forEach(function (p) { p.found = []; p.roundPts = 0; p.lockUntil = 0; p.doneAt = 0; });
    // 이번 판에 쓸 명화를 정하고 카운트다운 동안 불러옴
    this.roundPainting = this.choosePainting();
    if (this.roundPainting) root.Painting.prepare(this.roundPainting);
    this.changed();
    // 준비 호흡: 3초 카운트다운 → (암기 모드) 외우기 → 2초 쉬고 → 찾기
    var started = Date.now();
    this.setPhase('countdown', 3000, function afterCountdown() {
      var P = root.Painting, id = self.roundPainting;
      // 그림이 아직 덜 받아졌으면 최대 5초 더 기다림
      if (id && P && !P.isReady(id) && Date.now() - started < 8000) { self.timer = setTimeout(afterCountdown, 250); return; }
      self.puzzle = self.makePuzzle(id);
      self.firstFinder = self.puzzle.diffs.map(function () { return null; });
      self.prefetchNext();
      if (self.settings.mode === 'memory') self.beginMemorize(); else self.beginFind();
    });
  };

  Engine.prototype.beginMemorize = function () {
    var self = this;
    this.setPhase('memorize', this.settings.memSec * 1000, function () {
      self.setPhase('gap', 2000, function () { self.beginFind(); });
    });
  };

  // 이번 판에 명화를 쓸지 정하고, 쓴다면 어떤 그림인지 (한 게임 안에서는 겹치지 않게)
  Engine.prototype.choosePainting = function () {
    var src = this.settings.source, P = root.Painting;
    if (!P || src === 'drawn' || (src === 'mix' && Math.random() < 0.5)) return null;
    if (this.nextPainting) { var n = this.nextPainting; this.nextPainting = null; return n; }
    return this.randomPainting();
  };
  Engine.prototype.randomPainting = function () {
    var P = root.Painting, used = this.usedPaintings || (this.usedPaintings = {});
    var all = P.ids(), pool = all.filter(function (id) { return !used[id]; });
    if (!pool.length) { this.usedPaintings = used = {}; pool = all; }
    var id = pool[Math.floor(Math.random() * pool.length)];
    used[id] = true;
    return id;
  };
  // 다음 판 그림을 미리 골라 뒤에서 받아 둠
  Engine.prototype.prefetchNext = function () {
    var P = root.Painting;
    if (!P || this.settings.source === 'drawn') return;
    if (!this.nextPainting) this.nextPainting = this.randomPainting();
    P.prepare(this.nextPainting);
  };

  Engine.prototype.makePuzzle = function (id) {
    var P = root.Painting;
    if (id && P && P.isReady(id)) {
      try { return P.generate(id, this.settings.level, this.settings.diffs); } catch (err) { /* 일러스트로 */ }
    }
    return Puzzle.generate(this.settings.level, this.settings.diffs);
  };

  Engine.prototype.beginFind = function () {
    var self = this;
    this.setPhase('find', this.settings.findSec * 1000, function () { self.endRound(); });
  };

  Engine.prototype.endRound = function () {
    if (this.phase !== 'find') return;
    this.setPhase('reveal', 0);
  };

  Engine.prototype.next = function () {
    if (this.phase !== 'reveal') return;
    if (this.round >= this.settings.rounds) this.setPhase('final', 0);
    else this.beginRound();
  };

  Engine.prototype.lobby = function () {
    clearTimeout(this.timer);
    this.round = 0; this.puzzle = null;
    this.list().forEach(function (p) { p.score = 0; p.roundPts = 0; p.found = []; });
    this.setPhase('lobby', 0);
  };

  Engine.prototype.checkAllDone = function () {
    var self = this, n = this.puzzle.diffs.length;
    var active = this.list().filter(function (p) { return p.online; });
    if (active.length && active.every(function (p) { return p.found.length >= n; })) {
      clearTimeout(this.timer);
      this.timer = setTimeout(function () { self.endRound(); }, 1500);
    }
  };

  Engine.prototype.tap = function (pid, x, y) {
    var p = this.players[pid];
    if (!p) return { ok: false, reason: 'auth' };
    if (this.phase !== 'find') return { ok: false, reason: 'phase' };
    var t = now();
    if (p.lockUntil > t) return { ok: false, reason: 'locked', lockUntil: p.lockUntil };
    if (typeof x !== 'number' || typeof y !== 'number' || !isFinite(x) || !isFinite(y)) return { ok: false, reason: 'bad' };
    var idx = Puzzle.hitTest(this.puzzle, x, y);
    if (idx < 0) {
      p.lockUntil = t + 3000;
      this.changed();
      return { ok: true, hit: false, lockUntil: p.lockUntil };
    }
    if (p.found.indexOf(idx) >= 0) return { ok: true, hit: true, already: true, idx: idx };
    p.found.push(idx);
    var remain = Math.max(0, this.endsAt - t);
    var pts = 100 + Math.round(100 * remain / (this.settings.findSec * 1000));
    var first = false;
    if (this.firstFinder[idx] === null) { this.firstFinder[idx] = p.pid; pts += 30; first = true; }
    if (p.found.length >= this.puzzle.diffs.length) { pts += 50; p.doneAt = t; }
    p.score += pts; p.roundPts += pts;
    this.changed();
    this.checkAllDone();
    return { ok: true, hit: true, idx: idx, pts: pts, first: first, regions: this.puzzle.diffs[idx].regions };
  };

  // 큰 화면 또는 방장 폰에서 오는 조작
  Engine.prototype.control = function (action, msg) {
    if (action === 'settings' && this.phase === 'lobby') {
      for (var k in SETTING_RULES) {
        if (msg.settings && SETTING_RULES[k].indexOf(msg.settings[k]) >= 0) this.settings[k] = msg.settings[k];
      }
      this.prefetchNext();
      this.changed();
    } else if (action === 'start' && (this.phase === 'lobby' || this.phase === 'final')) {
      return this.start();
    } else if (action === 'next') {
      this.next();
    } else if (action === 'skip' && (this.phase === 'memorize' || this.phase === 'gap')) {
      this.beginFind();
    } else if (action === 'end-round' && this.phase === 'find') {
      this.endRound();
    } else if (action === 'lobby') {
      this.lobby();
    }
    return { ok: true };
  };

  // 큰 화면을 새로고침해도 방 코드·참가자·점수를 유지하기 위한 저장/복원
  Engine.prototype.snapshot = function () {
    var self = this;
    return {
      code: this.code, settings: this.settings, order: this.order,
      players: this.order.map(function (pid) { var p = self.players[pid]; return { pid: p.pid, token: p.token, name: p.name, score: p.score }; })
    };
  };
  Engine.prototype.restore = function (snap) {
    var self = this;
    if (!snap) return;
    this.settings = Object.assign({}, DEFAULTS, snap.settings || {});
    (snap.players || []).forEach(function (q) {
      self.players[q.pid] = { pid: q.pid, token: q.token, name: q.name, score: q.score || 0, roundPts: 0, found: [], lockUntil: 0, doneAt: 0, online: false };
      self.order.push(q.pid);
    });
  };

  root.Engine = Engine;
})(this);
