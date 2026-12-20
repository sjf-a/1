/* ===== Pro-X 探索：近邻恒星（25 pc 内，HYG v4.1） 3D 星图 ===== */
(function () {
  'use strict';
  var ST = window.NEARSTARS || { stars: [] };
  var S = { yaw: -0.7, pitch: 0.45, zoom: 1, open: false, hover: -1, sel: -1, raf: 0, auto: true };
  window.__stars = S;
  var cv, ctx, W = 0, H = 0, dpr = 1;
  var P = [];   // projected cache for hover: [sx, sy, size, idx]

  function ciColor(ci) {
    if (ci === null || ci === undefined) return [210, 225, 255];
    var T = [[-0.3, 160, 190, 255], [0.0, 200, 220, 255], [0.3, 240, 245, 255], [0.65, 255, 245, 215],
             [0.95, 255, 225, 170], [1.35, 255, 190, 120], [1.75, 255, 150, 85], [2.3, 255, 115, 65]];
    if (ci <= T[0][0]) return [T[0][1], T[0][2], T[0][3]];
    for (var i = 1; i < T.length; i++) {
      if (ci <= T[i][0]) {
        var a = (ci - T[i - 1][0]) / (T[i][0] - T[i - 1][0]);
        return [Math.round(T[i - 1][1] + (T[i][1] - T[i - 1][1]) * a), Math.round(T[i - 1][2] + (T[i][2] - T[i - 1][2]) * a), Math.round(T[i - 1][3] + (T[i][3] - T[i - 1][3]) * a)];
      }
    }
    var L = T[T.length - 1]; return [L[1], L[2], L[3]];
  }

  function size() {
    if (!cv) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    var r = cv.getBoundingClientRect(); W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw() {
    if (!ctx) return;
    ctx.fillStyle = '#04070f'; ctx.fillRect(0, 0, W, H);
    var stars = ST.stars, n = stars.length;
    var cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch);
    var R0 = ST.d || 25;
    var sc = Math.min(W, H) * 0.44 / R0 * S.zoom;
    P.length = 0;
    // sun
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath(); ctx.arc(W / 2, H / 2, 3, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(255,210,122,.8)'; ctx.font = '11px "Microsoft YaHei",sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('太阳', W / 2 + 6, H / 2 + 4);

    for (var i = 0; i < n; i++) {
      var s = stars[i];
      var x = s[1], y = s[2], z = s[3];
      var x1 = x * cy - y * sy, y1 = x * sy + y * cy;
      var y2 = y1 * cp - z * sp, z2 = y1 * sp + z * cp;
      var sx = W / 2 + x1 * sc, sy2 = H / 2 - y2 * sc;
      var mag = s[4];
      if (sx < -20 || sx > W + 20 || sy2 < -20 || sy2 > H + 20) continue;
      var sz = Math.max(0.7, Math.min(6.5, 1.2 + (6.0 - mag) * 0.42)) * Math.min(1.6, Math.sqrt(S.zoom));
      var c = ciColor(s[5]);
      var al = Math.max(0.18, Math.min(1, 0.28 + (6.5 - mag) * 0.11));
      // glow
      ctx.globalAlpha = al * 0.22; ctx.fillStyle = 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
      ctx.beginPath(); ctx.arc(sx, sy2, sz * 2.6, 0, 6.2832); ctx.fill();
      ctx.globalAlpha = al; ctx.beginPath(); ctx.arc(sx, sy2, sz, 0, 6.2832); ctx.fill();
      P.push([sx, sy2, Math.max(4, sz * 2.4), i]);
    }
    ctx.globalAlpha = 1;

    // labels: named stars (mag<=6.3), simple overlap avoidance
    var boxes = [];
    for (var j = 0; j < n; j++) {
      var t = stars[j];
      if (!t[0]) continue;
      if (t[4] > 6.3) continue;
      var x = t[1], y = t[2], z = t[3];
      var x1b = x * cy - y * sy, y1b = x * sy + y * cy;
      var y2b = y1b * cp - z * sp;
      var sxb = W / 2 + x1b * sc, syb = H / 2 - y2b * sc;
      if (sxb < 0 || sxb > W || syb < 0 || syb > H) continue;
      ctx.font = '600 11px "Microsoft YaHei",sans-serif';
      var w = ctx.measureText(t[0]).width;
      var bx = sxb + 6, by = syb - 6;
      var clash = false;
      for (var k = 0; k < boxes.length; k++) {
        if (bx < boxes[k][2] && bx + w > boxes[k][0] && by - 12 < boxes[k][3] && by > boxes[k][1]) { clash = true; break; }
      }
      if (clash) continue;
      boxes.push([bx, by - 12, bx + w, by]);
      ctx.fillStyle = 'rgba(190,210,240,.82)';
      ctx.textAlign = 'left'; ctx.fillText(t[0], bx, by);
    }

    // hover / selected ring
    var hi = S.hover >= 0 ? S.hover : S.sel;
    if (hi >= 0 && hi < n) {
      var hs = stars[hi];
      var hx = hs[1], hy = hs[2], hz = hs[3];
      var hx1 = hx * cy - hy * sy, hy1 = hx * sy + hy * cy;
      var hy2 = hy1 * cp - hz * sp;
      var hxs = W / 2 + hx1 * sc, hys = H / 2 - hy2 * sc;
      ctx.strokeStyle = 'rgba(255,220,140,.9)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(hxs, hys, 10, 0, 6.2832); ctx.stroke();
    }

    ctx.fillStyle = 'rgba(120,150,190,.75)';
    ctx.font = '11px "Microsoft YaHei",sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('25 pc ≈ 81.5 光年 内的 ' + n + ' 颗恒星（HYG v4.1 · Gaia/Hipparcos）· 拖拽旋转 · 滚轮缩放 · 悬停看名字', 14, H - 14);
  }

  function loop() {
    S.raf = requestAnimationFrame(loop);
    if (!S.open) return;
    if (S.auto && !S.dragging) S.yaw += 0.0007;
    draw();
  }

  function open() {
    var p = document.getElementById('starpage'); if (!p) return;
    p.hidden = false; S.open = true; size(); draw();
    if (!S.raf) S.raf = requestAnimationFrame(loop);
  }
  function close() {
    var p = document.getElementById('starpage'); if (!p) return;
    p.hidden = true; S.open = false;
    var hb = document.getElementById('starhover'); if (hb) hb.style.display = 'none';
  }

  var ALIAS = {
    '天狼星': 'Sirius', '比邻星': 'Proxima Centauri', '南门二': 'Rigil Kentaurus', '半人马座α': 'Rigil Kentaurus',
    '巴纳德星': "Barnard's Star", '沃尔夫359': 'Wolf 359', '拉兰德21185': 'Lalande 21185', '罗斯154': 'Ross 154',
    '罗斯248': 'Ross 248', '天苑四': 'Ran', '罗斯128': 'Ross 128', '南河三': 'Procyon', '天仓五': 'Tau Ceti',
    '织女星': 'Vega', '织女一': 'Vega', '牛郎星': 'Altair', '河鼓二': 'Altair', '大角星': 'Arcturus',
    '五车二': 'Capella', '北落师门': 'Fomalhaut', '毕宿五': 'Aldebaran', '北河二': 'Castor', '北河三': 'Pollux',
    '轩辕十四': 'Regulus', '五帝座一': 'Denebola', '贯索四': 'Alphecca', '候': 'Rasalhague', '策': 'Alfirk',
    '天棓四': 'Eltanin', '天棓三': 'Rastaban', '帝座': 'Alfirk', '瓠瓜一': 'Alruba', '东上相': 'Porrima',
    '角宿一': 'Spica', '摇光': 'Alkaid', '天璇': 'Merak', '天枢': 'Dubhe', '天玑': 'Phecda', '天权': 'Megrez',
    '玉衡': 'Alioth', '开阳': 'Mizar', '阁道三': 'Seginus', '勾陈一': 'Polaris'
  };

  function infoHTML(st) {
    var dd = Math.sqrt(st[1] * st[1] + st[2] * st[2] + st[3] * st[3]);
    return '<b>' + st[0] + '</b><br>距离 ' + dd.toFixed(2) + ' pc（' + (dd * 3.2616).toFixed(1) + ' 光年）<br>视星等 V ' + st[4] + (st[7] ? ' · ' + st[7] : '') + (st[6] ? ' · ' + st[6] : '');
  }

  function findStar(q) {
    q = (q || '').trim(); if (!q) return -1;
    if (ALIAS[q]) q = ALIAS[q];
    var qq = q.toLowerCase(), stars = ST.stars, i, nm;
    for (i = 0; i < stars.length; i++) { nm = (stars[i][0] || '').toLowerCase(); if (nm && nm === qq) return i; }
    for (i = 0; i < stars.length; i++) { nm = (stars[i][0] || '').toLowerCase(); if (nm && nm.indexOf(qq) === 0) return i; }
    for (i = 0; i < stars.length; i++) { nm = (stars[i][0] || '').toLowerCase(); if (nm && nm.indexOf(qq) >= 0) return i; }
    // 也试试 星座缩写 + 名字（如 "Sirius CMa"）或光谱型
    for (i = 0; i < stars.length; i++) { if ((stars[i][7] || '').toLowerCase().indexOf(qq) === 0) return i; }
    return -1;
  }

  function pickStar(idx) {
    var si = document.getElementById('starinfo');
    if (idx < 0) {
      if (si) { si.style.display = 'block'; si.innerHTML = '没找到「' + (document.getElementById('star-search').value || '') + '」——支持英文专名（Sirius）或常见中文名（天狼星 / 比邻星…）'; }
      return;
    }
    var st = ST.stars[idx], x = st[1], y = st[2], z = st[3], r = Math.hypot(x, y);
    S.yaw = Math.atan2(x, y);
    S.pitch = Math.atan2(r, z);
    S.auto = false; S.sel = idx; S.hover = -1;
    draw();
    if (si) { si.style.display = 'block'; si.innerHTML = infoHTML(st) + '<br><span style="color:#8fa5c8">已定位到画面中心</span>'; }
  }

  function init() {
    cv = document.getElementById('starcv'); if (!cv) return;
    ctx = cv.getContext('2d');
    var b = document.getElementById('btn-stars'); if (b) b.addEventListener('click', open);
    var sf = document.getElementById('star-search');
    var dl = document.getElementById('star-list');
    if (dl) {
      var oo = '';
      for (var z = 0; z < ST.stars.length; z++) if (ST.stars[z][0]) oo += '<option value="' + ST.stars[z][0].replace(/"/g, '') + '">';
      dl.innerHTML = oo;
    }
    if (sf) {
      sf.addEventListener('change', function () { pickStar(findStar(this.value)); });
      sf.addEventListener('keydown', function (e) { if (e.key === 'Enter') { pickStar(findStar(this.value)); e.preventDefault(); } });
    }
    document.getElementById('star-close').addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.open) close(); });
    window.addEventListener('resize', function () { if (S.open) { size(); draw(); } });

    var drag = null;
    cv.addEventListener('pointerdown', function (e) { drag = [e.clientX, e.clientY, S.yaw, S.pitch]; S.dragging = true; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', function (e) {
      if (drag) {
        S.yaw = drag[2] + (e.clientX - drag[0]) * 0.008;
        S.pitch = Math.max(-1.5, Math.min(1.5, drag[3] + (e.clientY - drag[1]) * 0.008));
        S.auto = false;
        return;
      }
      // hover
      var r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      var best = -1, bd = 14;
      for (var i = 0; i < P.length; i++) {
        var d = Math.hypot(P[i][0] - mx, P[i][1] - my);
        if (d < Math.min(bd, P[i][2] + 6)) { bd = d; best = P[i][3]; }
      }
      S.hover = best;
      var hb = document.getElementById('starhover');
      if (hb) {
        if (best >= 0) {
          var st = ST.stars[best];
          hb.style.display = 'block';
          hb.style.left = (e.clientX - r.left + 16) + 'px';
          hb.style.top = (e.clientY - r.top + 10) + 'px';
          hb.innerHTML = '<b>' + (st[0] || ('HIP ' + (st[6] || '?'))) + '</b><br>' + (st[1] * st[1] + st[2] * st[2] + st[3] * st[3]) ** 0.5 < 0 ? '' : '';
          var dd = Math.sqrt(st[1] * st[1] + st[2] * st[2] + st[3] * st[3]);
          hb.innerHTML = '<b>' + (st[0] || '未命名') + '</b><br>距离 ' + dd.toFixed(2) + ' pc（' + (dd * 3.2616).toFixed(1) + ' 光年）<br>视星等 V ' + st[4] + (st[7] ? ' · ' + st[7] : '') + (st[6] ? ' · ' + st[6] : '');
        } else hb.style.display = 'none';
      }
    });
    cv.addEventListener('pointerup', function () { drag = null; S.dragging = false; });
    cv.addEventListener('pointerleave', function () { S.hover = -1; var hb = document.getElementById('starhover'); if (hb) hb.style.display = 'none'; });
    cv.addEventListener('wheel', function (e) {
      e.preventDefault();
      S.zoom = Math.max(0.45, Math.min(6, S.zoom * Math.exp(-e.deltaY * 0.0012)));
    }, { passive: false });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
