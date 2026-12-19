/* 큰 화면(TV/노트북) */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var KEY = 'sc-host-p2p';
  var engine = null;      // 게임 엔진 (이 브라우저가 서버 역할)
  var peer = null;        // PeerJS 연결
  var peerReady = false;
  var conns = {};         // pid -> 데이터 연결
  var state = null;
  var sceneKey = '';
  var qrFor = '';

  // ---- 효과음 (화면을 한 번이라도 누르면 켜져요)
  var audio = null;
  document.addEventListener('pointerdown', function () {
    if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; } }
  });
  function beep(freq, ms, vol) {
    if (!audio) return;
    try {
      var o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = freq; o.type = 'square';
      g.gain.value = vol || 0.05;
      o.connect(g); g.connect(audio.destination);
      o.start(); o.stop(audio.currentTime + ms / 1000);
    } catch (e) { /* */ }
  }

  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.add('hidden'); }, 2500);
  }

  function control(action, extra) {
    var r = engine.control(action, extra || {});
    if (r && r.error === 'no-players') toast('참가자가 한 명 이상 있어야 해요');
  }

  var updateSettings = buildSettings($('settings'), function (s) { control('settings', { settings: s }); });
  $('btn-start').onclick = function () { control('start'); };
  $('btn-next').onclick = function () { control('next'); };
  $('btn-again').onclick = function () { control('start'); };
  $('btn-lobby').onclick = function () { control('lobby'); };

  function show(id) {
    ['v-lobby', 'v-play', 'v-reveal', 'v-final'].forEach(function (v) { $(v).classList.toggle('hidden', v !== id); });
  }

  function drawQR(text) {
    if (qrFor === text) return;
    qrFor = text;
    var q = qrcode(0, 'M');
    q.addData(text); q.make();
    $('qr').innerHTML = q.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
  }

  function sortedPlayers(by) {
    return state.players.slice().sort(function (a, b) { return b[by] - a[by] || b.score - a.score; });
  }

  function dots(n, total) {
    var d = Net.el('span', 'dots');
    for (var i = 0; i < total; i++) d.appendChild(Net.el('i', i < n ? 'on' : ''));
    return d;
  }

  function renderBoard(container, title, withDots, plusKey) {
    container.innerHTML = '';
    container.appendChild(Net.el('h3', null, title));
    var list = sortedPlayers('score');
    if (!list.length) container.appendChild(Net.el('div', 'muted', '아직 아무도 없어요'));
    list.forEach(function (p, i) {
      var row = Net.el('div', 'row' + (withDots && p.found >= state.diffCount ? ' done' : ''));
      row.appendChild(Net.el('div', 'rank', String(i + 1)));
      var name = Net.el('div', 'name', (p.leader ? '👑 ' : '') + p.name + (p.online ? '' : ' (끊김)'));
      if (withDots) name.appendChild(dots(p.found, state.diffCount));
      row.appendChild(name);
      var pts = Net.el('div', 'pts', String(p.score));
      if (plusKey && p[plusKey]) pts.appendChild(Net.el('span', 'plus', '+' + p[plusKey]));
      row.appendChild(pts);
      container.appendChild(row);
    });
  }

  function renderLobby() {
    show('v-lobby');
    $('qr').style.opacity = peerReady ? '1' : '.15';
    drawQR(state.joinUrl);
    $('join-url').textContent = peerReady ? state.joinUrl.replace(/^https?:\/\//, '') : '연결 서버에 접속하는 중…';
    $('room-code').textContent = state.code;
    $('pcount').textContent = state.players.length;
    var cloud = $('lobby-players');
    cloud.innerHTML = '';
    if (!state.players.length) cloud.appendChild(Net.el('div', 'empty', '참가자를 기다리는 중…'));
    state.players.forEach(function (p) {
      cloud.appendChild(Net.el('span', 'chip' + (p.online ? '' : ' off'), (p.leader ? '👑 ' : '') + p.name));
    });
    updateSettings(state.settings);
    $('btn-start').disabled = !state.players.length;
  }

  function renderPlay() {
    show('v-play');
    var s = state.settings;
    $('round-tag').innerHTML = '';
    $('round-tag').appendChild(document.createTextNode('ROUND ' + state.round + ' '));
    $('round-tag').appendChild(Net.el('span', null, '/ ' + s.rounds + ' · ' + (state.themeName || '')));
    var ph = state.phase, memorize = ph === 'memorize', waiting = ph === 'countdown' || ph === 'gap';
    var key = ph + state.round + (state.scene ? 'S' : '');
    var titles = { countdown: '준비하세요!', memorize: '👀 잘 기억하세요!', gap: '곧 문제가 나와요…', find: s.mode === 'memory' ? '🔍 무엇이 달라졌을까?' : '🔍 원본과 비교해서 찾으세요' };
    $('phase-title').textContent = titles[ph] || '';
    // 가운데 큰 안내: 카운트다운 숫자 / 쉬는 시간 / 찾는 중
    var big = $('memory-big');
    if (ph === 'countdown') { big.className = 'big count'; $('memory-sub').textContent = 'ROUND ' + state.round + (state.themeName ? ' · ' + state.themeName : ''); }
    else if (ph === 'gap') { big.className = 'big'; big.textContent = '폰을 준비하세요!'; $('memory-sub').textContent = '곧 폰에 달라진 그림이 나와요 · 달라진 곳 ' + state.diffCount + '개'; }
    else { big.className = 'big'; big.textContent = '지금 폰에서 찾으세요!'; $('memory-sub').textContent = '달라진 곳 ' + state.diffCount + '개 · 틀리게 누르면 3초 동안 못 눌러요'; }

    var showScene = !!state.scene;
    $('scene-box').classList.toggle('hidden', !showScene);
    $('memory-wait').classList.toggle('hidden', showScene);
    $('board').classList.toggle('hidden', memorize || waiting);
    if (showScene && key !== sceneKey) {
      $('scene-frame').innerHTML = Scene.render(state.theme, state.scene);
      if (memorize) beep(880, 120);
    }
    if (!showScene && key !== sceneKey) beep(660, 160);
    sceneKey = key;
    if (!memorize && !waiting) renderBoard($('board'), '실시간 순위', true, 'roundPts');
    fitFrame();
  }

  function renderReveal() {
    show('v-reveal');
    $('r-round').textContent = 'ROUND ' + state.round + ' / ' + state.settings.rounds;
    var key = 'reveal' + state.round;
    if (key !== sceneKey) {
      var marks = [];
      state.reveal.forEach(function (d, i) {
        d.regions.forEach(function (r) { marks.push({ x: r.x, y: r.y, r: r.r, label: i + 1, color: d.finders.length ? '#2ecc71' : '#e53935' }); });
      });
      $('r-a').innerHTML = Scene.render(state.theme, state.sceneA, { marks: marks });
      $('r-b').innerHTML = Scene.render(state.theme, state.sceneB, { marks: marks });
      sceneKey = key;
      beep(523, 120); setTimeout(function () { beep(784, 200); }, 130);
    }
    var list = $('diff-list');
    list.innerHTML = '';
    state.reveal.forEach(function (d, i) {
      var row = Net.el('div', 'd');
      row.appendChild(Net.el('span', 'num', String(i + 1)));
      row.appendChild(Net.el('b', null, d.kind));
      row.appendChild(Net.el('span', 'who', d.finders.length ? d.finders.join(', ') : '아무도 못 찾음'));
      list.appendChild(row);
    });
    renderBoard($('r-board'), '이번 라운드 점수', false, 'roundPts');
    $('btn-next').textContent = state.round >= state.settings.rounds ? '최종 결과 ▶' : '다음 라운드 ▶';
  }

  function renderFinal() {
    show('v-final');
    sceneKey = 'final';
    var list = sortedPlayers('score');
    var pod = $('podium'); pod.innerHTML = '';
    [1, 0, 2].forEach(function (i) {
      var p = list[i];
      if (!p) return;
      var col = Net.el('div', 'p p' + (i + 1));
      col.appendChild(Net.el('div', 'pname', p.name));
      col.appendChild(Net.el('div', 'pscore', p.score + '점'));
      col.appendChild(Net.el('div', 'bar', String(i + 1)));
      pod.appendChild(col);
    });
    var rest = $('rest'); rest.innerHTML = '';
    list.slice(3).forEach(function (p, i) { rest.appendChild(Net.el('span', 'chip', (i + 4) + '위 ' + p.name + ' · ' + p.score)); });
  }

  function render() {
    if (!state) return;
    if (state.phase === 'lobby') renderLobby();
    else if (state.phase === 'countdown' || state.phase === 'memorize' || state.phase === 'gap' || state.phase === 'find') renderPlay();
    else if (state.phase === 'reveal') renderReveal();
    else if (state.phase === 'final') renderFinal();
    tick();
  }

  var lastSec = -1;
  function tick() {
    if (!state || !state.endsAt) { $('timer').textContent = ''; return; }
    var left = Net.secLeft(state.endsAt);
    $('timer').textContent = state.phase === 'countdown' ? '' : left;
    if (state.phase === 'countdown') $('memory-big').textContent = left > 0 ? String(left) : '시작!';
    $('timer').classList.toggle('warn', left <= 5);
    if (left !== lastSec && left <= 3 && left > 0) beep(440, 80, 0.04);
    lastSec = left;
  }
  setInterval(tick, 200);

  // 장면이 화면 비율에 맞게 꽉 차도록
  function fitFrame() {
    var box = $('scene-box'), f = $('scene-frame');
    if (box.classList.contains('hidden')) return;
    var w = box.clientWidth, h = box.clientHeight;
    f.classList.toggle('tall', w / h > 8 / 5);
  }
  window.addEventListener('resize', fitFrame);

  // ---- 상태 반영 + 폰들에 전송 (짧은 시간에 여러 번 바뀌면 한 번만)
  var flushPending = false;
  function changed() {
    if (flushPending) return;
    flushPending = true;
    setTimeout(flush, 0);
  }
  function flush() {
    flushPending = false;
    state = engine.hostState();
    state.joinUrl = Net.baseUrl() + 'play.html?room=' + engine.code + Net.extraQuery();
    render();
    Object.keys(conns).forEach(function (pid) {
      var c = conns[pid];
      if (c && c.open) { try { c.send({ type: 'state', state: engine.playerState(pid) }); } catch (e) { /* */ } }
    });
    Net.store('session', KEY, engine.snapshot());
  }

  function handleConn(conn) {
    var pid = null;
    conn.on('data', function (msg) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'join') {
        var r = engine.join(msg);
        if (r.error) { conn.send({ type: 'error', error: r.error }); return; }
        if (conns[r.pid] && conns[r.pid] !== conn) { try { conns[r.pid].close(); } catch (e) { /* */ } }
        pid = r.pid;
        conns[pid] = conn;
        conn.send({ type: 'joined', pid: r.pid, token: r.token, name: r.name });
        engine.setOnline(pid, true);
        changed();
        return;
      }
      if (!pid || conns[pid] !== conn) return;
      if (msg.type === 'tap') {
        conn.send({ type: 'reply', req: msg.req, result: engine.tap(pid, Number(msg.x), Number(msg.y)) });
      } else if (msg.type === 'control') {
        var res = engine.leaderPid() === pid ? engine.control(String(msg.action), msg) : { error: 'not-leader' };
        conn.send({ type: 'reply', req: msg.req, result: res || { ok: true } });
      } else if (msg.type === 'leave') {
        delete conns[pid];
        engine.remove(pid);
        try { conn.close(); } catch (e) { /* */ }
      }
    });
    function gone() {
      if (pid && conns[pid] === conn) { delete conns[pid]; engine.setOnline(pid, false); }
    }
    conn.on('close', gone);
    conn.on('error', gone);
  }

  function newCode() {
    var letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ', c = '';
    for (var i = 0; i < 4; i++) c += letters[Math.floor(Math.random() * letters.length)];
    return c;
  }

  var idRetries = 0;
  function openPeer() {
    peerReady = false;
    peer = new Peer(Net.peerId(engine.code), Net.peerOptions());
    peer.on('open', function () { peerReady = true; idRetries = 0; changed(); });
    peer.on('connection', handleConn);
    peer.on('disconnected', function () {
      peerReady = false; changed();
      setTimeout(function () { if (peer && !peer.destroyed) { try { peer.reconnect(); } catch (e) { /* */ } } }, 1500);
    });
    peer.on('error', function (err) {
      var type = err && err.type;
      if (type === 'unavailable-id') {
        // 방금 새로고침해서 이전 연결이 아직 남아 있을 수 있어요. 몇 번 기다렸다가 안 되면 새 코드로.
        peer.destroy();
        idRetries++;
        if (idRetries > 4) { engine.code = newCode(); idRetries = 0; }
        setTimeout(openPeer, 2500);
      } else if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') {
        peerReady = false; changed();
        toast('연결 서버에 다시 접속하는 중…');
        setTimeout(function () {
          if (peer && !peer.destroyed && peer.disconnected) { try { peer.reconnect(); } catch (e) { /* */ } }
          else if (!peer || peer.destroyed) openPeer();
        }, 3000);
      } else if (type === 'browser-incompatible') {
        toast('이 브라우저는 실시간 연결(WebRTC)을 지원하지 않아요');
      }
    });
  }

  function boot() {
    if (typeof Peer === 'undefined') { toast('연결 라이브러리를 불러오지 못했어요'); return; }
    var snap = Net.store('session', KEY);
    engine = new Engine((snap && snap.code) || newCode(), changed);
    engine.restore(snap);
    if (/[?&]debug=1/.test(location.search)) window.__engine = engine; // 테스트용
    changed();
    openPeer();
    if (window.Painting) Painting.load().then(function (ids) { if (!ids.length) console.log('명화 이미지를 찾지 못했어요'); });
  }
  boot();
})();
