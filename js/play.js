/* 폰 컨트롤러 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);
  var roomCode = (params.get('room') || '').toUpperCase();
  var me = null;     // { pid, token, name }
  var state = null;
  var peer = null, conn = null;
  var reqId = 0, waiting = {};
  var wantConnected = false;
  var sceneKey = '';

  function show(id) {
    ['p-join', 'p-lobby', 'p-mem', 'p-find', 'p-reveal', 'p-final'].forEach(function (v) { $(v).classList.toggle('hidden', v !== id); });
  }
  function vibrate(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* */ } }

  // ---- 참가
  $('in-code').value = roomCode;
  var savedName = Net.store('local', 'sc-name');
  if (savedName) $('in-name').value = savedName;

  function join() {
    var code = $('in-code').value.trim().toUpperCase();
    var name = $('in-name').value.trim();
    if (!/^[A-Z]{4}$/.test(code)) { $('join-msg').textContent = 'TV에 보이는 4글자 방 코드를 적어 주세요'; return; }
    if (!name) { $('join-msg').textContent = '이름을 적어 주세요'; return; }
    $('btn-join').disabled = true;
    $('join-msg').textContent = '연결하는 중…';
    roomCode = code;
    Net.store('local', 'sc-name', name);
    openConn({ type: 'join', name: name }, true);
  }
  $('btn-join').onclick = join;
  $('in-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') join(); });

  function request(msg) {
    return new Promise(function (resolve) {
      if (!conn || !conn.open) return resolve({ ok: false, reason: 'offline' });
      msg.req = ++reqId;
      waiting[msg.req] = resolve;
      setTimeout(function () { if (waiting[msg.req]) { delete waiting[msg.req]; resolve({ ok: false, reason: 'timeout' }); } }, 5000);
      try { conn.send(msg); } catch (e) { delete waiting[msg.req]; resolve({ ok: false, reason: 'offline' }); }
    });
  }
  function control(action, extra) {
    var msg = { type: 'control', action: action };
    if (extra) for (var k in extra) msg[k] = extra[k];
    return request(msg);
  }
  var updateSettings = buildSettings($('settings'), function (s) { control('settings', { settings: s }); });
  $('btn-start').onclick = function () { control('start'); };
  $('btn-next').onclick = function () { control('next'); };
  $('btn-again').onclick = function () { control('start'); };
  $('btn-lobby').onclick = function () { control('lobby'); };
  $('btn-leave').onclick = function () {
    try { if (conn && conn.open) conn.send({ type: 'leave' }); } catch (e) { /* */ }
    Net.store('local', 'sc-me-' + roomCode, null);
    wantConnected = false;
    setTimeout(function () { if (conn) conn.close(); }, 300);
    me = null; state = null; show('p-join');
  };

  // ---- 찾기: 터치 처리
  function svgPoint(evt) {
    var svg = $('f-scene').querySelector('svg');
    if (!svg) return null;
    var pt = svg.createSVGPoint();
    pt.x = evt.clientX; pt.y = evt.clientY;
    var m = svg.getScreenCTM();
    if (!m) return null;
    return pt.matrixTransform(m.inverse());
  }

  function fx(evt, text, color) {
    var zone = $('tapzone').getBoundingClientRect();
    var f = Net.el('div', 'fx', text);
    f.style.left = (evt.clientX - zone.left) + 'px';
    f.style.top = (evt.clientY - zone.top) + 'px';
    f.style.color = color;
    $('tapzone').appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 950);
  }

  var localFound = {}; // 서버 응답이 오기 전에 바로 그려 주기 위한 캐시
  $('tapzone').addEventListener('pointerdown', function (evt) {
    if (!state || state.phase !== 'find' || !me) return;
    if (state.you && state.you.lockUntil > Net.serverNow()) return;
    if (state.you && state.you.found.length >= state.diffCount) return;
    var p = svgPoint(evt);
    if (!p) return;
    request({ type: 'tap', x: Math.round(p.x), y: Math.round(p.y) }).then(function (r) {
      if (!r.ok) return;
      if (r.hit && !r.already) {
        vibrate(40);
        fx(evt, '+' + r.pts + (r.first ? ' 선착!' : ''), '#3ccf7a');
        localFound[r.idx] = r.regions;
        drawFind(true);
      } else if (r.hit && r.already) {
        fx(evt, '이미 찾았어요', '#ffc94d');
      } else {
        vibrate([80, 60, 80]);
        fx(evt, '✕', '#ff6b6e');
        if (state.you) state.you.lockUntil = r.lockUntil;
        tick();
      }
    });
  });

  function drawFind(force) {
    var key = 'find' + state.round;
    var marks = [];
    (state.foundRegions || []).forEach(function (f) { localFound[f.i] = f.regions; });
    Object.keys(localFound).forEach(function (i) {
      localFound[i].forEach(function (r) { marks.push({ x: r.x, y: r.y, r: r.r, color: '#2ecc71' }); });
    });
    var mk = key + ':' + marks.length;
    if (force || mk !== sceneKey) {
      $('f-scene').innerHTML = Scene.render(state.theme, state.scene, { marks: marks });
      sceneKey = mk;
    }
    var found = Object.keys(localFound).length;
    $('f-found').textContent = '찾음 ' + found + ' / ' + state.diffCount;
    $('f-score').textContent = state.you.score + '점';
    $('f-hint').textContent = found >= state.diffCount ? '다 찾았어요! 다른 사람을 기다리는 중…' : '달라진 곳을 누르세요 · 틀리면 3초 쉬기';
  }

  function rankOf(key) {
    var list = state.players.slice().sort(function (a, b) { return b[key] - a[key]; });
    for (var i = 0; i < list.length; i++) if (list[i].pid === me.pid) return i + 1;
    return list.length;
  }

  // ---- 화면 그리기
  function render() {
    var s = state, you = s.you;
    if (s.phase !== 'find') localFound = {};
    if (s.phase === 'lobby') {
      show('p-lobby');
      $('my-name').textContent = you.name;
      var box = $('lobby-players'); box.innerHTML = '';
      s.players.forEach(function (p) { box.appendChild(Net.el('span', 'chip' + (p.online ? '' : ' off'), (p.leader ? '👑 ' : '') + p.name)); });
      $('leader-box').classList.toggle('hidden', !you.leader);
      $('lobby-msg').textContent = you.leader ? '모두 들어오면 시작하세요' : 'TV 화면을 보면서 기다려 주세요';
      if (you.leader) updateSettings(s.settings);
      sceneKey = '';
    } else if (s.phase === 'countdown' || s.phase === 'memorize' || s.phase === 'gap') {
      show('p-mem');
      $('mem-round').textContent = 'ROUND ' + s.round + ' / ' + s.settings.rounds;
      var t = { countdown: '곧 시작해요!', memorize: s.settings.mode === 'memory' ? 'TV를 보고<br>잘 기억하세요!' : '준비하세요!', gap: '곧 문제가 나와요!<br>폰을 준비하세요' };
      $('mem-title').innerHTML = t[s.phase];
      $('mem-sub').textContent = '달라진 곳 ' + s.diffCount + '개';
      if (s.phase === 'gap') vibrate(60);
      sceneKey = '';
    } else if (s.phase === 'find') {
      show('p-find');
      drawFind(false);
    } else if (s.phase === 'reveal') {
      show('p-reveal');
      $('rv-round').textContent = 'ROUND ' + s.round + ' 결과';
      $('rv-rank').textContent = rankOf('roundPts') + '위';
      $('rv-pts').textContent = '+' + you.roundPts + '점 · 찾은 곳 ' + you.found.length + '/' + s.diffCount + ' · 총 ' + you.score + '점';
      var key = 'reveal' + s.round;
      if (key !== sceneKey && s.reveal) {
        var marks = [];
        s.reveal.forEach(function (d, i) {
          var mine = you.found.indexOf(i) >= 0;
          d.regions.forEach(function (r) { marks.push({ x: r.x, y: r.y, r: r.r, label: i + 1, color: mine ? '#2ecc71' : '#e53935', dash: !mine }); });
        });
        $('rv-scene').innerHTML = Scene.render(s.theme, s.scene, { marks: marks });
        sceneKey = key;
      }
      $('btn-next').classList.toggle('hidden', !you.leader);
      $('btn-next').textContent = s.round >= s.settings.rounds ? '최종 결과 보기 ▶' : '다음 라운드 ▶';
    } else if (s.phase === 'final') {
      show('p-final');
      var rank = rankOf('score');
      $('fn-rank').textContent = rank + '위';
      $('fn-score').textContent = you.score + '점';
      $('fn-msg').textContent = rank === 1 ? '최고의 눈썰미! 🏆' : '수고했어요! TV에서 순위를 확인하세요';
      $('fn-leader').classList.toggle('hidden', !you.leader);
    }
    tick();
  }

  function tick() {
    if (!state) return;
    var left = state.endsAt ? Net.secLeft(state.endsAt) : 0;
    if (state.phase === 'countdown' || state.phase === 'memorize' || state.phase === 'gap') $('mem-timer').textContent = left;
    if (state.phase === 'find') {
      $('f-timer').textContent = left + '초';
      $('f-timer').classList.toggle('warn', left <= 5);
      var lockLeft = state.you ? state.you.lockUntil - Net.serverNow() : 0;
      $('lock').classList.toggle('hidden', lockLeft <= 0);
      if (lockLeft > 0) $('lock').textContent = '✕ ' + Math.ceil(lockLeft / 1000) + '초 쉬기';
    }
  }
  setInterval(tick, 150);

  // ---- 큰 화면과의 직접 연결 (PeerJS)
  function banner(text) {
    var b = $('net-banner');
    b.textContent = text || '';
    b.classList.toggle('hidden', !text);
  }

  function ensurePeer(cb) {
    if (peer && !peer.destroyed && peer.open) return cb();
    if (!peer || peer.destroyed) {
      peer = new Peer(Net.peerOptions());
      peer.on('error', function (err) {
        var type = err && err.type;
        if (type === 'peer-unavailable') {
          if (!me) {
            $('btn-join').disabled = false;
            $('join-msg').textContent = '그 방을 찾을 수 없어요. TV의 방 코드를 확인해 주세요';
          } else {
            retrySoon();
          }
        } else if (type === 'browser-incompatible') {
          $('join-msg').textContent = '이 브라우저는 실시간 연결을 지원하지 않아요. 크롬이나 사파리로 열어 주세요';
        } else if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') {
          banner('인터넷 연결을 확인하는 중…');
          retrySoon();
        }
      });
      peer.on('disconnected', function () { setTimeout(function () { if (peer && !peer.destroyed) { try { peer.reconnect(); } catch (e) { /* */ } } }, 1000); });
    }
    if (peer.open) cb(); else peer.once('open', cb);
  }

  var retryTimer = null;
  function retrySoon() {
    if (!wantConnected || retryTimer) return;
    banner('TV와 다시 연결하는 중…');
    retryTimer = setTimeout(function () {
      retryTimer = null;
      if (wantConnected && me) openConn({ type: 'join', pid: me.pid, token: me.token }, false);
    }, 2000);
  }

  function openConn(joinMsg, firstJoin) {
    wantConnected = true;
    ensurePeer(function () {
      if (conn) { try { conn.close(); } catch (e) { /* */ } }
      var c = peer.connect(Net.peerId(roomCode), { reliable: true });
      conn = c;
      var timeout = setTimeout(function () {
        if (!c.open) {
          try { c.close(); } catch (e) { /* */ }
          if (firstJoin && !me) { $('btn-join').disabled = false; $('join-msg').textContent = '연결이 안 돼요. TV 화면이 켜져 있는지, 방 코드가 맞는지 확인해 주세요'; }
          else retrySoon();
        }
      }, 10000);
      c.on('open', function () { clearTimeout(timeout); banner(''); c.send(joinMsg); });
      c.on('data', function (msg) { if (conn === c) onData(msg); });
      c.on('close', function () { if (conn === c && wantConnected) retrySoon(); });
      c.on('error', function () { if (conn === c && wantConnected) retrySoon(); });
    });
  }

  function onData(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'joined') {
      me = { pid: msg.pid, token: msg.token, name: msg.name };
      Net.store('local', 'sc-me-' + roomCode, me);
      $('btn-join').disabled = false;
      $('join-msg').textContent = '';
      if (history.replaceState) history.replaceState(null, '', location.pathname + '?room=' + roomCode + Net.extraQuery());
    } else if (msg.type === 'state' && msg.state) {
      Net.setNow(msg.state.now);
      state = msg.state;
      if (state.upcoming && window.Painting) Painting.preload(state.upcoming);
      if (state.you) render();
    } else if (msg.type === 'reply') {
      var cb = waiting[msg.req];
      if (cb) { delete waiting[msg.req]; cb(msg.result || {}); }
    } else if (msg.type === 'error') {
      $('btn-join').disabled = false;
      if (msg.error === 'expired') {
        Net.store('local', 'sc-me-' + roomCode, null);
        me = null; state = null; wantConnected = false;
        show('p-join');
        $('join-msg').textContent = 'TV가 새 게임을 시작했어요. 이름을 적고 다시 참가해 주세요';
      } else if (msg.error === 'full') {
        $('join-msg').textContent = '방이 꽉 찼어요 (최대 20명)';
        wantConnected = false;
      }
    }
  }

  // ---- 시작: 이 방에 이미 참가한 적 있으면 바로 다시 연결
  var saved = roomCode ? Net.store('local', 'sc-me-' + roomCode) : null;
  if (saved && saved.pid) { me = saved; show('p-mem'); $('mem-title').textContent = 'TV와 연결하는 중…'; $('mem-round').textContent = ''; $('mem-sub').textContent = ''; openConn({ type: 'join', pid: me.pid, token: me.token }, false); }
  else { show('p-join'); setTimeout(function () { (roomCode ? $('in-name') : $('in-code')).focus(); }, 100); }
})();
