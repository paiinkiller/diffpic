/* 공통 도우미 */
var Net = (function () {
  var offset = 0;
  // PeerJS 방 ID 앞에 붙는 접두사 (다른 앱과 겹치지 않게)
  var PREFIX = 'eodiga-dallajyeotji-v1-';
  function peerId(code) { return PREFIX + code; }
  // ?peer=호스트:포트 를 붙이면 공개 PeerJS 서버 대신 직접 띄운 PeerServer를 씁니다 (테스트/자체 운영용)
  var customPeer = new URLSearchParams(location.search).get('peer');
  function peerOptions() {
    var o = { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] } };
    if (customPeer && /^[\w.-]+:\d+$/.test(customPeer)) {
      var hp = customPeer.split(':');
      o.host = hp[0]; o.port = Number(hp[1]); o.path = '/'; o.secure = location.protocol === 'https:';
    }
    return o;
  }
  function extraQuery() { return customPeer ? '&peer=' + encodeURIComponent(customPeer) : ''; }
  function setNow(serverNowMs) { offset = serverNowMs - Date.now(); }
  function serverNow() { return Date.now() + offset; }
  function store(kind, key, value) {
    try {
      var s = kind === 'session' ? window.sessionStorage : window.localStorage;
      if (value === undefined) { var v = s.getItem(key); return v ? JSON.parse(v) : null; }
      if (value === null) s.removeItem(key); else s.setItem(key, JSON.stringify(value));
    } catch (e) { return null; }
    return null;
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function secLeft(endsAt) { return Math.max(0, Math.ceil((endsAt - serverNow()) / 1000)); }
  function baseUrl() { return location.href.replace(/[?#].*$/, '').replace(/(index|play)\.html$/, ''); }
  return { extraQuery: extraQuery, peerId: peerId, peerOptions: peerOptions, setNow: setNow, serverNow: serverNow, store: store, el: el, secLeft: secLeft, baseUrl: baseUrl };
})();

/* 로비 설정 폼 (큰 화면과 방장 폰에서 함께 씀) */
function buildSettings(container, onChange) {
  var defs = [
    ['rounds', '라운드', [[3, '3판'], [5, '5판'], [7, '7판'], [10, '10판']]],
    ['diffs', '달라진 곳', [[3, '3개'], [5, '5개'], [7, '7개']]],
    ['source', '그림 종류', [['drawn', '일러스트'], ['painting', '명화'], ['mix', '섞어서']]],
    ['level', '난이도', [['easy', '쉬움'], ['normal', '보통'], ['hard', '어려움']]],
    ['mode', '방식', [['memory', '암기 (TV로 외우기)'], ['compare', '비교 (TV에 원본 계속)']]],
    ['memSec', '외우는 시간', [[5, '5초'], [10, '10초'], [15, '15초'], [20, '20초']]],
    ['findSec', '찾는 시간', [[45, '45초'], [60, '60초'], [90, '90초'], [120, '120초']]]
  ];
  var selects = {};
  container.innerHTML = '';
  defs.forEach(function (d) {
    var lab = Net.el('label', null, d[1]);
    var sel = document.createElement('select');
    d[2].forEach(function (o) { var op = Net.el('option', null, o[1]); op.value = String(o[0]); sel.appendChild(op); });
    sel.addEventListener('change', function () {
      var out = {};
      Object.keys(selects).forEach(function (k) { var v = selects[k].value; out[k] = /^\d+$/.test(v) ? Number(v) : v; });
      onChange(out);
    });
    lab.appendChild(sel);
    container.appendChild(lab);
    selects[d[0]] = sel;
  });
  return function update(settings) {
    Object.keys(selects).forEach(function (k) {
      if (document.activeElement !== selects[k]) selects[k].value = String(settings[k]);
    });
    selects.memSec.disabled = settings.mode !== 'memory';
  };
}
