/* ===== 天文现象演示（完整版）：18 个简约动画 + 文字说明 ===== */
(function () {
  'use strict';
  var TAU = Math.PI * 2, W = 480, H = 250;
  var gold = '#ffd27a', blue = '#79b8ff', sky = '#a9cdf5', orange = '#ff9c6a', red = '#ff7a6a', txtc = '#9fb2c8', white = '#eaf2ff', dim = '#5f7492';

  function bg(c) { var g = c.createRadialGradient(W / 2, H * 0.45, 12, W / 2, H * 0.5, W * 0.72); g.addColorStop(0, '#0b1730'); g.addColorStop(1, '#04070f'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  function starfield(c, seed, n, maxY) { var s = seed || 1; function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; } c.save(); for (var i = 0; i < (n || 40); i++) { var x = rnd() * W, y = rnd() * (maxY || H) * 0.9 + 4, r = 0.4 + rnd() * 1.1; c.globalAlpha = 0.25 + rnd() * 0.55; c.fillStyle = rnd() > 0.85 ? '#ffe7b0' : '#cfe0ff'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } c.restore(); }
  function disc(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); }
  function ring(c, x, y, r, col, lw, dash) { c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.strokeStyle = col; c.lineWidth = lw || 1; if (dash) c.setLineDash(dash); c.stroke(); c.restore(); }
  function glow(c, x, y, r, col) { var g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  function text(c, s, x, y, col, size, align, weight) { c.save(); c.fillStyle = col || txtc; c.font = (weight || '500') + ' ' + (size || 11) + 'px "Microsoft YaHei UI","Segoe UI",system-ui,sans-serif'; c.textAlign = align || 'left'; c.textBaseline = 'middle'; c.fillText(s, x, y); c.restore(); }
  function sunAt(c, x, y, r) { glow(c, x, y, r * 3.2, 'rgba(255,200,110,.35)'); disc(c, x, y, r, '#ffdf8f'); disc(c, x, y, r * 0.72, '#fff3c4'); }

  /* ---------- 1. 日食 ---------- */
  function drawEclipse(c, t) {
    bg(c); starfield(c, 7, 36);
    var cx = W / 2, cy = H / 2 - 6, r = 64;
    glow(c, cx, cy, r * 2.1, 'rgba(255,220,140,.5)');
    disc(c, cx, cy, r, '#ffdf8f'); disc(c, cx, cy, r * 0.7, '#fff4c8');
    var p = (t % 9) / 9, mx = cx - 165 + 330 * p;
    disc(c, mx, cy, r + 1, '#04060c');
    var d = Math.abs(mx - cx), tag = d < 8 ? '日全食' : (d < 2 * r ? '日偏食' : '');
    if (tag === '日全食') { ring(c, cx, cy, r + 8, 'rgba(255,235,190,.65)', 2); glow(c, cx, cy, r * 1.9, 'rgba(255,240,200,.35)'); }
    text(c, '太阳', cx, cy - r - 14, gold, 12, 'center', '700');
    text(c, '月球', Math.max(18, Math.min(W - 24, mx)), cy + r + 16, '#cfe0ff', 11, 'center');
    if (tag) text(c, tag, W - 14, 18, gold, 14, 'right', '700');
    text(c, '月球遮挡太阳：月影落在地球上 → 日食', W / 2, H - 12, dim, 11, 'center');
  }

  /* ---------- 2. 月食 ---------- */
  function drawLunarEclipse(c, t) {
    bg(c); starfield(c, 11, 36);
    var cx = W / 2, cy = H / 2 - 2;
    glow(c, cx, cy, 110, 'rgba(90,50,60,.45)');
    disc(c, cx, cy, 60, 'rgba(40,22,30,.95)');
    ring(c, cx, cy, 60, 'rgba(190,90,70,.55)', 1.5, [3, 4]);
    text(c, '地球本影', cx, cy - 74, '#d9a08c', 11, 'center');
    var p = (t % 9) / 9, mx = 40 + 400 * p, my = cy;
    var inside = Math.hypot(mx - cx, my - cy) < 60;
    var col = inside ? '#9a4a33' : '#dfe6f2';
    glow(c, mx, my, 30, inside ? 'rgba(150,70,50,.35)' : 'rgba(200,220,255,.22)');
    disc(c, mx, my, 22, col);
    disc(c, mx - 5, my - 5, 7, inside ? 'rgba(210,120,90,.5)' : 'rgba(255,255,255,.35)');
    text(c, '月球', mx, my + 36, '#cfe0ff', 11, 'center');
    if (inside) text(c, '月全食 · 血月', W - 14, 18, gold, 13, 'right', '700');
    text(c, '月球进入地球的影子 → 月食', W / 2, H - 12, dim, 11, 'center');
  }

  /* ---------- 3. 月相 ---------- */
  function phaseDisc(c, cx, cy, r, phi) {   // phi: 0=新月, PI=满月
    c.save();
    disc(c, cx, cy, r, '#1a2235');
    if (phi < 0.02 || phi > TAU - 0.02) { c.restore(); return; }
    if (Math.abs(phi - Math.PI) < 0.02) { disc(c, cx, cy, r, '#f6e6b0'); c.restore(); return; }
    c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip();
    var rx = r * Math.abs(Math.cos(phi));
    var right = Math.sin(phi) > 0;
    c.beginPath();
    if (right) {
      c.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, false);                        // 上→右→下（亮侧）
      c.ellipse(cx, cy, rx, r, 0, Math.PI / 2, -Math.PI / 2, phi < Math.PI / 2);  // 明暗界线
    } else {
      c.arc(cx, cy, r, Math.PI / 2, Math.PI * 1.5, false);                        // 下→左→上（亮侧）
      c.ellipse(cx, cy, rx, r, 0, -Math.PI / 2, Math.PI / 2, phi > Math.PI * 1.5); // 明暗界线
    }
    c.closePath();
    c.fillStyle = '#f6e6b0'; c.fill();
    c.restore();
  }
  function phaseName(phi) {
    var d = phi % TAU; if (d < 0) d += TAU;
    if (d < 0.18 || d > TAU - 0.18) return '新月';
    if (d < 1.4) return '蛾眉月';
    if (d < 1.74) return '上弦月';
    if (d < 2.96) return '盈凸月';
    if (d < 3.32) return '满月';
    if (d < 4.55) return '亏凸月';
    if (d < 4.88) return '下弦月';
    return '残月';
  }
  function drawMoonPhases(c, t) {
    bg(c); starfield(c, 23, 30);
    sunAt(c, 28, 130, 17);
    for (var i = 0; i < 4; i++) { c.strokeStyle = 'rgba(255,220,140,.18)'; c.beginPath(); c.moveTo(46 + i * 3, 118 + i * 7); c.lineTo(120, 118 + i * 7); c.stroke(); }
    var ex = 228, ey = 130;
    ring(c, ex, ey, 96, 'rgba(120,160,220,.22)', 1, [2, 4]);
    disc(c, ex, ey, 16, '#3d7de0'); disc(c, ex, ey, 16, 'rgba(120,190,255,.5)');
    var th = t * 0.7;
    var mx = ex + Math.cos(th) * 96, my = ey + Math.sin(th) * 96;
    var a = Math.atan2(ey - my, ex - mx);
    c.save(); c.beginPath(); c.arc(mx, my, 12, 0, TAU); c.clip();
    c.fillStyle = '#111826'; c.fillRect(mx - 14, my - 14, 28, 28);
    c.beginPath(); c.arc(mx, my, 12, a - Math.PI / 2, a + Math.PI / 2); c.closePath();
    c.fillStyle = '#f6e6b0'; c.fill();
    c.restore();
    var phi = (th - Math.PI + TAU * 10) % TAU;
    text(c, '太阳', 28, 160, gold, 11, 'center');
    text(c, '地球', ex, ey + 30, sky, 11, 'center');
    // 从地球看
    phaseDisc(c, 405, 62, 34, phi);
    text(c, '从地球看：' + phaseName(phi), 405, 112, gold, 12, 'center', '700');
    text(c, '月球亮面朝向地球的比例在变 → 月相', W / 2, H - 12, dim, 11, 'center');
  }

  /* ---------- 4. 四季 ---------- */
  function drawSeasons(c, t) {
    bg(c); starfield(c, 31, 30);
    sunAt(c, 240, 125, 24);
    c.save(); c.strokeStyle = 'rgba(120,160,220,.25)'; c.lineWidth = 1; c.beginPath(); c.ellipse(240, 125, 176, 84, 0, 0, TAU); c.stroke(); c.restore();
    var th = t * 0.45;
    var ex = 240 + Math.cos(th) * 176, ey = 125 + Math.sin(th) * 84;
    var dx = 240 - ex, dy = 125 - ey, dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
    glow(c, ex, ey, 30, 'rgba(100,170,255,.3)');
    disc(c, ex, ey, 13, '#3d7de0');
    c.save(); c.beginPath(); c.arc(ex, ey, 13, 0, TAU); c.clip();
    c.fillStyle = 'rgba(4,8,20,.72)';
    c.beginPath(); c.arc(ex, ey, 13, Math.atan2(dy, dx) + Math.PI / 2, Math.atan2(dy, dx) + Math.PI * 1.5); c.closePath(); c.fill();
    c.restore();
    // 地轴（倾斜 23.5°，方向在空间中不变）
    var ax = Math.sin(23.5 * Math.PI / 180), ay = -Math.cos(23.5 * Math.PI / 180);
    c.strokeStyle = gold; c.lineWidth = 2; c.beginPath(); c.moveTo(ex - ax * 21, ey - ay * 21); c.lineTo(ex + ax * 21, ey + ay * 21); c.stroke();
    text(c, 'N', ex + ax * 24 + 2, ey + ay * 24 - 4, gold, 10, 'center', '700');
    // 季节（北半球）
    var n = ((th % TAU) + TAU) % TAU;
    var names = ['冬至', '春分', '夏至', '秋分'];
    var idx = Math.round(n / (Math.PI / 2)) % 4;
    text(c, '北半球：' + names[idx], W - 14, 20, gold, 14, 'right', '700');
    text(c, '地轴倾斜 23.5°，指向几乎不变 → 四季', W / 2, H - 12, dim, 11, 'center');
  }

  /* ---------- 5. 潮汐 ---------- */
  function drawTides(c, t) {
    bg(c); starfield(c, 41, 24);
    sunAt(c, 20, 112, 15);
    var ex = 240, ey = 112, th = t * 0.55;
    var mx = ex + Math.cos(th) * 104, my = ey + Math.sin(th) * 104;
    var align = Math.abs(Math.cos(th));
    var maj = 42 + 7 * align, mnr = 28 - 5 * align;
    c.save(); c.translate(ex, ey); c.rotate(th);
    c.beginPath(); c.ellipse(0, 0, maj, mnr, 0, 0, TAU); c.fillStyle = 'rgba(80,150,255,.32)'; c.fill();
    c.strokeStyle = 'rgba(120,190,255,.6)'; c.lineWidth = 1.2; c.stroke();
    c.restore();
    disc(c, ex, ey, 25, '#2f5f9e'); disc(c, ex, ey, 25, 'rgba(70,140,220,.45)');
    glow(c, mx, my, 26, 'rgba(210,220,255,.35)');
    disc(c, mx, my, 13, '#c9d3e6');
    ring(c, ex, ey, 104, 'rgba(120,160,220,.2)', 1, [2, 5]);
    text(c, '太阳', 20, 158, gold, 11, 'center');
    text(c, '地球', ex, ey + 40, sky, 11, 'center');
    text(c, '月球', mx, my + 22, '#cfe0ff', 11, 'center');
    var tag = align > 0.82 ? '大潮（日、地、月一线）' : (align < 0.3 ? '小潮（日、月方向垂直）' : '');
    if (tag) text(c, tag, W - 14, 20, gold, 13, 'right', '700');
    text(c, '引潮力把海水沿地月连线方向拉成椭球 → 潮汐', W / 2, H - 12, dim, 11, 'center');
  }

  /* ---------- 6. 行星逆行 ---------- */
  var RETRO = null;
  function retroData() {
    if (RETRO) return RETRO;
    var Te = 8, Tm = 15.04, syn = 1 / (1 / Te - 1 / Tm);
    var pts = [], angs = [];
    for (var i = 0; i <= 340; i++) {
      var s = syn * i / 340;
      var thE = TAU * s / Te, thM = TAU * s / Tm + 0.4;
      var ex = 70 * Math.cos(thE), ey = 70 * Math.sin(thE);
      var mx = 118 * Math.cos(thM), my = 118 * Math.sin(thM);
      var a = Math.atan2(my - ey, mx - ex);
      if (i && a - angs[angs.length - 1] > Math.PI) a -= TAU;
      if (i && a - angs[angs.length - 1] < -Math.PI) a += TAU;
      angs.push(a); pts.push([s, a]);
    }
    var mn = Math.min.apply(null, angs), mx2 = Math.max.apply(null, angs);
    RETRO = { pts: pts, syn: syn, mn: mn, mx: mx2 };
    return RETRO;
  }
  function drawRetrograde(c, t) {
    bg(c); starfield(c, 53, 20);
    var R = retroData();
    var x0 = 66, x1 = 462, y0 = 44, y1 = 212;
    // 轴
    c.strokeStyle = 'rgba(120,160,220,.35)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(x0, y0 - 6); c.lineTo(x0, y1 + 8); c.lineTo(x1, y1 + 8); c.stroke();
    text(c, '视位置', 14, 46, dim, 11); text(c, '时间 →', x1 - 4, y1 + 22, dim, 11, 'right');
    // 曲线
    c.beginPath();
    for (var i = 0; i < R.pts.length; i++) {
      var px = x0 + (x1 - x0) * i / (R.pts.length - 1);
      var py = y1 - (R.pts[i][1] - R.mn) / (R.mx - R.mn) * (y1 - y0);
      if (i) c.lineTo(px, py); else c.moveTo(px, py);
    }
    c.strokeStyle = 'rgba(255,170,110,.75)'; c.lineWidth = 2; c.stroke();
    var s = t % R.syn, idx = Math.round(s / R.syn * (R.pts.length - 1));
    var xx = x0 + (x1 - x0) * idx / (R.pts.length - 1), yy = y1 - (R.pts[idx][1] - R.mn) / (R.mx - R.mn) * (y1 - y0);
    glow(c, xx, yy, 14, 'rgba(255,180,110,.6)'); disc(c, xx, yy, 4.5, '#ffd27a');
    var i0 = Math.max(0, idx - 6), i1 = Math.min(R.pts.length - 1, idx + 6);
    var dir = R.pts[i1][1] - R.pts[i0][1];
    text(c, dir < 0 ? '逆行（视位置倒退）' : '顺行', W - 14, 20, dir < 0 ? '#ff9c6a' : '#9fe3a0', 13, 'right', '700');
    text(c, '火星 · 视位置随时间的变化（地球“超车”造成的视差）', W / 2, H - 12, dim, 11, 'center');
  }

  /* ---------- 7. 金星凌日 ---------- */
  function drawTransit(c, t) {
    bg(c); starfield(c, 61, 24);
    var cx = 240, cy = 122, r = 82;
    glow(c, cx, cy, r * 2.2, 'rgba(255,210,120,.55)');
    disc(c, cx, cy, r, '#ffdf8f'); disc(c, cx, cy, r * 0.72, '#fff4c8');
    var p = (t % 10) / 10;
    var vx = cx - 150 + 300 * p, vy = cy + (vx - cx) * 0.14;
    if (Math.hypot(vx - cx, vy - cy) < r - 4) { disc(c, vx, vy, 5.5, '#0a0c14'); text(c, '金星', vx + 10, vy - 10, white, 10); }
    text(c, '太阳', cx, cy - r - 16, gold, 12, 'center', '700');
    text(c, '太阳圆面上的小黑点 = 金星凌日', W / 2, H - 12, dim, 11, 'center');
  }

  /* ---------- 8. 极昼极夜 ---------- */
  function drawPolar(c, t) {
    bg(c); starfield(c, 71, 40, 170);
    // 地平线
    c.fillStyle = '#07101c'; c.fillRect(0, 196, W, H - 196);
    c.strokeStyle = 'rgba(150,180,220,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 196); c.lineTo(W, 196); c.stroke();
    text(c, '地平线', 10, 188, dim, 10);
    // 夏至：太阳整日不落
    c.strokeStyle = 'rgba(255,210,122,.35)'; c.lineWidth = 1; c.setLineDash([3, 4]); c.beginPath(); c.ellipse(240, 166, 150, 25, 0, 0, TAU); c.stroke(); c.setLineDash([]);
    var th = t * 0.6;
    var sx = 240 + Math.cos(th) * 150, sy = 166 + Math.sin(th) * 25;
    glow(c, sx, sy, 34, 'rgba(255,210,120,.5)'); disc(c, sx, sy, 11, '#ffe39a');
    text(c, '北纬 70° · 夏至：太阳整天不落（极昼）', 240, 22, gold, 13, 'center', '700');
    // 冬至：整日不见
    c.strokeStyle = 'rgba(120,150,200,.35)'; c.setLineDash([3, 4]); c.beginPath(); c.ellipse(240, 232, 150, 22, 0, 0, TAU); c.stroke(); c.setLineDash([]);
    text(c, '冬至：太阳整天不出（极夜）', 240, 242, '#8fa6c8', 11, 'center');
  }

  /* ---------- 9. 多普勒效应 ---------- */
  function drawDoppler(c, t) {
    bg(c); starfield(c, 83, 30);
    var sx = 240 + 96 * Math.sin(t * 0.9);
    var sy = 132;
    for (var k = 0; k < 10; k++) {
      var age = (t + k * 0.42) % 4.2;
      var te = t - age;
      var sxE = 240 + 96 * Math.sin(te * 0.9);
      var r = 95 * age;
      var al = 0.5 * (1 - age / 4.2) + 0.06;
      c.beginPath(); c.arc(sxE, sy, r, 0, TAU);
      c.strokeStyle = sxE < sx ? 'rgba(255,120,100,' + al + ')' : 'rgba(110,170,255,' + al + ')';
      c.lineWidth = 1.6; c.stroke();
    }
    glow(c, sx, sy, 30, 'rgba(255,230,170,.45)'); disc(c, sx, sy, 9, '#ffe6a8');
    text(c, '运动方向 →', 240, 30, dim, 11, 'center');
    text(c, '靠近：波压缩 → 蓝移（频率高）', 18, 208, '#79b8ff', 12);
    text(c, '远离：波拉长 → 红移（频率低）', W - 18, 228, '#ff9c6a', 12, 'right');
    text(c, '波源（恒星/声源）左右摆动时的波前', W / 2, H - 10, dim, 11, 'center');
  }

  /* ---------- 10. 引力透镜 ---------- */
  function drawLens(c, t) {
    bg(c); starfield(c, 97, 60);
    var cx = 240, cy = 125, thE = 58;
    var beta = 0.62 * (0.5 + 0.5 * Math.cos(t * 0.5));   // 源偏离光轴的程度（爱因斯坦半径单位）
    var aa = Math.sin(t * 0.13) * 0.8;
    glow(c, cx, cy, 70, 'rgba(255,210,140,.22)');
    disc(c, cx, cy, 19, 'rgba(255,225,160,.78)');
    text(c, '大质量天体（透镜）', cx, cy + 32, gold, 10, 'center');
    var sq = Math.sqrt(beta * beta + 4);
    var rp = thE * (beta + sq) / 2, rm = thE * (sq - beta) / 2;
    var span = Math.min(1.1, 0.9 / Math.max(0.2, beta + 0.2));
    function arc(r, ang) { c.beginPath(); c.arc(cx, cy, r, ang - span, ang + span); c.strokeStyle = 'rgba(160,210,255,.85)'; c.lineWidth = 5; c.lineCap = 'round'; c.stroke(); }
    if (beta < 0.05) ring(c, cx, cy, thE, 'rgba(160,210,255,.85)', 5);
    else { arc(rp, aa); arc(rm, aa + Math.PI); }
    ring(c, cx, cy, thE, 'rgba(120,160,220,.16)', 1, [2, 4]);
    var sx = cx + Math.cos(aa) * beta * 14, sy = cy + Math.sin(aa) * beta * 14;
    glow(c, sx, sy, 12, 'rgba(255,240,200,.5)'); disc(c, sx, sy, 3.2, '#fff2c0');
    text(c, '背景星系（真实位置）', sx + 8, sy - 10, '#f3e7c0', 10);
    text(c, beta < 0.05 ? '源正对透镜 → 爱因斯坦环' : '源偏离 → 两侧出现弧（像）', W - 14, 18, gold, 12, 'right', '700');
    text(c, '引力透镜：光线被弯折，背景星系被放大 / 拉成弧', W / 2, H - 12, dim, 11, 'center');
  }

  /* ---------- 11. 引力波 ---------- */
  function drawGW(c, t) {
    bg(c, W, H);
    var cx = W / 2, cy = H / 2;
    c.save(); c.lineWidth = 1;
    for (var iy = 0; iy <= 12; iy++) {
      for (var ix = 0; ix <= 20; ix++) {
        var x = 14 + ix * 23.5, y = 16 + iy * 18.5;
        var r = Math.hypot(x - cx, y - cy);
        var d = Math.sin(r * 0.075 - t * 3.4) * 5.5 * Math.exp(-r / 230);
        var px = x + d * (x - cx) / (r + 1), py = y + d * (y - cy) / (r + 1);
        if (ix && iy) c.strokeStyle = 'rgba(110,150,210,.25)'; else if (ix || iy) c.strokeStyle = 'rgba(110,150,210,.22)';
        if (ix) { var xp = 14 + (ix - 1) * 23.5, yp = 16 + iy * 18.5, rp = Math.hypot(xp - cx, yp - cy), dp = Math.sin(rp * 0.075 - t * 3.4) * 5.5 * Math.exp(-rp / 230); c.beginPath(); c.moveTo(xp + dp * (xp - cx) / (rp + 1), yp + dp * (yp - cy) / (rp + 1)); c.lineTo(px, py); c.stroke(); }
        if (iy) { var xp2 = 14 + ix * 23.5, yp2 = 16 + (iy - 1) * 18.5, rp2 = Math.hypot(xp2 - cx, yp2 - cy), dp2 = Math.sin(rp2 * 0.075 - t * 3.4) * 5.5 * Math.exp(-rp2 / 230); c.beginPath(); c.moveTo(xp2 + dp2 * (xp2 - cx) / (rp2 + 1), yp2 + dp2 * (yp2 - cy) / (rp2 + 1)); c.lineTo(px, py); c.stroke(); }
      }
    }
    c.restore();
    var th = t * 2.6, rr = 22 + 10 * Math.cos(t * 0.9);
    for (var q = 0; q < 2; q++) {
      var a = th + q * Math.PI;
      var bx = cx + Math.cos(a) * rr, by = cy + Math.sin(a) * rr;
      glow(c, bx, by, 20, 'rgba(255,160,90,.5)'); disc(c, bx, by, 6, '#0b0b12'); ring(c, bx, by, 6, '#ffb066', 1.5);
    }
    text(c, '黑洞并合 → 时空涟漪（引力波）', W / 2, 14, gold, 12, 'center', '700');
    text(c, '2015 年 LIGO 首次直接探测到', W / 2, H - 10, dim, 11, 'center');
  }

  /* ---------- 12. 恒星视差 ---------- */
  function drawParallax(c, t) {
    bg(c); starfield(c, 103, 50, 80);
    var sx = 240, sy = 208, ex = 240, ey = 208;
    var th = t * 0.55;
    c.strokeStyle = 'rgba(120,160,220,.28)'; c.beginPath(); c.ellipse(ex, ey, 96, 24, 0, 0, TAU); c.stroke();
    sunAt(c, sx, sy, 8);
    var px = ex + Math.cos(th) * 96, py = ey + Math.sin(th) * 24;
    disc(c, px, py, 7, '#4a8ce8'); text(c, '地球', px + 10, py - 8, sky, 10);
    var stx = 240, sty = 100;
    glow(c, stx, sty, 24, 'rgba(255,230,160,.5)'); disc(c, stx, sty, 4.5, '#fff2c0');
    text(c, '近星', stx + 9, sty - 9, gold, 10);
    // 视线延伸到背景
    var dy = sty - py; var tt = (30 - py) / dy; var topX = px + (stx - px) * tt;
    c.strokeStyle = 'rgba(255,220,140,.45)'; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(px, py); c.lineTo(topX, 30); c.stroke(); c.setLineDash([]);
    glow(c, topX, 30, 12, 'rgba(255,240,200,.45)'); disc(c, topX, 30, 3.5, '#fff2b0');
    text(c, '在背景星空中的视位置', 14, 26, dim, 10);
    text(c, '地球公转 → 近星在背景上画出一个小椭圆 → 视差', W / 2, H - 12, dim, 11, 'center');
  }

  /* ---------- 13. 流星雨 ---------- */
  function drawMeteors(c, t) {
    bg(c); starfield(c, 113, 60);
    var rx = 366, ry = 52;
    glow(c, rx, ry, 30, 'rgba(200,220,255,.25)');
    text(c, '辐射点', rx + 16, ry + 14, dim, 10);
    for (var i = 0; i < 9; i++) {
      var ph = (t * 0.55 + i * 0.37) % 1;
      var ang = Math.PI * 0.86 + (i - 4) * 0.11;
      var dirx = Math.cos(ang), diry = Math.sin(ang);
      var d = 24 + ph * 330;
      var x = rx + dirx * d, y = ry + diry * d;
      var x2 = x - dirx * (14 + 26 * (1 - ph)), y2 = y - diry * (14 + 26 * (1 - ph));
      var al = Math.sin(Math.PI * ph);
      c.strokeStyle = 'rgba(255,240,200,' + (0.85 * al) + ')'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x2, y2); c.lineTo(x, y); c.stroke();
      glow(c, x, y, 8, 'rgba(255,240,200,' + (0.5 * al) + ')');
    }
    text(c, '流星雨：辐射点周围的流星像是同一点射出来的', W / 2, H - 12, dim, 11, 'center');
  }

  /* ---------- 14. 极光 ---------- */
  function drawAurora(c, t) {
    bg(c); starfield(c, 127, 60, 170);
    c.fillStyle = '#050b12'; c.beginPath(); c.moveTo(0, 200); c.quadraticCurveTo(80, 172, 170, 196); c.quadraticCurveTo(300, 214, 400, 188); c.lineTo(W, 196); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fill();
    for (var k = 0; k < 3; k++) {
      c.beginPath();
      for (var x = 0; x <= W; x += 8) {
        var ph = x * 0.016 + t * 0.5 + k * 1.7;
        var top = 86 + 26 * Math.sin(ph) + 10 * Math.sin(ph * 2.3 + k);
        var y = top + 20 * Math.sin(ph * 1.4);
        if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      for (var x2 = W; x2 >= 0; x2 -= 8) {
        var ph2 = x2 * 0.016 + t * 0.5 + k * 1.7;
        c.lineTo(x2, 150 + 16 * Math.sin(ph2 + 0.7));
      }
      c.closePath();
      var g = c.createLinearGradient(0, 70, 0, 175);
      g.addColorStop(0, 'rgba(110,255,180,.05)'); g.addColorStop(0.45, 'rgba(90,235,150,.32)'); g.addColorStop(0.8, 'rgba(120,130,255,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fill();
    }
    text(c, '极光：太阳风粒子沿磁场进入极区大气', W / 2, 18, gold, 12, 'center', '700');
  }

  /* ---------- 15. 日行迹 ---------- */
  function drawAnalemma(c, t) {
    bg(c); starfield(c, 139, 30);
    var pts = [];
    for (var d = 0; d <= 365; d += 2) {
      var B = TAU * (d - 81) / 364;
      var EoT = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
      var decl = 23.44 * Math.sin(TAU * (d - 80) / 365);
      pts.push([240 + EoT * 2.4, 125 - decl * 4.1]);
    }
    c.beginPath(); for (var i = 0; i < pts.length; i++) { if (i) c.lineTo(pts[i][0], pts[i][1]); else c.moveTo(pts[i][0], pts[i][1]); }
    c.strokeStyle = 'rgba(255,210,122,.8)'; c.lineWidth = 2.4; c.stroke();
    var d0 = Math.floor((t * 18) % 365);
    var i0 = Math.min(pts.length - 1, Math.round(d0 / 2));
    glow(c, pts[i0][0], pts[i0][1], 16, 'rgba(255,230,170,.6)'); disc(c, pts[i0][0], pts[i0][1], 5, '#fff2c0');
    text(c, '夏至', pts[Math.round(171 / 2)][0] + 10, pts[Math.round(171 / 2)][1] - 6, gold, 10);
    text(c, '冬至', pts[Math.round(356 / 2)][0] + 10, pts[Math.round(356 / 2)][1] + 8, gold, 10);
    text(c, '日行迹 — 每天同一时刻的太阳位置连成「8」字', W / 2, H - 12, dim, 11, 'center');
  }

  /* ---------- 16. 岁差 ---------- */
  function drawPrecession(c, t) {
    bg(c); starfield(c, 151, 50);
    var cx = 240, cy = 152;
    disc(c, cx, cy, 22, '#3d7de0');
    c.strokeStyle = 'rgba(160,190,230,.5)'; c.beginPath(); c.moveTo(cx, cy + 26); c.lineTo(cx, cy - 86); c.stroke();
    c.save(); c.strokeStyle = 'rgba(255,210,122,.4)'; c.setLineDash([3, 4]); c.beginPath(); c.ellipse(cx, cy - 86, 62, 17, 0, 0, TAU); c.stroke(); c.restore();
    var a = t * 0.45;
    var px = cx + Math.cos(a) * 62, py = cy - 86 + Math.sin(a) * 17;
    c.strokeStyle = gold; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, cy); c.lineTo(px, py); c.stroke();
    glow(c, px, py, 14, 'rgba(255,230,170,.5)'); disc(c, px, py, 4, '#fff2c0');
    text(c, '北天极', px + 10, py - 8, gold, 10);
    text(c, '地轴像陀螺一样缓慢摆动 → 岁差（约 26000 年一圈）', W / 2, H - 12, dim, 11, 'center');
  }

  /* ---------- 17. 掩星 ---------- */
  function drawOccultation(c, t) {
    bg(c); starfield(c, 163, 50);
    var sx = 240, sy = 125;
    glow(c, sx, sy, 30, 'rgba(255,240,200,.6)'); disc(c, sx, sy, 4.5, '#fff4c8');
    text(c, '恒星', sx + 12, sy - 12, gold, 10);
    var p = (t % 8) / 8, mx = 30 + 420 * p;
    var covered = Math.hypot(mx - sx, sy - sy) < 42;
    disc(c, mx, sy, 42, '#0b101c');
    ring(c, mx, sy, 42, 'rgba(150,175,215,.6)', 1.2);
    if (!covered) { glow(c, sx, sy, 26, 'rgba(255,240,200,.7)'); disc(c, sx, sy, 4.5, '#fff4c8'); }
    text(c, '月球', mx, sy + 56, '#cfe0ff', 11, 'center');
    if (covered) text(c, '恒星被遮住 → 掩星', W - 14, 20, gold, 13, 'right', '700');
    text(c, '月掩星 / 小行星掩星：看天体“消失”的瞬间', W / 2, H - 12, dim, 11, 'center');
  }

  /* ---------- 18. 食双星 ---------- */
  function drawEclipsing(c, t) {
    bg(c); starfield(c, 173, 30);
    var cx = 240, cy = 96, th = t * 1.15;
    var d = 46 * Math.sin(th);   // θ=0 时两星在视线方向重合（食）
    // 大星 & 小星：θ=0 小星在前（主食，深）；θ=π 大星在前（次食，浅）
    var frontBig = Math.cos(th) < 0;
    function big() { glow(c, cx - d, cy, 50, 'rgba(255,220,140,.35)'); disc(c, cx - d, cy, 17, '#ffe19a'); }
    function small() { glow(c, cx + d, cy, 22, 'rgba(255,180,120,.3)'); disc(c, cx + d, cy, 8.5, '#ffb47a'); }
    if (frontBig) { small(); big(); } else { big(); small(); }
    // 光变曲线
    var y0 = 168, hgt = 62;
    c.strokeStyle = 'rgba(120,160,220,.3)'; c.beginPath(); c.moveTo(60, y0 + hgt); c.lineTo(420, y0 + hgt); c.stroke();
    c.beginPath();
    for (var i = 0; i <= 240; i++) {
      var ph = i / 240 * TAU;
      var w1 = Math.atan2(Math.sin(ph), Math.cos(ph));
      var w2 = Math.atan2(Math.sin(ph - Math.PI), Math.cos(ph - Math.PI));
      var f = 1 - 0.34 * Math.exp(-(w1 * w1) / 0.05) - 0.1 * Math.exp(-(w2 * w2) / 0.05);
      var x = 60 + i / 240 * 360, y = y0 + hgt - (f - 0.6) / 0.45 * hgt;
      if (i) c.lineTo(x, y); else c.moveTo(x, y);
    }
    c.strokeStyle = 'rgba(255,210,122,.85)'; c.lineWidth = 1.8; c.stroke();
    var ph2 = ((th % TAU) + TAU) % TAU;
    var w1b = Math.atan2(Math.sin(ph2), Math.cos(ph2));
    var w2b = Math.atan2(Math.sin(ph2 - Math.PI), Math.cos(ph2 - Math.PI));
    var f2 = 1 - 0.34 * Math.exp(-(w1b * w1b) / 0.05) - 0.1 * Math.exp(-(w2b * w2b) / 0.05);
    var mx2 = 60 + ph2 / TAU * 360, my2 = y0 + hgt - (f2 - 0.6) / 0.45 * hgt;
    disc(c, mx2, my2, 4, '#fff2c0');
    text(c, '亮度', 22, y0 + 12, dim, 10);
    text(c, '食双星：互相遮挡 → 亮度周期性变暗', W / 2, H - 10, dim, 11, 'center');
  }

  /* ---------- 19. 光行差 ---------- */
  function drawAberration(c, t) {
    bg(c); starfield(c, 181, 30);
    var spx = 240, spy = 18;
    glow(c, spx, spy, 20, 'rgba(255,240,200,.5)'); disc(c, spx, spy, 3.5, '#fff2c0');
    text(c, '恒星', spx + 10, spy + 10, gold, 10);
    for (var i = 0; i < 4; i++) {
      var ph = ((t * 0.7) + i * 0.25) % 1;
      var yy = 34 + ph * 140;
      c.strokeStyle = 'rgba(255,240,200,.4)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(180 + i * 40, yy); c.lineTo(180 + i * 40, yy + 14); c.stroke();
    }
    var ex = 240, ey = 202;
    glow(c, ex, ey, 26, 'rgba(100,170,255,.3)'); disc(c, ex, ey, 12, '#3d7de0');
    text(c, '地球', ex - 16, ey + 18, sky, 11);
    c.strokeStyle = '#9fe3a0'; c.lineWidth = 2; c.beginPath(); c.moveTo(ex + 16, ey); c.lineTo(ex + 56, ey); c.stroke();
    c.beginPath(); c.moveTo(ex + 58, ey); c.lineTo(ex + 51, ey - 4); c.lineTo(ex + 51, ey + 4); c.closePath(); c.fillStyle = '#9fe3a0'; c.fill();
    text(c, 'v = 30 km/s', ex + 62, ey - 12, '#9fe3a0', 10);
    var aa = 16 * Math.PI / 180;
    var tx = ex + Math.sin(aa) * 92, ty = ey - Math.cos(aa) * 92;
    c.strokeStyle = gold; c.lineWidth = 2.5; c.beginPath(); c.moveTo(ex, ey); c.lineTo(tx, ty); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex, ey - 94); c.stroke(); c.setLineDash([]);
    glow(c, tx, ty, 10, 'rgba(255,240,200,.5)'); disc(c, tx, ty, 3, '#fff2c0');
    text(c, '真实方向', ex + 4, ey - 88, dim, 10);
    text(c, '视方向（20.5″，图上夸张）', tx + 8, ty - 8, gold, 10);
    text(c, '地球运动 → 星光看起来向运动方向偏 → 光行差', W / 2, H - 10, dim, 11, 'center');
  }

  /* ---------- 20. 黄道与天球 ---------- */
  function drawCelestial(c, t) {
    bg(c); starfield(c, 191, 26);
    var cx = 240, cy = 125, R = 92;
    ring(c, cx, cy, R, 'rgba(150,180,220,.5)', 1.5);
    c.strokeStyle = 'rgba(130,170,230,.7)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.stroke();
    text(c, '天赤道', cx + R - 4, cy - 10, '#9dc6ff', 10, 'right');
    var tilt = 23.44 * Math.PI / 180;
    c.save(); c.translate(cx, cy); c.rotate(-tilt);
    c.strokeStyle = 'rgba(255,210,122,.85)'; c.lineWidth = 1.8; c.beginPath(); c.ellipse(0, 0, R, 24, 0, 0, TAU); c.stroke();
    var th = t * 0.55;
    c.restore();
    var ct = Math.cos(-tilt), st = Math.sin(-tilt);
    var lx = Math.cos(th) * R, ly = Math.sin(th) * 24;
    var sx2 = cx + ct * lx - st * ly, sy2 = cy + st * lx + ct * ly;
    glow(c, sx2, sy2, 22, 'rgba(255,220,140,.65)'); disc(c, sx2, sy2, 7, '#ffe39a');
    text(c, '太阳', sx2 + 10, sy2 - 10, gold, 10);
    text(c, '春分点', cx + R - 2, cy + 14, '#9dc6ff', 10, 'right');
    text(c, '秋分点', cx - R + 2, cy + 14, '#9dc6ff', 10, 'left');
    text(c, '黄赤交角 23.44°', cx - 76, cy - 82, gold, 11);
    text(c, '太阳在恒星背景上一年走完一圈 = 黄道', W / 2, H - 10, dim, 11, 'center');
  }

  /* ---------- 21. 哈勃定律 ---------- */
  function drawHubble(c, t) {
    bg(c); starfield(c, 199, 30);
    var cx = 240, cy = 125;
    glow(c, cx, cy, 16, 'rgba(255,230,170,.5)'); disc(c, cx, cy, 4, '#fff2c0');
    text(c, '我们', cx, cy + 14, gold, 10, 'center');
    var ph = (t % 10) / 10;
    var sc = 0.55 + 0.85 * ph;
    var dirs = [0.3, 0.9, 1.7, 2.5, 3.3, 4.0, 4.7, 5.4];
    for (var i = 0; i < dirs.length; i++) {
      for (var k = 0; k < 3; k++) {
        var d0 = 34 + k * 30;
        var x0 = cx + Math.cos(dirs[i]) * d0 * 0.55, y0 = cy + Math.sin(dirs[i]) * d0 * 0.55;
        var x = cx + Math.cos(dirs[i]) * d0 * sc, y = cy + Math.sin(dirs[i]) * d0 * sc;
        c.strokeStyle = 'rgba(160,200,255,.22)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x, y); c.stroke();
        glow(c, x, y, 8, 'rgba(180,220,255,.4)'); disc(c, x, y, 2.6, '#cfe6ff');
        if (k === 2) { c.strokeStyle = 'rgba(255,210,122,.55)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(dirs[i]) * 12, y + Math.sin(dirs[i]) * 12); c.stroke(); }
      }
    }
    text(c, 'v = H₀ · d', W - 18, 22, gold, 16, 'right', '700');
    text(c, '离我们越远的星系，退行得越快', W / 2, H - 12, dim, 11, 'center');
  }

  /* ---------- 22. 洛希极限 ---------- */
  function drawRoche(c, t) {
    bg(c); starfield(c, 211, 30);
    var px = 240, py = 116, pr = 34;
    glow(c, px, py, 70, 'rgba(255,200,120,.25)');
    disc(c, px, py, pr, '#d9a35c'); ring(c, px, py, pr, 'rgba(255,210,140,.5)', 1);
    text(c, '行星', px, py + pr + 12, gold, 10, 'center');
    ring(c, px, py, 82, 'rgba(255,120,110,.55)', 1.3, [4, 4]);
    text(c, '洛希极限', px + 78, py - 42, '#ff9c8a', 10);
    var p = (t % 12) / 12;
    if (p < 0.62) {
      var frac = p / 0.62, d = 112 - 64 * frac;
      var mx = px + d, my = py;
      if (d > 82) { glow(c, mx, my, 20, 'rgba(200,220,255,.4)'); disc(c, mx, my, 11, '#cbd5e6'); }
      else {
        c.save(); c.translate(mx, my); c.fillStyle = '#cbd5e6'; c.beginPath(); c.ellipse(0, 0, 7.5, 18, 0, 0, TAU); c.fill(); c.restore();
        for (var i = 0; i < 14; i++) { var a = (i / 14) * TAU; disc(c, px + Math.cos(a) * (84 + (i % 3) * 6), py + Math.sin(a) * (84 + (i % 3) * 6), 2, 'rgba(200,220,255,.65)'); }
      }
      text(c, '卫星', mx, my - 22, '#cfe0ff', 10, 'center');
    } else {
      var q = (p - 0.62) / 0.38;
      for (var i2 = 0; i2 < 60; i2++) {
        var a2 = (i2 / 60) * TAU + q * 0.8;
        var r2 = 84 + ((i2 * 7) % 26);
        disc(c, px + Math.cos(a2) * r2, py + Math.sin(a2) * r2, 1.8, 'rgba(200,220,255,.75)');
      }
      text(c, '卫星被撕碎 → 环', px, py + pr + 30, '#cfe0ff', 11, 'center');
    }
    text(c, '洛希极限：引潮力超过自身引力 → 卫星被撕碎', W / 2, H - 10, dim, 11, 'center');
  }

  /* ---------- 23. 引力弹弓 ---------- */
  function drawSling(c, t) {
    bg(c); starfield(c, 223, 36);
    function bez(a, b, cc, d, u) { var v = 1 - u; return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * cc + u * u * u * d; }
    var P0 = [36, 214], P1 = [190, 214], P2 = [287, 205], P3 = [438, 44];
    var planet = [318, 108];
    glow(c, planet[0], planet[1], 60, 'rgba(255,180,110,.35)');
    disc(c, planet[0], planet[1], 21, '#e0a86a'); disc(c, planet[0], planet[1], 21, 'rgba(240,180,120,.5)');
    text(c, '木星', planet[0], planet[1] + 34, gold, 10, 'center');
    c.strokeStyle = 'rgba(160,190,230,.18)'; c.lineWidth = 1; c.setLineDash([2, 4]);
    c.beginPath(); c.moveTo(P0[0], P0[1]); c.bezierCurveTo(P1[0], P1[1], P2[0], P2[1], P3[0], P3[1]); c.stroke(); c.setLineDash([]);
    var u = (t * 0.22) % 1;
    c.beginPath(); c.strokeStyle = 'rgba(160,220,255,.85)'; c.lineWidth = 2.4;
    for (var i = 0; i <= 60; i++) { var ui = u * i / 60; var x = bez(P0[0], P1[0], P2[0], P3[0], ui), y = bez(P0[1], P1[1], P2[1], P3[1], ui); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
    c.stroke();
    var sx = bez(P0[0], P1[0], P2[0], P3[0], u), sy = bez(P0[1], P1[1], P2[1], P3[1], u);
    glow(c, sx, sy, 14, 'rgba(160,220,255,.7)'); disc(c, sx, sy, 4, '#dff3ff');
    // 速度箭头（前 / 后）
    c.strokeStyle = '#9fe3a0'; c.lineWidth = 2; c.beginPath(); c.moveTo(46, 232); c.lineTo(96, 232); c.stroke();
    c.beginPath(); c.moveTo(96, 232); c.lineTo(89, 228); c.lineTo(89, 236); c.closePath(); c.fillStyle = '#9fe3a0'; c.fill();
    text(c, '前：v', 46, 224, '#9fe3a0', 10);
    c.beginPath(); c.moveTo(396, 70); c.lineTo(430, 46); c.stroke();
    c.beginPath(); c.moveTo(430, 46); c.lineTo(421, 47); c.lineTo(427, 54); c.closePath(); c.fill();
    text(c, '后：v 更大', 398, 86, '#9fe3a0', 10);
    text(c, '掠过行星 → 借走一点行星公转动能 → 加速', W / 2, H - 10, dim, 11, 'center');
  }

  /* ---------- 24. 赫罗图 ---------- */
  function drawHR(c, t) {
    bg(c); starfield(c, 227, 20);
    var x0 = 62, x1 = 432, y0 = 24, y1 = 206;
    c.strokeStyle = 'rgba(120,160,220,.45)'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0, y1); c.lineTo(x1, y1); c.stroke();
    text(c, '← 温度高', x0 + 4, y0 - 8, dim, 10);
    text(c, '温度低 →', x1 - 4, y0 - 8, dim, 10, 'right');
    text(c, '表面温度', (x0 + x1) / 2, y1 + 16, dim, 10, 'center');
    text(c, '亮度 ↑', x0 - 6, y0 + 12, dim, 10, 'right');
    // 主序带
    var s = 1;
    function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
    for (var i = 0; i < 70; i++) {
      var u = i / 70;
      var bx = x0 + 30 + u * (x1 - x0 - 70) + (rnd() - 0.5) * 30;
      var by = y0 + 24 + u * (y1 - y0 - 56) + (rnd() - 0.5) * 24;
      c.fillStyle = 'rgba(170,205,255,' + (0.35 + rnd() * 0.5) + ')'; c.beginPath(); c.arc(bx, by, 1.3 + rnd() * 1.8, 0, TAU); c.fill();
    }
    text(c, '主序带', 250, 120, '#9dc6ff', 11);
    // 红巨星
    for (var j = 0; j < 16; j++) { disc(c, x1 - 60 + (rnd() - 0.5) * 70, y0 + 28 + (rnd() - 0.5) * 34, 2 + rnd() * 2.4, 'rgba(255,170,120,.75)'); }
    text(c, '红巨星', x1 - 62, y0 + 8, '#ffb480', 11, 'center');
    // 白矮星
    for (var k = 0; k < 16; k++) { disc(c, x0 + 78 + (rnd() - 0.5) * 60, y1 - 30 + (rnd() - 0.5) * 28, 1.3 + rnd(), 'rgba(210,230,255,.8)'); }
    text(c, '白矮星', x0 + 78, y1 - 50, '#cfe0ff', 11, 'center');
    // 演化轨迹（类太阳）
    var pts = [[300, 128], [340, 120], [380, 70], [330, 60], [250, 100], [170, 130], [150, 185]];
    c.strokeStyle = 'rgba(255,210,122,.75)'; c.lineWidth = 1.6; c.setLineDash([4, 3]);
    c.beginPath(); for (var q = 0; q < pts.length; q++) { if (q) c.lineTo(pts[q][0], pts[q][1]); else c.moveTo(pts[q][0], pts[q][1]); } c.stroke(); c.setLineDash([]);
    var u2 = (t * 0.16) % 1, seg = u2 * (pts.length - 1), si = Math.floor(seg), sf = seg - si;
    var px = pts[si][0] + (pts[Math.min(pts.length - 1, si + 1)][0] - pts[si][0]) * sf;
    var py = pts[si][1] + (pts[Math.min(pts.length - 1, si + 1)][1] - pts[si][1]) * sf;
    glow(c, px, py, 14, 'rgba(255,230,170,.65)'); disc(c, px, py, 4.5, '#fff2c0');
    text(c, '太阳', 300, 146, gold, 10, 'center');
    text(c, '一颗类太阳恒星的一生：主序 → 红巨星 → 白矮星', W / 2, H - 10, dim, 11, 'center');
  }

  /* ---------- 数据 ---------- */
  var LIST = [
    { id: 'solar_eclipse', t: '日食', tag: '日月食', draw: drawEclipse,
      desc: '月球运行到太阳与地球之间（朔）时，月影落在地球表面；站在影子里的人看到太阳被月球遮住。日全食时可见日冕；日环食时月球看起来比太阳小，留下一个亮环。',
      pts: ['日食只发生在朔（新月）前后；白道与黄道有约 5° 夹角，所以不是每月都有', '全食带很窄（通常一两百公里），同一地点平均几百年才遇一次', '看日食必须戴专业太阳滤镜，不能用肉眼或普通墨镜'] },
    { id: 'lunar_eclipse', t: '月食', tag: '日月食', draw: drawLunarEclipse,
      desc: '地球运行到太阳与月球之间时，月球进入地球的影子（本影）便发生月食。全食时月面呈暗红色——那是穿过地球大气折射过来的红光，所以叫「血月」。',
      pts: ['月食只发生在望（满月）前后', '本影阶段可见「血月」；半影月食几乎看不出来', '月食对同一夜的地球各地同时可见，观测完全安全'] },
    { id: 'moon_phases', t: '月相', tag: '地月系统', draw: drawMoonPhases,
      desc: '月球本身不发光，靠反射阳光。它绕地球公转时，朝向地球的亮面比例不断变化，就形成了新月、上弦、满月、下弦的循环。',
      pts: ['朔 → 望约 14.8 天；整个朔望月周期 29.5 天', '月亮每天大约推迟 50 分钟升起', '「月相」看的是亮面比例；「月食」是月球进了地球的影子'] },
    { id: 'seasons', t: '四季', tag: '地球运动', draw: drawSeasons,
      desc: '地球绕太阳公转时，地轴始终倾斜约 23.5°，并且在空间中指向几乎不变。于是半年里北半球倾向太阳（夏），半年里背离太阳（冬）。',
      pts: ['四季的主因是地轴倾斜，而不是日地距离（1 月初地球反而离太阳最近）', '南北半球季节相反', '二至点（夏至 / 冬至）时倾角的影响最明显'] },
    { id: 'tides', t: '潮汐', tag: '地月系统', draw: drawTides,
      desc: '月球（和太阳）的引力在地球不同位置产生差异，把两侧海水拉成椭球——一天约两次涨落。日、地、月成一线时是大潮，成直角时是小潮。',
      pts: ['大潮：朔、望附近（日、月引潮力叠加）', '小潮：上弦、下弦附近', '潮汐摩擦让月球每年远离约 3.8 cm，也让地球自转变慢'] },
    { id: 'retrograde', t: '行星逆行', tag: '太阳系', draw: drawRetrograde,
      desc: '从地球看，外行星大多数时候在恒星背景上自西向东「顺行」，但在冲日前后会停下来、倒退一段时间再继续——这是地球在内圈「超车」时产生的视差效应。',
      pts: ['逆行只是视运动，行星本身没有倒退', '火星约每 780 天（26 个月）出现一次逆行', '古代用「本轮」解释逆行；日心说给出的解释简洁得多'] },
    { id: 'transit', t: '金星凌日', tag: '太阳系', draw: drawTransit,
      desc: '金星从地球与太阳之间经过、在太阳圆面上投下一个小黑点时，就是金星凌日。它很罕见：每 100 多年出现两次，两次相隔 8 年。',
      pts: ['最近一次金星凌日是 2012 年 6 月 6 日，下一次要到 2117 年', '历史上人们用凌日时的视差测定日地距离', '水星也会凌日，但水星更小、更远'] },
    { id: 'polar_day', t: '极昼极夜', tag: '地球运动', draw: drawPolar,
      desc: '北极圈（约 66.5°N）以北，夏至前后太阳整日不落（极昼）；冬至前后太阳整日不出（极夜）。南极圈反过来。',
      pts: ['极昼 / 极夜的范围随季节变化', '北极圈内夏季 24 小时有光，冬季 24 小时黑暗', '极光也常出现在极圈附近'] },
    { id: 'doppler', t: '多普勒效应', tag: '波动 · 光谱', draw: drawDoppler,
      desc: '波源向你运动时，波被压缩、频率变高（蓝移）；远离时波被拉长、频率变低（红移）。星空里，谱线的红移可以测出恒星、星系远离我们的速度。',
      pts: ['光的红移 / 蓝移是同一个原理', '星系普遍红移 → 哈勃定律 → 宇宙在膨胀', '救护车汽笛音调的变化也是它'] },
    { id: 'lensing', t: '引力透镜', tag: '广义相对论', draw: drawLens,
      desc: '大质量天体（星系团、黑洞）会弯曲周围的时空，经过的光线被偏折，像透镜一样把背景星系放大、拉成弧甚至环。',
      pts: ['1919 年日全食观测验证了光线在太阳旁的偏折', '强透镜常形成「爱因斯坦环 / 十字」', '弱透镜用来测绘暗物质的大尺度分布'] },
    { id: 'gw', t: '引力波', tag: '广义相对论', draw: drawGW,
      desc: '两个大质量天体绕转并合时，时空的涟漪以光速向外传播。2015 年 LIGO 首次直接探测到双黑洞并合的引力波。',
      pts: ['GW150914：2015-09-14 探测，2016-02 公布', 'LIGO 用 4 km 长的激光干涉臂，测量比质子还小的伸缩', 'GW170817 双中子星并合伴随电磁信号，开启多信使天文'] },
    { id: 'parallax', t: '恒星视差', tag: '恒星 · 距离', draw: drawParallax,
      desc: '地球绕太阳公转，不同月份看同一颗近星，它在遥远背景星中的位置会有微小偏移；偏移角的一半就是视差。',
      pts: ['1 角秒（1″）的视差对应 1 秒差距 ≈ 3.26 光年', '最近的恒星比邻星视差约 0.768″', '盖亚（Gaia）卫星测量了十亿多颗恒星的视差'] },
    { id: 'meteors', t: '流星雨', tag: '太阳系', draw: drawMeteors,
      desc: '地球穿过彗星或小行星留下的尘埃带时，大量碎屑高速冲入大气层燃烧发光，形成流星雨。所有流星都仿佛从同一点射出，这一点叫辐射点。',
      pts: ['流星雨以辐射点所在的星座命名（如英仙座流星雨）', '尘埃来自周期性彗星的轨道', '流星不是星星，是几克到几公斤的颗粒'] },
    { id: 'aurora', t: '极光', tag: '空间天气', draw: drawAurora,
      desc: '太阳风带电粒子被地球磁场引导到两极附近，撞击高层大气中的氧原子和氮分子发光，形成极光。',
      pts: ['氧：绿色 / 红色；氮：蓝紫色', '常出现在极圈附近；强磁暴时可扩展到低纬度', '挪威、冰岛、加拿大、阿拉斯加、漠河都是热门观测地'] },
    { id: 'analemma', t: '日行迹', tag: '地球运动', draw: drawAnalemma,
      desc: '一年中每天同一时刻（平太阳时）拍摄太阳，它的位置会画出一个「8」字——这是地轴倾斜与地球公转速度不均共同造成的。',
      pts: ['东西方向的摆动来自「均时差」（真太阳时与平太阳时之差）', '南北方向的摆动来自太阳赤纬 ±23.5° 的周年变化', '曲线呈 8 字形，两个环大小不一'] },
    { id: 'precession', t: '岁差', tag: '地球运动', draw: drawPrecession,
      desc: '地球不是完美的球，太阳和月球的引力让地轴像陀螺一样缓慢摆动：北天极在星空里画一个半径约 23.5° 的圆，约 26000 年转一圈。',
      pts: ['北极星不会永远是指极星——约 12000 年后天琴座织女星附近将成为「北极星」', '公元前 2 世纪喜帕恰斯已发现岁差', '岁差也让节气在星空背景上缓慢西移'] },
    { id: 'occultation', t: '掩星', tag: '太阳系', draw: drawOccultation,
      desc: '一个天体从另一个面前经过、把它挡住，就叫掩星。月掩星最常见；小行星掩星只在一个很窄的地带内可见。',
      pts: ['月掩星可用来测量月球边缘的地形', '小行星掩星能精确测出小行星的形状与大小', '掩星也用于研究恒星大气与行星环'] },
    { id: 'eclipsing_binary', t: '食双星', tag: '恒星', draw: drawEclipsing,
      desc: '两颗相互绕转的恒星，如果轨道面恰好几乎侧对视线，它们就会轮流挡住对方、亮度周期性变化——这就是食双星。',
      pts: ['大陵五（Algol）是最著名的食双星，周期 2.87 天', '光变曲线能反推出恒星的质量、半径和亮度', '系外行星的「凌星法」思路也一样'] }
  ];

  var EXTRA = {
    solar_eclipse: { fact: '日全食理论最长约 7 分 32 秒；典型全食带只有一两百公里宽', wiki: 'Solar_eclipse' },
    lunar_eclipse: { fact: '月全食可延续 1 小时以上；月面呈暗红（地球大气折射的红光）', wiki: 'Lunar_eclipse' },
    moon_phases: { fact: '朔望月 29.53 天；恒星月 27.32 天', wiki: 'Lunar_phase' },
    seasons: { fact: '地轴倾角 23.44°；地球 1 月 3 日前后过近日点', wiki: 'Season' },
    tides: { fact: '大潮与小潮的潮差可差约 20–30%；由于潮汐滞后，高潮总晚于月亮中天', wiki: 'Tide' },
    retrograde: { fact: '火星冲日约每 780 天（会合周期 779.9 天）一次', wiki: 'Apparent_retrograde_motion' },
    transit: { fact: '金星凌日成对相隔 8 年，再隔 105.5 / 121.5 年', wiki: 'Transit_of_Venus' },
    polar_day: { fact: '极圈纬度 66.56° = 90° − 23.44°', wiki: 'Polar_day' },
    doppler: { fact: '低速近似 z = Δλ/λ = v/c', wiki: 'Doppler_effect' },
    lensing: { fact: '太阳让背景星光偏折 1.75″，1919 年日全食观测证实', wiki: 'Gravitational_lens' },
    gw: { fact: 'GW150914：36+29 M☉ 双黑洞并合为 62 M☉，距约 50 亿光年', wiki: 'First_observation_of_gravitational_waves' },
    parallax: { fact: 'd（pc）= 1 / p（″）；比邻星视差 0.7685″ → 1.301 pc', wiki: 'Stellar_parallax' },
    meteors: { fact: '英仙座流星雨来自彗星 109P/Swift–Tuttle，速度约 59 km/s', wiki: 'Meteor_shower' },
    aurora: { fact: '极光高度约 100–300 km；绿色主要来自氧原子 557.7 nm', wiki: 'Aurora' },
    analemma: { fact: '均时差范围约 −14 至 +16 分钟', wiki: 'Analemma' },
    precession: { fact: '岁差周期约 25772 年（约 26000 年）', wiki: 'Axial_precession' },
    occultation: { fact: '小行星掩星持续几秒到几十秒，可用来测小行星形状', wiki: 'Occultation' },
    eclipsing_binary: { fact: '大陵五周期 2.867 天；食甚时亮度从 2.1 等降到 3.4 等', wiki: 'Eclipsing_binary' }
  };
  for (var ei = 0; ei < LIST.length; ei++) { var exf = EXTRA[LIST[ei].id]; if (exf) { LIST[ei].fact = exf.fact; LIST[ei].wiki = exf.wiki; } }
  LIST.push(
    { id: 'aberration', t: '光行差', tag: '恒星 · 观测', draw: drawAberration,
      desc: '地球以约 30 km/s 绕日运动，所以望远镜必须稍微向运动方向倾斜一点，才能让斜落下来的星光落到目镜中央——星星看起来朝地球运动方向偏移了约 20.5″。1728 年布拉德利在研究恒星年周视差时发现了它。',
      pts: ['偏移角 α ≈ v/c ≈ 20.5″（v 为地球公转速度）', '与恒星距离无关，是地球运动造成的“视差”', '天文学上由此第一次直接证明了地球在运动'],
      fact: 'α ≈ v/c = 20.5″（地球公转速度 29.8 km/s）', wiki: 'Aberration_of_light' },
    { id: 'celestial', t: '黄道与天球', tag: '天球坐标', draw: drawCelestial,
      desc: '太阳在一年里于恒星背景上走完一整圈，这条路径叫黄道；它与天赤道（地球赤道在天球上的投影）成 23.44° 夹角。黄道与天赤道的两个交点就是春分点和秋分点。',
      pts: ['黄道 = 太阳周年视运动路径，是地球公转的反映', '黄赤交角 23.44°，也是四季的直接原因', '太阳沿黄道经过的 13 个星座 → 黄道星座'],
      fact: '黄赤交角 23.44°；太阳在黄道上每天东移约 1°', wiki: 'Ecliptic' },
    { id: 'hubble', t: '哈勃定律 · 宇宙膨胀', tag: '宇宙学', draw: drawHubble,
      desc: '远处的星系都在远离我们，而且越远退行越快：v = H₀·d。这不是我们位于宇宙中心，而是整个空间在均匀膨胀。',
      pts: ['H₀ ≈ 67–73 km/s/Mpc（不同测量方法略有差别）', '哈勃 1929 年发表；勒梅特更早提出宇宙膨胀', '由此反推：约 138 亿年前宇宙从极热极密的状态开始（大爆炸）'],
      fact: 'v = H₀ d：每远离 1 Mpc（326 万光年），退行速度约增加 70 km/s', wiki: 'Hubble%27s_law' },
    { id: 'roche', t: '洛希极限', tag: '引力 · 潮汐', draw: drawRoche,
      desc: '当卫星靠近大质量天体到一定程度，引潮力超过它自身的引力，卫星就会被撕碎。这个临界距离叫洛希极限。土星环、苏梅克–列维 9 号彗星的碎裂都是例子。',
      pts: ['流体洛希极限 d ≈ 2.44 Rₚ (ρₚ/ρₘ)^{1/3}', '刚体卫星的极限更近，约 1.26 Rₚ (ρₚ/ρₘ)^{1/3}', '土星主环带约 1.2–2.3 个土星半径，大体在洛希极限以内'],
      fact: '土星主环带约在 1.2–2.3 个土星半径内；环的厚度只有约 10–100 米', wiki: 'Roche_limit' },
    { id: 'sling', t: '引力弹弓', tag: '轨道 · 探测', draw: drawSling,
      desc: '探测器从行星身旁掠过时，在行星参考系里轨道被“弯”了一下；回到太阳参考系，就可能借走一点行星公转的动能，速度增大——这就是引力弹弓（引力助推）。',
      pts: ['旅行者 1/2 号借木星、土星加速，随后飞向星际空间', '不是凭空得能量：行星被“偷走”极微小的轨道能量', '从行星前方还是后方掠过，决定了加速还是减速'],
      fact: '旅行者 1 号 1979 年借木星加速，1980 年再借土星引力飞向太阳系外', wiki: 'Gravity_assist' },
    { id: 'hr', t: '赫罗图 · 恒星演化', tag: '恒星', draw: drawHR,
      desc: '把恒星按「表面温度—光度」画在一张图上就是赫罗图：90% 的恒星落在从左上到右下的主序带上，红巨星在右上，白矮星在左下。一颗类太阳恒星会沿演化轨迹离开主序带，膨胀成红巨星，最后留下白矮星。',
      pts: ['主序带：质量越大越亮、寿命越短（大质量恒星只有几百万年）', '太阳约 46 亿岁，主序寿命约 100 亿年', '赫罗图是恒星物理学的“地图”'],
      fact: '太阳光度 1 L☉、表面 5772 K；天狼星约 25 L☉、9940 K', wiki: 'Hertzsprung%E2%80%93Russell_diagram' }
  );

  /* ===== M4 新增：太阳系与动力学（phen-m4-a） ===== */
  LIST.push.apply(LIST, [
  /* ---------- 1. 水星近日点进动 ---------- */
  { id: 'mercury_precession', t: '水星近日点进动', tag: '广义相对论',
    desc: '水星的椭圆轨道并不是固定不变的：轨道上离太阳最近的那一点（近日点）会绕着太阳缓慢转动，这叫近日点进动。观测发现，水星近日点每世纪比牛顿引力（其他行星的摄动）算出来的多转了约 43 角秒。爱因斯坦的广义相对论用太阳附近时空的弯曲解释了这多出来的 43″，成为该理论最早、最经典的验证之一。',
    pts: ['总进动约 574″/世纪（相对恒星背景），其中约 531.6″ 来自其他行星的引力摄动', '剩下约 43″/世纪 牛顿力学解释不了，广义相对论算出的结果与观测吻合', '按 43″/世纪推算，近日点转一整圈约需 300 万年；动画中的进动被极度夸大'],
    fact: '每世纪约 43″（0.012°）；近日点转一圈约需 300 万年',
    wiki: 'Tests_of_general_relativity',
    draw: function (c, t) {
      bg(c); starfield(c, 241, 40);
      var a = 150, e = 0.206, k = 0.5, sx = 240, sy = 121;          // k：轨道面的倾斜投影（y 方向压缩）
      var T = 2.6, Tp = 52, w0 = 0.55, dw = TAU * T / Tp;           // 公转周期 / 进动周期（秒）· dw：每圈近日点转过的角度
      var rp = a * (1 - e), s1 = Math.sqrt(1 + e), s2 = Math.sqrt(1 - e);
      function kepler(M) { var E = M + e * Math.sin(M); for (var i = 0; i < 6; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); return E; }
      function at(tt) {                                             // 行星在 tt 时刻的屏幕坐标（开普勒运动 + 进动）
        var M = ((TAU * tt / T) % TAU + TAU) % TAU, E = kepler(M), nu = 2 * Math.atan2(s1 * Math.sin(E / 2), s2 * Math.cos(E / 2));
        var r = a * (1 - e * Math.cos(E)), w = w0 + TAU * tt / Tp;
        return [sx + r * Math.cos(w + nu), sy - r * Math.sin(w + nu) * k];
      }
      function orbit(w, col, lw) {                                  // 近日点方向为 w 的椭圆轨道
        c.save(); c.beginPath();
        for (var i = 0; i <= 120; i++) {
          var E = TAU * i / 120, nu = 2 * Math.atan2(s1 * Math.sin(E / 2), s2 * Math.cos(E / 2)), r = a * (1 - e * Math.cos(E));
          var x = sx + r * Math.cos(w + nu), y = sy - r * Math.sin(w + nu) * k;
          if (i) c.lineTo(x, y); else c.moveTo(x, y);
        }
        c.closePath(); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); c.restore();
      }
      var w = w0 + TAU * t / Tp, j, i;
      // 玫瑰线底图：近日点方向每隔 30° 的轨道
      for (j = 0; j < 12; j++) orbit(j * TAU / 12, 'rgba(120,160,220,.09)', 1);
      // 前几圈的轨道（拖尾，越早越淡）
      for (j = 4; j >= 1; j--) orbit(w - j * dw, 'rgba(255,210,122,' + (0.30 - j * 0.06) + ')', 1);
      // 长轴
      c.save(); c.strokeStyle = 'rgba(255,210,122,.28)'; c.lineWidth = 1; c.setLineDash([3, 4]);
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx - a * (1 + e) * Math.cos(w), sy + a * (1 + e) * Math.sin(w) * k); c.stroke(); c.restore();
      orbit(w, 'rgba(255,210,122,.92)', 1.7);
      // 近日点走过的位置（每公转一圈留一个点）
      for (j = 16; j >= 1; j--) { var wj = w - j * dw; disc(c, sx + rp * Math.cos(wj), sy - rp * Math.sin(wj) * k, 1.3, 'rgba(255,156,106,' + (0.8 * (1 - j / 17)) + ')'); }
      // 进动方向箭头
      var th1 = w + 0.5, ax = sx + rp * Math.cos(th1), ay = sy - rp * Math.sin(th1) * k;
      var ph = Math.atan2(-Math.cos(th1) * k, -Math.sin(th1)), ux = Math.cos(ph), uy = Math.sin(ph);
      c.save(); c.strokeStyle = 'rgba(255,156,106,.9)'; c.lineWidth = 1.5;
      c.beginPath(); c.ellipse(sx, sy, rp, rp * k, 0, -th1, -(w + 0.16)); c.stroke();
      c.beginPath(); c.moveTo(ax + ux * 6, ay + uy * 6); c.lineTo(ax - ux * 2 - uy * 3.6, ay - uy * 2 + ux * 3.6); c.lineTo(ax - ux * 2 + uy * 3.6, ay - uy * 2 - ux * 3.6);
      c.closePath(); c.fillStyle = 'rgba(255,156,106,.9)'; c.fill(); c.restore();
      // 太阳
      sunAt(c, sx, sy, 12); text(c, '太阳', sx, sy + 27, gold, 10, 'center');
      // 近日点
      var px = sx + rp * Math.cos(w), py = sy - rp * Math.sin(w) * k;
      glow(c, px, py, 13, 'rgba(255,156,106,.65)'); disc(c, px, py, 3.6, orange);
      text(c, '近日点', sx + (rp + 24) * Math.cos(w), sy - (rp + 24) * Math.sin(w) * k, orange, 11, 'center', '700');
      // 水星 + 拖尾
      for (i = 26; i >= 1; i--) { var q = at(t - i * 0.03); disc(c, q[0], q[1], 1.5, 'rgba(230,220,205,' + (0.55 * (1 - i / 27)) + ')'); }
      var p = at(t);
      glow(c, p[0], p[1], 13, 'rgba(225,215,200,.55)'); disc(c, p[0], p[1], 4.2, '#d8cfc2');
      text(c, '水星', p[0] + 9, p[1] - 9, '#e6dccf', 10);
      text(c, '近日点进动', 14, 18, gold, 13, 'left', '700');
      text(c, '每世纪 43″', W - 14, 18, gold, 15, 'right', '700');
      text(c, '广义相对论解释的额外进动', W - 14, 37, txtc, 10, 'right');
      text(c, '椭圆轨道缓慢旋转 · 近日点绕太阳转圈（图中进动幅度极度夸大）', W / 2, H - 10, dim, 11, 'center');
    } },

  /* ---------- 2. 潮汐锁定 ---------- */
  { id: 'tidal_locking', t: '潮汐锁定', tag: '地月系统',
    desc: '月球绕地球公转时，始终用同一面朝着我们——因为它的自转周期恰好等于公转周期，都是 27.3 天，这叫同步自转，也叫潮汐锁定。早期月球转得更快，地球的引潮力把月球拉出隆起，隆起像刹车一样拖慢它的自转，直到“被拉住”的那一面永远朝向地球。',
    pts: ['月球自转一圈 = 公转一圈 = 27.32 天（恒星月）', '潮汐锁定很普遍：木星、土星的大多数大卫星，以及冥王星与卡戎，都被锁定', '月球轨道是椭圆，会轻微左右“摇头”（天平动），所以地球能看到约 59% 的月面'],
    fact: '自转周期 = 公转周期 = 27.32 天；地球只能看到月球表面的约 59%',
    wiki: 'Tidal_locking',
    draw: function (c, t) {
      bg(c); starfield(c, 251, 34);
      var ex = 138, ey = 116, R = 78, rm = 18, T = 9, th = TAU * t / T - 2.2;   // 从北极上方看：月球逆时针公转
      function moon(x, y, r, ang, shade) {                                       // ang：朝向地球的方向；脸的“头顶”指向地球
        c.save(); c.translate(x, y); c.rotate(ang);
        disc(c, 0, 0, r, '#cfd8ea');
        if (shade) {
          c.beginPath(); c.arc(0, 0, r, Math.PI / 2, Math.PI * 1.5); c.closePath(); c.fillStyle = 'rgba(52,66,98,.42)'; c.fill();   // 背面稍暗
          disc(c, -0.52 * r, 0.34 * r, 0.13 * r, 'rgba(60,74,104,.6)'); disc(c, -0.6 * r, -0.3 * r, 0.10 * r, 'rgba(60,74,104,.6)');
          disc(c, -0.22 * r, -0.66 * r, 0.11 * r, 'rgba(60,74,104,.55)'); disc(c, -0.2 * r, 0.64 * r, 0.09 * r, 'rgba(60,74,104,.55)');
        }
        disc(c, 0.36 * r, -0.36 * r, 0.15 * r, '#27324c'); disc(c, 0.36 * r, 0.36 * r, 0.15 * r, '#27324c');                         // 眼睛
        c.beginPath(); c.arc(0.42 * r, 0, 0.62 * r, Math.PI - 0.62, Math.PI + 0.62); c.strokeStyle = '#27324c'; c.lineWidth = Math.max(1, r * 0.1); c.lineCap = 'round'; c.stroke();   // 嘴
        c.restore();
      }
      ring(c, ex, ey, R, 'rgba(120,160,220,.26)', 1, [2, 4]);
      glow(c, ex, ey, 36, 'rgba(100,170,255,.3)'); disc(c, ex, ey, 20, '#3d7de0');
      disc(c, ex - 6, ey - 5, 6, 'rgba(120,205,150,.6)'); disc(c, ex + 7, ey + 6, 4.5, 'rgba(120,205,150,.55)'); disc(c, ex + 5, ey - 9, 3, 'rgba(120,205,150,.5)');
      text(c, '地球', ex, ey - 30, sky, 10, 'center');
      var mx = ex + R * Math.cos(th), my = ey - R * Math.sin(th);
      var ux = (ex - mx) / R, uy = (ey - my) / R, ang = Math.atan2(uy, ux);
      // 指向远处恒星的参考线（方向固定）
      var rx = 0.7071, ry = -0.7071;
      c.save(); c.strokeStyle = 'rgba(234,242,255,.45)'; c.lineWidth = 1; c.setLineDash([2, 3]);
      c.beginPath(); c.moveTo(mx + rx * (rm + 3), my + ry * (rm + 3)); c.lineTo(mx + rx * (rm + 22), my + ry * (rm + 22)); c.stroke(); c.restore();
      glow(c, mx + rx * (rm + 26), my + ry * (rm + 26), 7, 'rgba(255,240,200,.7)'); disc(c, mx + rx * (rm + 26), my + ry * (rm + 26), 1.8, '#fff2c0');
      // 月球 → 地球：同一面始终朝向地球
      c.save(); c.strokeStyle = 'rgba(255,156,106,.55)'; c.lineWidth = 1.2; c.setLineDash([3, 4]);
      c.beginPath(); c.moveTo(mx + ux * (rm + 11), my + uy * (rm + 11)); c.lineTo(ex - ux * 24, ey - uy * 24); c.stroke(); c.restore();
      glow(c, mx, my, rm + 12, 'rgba(210,220,255,.3)');
      moon(mx, my, rm, ang, true);
      c.save(); c.translate(mx, my); c.rotate(ang); c.beginPath(); c.moveTo(rm + 10, 0); c.lineTo(rm + 2, -3.6); c.lineTo(rm + 2, 3.6); c.closePath(); c.fillStyle = orange; c.fill(); c.restore();
      var dd = Math.abs(Math.atan2(Math.sin(Math.atan2(-uy, -ux) - Math.atan2(ry, rx)), Math.cos(Math.atan2(-uy, -ux) - Math.atan2(ry, rx))));
      c.save(); c.globalAlpha = Math.max(0, Math.min(1, (dd - 0.55) / 0.3));          // 与参考线重合时淡出，避免压字
      text(c, '月球', mx - ux * (rm + 13), my - uy * (rm + 13), '#cfe0ff', 10, 'center'); c.restore();
      text(c, '第 ' + ((((t / T) % 1) + 1) % 1 * 27.32).toFixed(1) + ' 天', 14, 18, txtc, 11);
      // 从地球看
      text(c, '从地球看', 356, 26, txtc, 11, 'center');
      glow(c, 356, 84, 60, 'rgba(210,220,255,.22)');
      moon(356, 84, 34, -Math.PI / 2, false);
      text(c, '永远是同一张“脸”', 356, 134, gold, 12, 'center', '700');
      text(c, '自转 1 圈 = 公转 1 圈', 356, 160, white, 12, 'center');
      text(c, '周期 27.3 天（恒星月）', 356, 180, sky, 11, 'center');
      c.save(); c.strokeStyle = 'rgba(234,242,255,.45)'; c.lineWidth = 1; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(306, 203); c.lineTo(330, 203); c.stroke(); c.restore();
      disc(c, 336, 203, 1.8, '#fff2c0'); text(c, '指向远处恒星（参考方向）', 344, 203, dim, 10);
      text(c, '引潮力把月球自转“刹车”到与公转同步 → 潮汐锁定', W / 2, H - 10, dim, 11, 'center');
    } },

  /* ---------- 3. 双星绕质心 ---------- */
  { id: 'barycenter', t: '双星绕质心', tag: '恒星 · 轨道',
    desc: '两颗相互绕转的恒星，并不是谁绕着谁转，而是都绕着它们的共同质心转——质心就是两颗星质量的“平衡点”。质量大的星离质心近、轨道小，质量小的星离质心远、轨道大；两者始终位于质心两侧，连线穿过质心。',
    pts: ['M₁·r₁ = M₂·r₂：两颗星到质心的距离与各自的质量成反比', '没有外力时质心静止（或匀速直线运动），所以双星在天空中看起来一起移动', '地月系统的质心在地球内部；太阳–木星的质心在太阳表面之外'],
    fact: '地月质心距地心约 4670 km（约 0.73 个地球半径）；太阳–木星质心在太阳表面外约 7% 太阳半径处',
    wiki: 'Barycenter_(astronomy)',
    draw: function (c, t) {
      bg(c); starfield(c, 263, 36);
      var cx = 146, cy = 120, r1 = 32, r2 = 64, T = 8, th = TAU * t / T;          // M₁ = 2 M₂ → r₁ : r₂ = 1 : 2
      var ux = Math.cos(th), uy = -Math.sin(th), i;
      var x1 = cx + r1 * ux, y1 = cy + r1 * uy, x2 = cx - r2 * ux, y2 = cy - r2 * uy;
      ring(c, cx, cy, r1, 'rgba(255,210,122,.28)', 1, [2, 4]);
      ring(c, cx, cy, r2, 'rgba(121,184,255,.28)', 1, [2, 4]);
      for (i = 16; i >= 1; i--) {                                                   // 拖尾
        var a = th - i * 0.075, al = 0.55 * (1 - i / 17);
        disc(c, cx + r1 * Math.cos(a), cy - r1 * Math.sin(a), 1.5, 'rgba(255,210,122,' + al + ')');
        disc(c, cx - r2 * Math.cos(a), cy + r2 * Math.sin(a), 1.5, 'rgba(121,184,255,' + al + ')');
      }
      // 两星连线（始终过质心）
      c.save(); c.strokeStyle = 'rgba(234,242,255,.38)'; c.lineWidth = 1; c.setLineDash([4, 3]);
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore();
      // 质心（不动）
      ring(c, cx, cy, 3.4, white, 1.2);
      c.strokeStyle = white; c.lineWidth = 1.3; c.beginPath(); c.moveTo(cx - 7, cy); c.lineTo(cx + 7, cy); c.moveTo(cx, cy - 7); c.lineTo(cx, cy + 7); c.stroke();
      c.save(); c.globalAlpha = Math.max(0, Math.min(1, (cy + 28 - y1) / 6));              // 大星转到下方时淡出，避免与它的标注压字
      text(c, '质心 · 不动', cx, cy + 17, white, 10, 'center'); c.restore();
      text(c, 'r₁', cx + r1 * ux * 0.5 + uy * 10, cy + r1 * uy * 0.5 - ux * 10, gold, 10, 'center', '700');
      text(c, 'r₂', cx - r2 * ux * 0.5 + uy * 10, cy - r2 * uy * 0.5 - ux * 10, blue, 10, 'center', '700');
      // 两颗星
      glow(c, x1, y1, 34, 'rgba(255,210,120,.42)'); disc(c, x1, y1, 12.5, '#ffdf8f'); disc(c, x1, y1, 8.5, '#fff3c4');
      glow(c, x2, y2, 24, 'rgba(140,190,255,.42)'); disc(c, x2, y2, 7.5, '#9cc6ff'); disc(c, x2, y2, 4.8, '#e3f0ff');
      text(c, 'M₁（质量大）', x1 + ux * 47, y1 + uy * 47, gold, 10, 'center');                 // 大星的标注始终放在它的外侧
      text(c, 'M₂（质量小）', x2, y2 - 19, blue, 10, 'center');
      // 右侧说明
      text(c, 'M₁ · r₁ = M₂ · r₂', 362, 44, gold, 15, 'center', '700');
      text(c, '质量越大，离质心越近、轨道越小', 362, 72, white, 11, 'center');
      text(c, '两颗星始终在质心两侧', 362, 92, txtc, 11, 'center');
      c.save(); c.strokeStyle = 'rgba(120,160,220,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(282, 112); c.lineTo(442, 112); c.stroke(); c.restore();
      text(c, '地月系统：质心在地球内部', 362, 134, sky, 11, 'center');
      text(c, '太阳–木星：质心在太阳表面外', 362, 156, sky, 11, 'center');
      text(c, '两颗星都绕共同质心转 · 质心本身不动', W / 2, H - 10, dim, 11, 'center');
    } },

  /* ---------- 4. 拉格朗日点 ---------- */
  { id: 'lagrange', t: '拉格朗日点', tag: '天体力学',
    desc: '在两个大天体（如太阳和地球）的引力与离心力共同作用下，轨道平面上有 5 个特殊的平衡点——拉格朗日点 L1–L5。放在那里的小物体能与两个大天体保持相对静止、一起绕转。L1、L2、L3 在两个天体的连线上，是不稳定平衡；L4、L5 与两个天体构成等边三角形，是稳定平衡。',
    pts: ['L1 位于地球内侧约 150 万 km：太阳观测卫星 SOHO、DSCOVR 驻留于此', 'L2 位于地球背日侧约 150 万 km：韦布空间望远镜、盖亚、普朗克卫星在这里', 'L4、L5 在地球轨道前后各 60°：木星轨道上聚集着数千颗“特洛伊”小行星'],
    fact: '日地 L1、L2 距地球约 150 万 km（约 0.01 AU）；L4、L5 与日、地成等边三角形',
    wiki: 'Lagrange_point',
    draw: function (c, t) {
      bg(c); starfield(c, 277, 34);
      var cx = 190, cy = 122, R = 76, T = 30, th = TAU * t / T + 0.5, green = '#9fe3a0';
      function pol(ang, r) { return [cx + r * Math.cos(ang), cy - r * Math.sin(ang)]; }
      var ux = Math.cos(th), uy = -Math.sin(th);
      var E = pol(th, R), L1 = pol(th, R * 0.74), L2 = pol(th, R * 1.2), L3 = pol(th + Math.PI, R * 1.02), L4 = pol(th + Math.PI / 3, R), L5 = pol(th - Math.PI / 3, R);
      ring(c, cx, cy, R, 'rgba(120,160,220,.28)', 1, [2, 4]);
      // L1–L3 共线；L4/L5 与日、地成等边三角形
      c.save(); c.lineWidth = 1; c.setLineDash([3, 4]);
      c.strokeStyle = 'rgba(255,156,106,.3)'; c.beginPath(); c.moveTo(L3[0], L3[1]); c.lineTo(L2[0], L2[1]); c.stroke();
      c.strokeStyle = 'rgba(159,227,160,.32)'; c.beginPath(); c.moveTo(cx, cy); c.lineTo(L4[0], L4[1]); c.lineTo(E[0], E[1]); c.moveTo(cx, cy); c.lineTo(L5[0], L5[1]); c.lineTo(E[0], E[1]); c.stroke();
      c.restore();
      c.save(); c.strokeStyle = 'rgba(159,227,160,.55)'; c.lineWidth = 1;
      c.beginPath(); c.arc(cx, cy, 20, -(th + Math.PI / 3), -th); c.stroke();
      c.beginPath(); c.arc(cx, cy, 20, -th, -(th - Math.PI / 3)); c.stroke(); c.restore();
      var a4 = pol(th + Math.PI / 6, 32), a5 = pol(th - Math.PI / 6, 32);
      text(c, '60°', a4[0], a4[1], green, 9, 'center'); text(c, '60°', a5[0], a5[1], green, 9, 'center');
      sunAt(c, cx, cy, 13);
      glow(c, E[0], E[1], 22, 'rgba(100,170,255,.35)'); disc(c, E[0], E[1], 7, '#3d7de0');
      text(c, '地球', E[0] - uy * 15, E[1] + ux * 15, sky, 10, 'center');
      // 特洛伊小天体：在 L4 / L5 附近摆动（随地球一起绕转）
      function trojan(base, amp, ph0, rad) {
        for (var k = 9; k >= 0; k--) {
          var tt = t - k * 0.09, ph = TAU * tt / 7 + ph0, P = pol(TAU * tt / T + 0.5 + base + amp * Math.sin(ph), R * (1 + rad * Math.cos(ph)));
          if (k) disc(c, P[0], P[1], 1.2, 'rgba(200,225,190,' + (0.5 * (1 - k / 10)) + ')');
          else { glow(c, P[0], P[1], 9, 'rgba(190,230,180,.6)'); disc(c, P[0], P[1], 2.3, '#d9eccf'); }
        }
      }
      trojan(Math.PI / 3, 0.20, 0, 0.045); trojan(Math.PI / 3, 0.10, 2.3, 0.03); trojan(Math.PI / 3, 0.13, 4.1, -0.03);
      trojan(-Math.PI / 3, 0.16, 1.2, 0.04); trojan(-Math.PI / 3, 0.09, 3.6, -0.025);
      // L2 附近的晕轨道（韦布望远镜）
      var ha = TAU * t / 2.6;
      ring(c, L2[0], L2[1], 6.5, 'rgba(234,242,255,.2)', 1); disc(c, L2[0] + 6.5 * Math.cos(ha), L2[1] + 6.5 * Math.sin(ha), 1.5, white);
      // 5 个点
      var pts = [L1, L2, L3, L4, L5], names = ['L1', 'L2', 'L3', 'L4', 'L5'], cols = [orange, orange, orange, green, green];
      var offs = [[uy * 13, -ux * 13], [ux * 15, uy * 15], [-ux * 15, -uy * 15], [Math.cos(th + Math.PI / 3) * 15, -Math.sin(th + Math.PI / 3) * 15], [Math.cos(th - Math.PI / 3) * 15, -Math.sin(th - Math.PI / 3) * 15]];
      for (var i = 0; i < 5; i++) {
        ring(c, pts[i][0], pts[i][1], 4.2, cols[i], 1.3); disc(c, pts[i][0], pts[i][1], 1.7, cols[i]);
        text(c, names[i], pts[i][0] + offs[i][0], pts[i][1] + offs[i][1], cols[i], 10, 'center', '700');
      }
      text(c, '拉格朗日点 L1–L5', 14, 18, gold, 13, 'left', '700');
      var x = 322;
      ring(c, x, 104, 4.2, orange, 1.3); text(c, 'L1  地球内侧 150 万 km', x + 11, 104, orange, 10.5);
      ring(c, x, 123, 4.2, orange, 1.3); text(c, 'L2  地球背日侧 150 万 km', x + 11, 123, orange, 10.5);
      ring(c, x, 142, 4.2, orange, 1.3); text(c, 'L3  太阳另一侧', x + 11, 142, orange, 10.5);
      ring(c, x, 161, 4.2, green, 1.3); text(c, 'L4 · L5  前后 60°，稳定', x + 11, 161, green, 10.5);
      text(c, 'L1–L3 不稳定，需定期修正轨道', x - 5, 182, dim, 10);
      text(c, 'L4 / L5 附近的小天体可长期停留', x - 5, 198, dim, 10);
      text(c, 'L1 / L2 的距离已夸大（真实约为日地距离的 1%）', W / 2, H - 10, dim, 11, 'center');
    } },

  /* ---------- 5. 轨道共振 ---------- */
  { id: 'resonance', t: '轨道共振', tag: '天体力学',
    desc: '当两个天体的公转周期成简单的整数比时，它们的引力作用会周期性地重复，把轨道“锁定”在这种状态，这就是轨道共振。冥王星与海王星的周期比是 2:3：海王星转 3 圈，冥王星正好转 2 圈。于是冥王星每次过近日点时，海王星总在远处，两星永远不会相撞。',
    pts: ['海王星 164.8 年、冥王星 247.9 年，周期比 2:3，约每 495 年重复一次相对位置', '冥王星近日点（29.7 AU）比海王星轨道（30.1 AU）还靠内，但两星最近也相隔约 17 AU', '木卫一、木卫二、木卫三构成 1:2:4 拉普拉斯共振；小行星带在 3:1、2:1 处被“清空”成柯克伍德空隙'],
    fact: '海王星 3 圈 ≈ 冥王星 2 圈 ≈ 495 年；两星最近相距约 17 AU',
    wiki: 'Orbital_resonance',
    draw: function (c, t) {
      bg(c); starfield(c, 283, 30);
      var cx = 122, cy = 118, S = 1.5, aN = 30.07, aP = 39.48, e = 0.2488;          // 1 AU = 1.5 px；近日点方向朝右
      var TN = 6, TP = 9, d0 = 57 * Math.PI / 180, lamC = 204.1 * Math.PI / 180;    // d0：冥王星过近日点时海王星领先 57°；lamC：两星对齐的方位
      var s1 = Math.sqrt(1 + e), s2 = Math.sqrt(1 - e), i;
      var M = (TAU * t / TP) % TAU, E = M + e * Math.sin(M);
      for (i = 0; i < 7; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      var nu = 2 * Math.atan2(s1 * Math.sin(E / 2), s2 * Math.cos(E / 2)), r = aP * (1 - e * Math.cos(E));
      var px = cx + S * r * Math.cos(nu), py = cy - S * r * Math.sin(nu);            // 冥王星
      var thN = d0 + TAU * t / TN, nx = cx + S * aN * Math.cos(thN), ny = cy - S * aN * Math.sin(thN);   // 海王星
      var d = Math.hypot(r * Math.cos(nu) - aN * Math.cos(thN), r * Math.sin(nu) - aN * Math.sin(thN));
      var dl = Math.atan2(Math.sin(thN - nu), Math.cos(thN - nu)), align = Math.abs(dl);
      var hl = Math.max(0, 1 - align / 0.35), Mw = M > Math.PI ? M - TAU : M, peri = Math.max(0, 1 - Math.abs(Mw) / 0.5);
      // 轨道
      ring(c, cx, cy, aN * S, 'rgba(121,184,255,.5)', 1.2);
      c.save(); c.beginPath(); c.ellipse(cx - aP * e * S, cy, aP * S, aP * S * Math.sqrt(1 - e * e), 0, 0, TAU);
      c.strokeStyle = 'rgba(255,156,106,.55)'; c.lineWidth = 1.2; c.stroke(); c.restore();
      // 对齐方向（每 495 年重复）
      var lx = cx + 84 * Math.cos(lamC), ly = cy - 84 * Math.sin(lamC);
      c.save(); c.strokeStyle = 'rgba(255,210,122,' + (0.28 + 0.62 * hl) + ')'; c.lineWidth = 1 + hl; c.setLineDash([4, 4]);
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(lx, ly); c.stroke(); c.restore();
      text(c, hl > 0.5 ? '★ 对齐' : '对齐方向', lx - 6, ly + 12, hl > 0.5 ? '#fff2c0' : gold, 10, 'center', hl > 0.5 ? '700' : '500');
      // 近日点
      c.save(); c.strokeStyle = 'rgba(255,156,106,' + (0.5 + 0.5 * peri) + ')'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(cx + aP * (1 - e) * S, cy - 5); c.lineTo(cx + aP * (1 - e) * S, cy + 5); c.stroke(); c.restore();
      text(c, '近日点', 148, 118, orange, 9, 'center');
      // 两星连线
      c.save(); c.strokeStyle = 'rgba(234,242,255,' + (0.16 + 0.5 * hl) + ')'; c.lineWidth = 1; c.beginPath(); c.moveTo(nx, ny); c.lineTo(px, py); c.stroke(); c.restore();
      sunAt(c, cx, cy, 8);
      glow(c, nx, ny, 14, 'rgba(121,184,255,.6)'); disc(c, nx, ny, 4.6, '#6fb0ff');
      text(c, '海王星', nx + 7, ny - 8, blue, 10);
      glow(c, px, py, 10, 'rgba(255,200,170,.6)'); disc(c, px, py, 3.2, '#f0d2b8');
      text(c, '冥王星', px + 8, py + 10, '#f3c9ad', 10);
      // 右侧：圈数进度与距离
      var X = 262, uu = (((t / (3 * TN)) % 1) + 1) % 1;
      function pip(x, y, f, col) {
        ring(c, x, y, 5, 'rgba(120,160,220,.35)', 1.2);
        if (f > 0) { c.save(); c.beginPath(); c.arc(x, y, 5, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, f)); c.strokeStyle = col; c.lineWidth = 2.2; c.stroke(); c.restore(); }
        if (f >= 1) disc(c, x, y, 2.4, col);
      }
      text(c, '3 : 2 轨道共振', 362, 28, gold, 15, 'center', '700');
      text(c, '海王星  164.8 年 / 圈', X, 60, blue, 11);
      text(c, '冥王星  247.9 年 / 圈', X, 84, orange, 11);
      for (i = 0; i < 3; i++) pip(404 + i * 15, 60, uu * 3 - i, blue);
      for (i = 0; i < 2; i++) pip(404 + i * 15, 84, uu * 2 - i, orange);
      text(c, '3 圈', 447, 60, blue, 10); text(c, '2 圈', 447, 84, orange, 10);
      c.save(); c.strokeStyle = 'rgba(120,160,220,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(X, 102); c.lineTo(462, 102); c.stroke(); c.restore();
      text(c, '两星相距', X, 122, txtc, 11); text(c, d.toFixed(1) + ' AU', X + 56, 122, white, 13, 'left', '700');
      text(c, '最近约 17 AU，不会相撞', X, 142, txtc, 11);
      text(c, '每 495 年在同一方向重新对齐', X, 166, sky, 11);
      if (peri > 0.02) { c.save(); c.globalAlpha = peri; text(c, '◆ 冥王星过近日点：海王星在 57° 外', X, 186, orange, 11, 'left', '700'); c.restore(); }
      else if (hl > 0.02) { c.save(); c.globalAlpha = hl; text(c, '★ 两星对齐（冥王星在远日点一侧）', X, 186, gold, 11, 'left', '700'); c.restore(); }
      else text(c, '冥王星过近日点时，海王星总在远处', X, 186, dim, 11);
      text(c, '冥王星近日点（29.7 AU）比海王星轨道（30.1 AU）还靠内，却永不相撞', W / 2, H - 10, dim, 11, 'center');
    } },

  /* ---------- 6. 银河系自转曲线 · 暗物质 ---------- */
  { id: 'rotation_curve', t: '银河系自转曲线 · 暗物质', tag: '星系 · 暗物质',
    desc: '把银河系里恒星和气体云绕银心的转速，按到银心的距离画出来，就得到“自转曲线”。如果星系的质量都集中在发光的部分，外围天体的速度应该像太阳系外行星那样随距离按开普勒规律下降；可实际测到的曲线在远处几乎保持平坦（约 200–230 km/s），说明星系外围有大量看不见的质量——暗物质。',
    pts: ['太阳距银心约 2.6 万光年（8 kpc），绕银心速度约 220 km/s，约 2.3 亿年转一圈', '平坦的自转曲线意味着质量随半径近似线性增加：M(r) ∝ r', '几乎所有旋涡星系都如此；星系团和引力透镜也给出暗物质存在的独立证据'],
    fact: '银河系自转速度在 8–20 kpc 处约 200–230 km/s，几乎不随半径下降',
    wiki: 'Galaxy_rotation_curve',
    draw: function (c, t) {
      bg(c); starfield(c, 293, 26);
      var x0 = 58, x1 = 446, y0 = 40, y1 = 204, Rmax = 40, Vmax = 250, R, v, i;
      function X(r) { return x0 + r / Rmax * (x1 - x0); }
      function Y(w) { return y1 - w / Vmax * (y1 - y0); }
      function vobs(r) { return 222 * (1 - Math.exp(-r / 1.8)) * (1 - 0.0011 * r); }                       // 实际观测：远处平坦
      function vvis(r) { return vobs(r) * Math.sqrt(12 / (r + 12)); }                                  // 只算可见物质：质量集中在盘内 → 开普勒下降
      function curve(f, col, lw, dash) {
        c.save(); c.beginPath();
        for (var r = 0; r <= Rmax + 1e-6; r += 0.5) { if (r) c.lineTo(X(r), Y(f(r))); else c.moveTo(X(r), Y(f(r))); }
        c.strokeStyle = col; c.lineWidth = lw; if (dash) c.setLineDash(dash); c.stroke(); c.restore();
      }
      // 网格与坐标轴
      c.save(); c.strokeStyle = 'rgba(120,160,220,.14)'; c.lineWidth = 1; c.setLineDash([2, 4]);
      for (v = 100; v <= 200; v += 100) { c.beginPath(); c.moveTo(x0, Y(v)); c.lineTo(x1, Y(v)); c.stroke(); }
      c.restore();
      c.strokeStyle = 'rgba(120,160,220,.5)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0, y1); c.lineTo(x1, y1); c.stroke();
      for (R = 10; R <= 40; R += 10) { c.beginPath(); c.moveTo(X(R), y1); c.lineTo(X(R), y1 + 4); c.stroke(); text(c, R === 40 ? '40 kpc' : '' + R, X(R), y1 + 13, dim, 10, 'center'); }
      for (v = 100; v <= 200; v += 100) { c.beginPath(); c.moveTo(x0 - 4, Y(v)); c.lineTo(x0, Y(v)); c.stroke(); text(c, '' + v, x0 - 8, Y(v), dim, 10, 'right'); }
      text(c, '速度 km/s', x0 - 30, y0 - 14, dim, 10);
      // 两条曲线之间的差值 = 暗物质的贡献
      c.save(); c.beginPath();
      for (R = 0; R <= Rmax; R += 0.5) { if (R) c.lineTo(X(R), Y(vobs(R))); else c.moveTo(X(R), Y(vobs(R))); }
      for (R = Rmax; R >= 0; R -= 0.5) c.lineTo(X(R), Y(vvis(R)));
      c.closePath(); c.fillStyle = 'rgba(150,125,255,.15)'; c.fill(); c.restore();
      curve(vvis, 'rgba(160,190,235,.8)', 1.5, [5, 4]);
      curve(vobs, gold, 2.2);
      text(c, '实际观测：远处仍约 220 km/s', X(24), Y(vobs(24)) - 12, gold, 11, 'center', '700');
      text(c, '只算可见物质', X(7.5), 118, '#a9c4ee', 10.5);
      text(c, '（开普勒下降）', X(7.5) - 6, 132, '#a9c4ee', 10.5);
      text(c, '暗物质晕', X(30), 93, '#c3b5ff', 12, 'center', '700');
      text(c, '把外围速度“托”平', X(30), 108, '#a898ee', 10, 'center');
      // 太阳
      disc(c, X(8), Y(vobs(8)), 3, '#fff2c0'); text(c, '太阳 8 kpc', X(8) + 7, Y(vobs(8)) + 12, gold, 10);
      // 沿曲线移动的测量点
      var p = (((t % 10) + 10) % 10) / 10, Rt = p < 0.86 ? Rmax * p / 0.86 : Rmax, al = Math.max(0, Math.min(1, p / 0.05, (1 - p) / 0.12));
      var tx = X(Rt), ty = Y(vobs(Rt));
      c.save(); c.globalAlpha = al; c.strokeStyle = 'rgba(255,240,200,.5)'; c.lineWidth = 1; c.setLineDash([2, 3]);
      c.beginPath(); c.moveTo(tx, y1); c.lineTo(tx, ty); c.lineTo(x0, ty); c.stroke(); c.restore();
      if (al > 0.02) {
        c.save(); c.globalAlpha = al;
        glow(c, tx, ty, 15, 'rgba(255,230,170,.75)'); disc(c, tx, ty, 4.5, '#fff2c0');
        text(c, 'R = ' + Rt.toFixed(0) + ' kpc   v = ' + vobs(Rt).toFixed(0) + ' km/s', W - 16, 22, gold, 12, 'right', '700');
        c.restore();
      }
      // 小图：各半径的绕转速度几乎相同
      var gx = 372, gy = 166, rr = [16, 31, 46], sp = 17;
      c.save(); c.beginPath(); c.ellipse(gx, gy, 50, 16, 0, 0, TAU); c.fillStyle = 'rgba(160,190,255,.10)'; c.fill(); c.strokeStyle = 'rgba(160,190,255,.24)'; c.lineWidth = 1; c.stroke(); c.restore();
      glow(c, gx, gy, 14, 'rgba(255,225,160,.55)'); disc(c, gx, gy, 3.2, '#ffe9b0');
      for (i = 0; i < 3; i++) { var a = t * sp / rr[i] + i * 2.1; disc(c, gx + rr[i] * Math.cos(a), gy + rr[i] * 0.32 * Math.sin(a), 2, i ? '#cfe0ff' : '#ffe9b0'); }
      text(c, '各半径的绕转速度几乎相同', gx, 194, txtc, 10, 'center');
      text(c, '曲线在远处保持平坦 → 星系外围存在大量暗物质', W / 2, H - 10, dim, 11, 'center');
    } }
]);
  /* ===== M4 新增：恒星与宇宙（phen-m4-b） ===== */
  LIST.push.apply(LIST, [
  /* ===== 1. 太阳黑子周期 ===== */
  { id: 'sunspot_cycle', t: '太阳黑子周期', tag: '太阳',
    desc: '太阳黑子的数量和位置有约 11 年的周期：每个周期开始时，黑子先出现在南北纬 30° 附近，随后逐渐向赤道漂移，周期结束时集中在赤道两侧。把黑子的纬度按时间画出来，形状像一只展翅的蝴蝶，所以叫「蝴蝶图」。',
    pts: ['太阳活动极大期黑子多，耀斑和日冕物质抛射也频繁；极小期则很平静', '黑子是强磁场抑制了对流形成的低温区，约 4000 K，比周围光球（约 5800 K）暗', '磁场极性每 11 年翻转一次，所以完整的磁周期是 22 年（海尔周期）'],
    fact: '太阳黑子周期平均约 11 年（短则约 9 年、长则约 14 年）；第 25 周期始于 2019 年 12 月',
    wiki: 'Solar_cycle',
    draw: (function () {
      var CYC = 8, S = null;                       // 动画：8 秒 = 11 年，两周期一循环
      function act(x) { x = x < 0 ? 0 : (x > 1 ? 1 : x); return Math.pow(Math.sin(Math.PI * Math.pow(x, 0.75)), 2.4); }
      function latOf(x) { return 27 - 21 * x; }    // 黑子出生纬度：±27° → ±6°
      function build() {
        var out = { sets: [], dots: [] }, i, j, k, s;
        function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
        for (k = 0; k < 2; k++) {
          s = 9173 + k * 7919;
          var a = [];
          for (i = 0; i < 46; i++) {
            var pb = 0.012 + 0.9 * (i + rnd() * 0.9) / 46, ac = act(pb), u1 = rnd(), u2 = rnd(), u3 = rnd(), u4 = rnd(), u5 = rnd();
            if (u1 > 0.1 + ac) continue;
            a.push({ pb: pb, life: 0.13 + 0.1 * u3, lat: (u2 < 0.5 ? 1 : -1) * (latOf(pb) + (u4 - 0.5) * 6) * Math.PI / 180, lon: u5 * TAU, size: (1.5 + 2.2 * rnd()) * (0.6 + 0.55 * ac), comp: rnd() });
          }
          out.sets.push(a);
          s = 5501 + k * 104729;
          for (j = 0; j < 2; j++) for (i = 0; i < 90; i++) {
            var pj = (i + rnd()) / 90;
            out.dots.push({ k: k, p: pj, lat: (j ? -1 : 1) * (latOf(pj) + (rnd() - 0.5) * 7), a: act(pj) * (0.45 + 0.55 * rnd()), r: 0.8 + rnd() * 0.9 });
          }
        }
        return out;
      }
      return function (c, t) {
        if (!S) S = build();
        var cx = 96, cy = 100, R = 76, X0 = 214, X1 = 462, YB = 200, HN = 46, DX = (X1 - X0) / 2;
        var yr = (t % (CYC * 2)) / CYC, k = yr < 1 ? 0 : 1, p = yr - k, ac = act(p), i, j;
        var fin = yr > 1.88 ? Math.max(0, (2 - yr) / 0.12) : 1;       // 循环末尾淡出，避免跳变
        bg(c); starfield(c, 3, 22);
        // 太阳
        glow(c, cx, cy, R * 2.05, 'rgba(255,190,90,.30)');
        var g = c.createRadialGradient(cx - 10, cy - 12, 6, cx, cy, R);
        g.addColorStop(0, '#fff8da'); g.addColorStop(0.55, '#ffe18c'); g.addColorStop(0.88, '#f8b54e'); g.addColorStop(1, '#e8943a');
        disc(c, cx, cy, R, g);
        // 纬线：赤道与 ±30°
        c.save(); c.setLineDash([2, 4]); c.lineWidth = 1;
        for (var q = -1; q <= 1; q++) {
          var yy = cy - R * 0.5 * q, hw = R * Math.cos(q * Math.PI / 6);
          c.strokeStyle = 'rgba(120,60,10,.4)'; c.beginPath(); c.moveTo(cx - hw, yy); c.lineTo(cx + hw, yy); c.stroke();
          c.strokeStyle = 'rgba(255,210,122,.3)'; c.beginPath(); c.moveTo(cx + hw, yy); c.lineTo(X0 - 28, yy); c.stroke();
        }
        c.restore();
        // 黑子（随太阳自转穿过圆面）
        function spot(lat, lon, sz, a) {
          var cl = Math.cos(lon);
          if (cl < 0.1) return;
          var x = cx + R * Math.cos(lat) * Math.sin(lon), y = cy - R * Math.sin(lat);
          c.globalAlpha = a * Math.min(1, (cl - 0.1) / 0.25);
          c.fillStyle = 'rgba(140,72,20,.9)'; c.beginPath(); c.ellipse(x, y, sz * 1.75 * cl, sz * 1.75, 0, 0, TAU); c.fill();
          c.fillStyle = '#2a1206'; c.beginPath(); c.ellipse(x, y, sz * cl, sz, 0, 0, TAU); c.fill();
          c.globalAlpha = 1;
        }
        function spots(set, pp) {
          for (var n = 0; n < set.length; n++) {
            var s = set[n], age = pp - s.pb;
            if (age <= 0 || age >= s.life) continue;
            var a = Math.sin(Math.PI * age / s.life), lon = s.lon + t * 0.8;
            spot(s.lat, lon, s.size, a);
            if (s.comp < 0.7) spot(s.lat + 0.035, lon + 0.17, s.size * 0.55, a);
            if (s.comp > 0.35 && s.comp < 0.85) spot(s.lat - 0.03, lon + 0.31, s.size * 0.4, a);
          }
        }
        spots(S.sets[k], p); spots(S.sets[1 - k], k ? p - 1 : p + 1);   // 本周期 + 上一周期残留在赤道附近的黑子
        text(c, '太阳', cx, 191, gold, 12, 'center', '700');
        text(c, '自转已放慢', cx, 206, dim, 10, 'center');
        // 蝴蝶图
        text(c, '蝴蝶图 · 黑子出现的纬度', X0, 40, gold, 11, 'left', '700');
        c.strokeStyle = 'rgba(120,160,220,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(X0, 52); c.lineTo(X0, 148); c.stroke();
        text(c, '30°N', X0 - 5, cy - R * 0.5, txtc, 10, 'right'); text(c, '0°', X0 - 5, cy, txtc, 10, 'right'); text(c, '30°S', X0 - 5, cy + R * 0.5, txtc, 10, 'right');
        for (i = 0; i < S.dots.length; i++) {
          var d = S.dots[i], x = X0 + (d.k + d.p) * DX, y = cy - R * Math.sin(d.lat * Math.PI / 180);
          var on = Math.max(0, Math.min(1, (yr - d.k - d.p) / 0.03)) * fin;
          c.fillStyle = 'rgba(255,214,140,' + (d.a * (0.15 + 0.85 * on)).toFixed(3) + ')';
          c.beginPath(); c.arc(x, y, d.r, 0, TAU); c.fill();
        }
        // 黑子数曲线
        c.strokeStyle = 'rgba(120,160,220,.35)'; c.beginPath(); c.moveTo(X0, YB); c.lineTo(X1, YB); c.stroke();
        for (var kk = 0; kk < 2; kk++) {
          c.beginPath(); c.moveTo(X0 + kk * DX, YB);
          for (j = 0; j <= 50; j++) c.lineTo(X0 + (kk + j / 50) * DX, YB - act(j / 50) * HN);
          c.lineTo(X0 + (kk + 1) * DX, YB); c.closePath(); c.fillStyle = 'rgba(255,210,122,.13)'; c.fill();
          c.beginPath();
          for (j = 0; j <= 50; j++) { if (j) c.lineTo(X0 + (kk + j / 50) * DX, YB - act(j / 50) * HN); else c.moveTo(X0 + kk * DX, YB); }
          c.strokeStyle = 'rgba(255,210,122,.9)'; c.lineWidth = 1.6; c.stroke();
        }
        text(c, '黑子数', X1 - 4, YB - HN + 7, dim, 10, 'right');
        text(c, '极大', X0 + 0.4 * DX, YB - 11, gold, 10, 'center'); text(c, '极大', X0 + 1.4 * DX, YB - 11, gold, 10, 'center');
        text(c, '0', X0, 212, dim, 10, 'center'); text(c, '11 年', X0 + DX, 212, dim, 10, 'center'); text(c, '22 年', X1, 212, dim, 10, 'center');
        // 时间游标
        var curx = X0 + yr * DX;
        c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(curx, 50); c.lineTo(curx, YB); c.stroke();
        glow(c, curx, YB - ac * HN, 12, 'rgba(255,230,170,.7)'); disc(c, curx, YB - ac * HN, 3.6, '#fff2c0');
        var st = ac > 0.72 ? '极大期：黑子多而集中' : (ac < 0.16 ? '极小期：黑子稀少' : (p < 0.4 ? '黑子在中纬度出现' : '黑子向赤道漂移'));
        text(c, '周期 ≈ 11 年 · ' + st, W - 14, 18, gold, 12, 'right', '700');
        text(c, '黑子先出现在 ±30° 附近，逐渐移向赤道，约 11 年一个周期', W / 2, H - 12, dim, 11, 'center');
      };
    })() },

  /* ===== 2. 恒星光谱 · 黑体辐射 ===== */
  { id: 'blackbody', t: '恒星光谱 · 黑体辐射', tag: '恒星 · 光谱',
    desc: '恒星近似于黑体：温度越高，辐射越强，峰值波长越短（维恩位移定律）。3000 K 的恒星峰值在近红外，看起来发红；太阳约 5800 K，峰值在可见光中部，看起来黄白；10000 K 的恒星峰值在紫外，看起来蓝白。',
    pts: ['维恩位移定律：λmax · T ≈ 2.898×10⁻³ m·K', '太阳表面约 5772 K，峰值约 502 nm；3000 K 的恒星峰值约 966 nm', '恒星光谱中的吸收线叠加在黑体连续谱上，谱线能告诉我们它的化学成分'],
    fact: 'λmax·T = 2.898×10⁻³ m·K：5800 K → 约 500 nm（可见光），10000 K → 约 290 nm（紫外）',
    wiki: 'Black-body_radiation',
    draw: function (c, t) {
      bg(c); starfield(c, 13, 14);
      var x0 = 44, x1 = 366, y0 = 48, y1 = 182, LAM = 1800;
      function X(l) { return x0 + l / LAM * (x1 - x0); }
      function Y(v) { return y1 - v * (y1 - y0); }
      function B(T, l) { var x = 1.4388e7 / (l * T); if (x > 300) return 0; return Math.pow(2.8978e6 / (T * l), 5) * 143.3 / (Math.exp(x) - 1); }
      function col(T) {                              // 黑体颜色（色温近似 + 适度加饱和）
        var k = T / 100, r, g, b;
        if (k <= 66) { r = 255; g = 99.4708025861 * Math.log(k) - 160.1195681661; b = k <= 19 ? 0 : 138.5177312231 * Math.log(k - 10) - 305.0447927307; }
        else { r = 329.698727446 * Math.pow(k - 60, -0.1332047592); g = 288.1221695283 * Math.pow(k - 60, -0.0755148492); b = 255; }
        var L = 0.2126 * r + 0.7152 * g + 0.0722 * b, s = 1.5;
        return [Math.max(0, Math.min(255, Math.round(L + (r - L) * s))), Math.max(0, Math.min(255, Math.round(L + (g - L) * s))), Math.max(0, Math.min(255, Math.round(L + (b - L) * s)))];
      }
      function cname(T) { return T < 3300 ? '橙红色' : T < 4800 ? '橙色' : T < 6200 ? '黄白色' : T < 8500 ? '白色' : '蓝白色'; }
      // 坐标轴
      c.strokeStyle = 'rgba(120,160,220,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, y0 - 6); c.lineTo(x0, y1); c.lineTo(x1 + 6, y1); c.stroke();
      c.strokeStyle = 'rgba(120,160,220,.14)'; c.beginPath(); c.moveTo(x0, Y(0.5)); c.lineTo(x1, Y(0.5)); c.moveTo(x0, Y(1)); c.lineTo(x1, Y(1)); c.stroke();
      text(c, '相对强度', 12, 36, dim, 10);
      // 可见光色带
      var sg = c.createLinearGradient(X(380), 0, X(750), 0);
      sg.addColorStop(0, '#7c4dff'); sg.addColorStop(0.18, '#3d7bff'); sg.addColorStop(0.36, '#22d3ee'); sg.addColorStop(0.52, '#34d058'); sg.addColorStop(0.68, '#fde047'); sg.addColorStop(0.84, '#fb923c'); sg.addColorStop(1, '#ef4444');
      c.fillStyle = sg; c.fillRect(X(380), y1 + 2, X(750) - X(380), 6);
      var tk = [1000, 1500];
      for (var i = 0; i < 2; i++) { c.strokeStyle = 'rgba(120,160,220,.6)'; c.beginPath(); c.moveTo(X(tk[i]), y1); c.lineTo(X(tk[i]), y1 + 11); c.stroke(); text(c, tk[i] + (i === 1 ? ' nm' : ''), X(tk[i]), y1 + 19, dim, 10, 'center'); }
      text(c, '紫外', X(190), y1 + 31, '#b9a5ff', 10, 'center'); text(c, '可见光', X(565), y1 + 31, white, 10, 'center'); text(c, '红外', X(1250), y1 + 31, orange, 10, 'center');
      // 三条参考曲线（峰值归一化）
      function curve(T, colr, lw, a) {
        c.beginPath();
        for (var l = 20; l <= LAM; l += 10) { if (l > 20) c.lineTo(X(l), Y(Math.min(1.05, B(T, l)))); else c.moveTo(X(l), Y(Math.min(1.05, B(T, l)))); }
        c.globalAlpha = a; c.strokeStyle = colr; c.lineWidth = lw; c.stroke(); c.globalAlpha = 1;
      }
      curve(3000, '#ff9c6a', 1.5, 0.85); curve(5800, '#ffe9a8', 1.5, 0.85); curve(10000, '#9cc4ff', 1.5, 0.85);
      text(c, '10000 K', 110, 36, '#9cc4ff', 10, 'right', '700');
      text(c, '5800 K', 118, 36, '#ffe9a8', 10, 'left', '700');
      text(c, '3000 K', X(966), 36, '#ff9c6a', 10, 'center', '700');
      // 维恩位移轨迹：峰值随温度移动
      c.save(); c.setLineDash([3, 4]); c.strokeStyle = 'rgba(255,255,255,.38)'; c.lineWidth = 1; c.beginPath();
      for (var l2 = 293; l2 <= LAM; l2 += 12) { if (l2 > 293) c.lineTo(X(l2), Y(Math.pow(290 / l2, 5))); else c.moveTo(X(l2), Y(Math.pow(290 / l2, 5))); }
      c.stroke(); c.restore();
      text(c, '维恩位移定律：' + 'λmax·T ≈ 2.898×10⁻³ m·K', W - 14, 18, gold, 11, 'right', '700');
      // 温度连续变化的主曲线
      var u = 0.5 - 0.5 * Math.cos(TAU * t / 16), T = 3000 * Math.pow(10000 / 3000, u), lmax = 2.8978e6 / T, rgb = col(T), css = 'rgb(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ')';
      curve(T, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',.28)', 6, 1); curve(T, '#ffffff', 1.8, 0.95);
      c.save(); c.setLineDash([2, 3]); c.strokeStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.moveTo(X(lmax), Y(1)); c.lineTo(X(lmax), y1 + 2); c.stroke(); c.restore();
      glow(c, X(lmax), Y(1), 9, 'rgba(255,255,255,.6)'); disc(c, X(lmax), Y(1), 3.2, '#ffffff');
      // 恒星
      var sx = 424, sy = 78;
      glow(c, sx, sy, 72, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',.42)');
      var g2 = c.createRadialGradient(sx - 4, sy - 5, 2, sx, sy, 25);
      g2.addColorStop(0, '#ffffff'); g2.addColorStop(0.5, css); g2.addColorStop(1, css);
      disc(c, sx, sy, 25, g2);
      text(c, 'T = ' + (Math.round(T / 10) * 10) + ' K', sx, 128, gold, 13, 'center', '700');
      text(c, 'λmax = ' + Math.round(lmax) + ' nm', sx, 147, white, 11, 'center');
      text(c, cname(T), sx, 166, css, 12, 'center', '700');
      text(c, '太阳 ≈ 5800 K', sx, 186, dim, 10, 'center');
      text(c, '温度越高，峰值越偏向短波（蓝）；温度越低越偏向长波（红）', W / 2, H - 12, dim, 11, 'center');
    } },

  /* ===== 3. 宇宙微波背景 ===== */
  { id: 'cmb', t: '宇宙微波背景', tag: '宇宙学',
    desc: '宇宙微波背景（CMB）是宇宙 38 万岁时（复合时期）发出的光：那时宇宙冷却到约 3000 K，原子形成，光不再被自由电子散射而自由传播。随着宇宙膨胀，这些光被拉长到微波波段，如今相当于 2.725 K 的黑体辐射，充满整个宇宙。',
    pts: ['1964 年彭齐亚斯和威尔逊偶然发现，1978 年获诺贝尔物理学奖', '温度起伏只有约十万分之一（ΔT/T ≈ 10⁻⁵），却是今天星系结构的“种子”', 'COBE、WMAP、普朗克卫星先后精确测量了全天温度图'],
    fact: 'CMB 温度 2.725 K（峰值波长约 1.06 mm）；起伏约 ±10⁻⁵（典型约 100 μK）；红移 z ≈ 1090',
    wiki: 'Cosmic_microwave_background',
    draw: (function () {
      var D = null, NB = 32, MX = 146, MY = 110, MA = 128, MB = 66, CS = 2, SDG = 0.45599, CDG = 0.88999;   // 银北极赤纬 27.13°
      var STOPS = [[0, 18, 46, 140], [0.2, 52, 108, 208], [0.38, 128, 170, 228], [0.5, 222, 216, 202], [0.62, 244, 196, 128], [0.8, 232, 128, 52], [1, 160, 36, 28]];
      function cmap(x) {
        for (var i = 1; i < STOPS.length; i++) if (x <= STOPS[i][0]) { var a = STOPS[i - 1], b = STOPS[i], f = (x - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f]; }
        return [160, 36, 28];
      }
      function build() {
        var s = 20240229, i, j, k, NL = 192, NP = 96, n = NL * NP, tab = new Float32Array(n), ws = [], sum = 0, sum2 = 0;
        function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
        for (i = 0; i < 28; i++) {                  // 多尺度随机波叠加：k 越大斑块越小
          var kk = 9 + 62 * Math.pow(i / 27, 1.5), th = Math.acos(2 * rnd() - 1), ph = rnd() * TAU;
          ws.push([kk * Math.sin(th) * Math.cos(ph), kk * Math.sin(th) * Math.sin(ph), kk * Math.cos(th), rnd() * TAU, 1 / Math.pow(kk, 0.55)]);
        }
        for (j = 0; j < NP; j++) {
          var phi = (j / (NP - 1) - 0.5) * Math.PI, cp = Math.cos(phi), sp = Math.sin(phi);
          for (i = 0; i < NL; i++) {
            var lam = (i / NL - 0.5) * TAU, dx = cp * Math.cos(lam), dy = cp * Math.sin(lam), v = 0;
            for (k = 0; k < ws.length; k++) { var w = ws[k]; v += w[4] * Math.cos(w[0] * dx + w[1] * dy + w[2] * sp + w[3]); }
            tab[j * NL + i] = v; sum += v; sum2 += v * v;
          }
        }
        var mean = sum / n, rms = Math.sqrt(sum2 / n - mean * mean);
        for (i = 0; i < n; i++) tab[i] = (tab[i] - mean) / rms;
        var cells = [];
        for (var gy = -MB; gy <= MB; gy += CS) for (var gx = -MA; gx <= MA; gx += CS) {
          var ex = gx / MA, ey = gy / MB, e2 = ex * ex + ey * ey;
          if (e2 > 1.08) continue;
          if (e2 > 0.998) { var f = Math.sqrt(0.998 / e2); ex *= f; ey *= f; }
          // Mollweide：ey = sinθ，2θ + sin2θ = π·sinφ；x = cosθ·λ/π（赤经向左增大）
          var th2 = Math.asin(ey), sn = -(2 * th2 + Math.sin(2 * th2)) / Math.PI, u = (0.5 - ex / (2 * Math.cos(th2))) * NL, v = (Math.asin(sn) / Math.PI + 0.5) * (NP - 1);
          cells.push({ x: MX + gx, y: MY + gy, u: u, j: Math.floor(v), f: v - Math.floor(v), s: sn, c: Math.sqrt(1 - sn * sn) });
        }
        var cols = [], lists = [];
        for (var m = 0; m < 3; m++) for (k = 0; k < NB; k++) {
          var rgb = cmap(k / (NB - 1)), bk = m * 0.33;
          cols.push('rgb(' + Math.round(rgb[0] + (58 - rgb[0]) * bk) + ',' + Math.round(rgb[1] + (36 - rgb[1]) * bk) + ',' + Math.round(rgb[2] + (30 - rgb[2]) * bk) + ')');
          lists.push([]);
        }
        return { tab: tab, NL: NL, NP: NP, cells: cells, cols: cols, lists: lists };
      }
      return function (c, t) {
        if (!D) D = build();
        bg(c); starfield(c, 29, 16);
        var NL = D.NL, NP = D.NP, tab = D.tab, cells = D.cells, lists = D.lists, shift = -t * NL / 80, i, j, q;
        // 全天温度图（Mollweide 投影，绕天极缓慢漂移）
        c.save(); c.beginPath(); c.ellipse(MX, MY, MA, MB, 0, 0, TAU); c.clip();
        for (q = 0; q < lists.length; q++) lists[q].length = 0;
        for (i = 0; i < cells.length; i++) {
          var ce = cells[i], lon = ce.u + shift; lon -= Math.floor(lon / NL) * NL;
          var ia = Math.floor(lon), fi = lon - ia, ib = ia + 1 >= NL ? 0 : ia + 1, ja = ce.j, jb = ja + 1 < NP ? ja + 1 : ja, r0 = ja * NL, r1 = jb * NL;
          var v0 = tab[r0 + ia] + (tab[r0 + ib] - tab[r0 + ia]) * fi, v1 = tab[r1 + ia] + (tab[r1 + ib] - tab[r1 + ia]) * fi, val = v0 + (v1 - v0) * ce.f;
          var sb = ce.s * SDG - ce.c * CDG * Math.sin(lon / NL * TAU - Math.PI), ab = sb < 0 ? -sb : sb;      // 银纬（银道面过图中心）
          var b = Math.floor((val * 0.22 + 0.5) * NB); b = b < 0 ? 0 : (b >= NB ? NB - 1 : b);
          lists[(ab < 0.06 ? 2 : (ab < 0.12 ? 1 : 0)) * NB + b].push(i);
        }
        for (q = 0; q < lists.length; q++) {
          var L = lists[q];
          if (!L.length) continue;
          c.fillStyle = D.cols[q]; c.beginPath();
          for (j = 0; j < L.length; j++) { var cc = cells[L[j]]; c.rect(cc.x, cc.y, CS, CS); }
          c.fill();
        }
        c.strokeStyle = 'rgba(30,50,90,.3)'; c.lineWidth = 1; c.beginPath(); c.moveTo(MX - MA, MY); c.lineTo(MX + MA, MY); c.moveTo(MX, MY - MB); c.lineTo(MX, MY + MB); c.stroke();
        c.restore();
        c.save(); c.strokeStyle = 'rgba(200,220,255,.6)'; c.lineWidth = 1.1; c.beginPath(); c.ellipse(MX, MY, MA, MB, 0, 0, TAU); c.stroke(); c.restore();
        text(c, '全天温度图 · Mollweide 投影', 16, 26, txtc, 10);
        text(c, '暗带 = 银河系前景', 16, 40, dim, 10);
        // 色标
        var bx0 = 46, bx1 = 246, by = 188, bgr = c.createLinearGradient(bx0, 0, bx1, 0);
        for (i = 0; i <= 8; i++) bgr.addColorStop(i / 8, D.cols[i * 4]);
        c.fillStyle = bgr; c.fillRect(bx0, by, bx1 - bx0, 6);
        text(c, '−200 μK', bx0, by + 17, '#8fb8ff', 10); text(c, '+200 μK', bx1, by + 17, '#ffb066', 10, 'right');
        text(c, 'ΔT（相对 2.725 K）', (bx0 + bx1) / 2, by + 17, dim, 10, 'center');
        // 2.725 K 黑体谱
        var sx0 = 298, sx1 = 462, sy0 = 72, sy1 = 158, LM = 4;
        function SX(l) { return sx0 + l / LM * (sx1 - sx0); }
        function SB(l) { var x = 14.388 / (l * 2.725); if (x > 300) return 0; return Math.pow(1.0634 / l, 5) * 143.3 / (Math.exp(x) - 1); }
        text(c, '2.725 K 的黑体谱', sx0, 44, gold, 11, 'left', '700');
        c.strokeStyle = 'rgba(120,160,220,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(sx0, sy0 - 4); c.lineTo(sx0, sy1); c.lineTo(sx1 + 4, sy1); c.stroke();
        c.beginPath(); c.moveTo(sx0, sy1);
        for (var l = 0.05; l <= LM + 0.001; l += 0.05) c.lineTo(SX(l), sy1 - SB(l) * (sy1 - sy0));
        c.lineTo(sx1, sy1); c.closePath();
        var fg = c.createLinearGradient(0, sy0, 0, sy1); fg.addColorStop(0, 'rgba(255,170,100,.4)'); fg.addColorStop(1, 'rgba(255,170,100,.03)');
        c.fillStyle = fg; c.fill();
        c.beginPath();
        for (l = 0.05; l <= LM + 0.001; l += 0.05) { if (l > 0.06) c.lineTo(SX(l), sy1 - SB(l) * (sy1 - sy0)); else c.moveTo(SX(l), sy1 - SB(l) * (sy1 - sy0)); }
        c.strokeStyle = '#ffb066'; c.lineWidth = 1.7; c.stroke();
        c.save(); c.setLineDash([2, 3]); c.strokeStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.moveTo(SX(1.0634), sy0); c.lineTo(SX(1.0634), sy1); c.stroke(); c.restore();
        text(c, '峰值 1.06 mm', SX(1.0634), 60, white, 10, 'center');
        text(c, '微波波段', SX(2.75), 114, orange, 10, 'center');
        text(c, '可见光', sx0 + 3, sy1 - 16, blue, 9); c.strokeStyle = blue; c.beginPath(); c.moveTo(sx0 + 3, sy1 - 10); c.lineTo(sx0 + 3, sy1 - 1); c.stroke();
        for (i = 1; i <= 4; i++) text(c, i === 4 ? '4 mm' : '' + i, SX(i), sy1 + 11, dim, 10, 'center');
        text(c, '0', sx0, sy1 + 11, dim, 10, 'center');
        var uu = 0.5 - 0.5 * Math.cos(TAU * t / 9), ld = 0.2 + 3.6 * uu;
        glow(c, SX(ld), sy1 - SB(ld) * (sy1 - sy0), 10, 'rgba(255,220,170,.7)'); disc(c, SX(ld), sy1 - SB(ld) * (sy1 - sy0), 3, '#fff2c0');
        text(c, '平均 2.725 K · 起伏仅约 10⁻⁵', W - 14, 18, gold, 12, 'right', '700');
        text(c, '宇宙微波背景：宇宙 38 万岁时发出的光，如今充满整个宇宙', W / 2, H - 12, dim, 11, 'center');
      };
    })() },

  /* ===== 4. 宇宙简史时间线 ===== */
  { id: 'big_bang_timeline', t: '宇宙简史时间线', tag: '宇宙学',
    desc: '宇宙约 138 亿年前从极热极密的状态开始膨胀。最初不到一秒内发生暴胀；3 分钟时合成出氢、氦和少量锂；38 万岁时原子形成、宇宙变透明，释放出今天的宇宙微波背景；约 2 亿年后第一代恒星点亮宇宙，随后星系形成并不断并合，直到今天。',
    pts: ['宇宙年龄 138 亿年（普朗克卫星 2018 年结果：137.87 ± 0.20 亿年）', '复合（38 万年）之前宇宙是不透明的“雾”，光走不远', '恒星和星系由早期的物质密度起伏在引力作用下逐渐聚集而成'],
    fact: '宇宙年龄 137.87 ± 0.20 亿年；复合发生在约 38 万年（红移 z ≈ 1090）；暴胀约在 10⁻³⁶–10⁻³² 秒',
    wiki: 'Chronology_of_the_universe',
    draw: function (c, t) {
      bg(c); starfield(c, 17, 24);
      var XS = [44, 120, 196, 272, 348, 432], AY = 138, IY = 90, T = 16, i;
      var NM = ['大爆炸', '暴胀', '复合', '第一代恒星', '星系', '现在'], TM = ['t = 0', '10⁻³⁶ 秒', '38 万年', '≈ 2 亿年', '≈ 4 亿年', '138 亿年'], TP = ['极高温', '≈10²⁷ K', '3000 K', '≈ 60 K', '≈ 30 K', '2.7 K'];
      var ST = ['大爆炸：时空从极热极密开始', '暴胀：空间瞬间膨胀 10²⁶ 倍以上', '复合：宇宙变透明，光自由传播', '第一代恒星点亮宇宙', '星系形成，并在并合中长大', '现在：138 亿年后'];
      var tau = t % T, u = Math.min(1, tau / 12), fade = tau > 14 ? Math.max(0, 1 - (tau - 14) / 1.9) : 1;
      var curx = 22 + u * 436, on = [], act = -1;
      for (i = 0; i < 6; i++) { var q = Math.max(0, Math.min(1, (curx - XS[i] + 6) / 14)); on.push(q * q * (3 - 2 * q) * fade); if (curx >= XS[i] - 6) act = i; }
      glow(c, XS[0], IY, 70 * (1 - 0.55 * u), 'rgba(255,225,170,' + (0.22 * (1 - 0.5 * u)).toFixed(3) + ')');
      // 图标
      function bang(x, y, a) {
        glow(c, x, y, 30, 'rgba(255,236,190,' + (0.25 + 0.6 * a).toFixed(3) + ')');
        c.save(); c.strokeStyle = 'rgba(255,240,200,' + (0.3 + 0.6 * a).toFixed(3) + ')'; c.lineWidth = 1.4; c.lineCap = 'round';
        for (var n = 0; n < 8; n++) { var an = n * TAU / 8 + t * 0.35, r1 = 9 + 1.5 * Math.sin(t * 2.4 + n), r2 = r1 + 6 + 6 * a; c.beginPath(); c.moveTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1); c.lineTo(x + Math.cos(an) * r2, y + Math.sin(an) * r2); c.stroke(); }
        c.restore();
        disc(c, x, y, 4.5 + 2 * a, '#fffbe8');
      }
      function infl(x, y, a) {
        ring(c, x, y, 24, 'rgba(255,210,122,' + (0.25 + 0.5 * a).toFixed(3) + ')', 1, [2, 3]);
        for (var n = 0; n < 3; n++) { var qq = (t * 0.45 + n / 3) % 1, r = 4 + 20 * qq; ring(c, x, y, r, 'rgba(255,220,150,' + (0.8 * (1 - qq) * (0.3 + 0.7 * a)).toFixed(3) + ')', 1.3); }
        for (n = 0; n < 9; n++) { var an = n * 2.399 + 0.6, rr = 5 + 14 * Math.sqrt((n + 0.5) / 9); disc(c, x + Math.cos(an) * rr, y + Math.sin(an) * rr, 1.2, 'rgba(200,225,255,' + (0.3 + 0.55 * a).toFixed(3) + ')'); }
      }
      function recomb(x, y, a) {
        var s = 77, n, px, py, r, an;
        var rnd = function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
        c.save(); c.beginPath(); c.arc(x, y, 22, 0, TAU); c.clip();
        c.fillStyle = 'rgba(222,216,202,' + (0.28 + 0.72 * a).toFixed(3) + ')'; c.fillRect(x - 23, y - 23, 46, 46);
        for (n = 0; n < 12; n++) {
          px = x + (rnd() - 0.5) * 40; py = y + (rnd() - 0.5) * 40; r = 4 + rnd() * 5; an = rnd() * 3;
          c.fillStyle = (n % 2 ? 'rgba(52,108,208,' : 'rgba(232,128,52,') + (0.62 * (0.3 + 0.7 * a)).toFixed(3) + ')';
          c.beginPath(); c.ellipse(px, py, r, r * 0.75, an, 0, TAU); c.fill();
        }
        c.restore();
        ring(c, x, y, 22, 'rgba(200,220,255,' + (0.3 + 0.5 * a).toFixed(3) + ')', 1);
      }
      function stars(x, y, a) {
        var PP = [[-12, 7, 1], [7, -9, 0.75], [14, 9, 0.6]];
        for (var n = 0; n < 3; n++) {
          var px = x + PP[n][0], py = y + PP[n][1], sz = PP[n][2], k = (0.3 + 0.7 * a) * (0.75 + 0.25 * Math.sin(t * 3 + n * 2.1));
          glow(c, px, py, 15 * sz + 4, 'rgba(170,210,255,' + (0.8 * k).toFixed(3) + ')');
          c.strokeStyle = 'rgba(220,235,255,' + (0.85 * k).toFixed(3) + ')'; c.lineWidth = 1; c.beginPath(); c.moveTo(px - 7 * sz, py); c.lineTo(px + 7 * sz, py); c.moveTo(px, py - 7 * sz); c.lineTo(px, py + 7 * sz); c.stroke();
          disc(c, px, py, 2.2 * sz + 0.4, 'rgba(240,248,255,' + Math.min(1, 0.35 + k).toFixed(3) + ')');
        }
      }
      function galaxy(x, y, a) {
        c.save(); c.translate(x, y); c.rotate(-0.4); c.scale(1, 0.55);
        glow(c, 0, 0, 18, 'rgba(255,230,170,' + (0.25 + 0.5 * a).toFixed(3) + ')');
        for (var arm = 0; arm < 2; arm++) for (var n = 0; n < 11; n++) { var ss = 0.18 + n / 11 * 0.82, r = 25 * ss, an = arm * Math.PI + ss * 3.9 + t * 0.35; disc(c, Math.cos(an) * r, Math.sin(an) * r, 2.7 - 1.7 * ss, 'rgba(190,215,255,' + ((0.3 + 0.65 * a) * (1 - 0.55 * ss)).toFixed(3) + ')'); }
        c.restore();
        disc(c, x, y, 3.2, 'rgba(255,244,210,' + (0.4 + 0.6 * a).toFixed(3) + ')');
      }
      function now(x, y, a) {
        c.save(); c.strokeStyle = 'rgba(160,200,255,' + (0.22 + 0.5 * a).toFixed(3) + ')'; c.lineWidth = 1; c.beginPath(); c.ellipse(x, y, 23, 9, 0, 0, TAU); c.stroke(); c.restore();
        sunAt(c, x, y, 4.5 + 1.5 * a);
        var an = t * 1.1;
        disc(c, x + Math.cos(an) * 23, y + Math.sin(an) * 9, 3, 'rgba(90,160,255,' + (0.4 + 0.6 * a).toFixed(3) + ')');
      }
      var IC = [bang, infl, recomb, stars, galaxy, now];
      for (i = 0; i < 6; i++) IC[i](XS[i], IY, on[i]);
      // 时间轴
      c.strokeStyle = 'rgba(120,160,220,.35)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(18, AY); c.lineTo(462, AY); c.stroke();
      c.beginPath(); c.moveTo(467, AY); c.lineTo(459, AY - 4); c.lineTo(459, AY + 4); c.closePath(); c.fillStyle = 'rgba(120,160,220,.6)'; c.fill();
      c.strokeStyle = gold; c.beginPath(); c.moveTo(18, AY); c.lineTo(curx, AY); c.stroke();
      for (i = 0; i < 6; i++) { c.strokeStyle = on[i] > 0.5 ? gold : 'rgba(120,160,220,.55)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(XS[i], AY - 5); c.lineTo(XS[i], AY + 5); c.stroke(); }
      glow(c, curx, AY, 14, 'rgba(255,230,170,.75)'); disc(c, curx, AY, 3.5, '#fff2c0');
      text(c, '时间 →', 468, AY - 13, dim, 10, 'right');
      for (i = 0; i < 6; i++) {
        var lit = on[i] > 0.5;
        text(c, NM[i], XS[i], 159, lit ? white : dim, 11, 'center', '700');
        text(c, TM[i], XS[i], 175, lit ? gold : dim, 10, 'center');
      }
      // 温度条：宇宙越来越冷
      var tg = c.createLinearGradient(28, 0, 452, 0);
      tg.addColorStop(0, '#ffffff'); tg.addColorStop(0.13, '#fff1a8'); tg.addColorStop(0.3, '#ffb347'); tg.addColorStop(0.5, '#e2552d'); tg.addColorStop(0.7, '#7a1f1a'); tg.addColorStop(0.86, '#2a1a3a'); tg.addColorStop(1, '#0c1a3a');
      c.fillStyle = tg; c.fillRect(28, 190, 424, 5);
      text(c, '温度', 7, 192.5, dim, 9);
      for (i = 0; i < 6; i++) text(c, TP[i], XS[i], 207, on[i] > 0.5 ? txtc : dim, 9, 'center');
      text(c, '宇宙简史', 16, 20, gold, 13, 'left', '700');
      if (act >= 0) text(c, ST[act], W - 14, 20, gold, 12, 'right', '700');
      text(c, '从大爆炸到今天：138 亿年（时间轴为对数示意）', W / 2, H - 12, dim, 11, 'center');
    } },

  /* ===== 5. 脉冲星灯塔模型 ===== */
  { id: 'pulsar', t: '脉冲星 · 灯塔模型', tag: '中子星',
    desc: '脉冲星是高速自转的中子星：直径只有约 20 km，质量却超过太阳。它们的磁场极强，辐射只能从磁极附近的窄束射出。磁轴通常与自转轴不重合，辐射束就像灯塔一样随自转扫过天空；只有当射束扫过地球时，我们才看到一个脉冲。',
    pts: ['周期从毫秒到几秒：蟹状星云脉冲星约 34 毫秒，第一颗脉冲星 PSR B1919+21 约 1.34 秒', '1967 年贝尔（研究生）和休伊什发现第一颗脉冲星，1974 年获诺贝尔物理学奖', '脉冲周期极其稳定，可与原子钟媲美；周期缓慢变长说明它们在损失转动能'],
    fact: '最快的脉冲星 PSR J1748−2446ad 周期约 1.4 毫秒（每秒自转约 716 圈）；蟹状星云脉冲星约 34 毫秒',
    wiki: 'Pulsar',
    draw: function (c, t) {
      bg(c); starfield(c, 19, 30);
      var P = 2.4, ph = TAU * t / P, sx = 120, sy = 170, L = 80, i, x, y;
      var al = Math.PI / 3, ze = Math.PI / 4, ca = Math.cos(al), sa = Math.sin(al), cz = Math.cos(ze), sz = Math.sin(ze);
      // 磁轴方向（自转相位 p）：屏幕 x、向上的 y、朝向观察者的 z
      function dir(p) { return [sa * Math.cos(p), ca * cz + sa * Math.sin(p) * sz, ca * sz - sa * Math.sin(p) * cz]; }
      var ex = sx + sa * 358, ey = sy - ca * cz * 358;
      var dph = Math.atan2(Math.sin(ph), Math.cos(ph)), hit = Math.exp(-Math.pow(dph / 0.13, 2));
      // 视线
      c.save(); c.strokeStyle = 'rgba(160,200,255,.24)'; c.lineWidth = 1; c.setLineDash([2, 5]); c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke();
      // 自转轴
      c.strokeStyle = 'rgba(255,210,122,.6)'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(sx, sy - 64); c.lineTo(sx, sy + 38); c.stroke(); c.restore();
      text(c, '自转轴', sx + 7, sy - 60, gold, 10);
      // 射束扫过的圆锥
      c.save(); c.strokeStyle = 'rgba(140,190,255,.34)'; c.lineWidth = 1; c.setLineDash([3, 4]); c.beginPath();
      for (i = 0; i <= 64; i++) { var d = dir(i / 64 * TAU); if (i) c.lineTo(sx + d[0] * L, sy - d[1] * L); else c.moveTo(sx + d[0] * L, sy - d[1] * L); }
      c.stroke(); c.restore();
      var pa = dir(2.3), pb = dir(2.38), ax = pa[0] * L, ay = -pa[1] * L, ux = pb[0] * L - ax, uy = -pb[1] * L - ay, ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
      c.fillStyle = 'rgba(140,190,255,.7)'; c.beginPath(); c.moveTo(sx + ax + ux * 6, sy + ay + uy * 6); c.lineTo(sx + ax - uy * 3.5, sy + ay + ux * 3.5); c.lineTo(sx + ax + uy * 3.5, sy + ay - ux * 3.5); c.closePath(); c.fill();
      // 偶极磁场线
      var cp = Math.cos(ph), sp = Math.sin(ph);
      var m = [sa * cp, ca * cz + sa * sp * sz, ca * sz - sa * sp * cz], n1 = [ca * cp, -sa * cz + ca * sp * sz, -sa * sz - ca * sp * cz], n2 = [-sp, cp * sz, -cp * cz];
      c.strokeStyle = 'rgba(130,180,255,.36)'; c.lineWidth = 1;
      for (var k = 0; k < 6; k++) {
        var ps = k * TAU / 6, cps = Math.cos(ps), sps = Math.sin(ps);
        c.beginPath();
        for (i = 0; i <= 14; i++) {
          var th = 0.14 + (Math.PI - 0.28) * i / 14, r = 30 * Math.pow(Math.sin(th), 2), ct = Math.cos(th), st = Math.sin(th);
          x = r * (ct * m[0] + st * (cps * n1[0] + sps * n2[0])); y = r * (ct * m[1] + st * (cps * n1[1] + sps * n2[1]));
          if (i) c.lineTo(sx + x, sy - y); else c.moveTo(sx + x, sy - y);
        }
        c.stroke();
      }
      // 辐射束（带拖尾）
      function beam(p, sg, k) {
        var dd = dir(p), dx = dd[0] * sg, dy = -dd[1] * sg, fx = sx + dx * L, fy = sy + dy * L, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, w = 10;
        var g = c.createLinearGradient(sx, sy, fx, fy);
        g.addColorStop(0, 'rgba(215,240,255,' + (0.92 * k).toFixed(3) + ')'); g.addColorStop(0.45, 'rgba(150,205,255,' + (0.4 * k).toFixed(3) + ')'); g.addColorStop(1, 'rgba(120,180,255,0)');
        c.fillStyle = g; c.beginPath(); c.moveTo(sx + nx * 2, sy + ny * 2); c.lineTo(fx + nx * w, fy + ny * w); c.lineTo(fx - nx * w, fy - ny * w); c.lineTo(sx - nx * 2, sy - ny * 2); c.closePath(); c.fill();
      }
      for (i = 4; i >= 1; i--) { beam(ph - i * 0.13, 1, 0.2 * (1 - i / 5) + 0.05); beam(ph - i * 0.13, -1, 0.11 * (1 - i / 5) + 0.03); }
      var zb = dir(ph)[2];
      beam(ph, -1, 0.5 + 0.15 * zb); beam(ph, 1, 0.75 + 0.25 * zb + 0.25 * hit);
      c.strokeStyle = 'rgba(170,225,255,.85)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(sx - m[0] * 20, sy + m[1] * 20); c.lineTo(sx + m[0] * 20, sy - m[1] * 20); c.stroke();
      // 中子星
      glow(c, sx, sy, 26, 'rgba(150,205,255,.6)'); disc(c, sx, sy, 7.5, '#e6f3ff'); disc(c, sx - 2, sy - 2, 3, '#ffffff');
      text(c, '中子星', sx, 220, white, 11, 'center', '700');
      // 地球与脉冲
      var age = ((ph % TAU) + TAU) % TAU / TAU * P;
      if (age < 0.6) ring(c, ex, ey, 9 + 34 * age / 0.6, 'rgba(170,225,255,' + (0.8 * (1 - age / 0.6)).toFixed(3) + ')', 1.6);
      glow(c, ex, ey, 14 + 24 * hit, 'rgba(150,215,255,' + (0.25 + 0.6 * hit).toFixed(3) + ')');
      disc(c, ex, ey, 7, '#3d7de0'); disc(c, ex - 2, ey - 2, 2.6, 'rgba(190,230,255,.75)');
      text(c, '地球', ex, ey + 19, sky, 11, 'center');
      if (hit > 0.08) text(c, '脉冲！', ex - 14, ey - 2, white, 12, 'right', '700');
      // 地球收到的信号
      var cx0 = 264, cx1 = 462, cb = 204, chh = 38, v = 24, w = 0.13 * P / TAU, tau, kk, dd2;
      c.strokeStyle = 'rgba(120,160,220,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(cx0, cb); c.lineTo(cx1, cb); c.stroke();
      c.beginPath();
      for (x = cx0; x <= cx1 + 0.01; x += 1.5) { tau = t - (cx1 - x) / v; kk = Math.round(tau / P); dd2 = (tau - kk * P) / w; y = cb - chh * Math.exp(-dd2 * dd2); if (x > cx0) c.lineTo(x, y); else c.moveTo(x, y); }
      c.strokeStyle = '#9fe3ff'; c.lineWidth = 1.7; c.stroke();
      glow(c, cx1, cb - chh * hit, 10, 'rgba(160,230,255,.7)'); disc(c, cx1, cb - chh * hit, 3.2, '#ffffff');
      text(c, '地球收到的信号', cx0, 150, txtc, 10); text(c, '时间 →', cx1, 216, dim, 10, 'right');
      var xl = cx1 - (t - Math.floor(t / P) * P) * v, xp = xl - P * v;
      if (xp > cx0) {
        c.strokeStyle = 'rgba(255,210,122,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(xp, cb - chh - 8); c.lineTo(xl, cb - chh - 8); c.moveTo(xp, cb - chh - 11); c.lineTo(xp, cb - chh - 5); c.moveTo(xl, cb - chh - 11); c.lineTo(xl, cb - chh - 5); c.stroke();
        text(c, 'P', (xp + xl) / 2, cb - chh - 16, gold, 10, 'center', '700');
      }
      text(c, '自转周期 P：毫秒 ~ 秒级（动画已放慢）', 16, 24, dim, 10);
      text(c, hit > 0.25 ? '射束扫过地球 → 看到脉冲' : '射束没对准地球 → 无信号', W - 14, 18, gold, 12, 'right', '700');
      text(c, '辐射束像灯塔一样随自转扫过天空，只有扫过地球时才看得到脉冲', W / 2, H - 12, dim, 11, 'center');
    } },

  /* ===== 6. 原行星盘 · 行星形成 ===== */
  { id: 'protoplanetary_disk', t: '原行星盘 · 行星形成', tag: '行星形成',
    desc: '年轻恒星周围环绕着由气体和尘埃组成的原行星盘。尘埃颗粒相互碰撞黏合，长成千米级的星子，再进一步吸积成行星胚胎。行星胚胎在盘中犁出环缝，继续吸积气体和固体，最终成为行星；残余物质成为小行星带和彗星。',
    pts: ['盘内的雪线之外温度足够低，水、氨、甲烷凝结成冰，行星更容易长成大个子', 'ALMA 望远镜在 HL Tau 的盘中拍到了清晰的同心环缝（2015 年）', '太阳系里行星的轨道面几乎在同一平面上，就是原始太阳星云的遗迹'],
    fact: '原行星盘寿命约 300 万–1000 万年；HL Tau 的盘（年龄约 100 万年）半径约 100 AU 量级，ALMA 在其中拍到多个同心环缝',
    wiki: 'Protoplanetary_disk',
    draw: (function () {
      var D = null, RG = [58, 100, 146], GW = [7, 11, 15], PR = [4.2, 5.6, 7.4], PC = ['#e58a5c', '#86bcec', '#ecc98c'];
      var ST = [[24, 255, 214, 140], [60, 245, 165, 90], [110, 205, 128, 82], [160, 146, 108, 106], [194, 98, 92, 118]];
      function build() {
        var s = 4242, i, a = [], rocks = [], pre = [], rr = 24;
        function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
        for (i = 0; i < 860; i++) a.push({ r: 24 + 170 * Math.sqrt(rnd()), th: rnd() * TAU, sz: 0.9 + rnd() * 1.3, b: Math.floor(rnd() * 3) });
        for (i = 0; i < 26; i++) rocks.push({ r: 30 + 150 * Math.sqrt(rnd()), th: rnd() * TAU, sz: 1.3 + rnd() * 1.3, life: rnd() });
        for (i = 0; i < 58; i++, rr += 3) {
          var k = 0; while (k < ST.length - 2 && rr > ST[k + 1][0]) k++;
          var p = ST[k], q2 = ST[k + 1], f = (rr - p[0]) / (q2[0] - p[0]);
          pre.push('rgba(' + Math.round(p[1] + (q2[1] - p[1]) * f) + ',' + Math.round(p[2] + (q2[2] - p[2]) * f) + ',' + Math.round(p[3] + (q2[3] - p[3]) * f) + ',');
        }
        return { a: a, rocks: rocks, pre: pre };
      }
      return function (c, t) {
        if (!D) D = build();
        var cx = 236, cy = 120, q = 0.4, T = 18, ph = (t % T) / T, i, j;
        var g = ph < 0.72 ? ph / 0.72 : (ph < 0.88 ? 1 : 1 - (ph - 0.88) / 0.12);          // 生长进度 0→1→0
        var gj = [0, 0, 0];
        for (j = 0; j < 3; j++) { var gg = g * 1.5 - j * 0.25; gj[j] = gg < 0 ? 0 : (gg > 1 ? 1 : gg); }
        function om(r) { return 0.9 * Math.pow(60 / r, 1.5); }                               // 开普勒转动：内快外慢
        bg(c); starfield(c, 37, 26);
        // 盘：一圈圈椭圆环（在压扁的坐标系里画圆）
        function rings(a0, a1) {
          c.save(); c.translate(cx, cy); c.scale(1, q); c.lineWidth = 3.4;
          for (var n = 0, r = 24; n < 58; n++, r += 3) {
            var al = 0.6 - 0.42 * (r - 24) / 170, k = 0;
            for (j = 0; j < 3; j++) {
              var wj = GW[j] * gj[j], dj = r - RG[j];
              k = Math.max(k, gj[j] * Math.exp(-Math.pow(dj / (wj * 0.5 + 1.5), 2)));
              al += 0.16 * gj[j] * Math.exp(-Math.pow((Math.abs(dj) - wj * 0.5 - 3) / 3, 2));
            }
            c.strokeStyle = D.pre[n] + (al * (1 - 0.93 * k)).toFixed(3) + ')';
            c.beginPath(); c.arc(0, 0, r, a0, a1); c.stroke();
          }
          c.restore();
        }
        function dust(near) {
          for (var b = 0; b < 3; b++) for (var cl = 0; cl < 2; cl++) {
            c.beginPath();
            for (i = 0; i < D.a.length; i++) {
              var p = D.a[i];
              if (p.b !== b || (p.r < 120) !== (cl === 0)) continue;
              var hide = false;
              for (j = 0; j < 3; j++) if (Math.abs(p.r - RG[j]) < GW[j] * gj[j] * 0.5) hide = true;
              if (hide) continue;
              var th = p.th + om(p.r) * t, sn = Math.sin(th);
              if ((sn >= 0) !== near) continue;
              c.rect(cx + p.r * Math.cos(th) - p.sz / 2, cy + p.r * q * sn - p.sz / 2, p.sz, p.sz);
            }
            c.fillStyle = cl === 0 ? 'rgba(255,238,205,' + (0.28 + 0.2 * b) + ')' : 'rgba(205,205,235,' + (0.24 + 0.18 * b) + ')';
            c.fill();
          }
        }
        rings(Math.PI, TAU); dust(false);          // 远侧
        sunAt(c, cx, cy, 9);
        rings(0, Math.PI); dust(true);             // 近侧
        // 星子（较大颗粒），随行星长大被吸积掉
        for (i = 0; i < D.rocks.length; i++) {
          var rk = D.rocks[i], fa = 1 - Math.max(0, Math.min(1, (g - rk.life * 0.75) / 0.15));
          if (fa <= 0.02) continue;
          var tr = rk.th + om(rk.r) * t;
          disc(c, cx + rk.r * Math.cos(tr), cy + rk.r * q * Math.sin(tr), rk.sz, 'rgba(214,204,196,' + (0.8 * fa).toFixed(3) + ')');
        }
        // 行星：在环缝里一边公转一边长大
        for (j = 0; j < 3; j++) {
          var tp = j * 2.1 + 0.6 + om(RG[j]) * t, px = cx + RG[j] * Math.cos(tp), py = cy + RG[j] * q * Math.sin(tp), pr = PR[j] * (0.28 + 0.72 * Math.pow(gj[j], 0.8));
          glow(c, px, py, pr * 3.2, 'rgba(255,225,170,' + (0.2 + 0.25 * gj[j]).toFixed(3) + ')');
          disc(c, px, py, pr, PC[j]); disc(c, px - pr * 0.3, py - pr * 0.3, pr * 0.38, 'rgba(255,255,255,.35)');
          if (j === 2) { c.globalAlpha = gj[2]; text(c, '行星', px + pr + 5, py - pr - 3, white, 10, 'left', '700'); c.globalAlpha = 1; }
        }
        // 标注
        c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(cx, 37); c.lineTo(cx, cy - 13); c.moveTo(422, 62); c.lineTo(402, 80); c.stroke();
        var ga = Math.max(0, Math.min(1, (g - 0.35) / 0.3));          // 环缝出现后再标注
        if (ga > 0) { c.globalAlpha = ga; c.beginPath(); c.moveTo(74, 186); c.lineTo(116, 155); c.stroke(); text(c, '环缝', 70, 192, txtc, 10, 'right'); c.globalAlpha = 1; }
        text(c, '原恒星', cx, 29, gold, 11, 'center', '700');
        text(c, '气体尘埃盘', 418, 55, txtc, 10, 'left');
        var st = ph < 0.2 ? '尘埃与气体盘：物质绕恒星旋转' : (ph < 0.5 ? '尘埃碰撞黏合，长成星子' : (ph < 0.72 ? '行星胚胎吸积长大，清出环缝' : (ph < 0.88 ? '行星形成：盘上留下环缝' : '回到初始的尘埃盘')));
        text(c, st, W - 14, 18, gold, 12, 'right', '700');
        text(c, '原行星盘：尘埃聚成星子，行星在环缝中长大', W / 2, H - 12, dim, 11, 'center');
      };
    })() }
]);

  /* ===== M4 升级：旧演示（phen-m4-d / phen-m4-e） ===== */
  (function () {
    var UP = [
  /* ---------- 1. 金星凌日 ---------- */
  { id: 'transit', t: '金星凌日', tag: '太阳系',
    desc: '金星从地球与太阳之间经过时，会在太阳圆面上投下一个小黑点，这就是金星凌日。金星轨道面与黄道面有约 3.4° 的夹角，只有当金星下合恰好发生在黄道附近时才会凌日，所以它非常罕见：每 100 多年才出现一对，两次相隔 8 年。',
    pts: ['凌日成对出现：两次相隔 8 年，然后要等 105.5 年或 121.5 年；最近一次是 2012 年 6 月 6 日，下一次在 2117 年 12 月 11 日', '哈雷提出用凌日视差测定日地距离；1761 和 1769 年的全球联合观测算出的结果与今天的值相差不到 2%', '金星视直径只有太阳的约 1/32；1761 年罗蒙诺索夫在凌日时发现金星周围有一圈亮环，说明金星有大气'],
    fact: '金星凌日成对相隔 8 年，再隔 105.5 / 121.5 年；2012 年之后要等到 2117 年 12 月 11 日',
    wiki: 'Transit_of_Venus',
    draw: function (c, t) {
      bg(c); starfield(c, 61, 26);
      var cx = 128, cy = 120, r = 74, rv = 3.2, T = 16, i;
      var p = (((t % T) + T) % T) / T;                               // 一次凌日：0 → 1
      var off = -0.30 * r, m = -0.12, L = 1.30 * r;                 // 金星路径：相对日面中心的偏移与斜率
      function xs(d) { var b = off * m, a = 1 + m * m, D = Math.sqrt(b * b - a * (off * off - d * d)); return [(-b - D) / a, (-b + D) / a]; }   // 路径上到日心距离为 d 的两点
      function at(q) { var x = (2 * q - 1) * L; return [cx + x, cy + off + m * x]; }
      var e1 = xs(r), e2 = xs(r - rv), X4 = [e1[0], e2[0], e2[1], e1[1]], P4 = [], RN = ['I', 'II', 'III', 'IV'];
      for (i = 0; i < 4; i++) P4.push((X4[i] + L) / (2 * L));        // 四个切点（凌始外切 / 内切、凌终内切 / 外切）对应的进度
      // 太阳（临边昏暗）
      glow(c, cx, cy, r * 2.1, 'rgba(255,200,110,.42)');
      var g = c.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
      g.addColorStop(0, '#fff8d8'); g.addColorStop(0.55, '#ffe494'); g.addColorStop(0.85, '#f8bd58'); g.addColorStop(1, '#e8973a');
      disc(c, cx, cy, r, g);
      text(c, '太阳', cx, cy + r * 0.62, 'rgba(110,60,8,.85)', 12, 'center', '700');
      // 金星路径（日面内深色、日面外浅色）
      var A = at(0), B = at(1);
      c.save(); c.lineWidth = 1; c.setLineDash([3, 4]);
      c.strokeStyle = 'rgba(234,242,255,.35)'; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke();
      c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip();
      c.strokeStyle = 'rgba(110,60,8,.55)'; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke();
      c.restore();
      // 四个切点
      var tl = Math.sqrt(1 + m * m);
      for (i = 0; i < 4; i++) {
        var qx = cx + X4[i], qy = cy + off + m * X4[i], dl = Math.hypot(qx - cx, qy - cy), nx = (qx - cx) / dl, ny = (qy - cy) / dl, done = p >= P4[i], sh = i % 2 ? 5 : -5;
        c.strokeStyle = done ? gold : 'rgba(234,242,255,.75)'; c.lineWidth = done ? 1.6 : 1;
        c.beginPath(); c.moveTo(qx + nx * 1.5, qy + ny * 1.5); c.lineTo(qx + nx * 7, qy + ny * 7); c.stroke();
        text(c, RN[i], qx + nx * 14 + sh / tl, qy + ny * 14 + sh * m / tl, done ? gold : 'rgba(234,242,255,.8)', 9.5, 'center', '700');
      }
      // 金星：日面上是黑点，日面外看不见（画成空心圈）
      var V = at(p), dv = Math.hypot(V[0] - cx, V[1] - cy), on = dv < r - rv, va = Math.min(1, Math.min(p, 1 - p) / 0.04);
      c.save(); c.globalAlpha = va;
      if (on) ring(c, V[0], V[1], rv + 1.7, 'rgba(255,255,255,.6)', 1);          // 金星大气折射出的亮环
      if (dv < r + rv) disc(c, V[0], V[1], rv, '#0a0c14'); else ring(c, V[0], V[1], rv, 'rgba(200,212,235,.65)', 1);
      var ly = V[1] + (V[0] > cx ? 9 : -8);                           // 出凌时标注放到右下方，避开切点编号
      text(c, '金星', V[0] + 8, ly, Math.hypot(V[0] + 14 - cx, ly - cy) < r - 3 ? '#5a3406' : '#cfe0ff', 10, 'left', '700');
      c.restore();
      text(c, '金星凌日', 14, 18, gold, 13, 'left', '700');
      text(c, '金星视直径 ≈ 太阳的 1/32（图中略放大）', 14, 36, txtc, 9.5);
      // 当前阶段
      var st = p < P4[0] ? '凌始前：金星尚未触及日面' : (p < P4[1] ? 'I 凌始外切 → II 凌始内切' : (p < P4[2] ? (Math.abs(p - 0.5) < 0.035 ? '食甚：金星离日面中心最近' : '金星在日面上缓慢移动') : (p < P4[3] ? 'III 凌终内切 → IV 凌终外切' : '凌终后：金星已离开日面')));
      text(c, st, W - 14, 18, gold, 12, 'right', '700');
      var hrs = (p - P4[0]) / (P4[3] - P4[0]) * 6.67;                // 2012 年凌日全程约 6 小时 40 分
      text(c, hrs < 0 ? '凌始前 ' + (-hrs * 60).toFixed(0) + ' 分钟' : (hrs > 6.67 ? '凌终后 ' + ((hrs - 6.67) * 60).toFixed(0) + ' 分钟' : '凌始后 ' + hrs.toFixed(1) + ' 小时 / 全程约 6.7 小时'), W - 14, 36, txtc, 10, 'right');
      // 凌日阶段进度条
      var SX = [30, 82, 134, 186, 238], SP = [P4[0], P4[1], 0.5, P4[2], P4[3]], NM = ['凌始外切', '凌始内切', '食甚', '凌终内切', '凌终外切'], cur = SX[4];
      if (p <= SP[0]) cur = SX[0] - (SP[0] - p) / SP[0] * 12;
      else if (p >= SP[4]) cur = SX[4] + (p - SP[4]) / (1 - SP[4]) * 12;
      else for (i = 0; i < 4; i++) if (p < SP[i + 1]) { cur = SX[i] + (p - SP[i]) / (SP[i + 1] - SP[i]) * (SX[i + 1] - SX[i]); break; }
      c.strokeStyle = 'rgba(120,160,220,.35)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(SX[0], 212); c.lineTo(SX[4], 212); c.stroke();
      c.strokeStyle = gold; c.beginPath(); c.moveTo(SX[0], 212); c.lineTo(cur, 212); c.stroke();
      for (i = 0; i < 5; i++) {
        var act = p >= SP[i];
        disc(c, SX[i], 212, act ? 3 : 2.2, act ? gold : '#3a4a66');
        if (i !== 2) text(c, RN[i === 0 ? 0 : i - 1], SX[i], 202, act ? gold : dim, 9.5, 'center', '700');
        text(c, NM[i], SX[i], 224, act ? white : dim, 9.5, 'center', act ? '700' : '500');
      }
      glow(c, cur, 212, 9, 'rgba(255,230,170,.7)'); disc(c, cur, 212, 3, '#fff2c0');
      // 右上：凌日时间表
      var TX0 = 262, TX1 = 466, ay = 86, EV = [2004, 2012, 2117, 2125, 2247, 2255];
      function XY(y) { return TX0 + (y - 2000) / 260 * (TX1 - TX0); }
      text(c, '凌日时间表', TX0, 58, gold, 11, 'left', '700');
      disc(c, 404, 58, 2.4, gold); text(c, '已发生', 410, 58, dim, 9.5); ring(c, 448, 58, 2.4, txtc, 1); text(c, '未来', 454, 58, dim, 9.5);
      c.strokeStyle = 'rgba(120,160,220,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(TX0, ay); c.lineTo(TX1 + 4, ay); c.stroke();
      c.save(); c.lineWidth = 1;
      for (i = 0; i < 6; i += 2) {                                 // 成对：8 年
        var xa = XY(EV[i]), xb = XY(EV[i + 1]);
        c.strokeStyle = 'rgba(255,210,122,.8)'; c.beginPath(); c.moveTo(xa, ay - 4); c.lineTo(xa, ay - 9); c.lineTo(xb, ay - 9); c.lineTo(xb, ay - 4); c.stroke();
        text(c, '8 年', (xa + xb) / 2, ay - 16, gold, 9.5, 'center', '700');
      }
      for (i = 1; i < 5; i += 2) {                                 // 间隔：105.5 / 121.5 年
        var xc = XY(EV[i]) + 3, xd = XY(EV[i + 1]) - 3;
        c.strokeStyle = 'rgba(160,190,235,.5)'; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(xc, ay - 9); c.lineTo(xd, ay - 9); c.stroke(); c.setLineDash([]);
        text(c, i === 1 ? '105.5 年' : '121.5 年', (xc + xd) / 2, ay - 16, txtc, 9.5, 'center');
      }
      c.restore();
      for (i = 0; i < 6; i++) { var xe = XY(EV[i]); if (i < 2) disc(c, xe, ay, 2.8, gold); else { disc(c, xe, ay, 2.8, '#0a1222'); ring(c, xe, ay, 2.8, i === 2 ? orange : txtc, 1.2); } }
      text(c, '2004 · 2012', 258, ay + 13, txtc, 9.5); text(c, '2117 · 2125', XY(2121), ay + 13, txtc, 9.5, 'center'); text(c, '2247 · 2255', 470, ay + 13, txtc, 9.5, 'right');
      text(c, '下一次：2117 年 12 月 11 日', TX0, 114, white, 10.5);
      c.strokeStyle = 'rgba(120,160,220,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(TX0, 126); c.lineTo(TX1, 126); c.stroke();
      // 右下：视差法测日地距离
      text(c, '视差法测日地距离', TX0, 140, gold, 11, 'left', '700');
      var sx = 296, sy = 162, er = 9, vy = 187, OA = [sx - er, 209], OB = [sx + er, 209];
      function hit(o) { var k = (sy - o[1]) / (vy - o[1]); return [o[0] + (sx - o[0]) * k, sy]; }   // 观测者 → 金星 的延长线落在日面上的位置
      var ha = hit(OA), hb = hit(OB);
      sunAt(c, sx, sy, 12);
      c.lineWidth = 1;
      c.strokeStyle = 'rgba(255,156,106,.8)'; c.beginPath(); c.moveTo(OA[0], OA[1]); c.lineTo(ha[0], ha[1]); c.stroke();
      c.strokeStyle = 'rgba(121,184,255,.8)'; c.beginPath(); c.moveTo(OB[0], OB[1]); c.lineTo(hb[0], hb[1]); c.stroke();
      disc(c, ha[0], ha[1], 2.2, '#0a0c14'); disc(c, hb[0], hb[1], 2.2, '#0a0c14');
      for (i = 0; i < 2; i++) {
        var o = i ? OB : OA, h = i ? hb : ha, q = (((t * 0.55 + i * 0.5) % 1) + 1) % 1;
        disc(c, o[0] + (h[0] - o[0]) * q, o[1] + (h[1] - o[1]) * q, 1.7, 'rgba(255,255,255,' + (0.9 * Math.sin(Math.PI * q)).toFixed(3) + ')');
      }
      disc(c, sx, vy, 2.6, '#e9dcc0');
      disc(c, sx, 209, er, '#3d7de0'); disc(c, OA[0], OA[1], 1.8, white); disc(c, OB[0], OB[1], 1.8, white);
      text(c, '太阳', sx - 17, sy, gold, 10, 'right'); text(c, '金星', sx - 8, vy, '#e9dcc0', 10, 'right'); text(c, '地球', sx - 14, 209, sky, 10, 'right');
      text(c, 'A', OA[0] - 1, 222, white, 9, 'center', '700'); text(c, 'B', OB[0] + 1, 222, white, 9, 'center', '700');
      text(c, 'A、B 两地同时观测：', 322, 153, txtc, 10);
      text(c, '金星在日面上的位置不同', 322, 167, white, 10);
      text(c, '→ 用三角测量算出日地距离', 322, 181, txtc, 10);
      text(c, '1 AU ≈ 1.496 亿 km', 322, 198, gold, 12, 'left', '700');
      text(c, '1761 / 1769 年全球联合观测', 322, 213, dim, 9.5);
      text(c, '金星凌日：太阳圆面上的小黑点；相隔 8 年成对出现', W / 2, H - 10, dim, 11, 'center');
    } },

  /* ---------- 2. 极昼极夜 ---------- */
  { id: 'polar_day', t: '极昼极夜', tag: '地球运动',
    desc: '地球自转轴倾斜 23.44°，太阳直射点在南北回归线之间来回移动，昼夜分界线（晨昏线）最远只能扫到南北纬 66.56°——这就是极圈。夏至前后，北极圈以北的地区无论地球怎么自转都晒得到太阳（极昼），南极圈以南则整天照不到（极夜）；冬至正好反过来。纬度越高，极昼极夜持续得越久。',
    pts: ['极圈纬度 = 90° − 黄赤交角 = 90° − 23.44° = 66.56°', '70°N 极昼约 2 个月，80°N 约 4 个多月，北极点约半年；北极圈上只有夏至前后一两天', '极昼时太阳只是贴着地平线打转，高度很低；极夜期间正午前后有漫长的曙暮光，并不是全黑'],
    fact: '极圈纬度 66.56° = 90° − 23.44°；70°N 极昼约 2 个月，北极点约半年',
    wiki: 'Polar_day',
    draw: function (c, t) {
      bg(c); starfield(c, 71, 34, 196);
      var TY = 24, lam = TAU * t / TY, EPS = 23.44 * Math.PI / 180, PC = Math.PI / 2 - EPS, dec = EPS * Math.cos(lam), dd = dec * 180 / Math.PI, i;
      var yf = (((lam / TAU + 0.25) % 1) + 1) % 1, d360 = yf * 360, sn;          // 年进度：0 = 春分，0.25 = 夏至
      if (d360 < 12 || d360 > 348) sn = '春分'; else if (d360 < 78) sn = '北半球春季'; else if (d360 < 102) sn = '夏至'; else if (d360 < 168) sn = '北半球夏季';
      else if (d360 < 192) sn = '秋分'; else if (d360 < 258) sn = '北半球秋季'; else if (d360 < 282) sn = '冬至'; else sn = '北半球冬季';
      var cx = 116, cy = 128, R = 66;
      // 左：地球侧视图（地轴竖直），太阳直射点在南北回归线之间移动
      c.save(); c.strokeStyle = 'rgba(255,210,122,.3)'; c.lineWidth = 1; c.setLineDash([2, 4]); c.beginPath(); c.arc(cx, cy, 90, Math.PI - EPS, Math.PI + EPS); c.stroke(); c.restore();
      var sdx = -Math.cos(dec), sdy = -Math.sin(dec), sxp = cx + sdx * 90, syp = cy + sdy * 90;
      for (i = -1; i <= 1; i++) {                                               // 太阳光线
        var px = -sdy * i * 9, py = sdx * i * 9, ax = sxp + sdx * 10 + px, ay = syp + sdy * 10 + py, bx = sxp + sdx * 20 + px, by = syp + sdy * 20 + py;
        c.strokeStyle = 'rgba(255,220,140,.85)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
        c.beginPath(); c.moveTo(bx + sdx * 4, by + sdy * 4); c.lineTo(bx - sdx * 2 - sdy * 2.6, by - sdy * 2 + sdx * 2.6); c.lineTo(bx - sdx * 2 + sdy * 2.6, by - sdy * 2 - sdx * 2.6); c.closePath(); c.fillStyle = 'rgba(255,220,140,.9)'; c.fill();
      }
      sunAt(c, sxp, syp, 6);
      var g = c.createRadialGradient(cx - 22, cy - 18, 6, cx, cy, R);
      g.addColorStop(0, '#6fb2f5'); g.addColorStop(0.6, '#2f66b4'); g.addColorStop(1, '#1b3f7a');
      disc(c, cx, cy, R, g);
      c.save(); c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.clip();
      var yp = R * Math.cos(dec);                                                // 极昼 / 极夜界线（纬度 90° − |δ|）到赤道的距离
      if (Math.abs(dd) > 0.4) {
        var sg = dec > 0 ? 1 : -1;
        c.fillStyle = 'rgba(255,170,100,.62)'; c.fillRect(cx - R, sg > 0 ? cy - R : cy + yp, 2 * R, R - yp);     // 极昼区：整圈都在昼半球
        c.fillStyle = 'rgba(16,24,64,.8)'; c.fillRect(cx - R, sg > 0 ? cy + yp : cy - R, 2 * R, R - yp);        // 极夜区
      }
      c.save(); c.translate(cx, cy); c.rotate(dec); c.fillStyle = 'rgba(3,8,22,.66)'; c.fillRect(0, -2 * R, 2 * R, 4 * R); c.restore();   // 夜半球
      function lat(phi, col, lw, dash) { var y = cy - R * Math.sin(phi), hw = R * Math.cos(phi); c.save(); c.strokeStyle = col; c.lineWidth = lw; if (dash) c.setLineDash(dash); c.beginPath(); c.moveTo(cx - hw, y); c.lineTo(cx + hw, y); c.stroke(); c.restore(); }
      lat(0, 'rgba(234,242,255,.6)', 1);
      lat(EPS, 'rgba(255,220,150,.42)', 1, [2, 3]); lat(-EPS, 'rgba(255,220,150,.42)', 1, [2, 3]);
      lat(PC, gold, 1.3, [4, 3]); lat(-PC, gold, 1.3, [4, 3]);
      c.restore();
      // 晨昏线（过地心、垂直于太阳光线）
      var tx = cx + R * Math.sin(dec), ty = cy - R * Math.cos(dec);
      c.strokeStyle = 'rgba(234,242,255,.9)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(tx, ty); c.lineTo(2 * cx - tx, 2 * cy - ty); c.stroke();
      text(c, '晨昏线', 2 * cx - tx - 5, 2 * cy - ty + 5, white, 9.5, 'right');
      // 地轴
      c.strokeStyle = 'rgba(234,242,255,.75)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(cx, cy - R - 7); c.lineTo(cx, cy + R + 7); c.stroke();
      text(c, 'N', cx - 8, cy - R - 9, white, 9.5, 'center', '700');
      // 太阳直射点
      var hx = cx - R * Math.cos(dec), hy = cy - R * Math.sin(dec);
      glow(c, hx, hy, 10, 'rgba(255,230,150,.9)'); disc(c, hx, hy, 2.6, '#fff2c0');
      text(c, '直射点 ' + Math.abs(dd).toFixed(1) + '°' + (dd > 0.05 ? 'N' : (dd < -0.05 ? 'S' : '')), hx + 8, hy - 8, '#fff2c0', 9.5, 'left', '700');
      text(c, '昼', cx - 36, cy + 46, 'rgba(255,255,255,.78)', 11, 'center', '700'); text(c, '夜', cx + 36, cy + 46, 'rgba(160,180,215,.78)', 11, 'center', '700');
      // 右侧纬线标注
      var colx = 196;
      function lab(phi, s1, s2, col) {
        var y = cy - R * Math.sin(phi), hw = R * Math.cos(phi);
        c.strokeStyle = 'rgba(120,160,220,.3)'; c.lineWidth = 1; c.beginPath(); c.moveTo(cx + hw + 3, y); c.lineTo(colx - 4, y); c.stroke();
        if (s2) { text(c, s1, colx, y - 5, col, 10, 'left', '700'); text(c, s2, colx, y + 7, col, 9.5); } else text(c, s1, colx, y, col, 10);
      }
      lab(PC, '北极圈', '66.56°N', gold); lab(EPS, '23.44°N', null, dim); lab(0, '赤道', null, txtc); lab(-EPS, '23.44°S', null, dim); lab(-PC, '南极圈', '66.56°S', gold);
      // 年历：春分 → 夏至 → 秋分 → 冬至
      var yx0 = 34, yx1 = 210, yy = 212, YN = ['春分', '夏至', '秋分', '冬至'];
      c.strokeStyle = 'rgba(120,160,220,.4)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(yx0, yy); c.lineTo(yx1, yy); c.stroke();
      for (i = 0; i < 4; i++) {
        var xx = yx0 + i / 4 * (yx1 - yx0), near = Math.min(Math.abs(yf - i / 4), 1 - Math.abs(yf - i / 4)) < 0.04;
        c.strokeStyle = near ? gold : 'rgba(120,160,220,.6)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(xx, yy - 4); c.lineTo(xx, yy + 4); c.stroke();
        text(c, YN[i], xx, yy + 13, near ? gold : dim, 9.5, 'center', near ? '700' : '500');
      }
      var cxp = yx0 + yf * (yx1 - yx0);
      glow(c, cxp, yy, 9, 'rgba(255,230,170,.7)'); disc(c, cxp, yy, 3, '#fff2c0');
      text(c, '极昼极夜', 14, 18, gold, 13, 'left', '700');
      var lim = (90 - Math.abs(dd)).toFixed(1);
      if (dd > 0.4) text(c, '极昼：' + lim + '°N 以北 · 极夜：' + lim + '°S 以南', 14, 36, orange, 10);
      else if (dd < -0.4) text(c, '极昼：' + lim + '°S 以南 · 极夜：' + lim + '°N 以北', 14, 36, orange, 10);
      else text(c, '春分 / 秋分：晨昏线过两极，全球昼夜等长', 14, 36, txtc, 10);
      text(c, sn + ' · 太阳直射 ' + Math.abs(dd).toFixed(1) + '°' + (dd > 0.05 ? 'N' : (dd < -0.05 ? 'S' : '')), W - 14, 18, gold, 12, 'right', '700');
      // 右上：北纬 70° 的天空（从天顶俯视；地平线为外圆，北在上、东在左）
      var zx = 358, zy = 104, s = 46 / 90, px = zx, py = zy - 20 * s;                        // 天北极在北侧 20°（= 90° − 70°）
      var PH = 70 * Math.PI / 180, cph = Math.cos(PH), sph = Math.sin(PH);
      function pos(d, H) {                                                               // 赤纬 d、时角 H 的太阳：地平坐标 → 方位等距投影（天顶在圆心）
        var cd = Math.cos(d), sd = Math.sin(d), e = -cd * Math.sin(H), n = cph * sd - sph * cd * Math.cos(H), up = sph * sd + cph * cd * Math.cos(H);
        var z = Math.acos(Math.max(-1, Math.min(1, up))), hh = Math.sqrt(e * e + n * n) || 1e-9, rho = z * 180 / Math.PI * s;
        return [zx - e / hh * rho, zy - n / hh * rho, 90 - z * 180 / Math.PI];
      }
      function path(d, col, lw, dash) {                                                  // 太阳一天中走过的路径（周日视运动）
        c.save(); c.beginPath();
        for (var j = 0; j <= 72; j++) { var q = pos(d, j / 72 * TAU + 1e-9); if (j) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }
        c.strokeStyle = col; c.lineWidth = lw; if (dash) c.setLineDash(dash); c.stroke(); c.restore();
      }
      text(c, '北纬 70°', 246, 58, gold, 10, 'left', '700'); text(c, '的天空', 246, 71, gold, 10, 'left', '700'); text(c, '俯视天顶', 246, 86, dim, 9);
      disc(c, zx, zy, 55, 'rgba(6,10,18,.92)');                                            // 地平线以下
      var g2 = c.createRadialGradient(zx, zy, 4, zx, zy, 46);
      g2.addColorStop(0, '#17305c'); g2.addColorStop(1, '#0a1630');
      disc(c, zx, zy, 46, g2);
      c.save(); c.beginPath(); c.arc(zx, zy, 55, 0, TAU); c.clip();
      path(EPS, 'rgba(255,210,122,.34)', 1, [2, 3]);                                       // 夏至路径
      path(-EPS, 'rgba(121,184,255,.4)', 1, [2, 3]);                                       // 冬至路径（全在地平线下）
      path(dec, 'rgba(255,210,122,.32)', 1, [2, 3]);                                       // 今天的路径：地平线以下部分
      c.restore();
      c.save(); c.beginPath(); c.arc(zx, zy, 46, 0, TAU); c.clip();
      path(dec, 'rgba(255,210,122,.95)', 1.6);                                             // 今天的路径：地平线以上部分
      c.restore();
      ring(c, zx, zy, 46, 'rgba(170,195,235,.8)', 1.2);                                    // 地平线（春秋分时太阳正好沿它升落）
      // 太阳沿日周视运动（逆时针：东 → 南 → 西 → 北）
      var ha = TAU * t / 3, sp = pos(dec, ha), sx = sp[0], sy = sp[1], alt = sp[2], k;
      for (k = 7; k >= 1; k--) { var qk = pos(dec, ha - k * 0.11); disc(c, qk[0], qk[1], 2.6 - k * 0.25, 'rgba(255,220,140,' + (0.45 * (1 - k / 8)).toFixed(3) + ')'); }
      if (alt > 0) { glow(c, sx, sy, 13, 'rgba(255,220,130,.7)'); disc(c, sx, sy, 4.2, '#ffe39a'); }
      else { disc(c, sx, sy, 3.6, 'rgba(255,210,122,.18)'); ring(c, sx, sy, 3.6, 'rgba(255,210,122,.55)', 1.2); }
      c.strokeStyle = white; c.lineWidth = 1.1; c.beginPath(); c.moveTo(px - 3.5, py); c.lineTo(px + 3.5, py); c.moveTo(px, py - 3.5); c.lineTo(px, py + 3.5); c.stroke();
      text(c, '天北极', px, py - 8, white, 9, 'center'); disc(c, zx, zy, 1.4, dim); text(c, '天顶', zx, zy + 9, dim, 9, 'center');
      text(c, '北', zx, zy - 60.5, txtc, 9.5, 'center', '700'); text(c, '南', zx, zy + 61, txtc, 9.5, 'center', '700'); text(c, '东', zx - 62, zy, txtc, 9.5, 'center', '700'); text(c, '西', zx + 62, zy, txtc, 9.5, 'center', '700');
      text(c, '夏至', 328, 129, 'rgba(255,210,122,.8)', 9); text(c, '冬至', 374, 155, 'rgba(121,184,255,.85)', 9); text(c, '春秋分', 404, 138, dim, 9);
      text(c, '太阳高度', 424, 54, dim, 9.5); text(c, (alt >= 0 ? '+' : '−') + Math.abs(alt).toFixed(0) + '°', 424, 68, alt >= 0 ? gold : blue, 13, 'left', '700');
      text(c, alt >= 0 ? '地平线上' : '地平线下', 424, 82, txtc, 9);
      // 右下：不同纬度的昼长
      var bx0 = 292, bx1 = 416, by = [186, 196, 206, 216, 226], BL = [90, 80, 70, 66.56, 0], BN = ['90°N', '80°N', '70°N', '66.56°N', '赤道'];
      text(c, '不同纬度的昼长（小时）', 246, 175, txtc, 9.5);
      c.save(); c.lineCap = 'round'; c.lineWidth = 4;
      for (i = 0; i < 5; i++) {
        var cH = BL[i] === 90 ? (dd > 0.05 ? -2 : (dd < -0.05 ? 2 : 0)) : (BL[i] === 66.56 ? -Math.tan(dec) / Math.tan(EPS) : -Math.tan(BL[i] * Math.PI / 180) * Math.tan(dec));
        var h = cH <= -1 ? 24 : (cH >= 1 ? 0 : 2 * Math.acos(cH) / Math.PI * 12), full = h >= 23.99, none = h <= 0.01;
        c.strokeStyle = 'rgba(120,160,220,.2)'; c.beginPath(); c.moveTo(bx0, by[i]); c.lineTo(bx1, by[i]); c.stroke();
        c.strokeStyle = full ? orange : (none ? blue : gold); c.beginPath(); c.moveTo(bx0, by[i]); c.lineTo(bx0 + Math.max(0.5, h / 24 * (bx1 - bx0)), by[i]); c.stroke();
        text(c, BN[i], 246, by[i], i === 2 ? white : txtc, 9.5, 'left', i === 2 ? '700' : '500');
        text(c, full ? '24 h 极昼' : (none ? '0 h 极夜' : h.toFixed(1) + ' h'), 468, by[i], full ? orange : (none ? blue : white), 9.5, 'right');
      }
      c.restore();
      text(c, '极圈 66.56° = 90° − 23.44°：夏至晨昏线与北极圈相切 → 圈内极昼', W / 2, H - 10, dim, 11, 'center');
    } },

  /* ---------- 3. 多普勒效应 ---------- */
  { id: 'doppler', t: '多普勒效应', tag: '波动 · 光谱',
    desc: '波源相对观测者运动时，波前在前进方向被压缩、波长变短、频率升高（蓝移）；在后退方向被拉长、波长变长、频率降低（红移）。天文学里，测量恒星或星系光谱中吸收线相对实验室位置的偏移，就能算出它们的视向速度。',
    pts: ['红移量 z = Δλ/λ₀；低速时 z ≈ v/c（v 为视向速度，远离为正）', '星系普遍红移且越远红移越大 → 哈勃定律 → 宇宙在膨胀', '多普勒效应不限于光：救护车汽笛、雷达测速、超声检查都是同一原理'],
    fact: '低速近似 z = Δλ/λ = v/c；z = 0.1 的星系退行速度约 3 万 km/s（相对论修正后约 2.85 万 km/s）',
    wiki: 'Doppler_effect',
    draw: function (c, t) {
      bg(c); starfield(c, 83, 34);
      var w = 0.8, A = 60, x0 = 122, sy = 122, cs = 95, per = 0.42, life = 4.2, vmax = A * w, i, k;
      function sx(tt) { return x0 + A * Math.sin(w * tt); }
      function vx(tt) { return A * w * Math.cos(w * tt); }             // 波源速度（px/s，向右为正）
      var s = sx(t), v = vx(t) / vmax;
      // 观测者此刻收到的光，是波源在“推迟时刻”te 发出的：te = t − 距离 / 波速
      var te = t; for (k = 0; k < 6; k++) te = t - (246 - sx(te)) / cs;
      var vr = -vx(te) / vmax, z = 0.05 * vr;                          // 视向速度（远离为正）与图中夸大的红移量
      // 左：波前
      c.save(); c.beginPath(); c.rect(6, 46, 252, 152); c.clip();
      for (k = 0; k < 10; k++) {
        var age = (((t + k * per) % life) + life) % life, xe = sx(t - age), ve = vx(t - age) / vmax, rr = cs * age, al = 0.6 * (1 - age / life) + 0.05, aw = 0.15 + 0.85 * Math.abs(ve);
        var right = ve >= 0 ? '110,175,255' : '255,125,100', left = ve >= 0 ? '255,125,100' : '110,175,255';
        c.lineWidth = 1.1; c.strokeStyle = 'rgba(190,205,230,' + (al * 0.4).toFixed(3) + ')'; c.beginPath(); c.arc(xe, sy, rr, 0, TAU); c.stroke();
        c.lineWidth = 1.9;
        c.strokeStyle = 'rgba(' + right + ',' + (al * aw).toFixed(3) + ')'; c.beginPath(); c.arc(xe, sy, rr, -Math.PI / 2, Math.PI / 2); c.stroke();   // 发射时波源前进的一侧
        c.strokeStyle = 'rgba(' + left + ',' + (al * aw).toFixed(3) + ')'; c.beginPath(); c.arc(xe, sy, rr, Math.PI / 2, Math.PI * 1.5); c.stroke();    // 后退的一侧
      }
      c.restore();
      c.strokeStyle = 'rgba(120,160,220,.18)'; c.lineWidth = 1; c.strokeRect(6, 46, 252, 152);
      c.save(); c.strokeStyle = 'rgba(234,242,255,.16)'; c.lineWidth = 1; c.setLineDash([2, 4]); c.beginPath(); c.moveTo(s, sy); c.lineTo(246, sy); c.stroke(); c.restore();
      // 波源 + 速度箭头
      if (Math.abs(v) > 0.06) {
        var dir = v >= 0 ? 1 : -1, ax0 = s + dir * 12, ax1 = s + dir * (12 + 26 * Math.abs(v)), acol = v >= 0 ? blue : red;
        c.strokeStyle = acol; c.lineWidth = 2; c.beginPath(); c.moveTo(ax0, sy); c.lineTo(ax1, sy); c.stroke();
        c.beginPath(); c.moveTo(ax1 + dir * 6, sy); c.lineTo(ax1, sy - 3.6); c.lineTo(ax1, sy + 3.6); c.closePath(); c.fillStyle = acol; c.fill();
        text(c, 'v', (ax0 + ax1) / 2, sy - 10, acol, 10, 'center', '700');
      }
      glow(c, s, sy, 26, 'rgba(255,230,170,.5)'); disc(c, s, sy, 8, '#ffe6a8'); disc(c, s, sy, 4.6, '#fff6d8');
      text(c, '光源', s, sy + 21, gold, 10, 'center', '700');
      // 观测者
      glow(c, 246, sy, 16, 'rgba(100,170,255,.35)'); disc(c, 246, sy, 6.5, '#3d7de0'); disc(c, 244, sy - 2, 2.4, 'rgba(190,230,255,.7)');
      text(c, '观测者', 236, sy + 17, sky, 9.5, 'center');
      text(c, '多普勒效应', 14, 18, gold, 13, 'left', '700');
      text(c, '波源左右往复运动，波前以恒定速度向外传播', 14, 36, txtc, 9.5);
      disc(c, 18, 210, 3, blue); text(c, '波前被压缩：波长变短 → 蓝移', 26, 210, blue, 10.5);
      disc(c, 18, 224, 3, red); text(c, '波前被拉长：波长变长 → 红移', 26, 224, red, 10.5);
      text(c, vr < -0.03 ? '靠近观测者 → 蓝移' : (vr > 0.03 ? '远离观测者 → 红移' : '相对静止 → 无频移'), W - 14, 18, vr < -0.03 ? blue : (vr > 0.03 ? red : white), 12, 'right', '700');
      // 右上：光谱（380–720 nm）与吸收线
      var X0 = 302, X1 = 468, LINES = [[393.4, 2.4, 0.9], [396.8, 2.2, 0.85], [410.2, 1.6, 0.7], [434.0, 1.8, 0.75], [486.1, 2.0, 0.8], [517.5, 1.8, 0.6], [589.3, 2.4, 0.85], [656.3, 2.4, 0.9]];
      function X(l) { return X0 + (l - 380) / 340 * (X1 - X0); }
      function spec(y, h, zz, a) {
        var sg = c.createLinearGradient(X0, 0, X1, 0);
        sg.addColorStop(0, '#5b34c8'); sg.addColorStop(0.16, '#3458f0'); sg.addColorStop(0.32, '#1cc4ea'); sg.addColorStop(0.44, '#2fd45c'); sg.addColorStop(0.59, '#f6e24a'); sg.addColorStop(0.68, '#ff9a2e'); sg.addColorStop(0.82, '#f03a2c'); sg.addColorStop(1, '#9e1414');
        c.save(); c.globalAlpha = a; c.fillStyle = sg; c.fillRect(X0, y, X1 - X0, h); c.restore();
        for (var n = 0; n < LINES.length; n++) { c.fillStyle = 'rgba(8,10,20,' + LINES[n][2] + ')'; c.fillRect(X(LINES[n][0] * (1 + zz)) - LINES[n][1] / 2, y, LINES[n][1], h); }
      }
      text(c, '光谱 · 吸收线位移（已夸大）', 270, 31, gold, 10.5, 'left', '700');
      spec(38, 8, 0, 0.5); spec(60, 14, z, 1);
      text(c, '静止', 296, 42, dim, 9.5, 'right'); text(c, '观测', 296, 67, white, 9.5, 'right', '700');
      for (i = 0; i < LINES.length; i++) {
        var xa = X(LINES[i][0]), xb = X(LINES[i][0] * (1 + z));
        c.strokeStyle = i === 7 ? gold : 'rgba(255,255,255,.38)'; c.lineWidth = i === 7 ? 1.4 : 0.8; c.beginPath(); c.moveTo(xa, 46); c.lineTo(xb, 60); c.stroke();
      }
      text(c, 'Δλ', X(656.3) - 7, 53, gold, 9.5, 'right', '700');
      for (i = 400; i <= 700; i += 100) { c.strokeStyle = 'rgba(120,160,220,.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(X(i), 75); c.lineTo(X(i), 78); c.stroke(); text(c, i === 700 ? '700 nm' : '' + i, X(i), 87, dim, 9.5, i === 700 ? 'right' : 'center'); }
      // 右中：公式与读数
      c.strokeStyle = 'rgba(120,160,220,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(270, 100); c.lineTo(468, 100); c.moveTo(270, 164); c.lineTo(468, 164); c.stroke();
      text(c, 'z = Δλ / λ₀ = v / c', 369, 116, gold, 15, 'center', '700');
      var lh = 656.3 * (1 + z), dlm = lh - 656.3;
      text(c, 'Hα：656.3 → ' + lh.toFixed(1) + ' nm（Δλ = ' + (dlm >= 0 ? '+' : '−') + Math.abs(dlm).toFixed(1) + ' nm）', 369, 134, white, 10.5, 'center');
      var vk = Math.round(Math.abs(z) * 299792.458 / 100) * 100, vs = String(vk);
      text(c, vk < 200 ? 'v ≈ 0 km/s · 瞬时静止，无频移' : 'v ≈ ' + (z > 0 ? '+' : '−') + (vs.length > 3 ? vs.slice(0, -3) + ',' + vs.slice(-3) : vs) + ' km/s · ' + (z > 0 ? '远离 → 红移' : '靠近 → 蓝移'), 369, 151, Math.abs(z) < 0.002 ? txtc : (z > 0 ? red : blue), 11.5, 'center', '700');
      text(c, '应用', 270, 177, gold, 10.5, 'left', '700');
      text(c, '星系红移 → 哈勃定律 → 宇宙膨胀', 270, 191, txtc, 10);
      text(c, '恒星视向速度 · 雷达测速 · 超声检查', 270, 205, txtc, 10);
      text(c, '波源靠近：波前压缩、频率升高 → 蓝移；远离：波前拉长、频率降低 → 红移', W / 2, H - 10, dim, 11, 'center');
    } },

  /* ---------- 4. 引力波 ---------- */
  { id: 'gw', t: '引力波', tag: '广义相对论',
    desc: '两个大质量天体绕转并合时，会激起时空的涟漪——引力波，以光速向外传播。双黑洞越转越快、越靠越近，辐射出的引力波频率和振幅不断升高，形成「啁啾」波形；并合后形成的新黑洞还会短暂「铃宕」。2015 年 9 月 14 日，LIGO 首次直接探测到双黑洞并合产生的引力波（GW150914）。',
    pts: ['GW150914：36 M☉ 与 29 M☉ 的两个黑洞并合成 62 M☉ 的黑洞，约 3 M☉c² 的质量转化为引力波能量', 'LIGO 用两条 4 km 长的激光干涉臂，测量比质子直径还小得多的长度变化（峰值应变 h ≈ 10⁻²¹）', '2017 年的 GW170817 是双中子星并合，同时观测到伽马暴和千新星，开启了多信使天文学'],
    fact: 'GW150914：36 + 29 M☉ → 62 M☉，约 3 M☉c² 化为引力波；距离约 13 亿光年；频率 35 → 250 Hz',
    wiki: 'First_observation_of_gravitational_waves',
    draw: (function () {
      var T = 12, TI = 9, TM = 0.25, K = TI + TM, F0 = 0.4, AP = Math.pow(K / TM, 0.25), FRD = F0 * Math.pow(K / TM, 0.375) * 1.15, CS = 70;
      var GX0 = 14, GY0 = 34, GD = 10.4, NX = 23, NY = 12, CX = 128, CY = 91, A0 = 44, TH0 = 0.6, WT = 10.6;
      function amp(u) { if (u < TI) return Math.pow(K / (TI - u + TM), 0.25); if (u < TI + 1.4) return AP * Math.exp(-(u - TI) / 0.28); return 0; }        // 波源处的振幅（u：循环内时间）
      function phase(u) { if (u < TI) return TAU * 1.6 * F0 * K * (Math.pow((TI - u + TM) / K, 0.625) - Math.pow(TM / K, 0.625)); return TAU * FRD * (u - TI); }   // 波源处的引力波相位
      function strain(u) { return u < TI + 1.4 ? amp(u) * Math.cos(phase(u)) : 0; }
      function bh(c, x, y, r) { glow(c, x, y, r * 2.6, 'rgba(255,160,90,.5)'); disc(c, x, y, r, '#05060a'); ring(c, x, y, r, '#ffb066', 1.4); }
      return function (c, t) {
        var u = (((t % T) + T) % T), ix, iy, k, uu;
        bg(c); starfield(c, 19, 20);
        // 时空网格：波源发出的两旋臂螺旋波以波速 CS 向外传播（振幅、相位取“推迟时刻”的值）
        var PX = [], PY = [];
        for (iy = 0; iy < NY; iy++) for (ix = 0; ix < NX; ix++) {
          var x = GX0 + ix * GD, y = GY0 + iy * GD, ddx = x - CX, ddy = y - CY, rr = Math.sqrt(ddx * ddx + ddy * ddy) + 1e-6, ps = Math.atan2(ddy, ddx);
          var ur = u - rr / CS; ur -= Math.floor(ur / T) * T;
          var d = 2.6 * amp(ur) * Math.cos(2 * ps - phase(ur) - 2 * TH0) / (1 + (rr / 60) * (rr / 60));
          PX[iy * NX + ix] = x + d * ddx / rr; PY[iy * NX + ix] = y + d * ddy / rr;
        }
        c.save(); c.strokeStyle = 'rgba(110,150,210,.3)'; c.lineWidth = 0.8; c.beginPath();
        for (iy = 0; iy < NY; iy++) for (ix = 0; ix < NX; ix++) { if (ix) c.lineTo(PX[iy * NX + ix], PY[iy * NX + ix]); else c.moveTo(PX[iy * NX + ix], PY[iy * NX + ix]); }
        for (ix = 0; ix < NX; ix++) for (iy = 0; iy < NY; iy++) { if (iy) c.lineTo(PX[iy * NX + ix], PY[iy * NX + ix]); else c.moveTo(PX[iy * NX + ix], PY[iy * NX + ix]); }
        c.stroke(); c.restore();
        // 双黑洞：旋进 → 并合 → 铃宕
        if (u < TI) {
          var tau = TI - u, a = A0 * Math.pow((tau + TM) / K, 0.25), th = phase(u) / 2 + TH0, cth = Math.cos(th), sth = Math.sin(th), a1 = a * 29 / 65, a2 = a * 36 / 65;
          c.save(); c.globalAlpha = Math.min(1, u / 0.8);
          ring(c, CX, CY, a, 'rgba(255,176,102,.25)', 1, [2, 3]);
          for (k = 8; k >= 1; k--) {
            var uk = u - k * 0.045; if (uk < 0) continue;
            var thk = phase(uk) / 2 + TH0, ak = A0 * Math.pow((TI - uk + TM) / K, 0.25), ck = Math.cos(thk), sk = Math.sin(thk);
            disc(c, CX + ak * 29 / 65 * ck, CY + ak * 29 / 65 * sk, 2.2, 'rgba(255,176,102,' + (0.5 * (1 - k / 9)).toFixed(3) + ')');
            disc(c, CX - ak * 36 / 65 * ck, CY - ak * 36 / 65 * sk, 2.2, 'rgba(255,176,102,' + (0.5 * (1 - k / 9)).toFixed(3) + ')');
          }
          bh(c, CX + a1 * cth, CY + a1 * sth, 6.4); bh(c, CX - a2 * cth, CY - a2 * sth, 5.6);
          c.restore();
        } else {
          var sd = u - TI, wob = 0.24 * Math.exp(-sd / 0.3) * Math.cos(TAU * FRD * sd), fl = Math.exp(-sd / 0.45);
          if (fl > 0.02) glow(c, CX, CY, 20 + 46 * fl, 'rgba(255,225,170,' + (0.75 * fl).toFixed(3) + ')');
          c.save(); c.globalAlpha = Math.max(0, Math.min(1, (11.8 - u) / 0.8)); c.translate(CX, CY); c.rotate(TH0);
          c.beginPath(); c.ellipse(0, 0, 9.5 * (1 + wob), 9.5 * (1 - wob), 0, 0, TAU); c.fillStyle = '#05060a'; c.fill();
          c.strokeStyle = '#ffb066'; c.lineWidth = 1.5; c.stroke(); c.restore();
        }
        text(c, '引力波', 14, 18, gold, 13, 'left', '700');
        text(c, u < TI ? '双黑洞 36 M☉ + 29 M☉' : '并合后的黑洞 62 M☉', CX, 27, txtc, 9.5, 'center');
        text(c, u < 7.2 ? '旋进：轨道收缩，波的频率与振幅升高' : (u < TI ? '即将并合：引力波达到最强' : (u < TI + 1.4 ? '并合！新黑洞短暂「铃宕」' : '并合完成：只剩一个黑洞')), W - 14, 18, gold, 12, 'right', '700');
        // 左下：应变曲线（啁啾波形）
        var wx0 = 22, wx1 = 242, wy = 190, ws = 7.5, cu = Math.min(u, WT);
        function WX(q) { return wx0 + q / WT * (wx1 - wx0); }
        text(c, '应变 h(t)', wx0, 161, dim, 9.5); text(c, '并合', WX(TI), 161, gold, 9.5, 'center', '700');
        c.strokeStyle = 'rgba(120,160,220,.3)'; c.lineWidth = 1; c.beginPath(); c.moveTo(wx0, wy); c.lineTo(wx1, wy); c.moveTo(WX(TI), 166); c.lineTo(WX(TI), 207); c.stroke();
        c.save(); c.strokeStyle = 'rgba(255,210,122,.35)'; c.lineWidth = 1.2; c.beginPath();
        for (uu = 0; uu <= WT + 1e-6; uu += 0.02) { if (uu) c.lineTo(WX(uu), wy - ws * strain(uu)); else c.moveTo(WX(uu), wy - ws * strain(uu)); }
        c.stroke(); c.restore();
        c.save(); c.beginPath(); c.rect(wx0 - 2, 164, WX(cu) - wx0 + 2, 46); c.clip();
        c.strokeStyle = gold; c.lineWidth = 1.7; c.beginPath();
        for (uu = 0; uu <= WT + 1e-6; uu += 0.02) { if (uu) c.lineTo(WX(uu), wy - ws * strain(uu)); else c.moveTo(WX(uu), wy - ws * strain(uu)); }
        c.stroke(); c.restore();
        glow(c, WX(cu), wy - ws * strain(cu), 9, 'rgba(255,230,170,.75)'); disc(c, WX(cu), wy - ws * strain(cu), 3, '#fff2c0');
        text(c, '真实信号仅持续约 0.2 秒（动画已放慢）', 22, 216, dim, 9.5); text(c, '时间 →', 242, 216, dim, 9.5, 'right');
        // 右上：LIGO 激光干涉仪（示意）：引力波使两条臂一伸一缩
        var bsx = 318, bsy = 72, L0 = 62, hn = strain(u) / AP, hv = 0.09 * hn, Lx = L0 * (1 + hv), Ly = L0 * (1 - hv), oa = 0.12 + 0.88 * Math.min(1, Math.abs(hn) * 1.6);
        text(c, 'LIGO 激光干涉仪（示意图）', 466, 44, gold, 10.5, 'right', '700'); text(c, '臂长变化已极度夸大', 466, 57, dim, 9.5, 'right');
        c.strokeStyle = 'rgba(255,110,90,.85)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(283, 107); c.lineTo(bsx, bsy); c.stroke();
        c.strokeStyle = 'rgba(255,110,90,.95)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(bsx, bsy); c.lineTo(bsx + Lx, bsy); c.moveTo(bsx, bsy); c.lineTo(bsx, bsy + Ly); c.stroke();
        c.strokeStyle = 'rgba(255,110,90,' + oa.toFixed(3) + ')'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(bsx, bsy); c.lineTo(292, 46); c.stroke();   // 输出光：两臂不等长时变亮
        glow(c, 288, 42, 6 + 8 * Math.abs(hn), 'rgba(255,120,100,' + (0.3 + 0.6 * Math.abs(hn)).toFixed(3) + ')'); ring(c, 288, 42, 4.5, white, 1.2);
        c.fillStyle = '#c9d6ea'; c.fillRect(bsx + Lx, bsy - 8, 3.5, 16); c.fillRect(bsx - 8, bsy + Ly, 16, 3.5);
        c.strokeStyle = white; c.lineWidth = 1.6; c.beginPath(); c.moveTo(bsx - 6, bsy - 7); c.lineTo(bsx + 6, bsy + 7); c.stroke();
        c.fillStyle = '#26344f'; c.fillRect(272, 106, 14, 11); c.strokeStyle = 'rgba(160,190,235,.8)'; c.lineWidth = 1; c.strokeRect(272, 106, 14, 11); disc(c, 279, 111.5, 2, '#ff6a5a');
        text(c, '激光', 279, 126, txtc, 9.5, 'center'); text(c, '探测器', 288, 31, txtc, 9.5, 'center'); text(c, '分束器', 327, 61, txtc, 9.5);
        text(c, '4 km', 351, 84, txtc, 9.5, 'center'); text(c, '4 km', 326, 106, txtc, 9.5); text(c, '反射镜', 390, 72, txtc, 9.5);
        // 右下：GW150914 数据
        c.strokeStyle = 'rgba(120,160,220,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(266, 148); c.lineTo(468, 148); c.stroke();
        text(c, 'GW150914 · 2015-09-14', 268, 161, gold, 11.5, 'left', '700');
        text(c, '36 + 29 M☉ → 62 M☉（约 3 M☉ 化为引力波）', 268, 177, white, 9.5);
        text(c, '距离约 13 亿光年 · 频率 35 → 250 Hz', 268, 192, txtc, 10);
        text(c, '峰值应变 h ≈ 10⁻²¹（臂长变化远小于质子）', 268, 207, txtc, 10);
        text(c, '双黑洞旋进 → 并合 → 铃宕：引力波的振幅与频率越来越高（啁啾）', W / 2, H - 10, dim, 11, 'center');
      };
    })() },

  /* ---------- 5. 恒星视差 ---------- */
  { id: 'parallax', t: '恒星视差', tag: '恒星 · 距离',
    desc: '地球绕太阳公转，半年间从轨道两端（相距 2 AU）看同一颗近星，它在遥远背景星中的位置会有微小偏移。这个偏移角的一半就是「周年视差」p。视差越小，恒星越远：d（秒差距）= 1 / p（角秒）。这是天文学中最基础的「量天尺」，不依赖任何天体物理假设。',
    pts: ['1 角秒视差对应的距离叫 1 秒差距（pc）≈ 3.26 光年；1 AU ≈ 1.496 亿 km', '最近的恒星比邻星视差 0.7685″，距离 1.301 pc ≈ 4.24 光年', '恒星越远视差越小：织女星 0.130″（25 光年）；盖亚卫星以约 10 微角秒的精度测定了约 18 亿颗恒星'],
    fact: 'd（pc）= 1 / p（″）；比邻星视差 0.7685″ → 1.301 pc ≈ 4.24 光年；1 pc ≈ 3.26 光年',
    wiki: 'Stellar_parallax',
    draw: function (c, t) {
      bg(c); starfield(c, 103, 40, 64);
      var T = 10, th = TAU * t / T, SX = 135, SY = 198, RX = 80, RY = 16, STX = 135, STY = 120, k = 1.05, i;
      var ex = SX + RX * Math.cos(th), ey = SY - RY * Math.sin(th);                 // 地球（逆时针公转）
      var ax = STX - k * (ex - STX), ay = STY - k * (ey - STY);                      // 视位置：地球—近星连线的延长线与背景天球的交点
      var mx = STX, my = STY - k * (SY - STY);                                       // 视差椭圆的中心（平均位置）
      c.save(); c.strokeStyle = 'rgba(255,210,122,.3)'; c.lineWidth = 1; c.setLineDash([2, 3]); c.beginPath(); c.ellipse(mx, my, k * RX, k * RY, 0, 0, TAU); c.stroke(); c.restore();
      c.save(); c.strokeStyle = 'rgba(234,242,255,.3)'; c.lineWidth = 1; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(SX, SY); c.lineTo(mx, my); c.stroke(); c.restore();   // 太阳—近星：平均方向
      c.save(); c.strokeStyle = 'rgba(120,160,220,.4)'; c.lineWidth = 1; c.beginPath(); c.ellipse(SX, SY, RX, RY, 0, 0, TAU); c.stroke(); c.restore();
      // 基线：日地距离 1 AU
      c.strokeStyle = 'rgba(121,184,255,.7)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(SX, SY); c.lineTo(ex, ey); c.stroke();
      var bl = Math.hypot(ex - SX, ey - SY) || 1, bnx = -(ey - SY) / bl, bny = (ex - SX) / bl, bo = 13 + 9 * Math.abs(bnx);
      text(c, '1 AU', (SX + ex) / 2 + bnx * bo, (SY + ey) / 2 + bny * bo, sky, 9.5, 'center', '700');
      // 视线：地球 → 近星 → 视位置
      c.strokeStyle = 'rgba(255,220,140,.6)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(ex, ey); c.lineTo(ax, ay); c.stroke();
      // 视差角 p
      var a1 = Math.atan2(ey - STY, ex - STX), pa = Math.abs(Math.PI / 2 - a1);
      if (pa > 0.03) {
        c.strokeStyle = 'rgba(255,210,122,.9)'; c.lineWidth = 1.4; c.beginPath(); c.arc(STX, STY, 30, Math.PI / 2, a1, a1 < Math.PI / 2); c.stroke();
        c.save(); c.globalAlpha = Math.min(1, (pa - 0.03) / 0.1);
        text(c, 'p', STX + Math.cos((Math.PI / 2 + a1) / 2) * 42, STY + Math.sin((Math.PI / 2 + a1) / 2) * 42, gold, 12, 'center', '700'); c.restore();
      }
      sunAt(c, SX, SY, 9);
      glow(c, ex, ey, 16, 'rgba(100,170,255,.4)'); disc(c, ex, ey, 6, '#3d7de0'); disc(c, ex - 1.6, ey - 1.6, 2.2, 'rgba(190,230,255,.65)');
      glow(c, STX, STY, 22, 'rgba(255,230,160,.55)'); disc(c, STX, STY, 4.2, '#fff2c0');
      for (i = 10; i >= 1; i--) { var tk = th - i * 0.09, ekx = SX + RX * Math.cos(tk), eky = SY - RY * Math.sin(tk); disc(c, STX - k * (ekx - STX), STY - k * (eky - STY), 1.4, 'rgba(255,210,122,' + (0.5 * (1 - i / 11)).toFixed(3) + ')'); }
      ring(c, ax, ay, 4.2, gold, 1.4); disc(c, ax, ay, 1.8, '#fff2c0');
      text(c, '恒星视差', 14, 18, gold, 13, 'left', '700');
      text(c, '遥远背景星', 14, 62, dim, 9.5);
      text(c, '视位置', 225, 33, gold, 9.5, 'left', '700'); text(c, '视差椭圆', 225, 45, 'rgba(255,210,122,.75)', 9.5);
      text(c, '近星（比邻星）', STX + 10, STY - 9, gold, 10, 'left', '700');
      c.save(); c.globalAlpha = Math.max(0, Math.min(1, (Math.abs(Math.atan2(Math.sin(th - Math.PI), Math.cos(th - Math.PI))) - 0.35) / 0.3, (Math.sin(th) + 0.65) / 0.3));
      text(c, '太阳', SX - 15, SY, gold, 10, 'right'); c.restore();
      text(c, '地球', ex + 13 * Math.cos(th) + (1 - Math.abs(Math.cos(th))) * 16 * (Math.sin(th) > 0 ? 1 : -1), ey - 13 * Math.sin(th), sky, 10, 'center');
      text(c, '视差角 p = ' + (0.7685 * Math.abs(Math.cos(th))).toFixed(3) + '″', 14, 228, white, 10.5, 'left', '700');
      text(c, '公转一周 → 视位置绕椭圆一周', W - 14, 18, gold, 12, 'right', '700');
      // 右侧：公式与数据
      var RX0 = 370;
      text(c, 'd = 1 / p', RX0, 38, gold, 18, 'center', '700');
      text(c, 'd：秒差距 pc　　p：角秒 ″', RX0, 57, txtc, 10, 'center');
      text(c, '1 pc = 1 AU / tan 1″ ≈ 3.26 光年', RX0, 72, white, 10, 'center');
      c.strokeStyle = 'rgba(120,160,220,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(270, 84); c.lineTo(468, 84); c.stroke();
      text(c, '恒星', 272, 96, dim, 9.5); text(c, '视差 p', 352, 96, dim, 9.5, 'right'); text(c, 'pc', 404, 96, dim, 9.5, 'right'); text(c, '光年', 466, 96, dim, 9.5, 'right');
      text(c, '比邻星', 272, 112, gold, 10.5, 'left', '700'); text(c, '0.7685″', 352, 112, gold, 10.5, 'right', '700'); text(c, '1.30', 404, 112, gold, 10.5, 'right', '700'); text(c, '4.24', 466, 112, gold, 10.5, 'right', '700');
      text(c, '天狼星', 272, 128, white, 10.5); text(c, '0.379″', 352, 128, white, 10.5, 'right'); text(c, '2.64', 404, 128, white, 10.5, 'right'); text(c, '8.60', 466, 128, white, 10.5, 'right');
      text(c, '织女星', 272, 144, white, 10.5); text(c, '0.130″', 352, 144, white, 10.5, 'right'); text(c, '7.68', 404, 144, white, 10.5, 'right'); text(c, '25.0', 466, 144, white, 10.5, 'right');
      c.strokeStyle = 'rgba(120,160,220,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(270, 156); c.lineTo(468, 156); c.stroke();
      text(c, '盖亚（Gaia）卫星', 272, 170, sky, 11, 'left', '700');
      text(c, '亮星精度约 10 微角秒（10⁻⁵″）', 272, 186, txtc, 10);
      text(c, '已测定约 18 亿颗恒星的视差', 272, 201, txtc, 10);
      text(c, '→ 可直接测到数万光年外', 272, 216, dim, 10);
      text(c, '地球公转 → 近星在背景星空上画出一个视差椭圆 → 周年视差', W / 2, H - 10, dim, 11, 'center');
    } },

  /* ---------- 6. 流星雨 ---------- */
  { id: 'meteors', t: '流星雨', tag: '太阳系',
    desc: '地球每年绕太阳公转时，会穿过彗星（少数是小行星）沿轨道散布的尘埃带。沙粒大小的尘埃以每秒几十公里的速度冲入大气层，在约 80–120 km 的高空摩擦生热、汽化发光，形成流星雨。由于这些尘埃颗粒彼此平行运动，透视效应使它们看起来都从同一点射出——辐射点。',
    pts: ['流星雨以辐射点所在的星座命名：英仙座、双子座、象限仪座……', 'ZHR（天顶每时出现率）是理想条件下的每小时流星数：英仙座约 100，双子座约 120', '英仙座流星雨来自 109P/Swift–Tuttle 彗星（周期 133 年），速度约 59 km/s；双子座流星雨来自小行星 3200 Phaethon，速度约 35 km/s'],
    fact: '英仙座流星雨极大在 8 月 12–13 日，ZHR ≈ 100，速度约 59 km/s，母体是 109P/Swift–Tuttle 彗星',
    wiki: 'Meteor_shower',
    draw: (function () {
      var SH = [
        { name: '英仙座', peak: '8月12–13日', zhr: 100, v: 59, parent: '109P/Swift–Tuttle 彗星', rx: 160, ry: 70 },
        { name: '双子座', peak: '12月13–14日', zhr: 120, v: 35, parent: '3200 Phaethon（小行星）', rx: 96, ry: 62 },
        { name: '象限仪座', peak: '1月3–4日', zhr: 110, v: 41, parent: '2003 EH1（熄灭的彗星）', rx: 132, ry: 48 }
      ];
      var SEG = 9, N = 56, COL = ['255,244,214', '190,255,214', '255,200,146', '214,232,255'], D = null;
      var a = 90, e = 0.9, p = a * (1 - e * e), RE = 24, FL = 0.4, nuN = Math.acos((p / RE - 1) / e), phN = Math.PI - nuN, NUC = -2.27;
      function build() {
        var s = 90210, out = { ms: [], dust: [] }, i;
        function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
        for (i = 0; i < N; i++) out.ms.push({ ang: rnd() * TAU, per: 2.0 + 2.4 * rnd(), off: rnd() * 9, life: 0.5 + 0.45 * rnd(), r0: 6 + 22 * rnd(), r1: 70 + 120 * rnd(), mag: 0.45 + 0.55 * rnd(), col: Math.floor(rnd() * 4), delay: rnd() * 0.9 });
        for (i = 0; i < 96; i++) out.dust.push({ nu: (-180 + i * 3.75 + (rnd() - 0.5) * 3) * Math.PI / 180, jx: (rnd() - 0.5) * 5, jy: (rnd() - 0.5) * 3.4, sz: 0.6 + rnd() * 0.7 });
        return out;
      }
      function co(nu) { var r = p / (1 + e * Math.cos(nu)); return [r * Math.cos(nu), r * Math.sin(nu)]; }      // 彗星轨道（近日点朝 −x）的平面坐标
      function meteor(c, m, ph, rx, ry, al0) {
        var dx = Math.cos(m.ang), dy = Math.sin(m.ang), d = m.r0 + (m.r1 - m.r0) * Math.pow(ph, 1.5);
        var len = (4 + 0.36 * d) * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, ph * 1.25)));
        var hx = rx + dx * d, hy = ry + dy * d, tx = hx - dx * len, ty = hy - dy * len;
        var al = al0 * Math.min(1, ph / 0.1) * Math.min(1, (1 - ph) / 0.4) * m.mag, col = COL[m.col];
        var g = c.createLinearGradient(tx, ty, hx, hy);
        g.addColorStop(0, 'rgba(' + col + ',0)'); g.addColorStop(1, 'rgba(' + col + ',' + (0.95 * al).toFixed(3) + ')');
        c.save(); c.lineCap = 'round'; c.strokeStyle = g; c.lineWidth = 1.1 + 1.2 * m.mag; c.beginPath(); c.moveTo(tx, ty); c.lineTo(hx, hy); c.stroke(); c.restore();
        glow(c, hx, hy, 4 + 6 * m.mag, 'rgba(' + col + ',' + (0.55 * al).toFixed(3) + ')');
        disc(c, hx, hy, 0.8 + 0.7 * m.mag, 'rgba(255,255,255,' + al.toFixed(3) + ')');
      }
      return function (c, t) {
        if (!D) D = build();
        var tc = (((t % (SEG * 3)) + SEG * 3) % (SEG * 3)), idx = Math.floor(tc / SEG) % 3, lt = tc - Math.floor(tc / SEG) * SEG, prev = (idx + 2) % 3, sh = SH[idx], i;
        var e0 = Math.min(1, lt / 0.8), es = e0 * e0 * (3 - 2 * e0), fade = Math.max(0, Math.min(1, lt / 0.6, (SEG - lt) / 0.6));
        var rx = SH[prev].rx + (sh.rx - SH[prev].rx) * es, ry = SH[prev].ry + (sh.ry - SH[prev].ry) * es;
        var tb = (((t % 4) + 4) % 4), burst = tb < 1.6 ? 1 - tb / 1.6 : 0;                 // 地球刚穿过尘埃带（周期 4 秒）
        bg(c); starfield(c, 113, 64, 200);
        // 左：夜空与流星（都从辐射点射出；离辐射点越远，轨迹越长、越快）
        c.save(); c.beginPath(); c.rect(8, 26, 254, 182); c.clip();
        var cnt = Math.round(N * sh.zhr / 155), sp = sh.v / 59;
        for (i = 0; i < N; i++) {
          var m = D.ms[i], ph;
          if (i < cnt) { ph = ((((t + m.off) % m.per) + m.per) % m.per) / (m.life / sp); if (ph < 1) meteor(c, m, ph, rx, ry, fade); }
          else { ph = (tb - m.delay) / (m.life / sp); if (ph > 0 && ph < 1) meteor(c, m, ph, rx, ry, 1); }      // 穿过尘埃带时的一阵爆发
        }
        glow(c, rx, ry, 20 + 8 * burst, 'rgba(200,220,255,' + (0.16 + 0.2 * burst).toFixed(3) + ')');
        ring(c, rx, ry, 5.5, 'rgba(234,242,255,.8)', 1.1); ring(c, rx, ry, 9.5 + 2 * Math.sin(t * 2.4), 'rgba(234,242,255,.3)', 1, [2, 3]);
        c.strokeStyle = 'rgba(234,242,255,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(rx - 12, ry); c.lineTo(rx - 7, ry); c.moveTo(rx + 7, ry); c.lineTo(rx + 12, ry); c.moveTo(rx, ry - 12); c.lineTo(rx, ry - 7); c.moveTo(rx, ry + 7); c.lineTo(rx, ry + 12); c.stroke();
        c.fillStyle = '#050a12'; c.beginPath(); c.moveTo(8, 208); c.lineTo(8, 192);                  // 地面
        for (var x = 8; x <= 262; x += 6) c.lineTo(x, 191 + 3.5 * Math.sin(x * 0.045) + 2 * Math.sin(x * 0.13 + 1.2));
        c.lineTo(262, 208); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(150,170,205,.85)'; c.lineWidth = 1.2; c.lineCap = 'round';            // 观测者（剪影）
        c.beginPath(); c.moveTo(40, 188.5); c.lineTo(40, 195); c.lineTo(37.6, 199); c.moveTo(40, 195); c.lineTo(42.4, 199); c.moveTo(40, 190.5); c.lineTo(45.5, 187.5); c.stroke(); c.lineCap = 'butt';
        disc(c, 40, 186.3, 2, 'rgba(150,170,205,.85)');
        c.restore();
        c.strokeStyle = 'rgba(120,160,220,.2)'; c.lineWidth = 1; c.strokeRect(8, 26, 254, 182);
        text(c, '流星雨', 14, 18, gold, 13, 'left', '700');
        c.save(); c.globalAlpha = fade; text(c, '辐射点 · ' + sh.name, rx + 14, ry - 12, gold, 10.5, 'left', '700'); c.restore();
        text(c, '流星雨以辐射点所在的星座命名', 14, 222, dim, 9.5);
        text(c, '速度 ' + sh.v + ' km/s', 254, 222, txtc, 9.5, 'right');
        text(c, sh.name + '流星雨 · 极大 ' + sh.peak, W - 14, 18, gold, 12, 'right', '700');
        // 右上：彗星轨道、尘埃带与地球轨道（示意图，未按比例）
        var sx = 288, sy = 74;
        c.save(); c.strokeStyle = 'rgba(160,190,235,.45)'; c.lineWidth = 1; c.beginPath(); c.ellipse(sx + a * e, sy, a, FL * a * Math.sqrt(1 - e * e), 0, 0, TAU); c.stroke(); c.restore();
        for (i = 0; i < D.dust.length; i++) {
          var dq = D.dust[i], q = co(dq.nu), dn = Math.abs(Math.atan2(Math.sin(dq.nu - nuN), Math.cos(dq.nu - nuN))), dc = Math.abs(Math.atan2(Math.sin(dq.nu - NUC), Math.cos(dq.nu - NUC)));
          var wgt = 0.3 + 0.7 * Math.max(Math.exp(-dn * dn / 0.3), Math.exp(-dc * dc / 0.35));
          disc(c, sx - q[0] + dq.jx, sy - FL * q[1] + dq.jy, dq.sz, 'rgba(255,214,150,' + (0.75 * wgt).toFixed(3) + ')');
        }
        c.save(); c.strokeStyle = 'rgba(121,184,255,.6)'; c.lineWidth = 1; c.beginPath(); c.ellipse(sx, sy, RE, FL * RE, 0, 0, TAU); c.stroke(); c.restore();
        var ph = TAU * t / 4 + phN, ex = sx + RE * Math.cos(ph), ey = sy - FL * RE * Math.sin(ph), nx = sx - RE * Math.cos(nuN), ny = sy - FL * RE * Math.sin(nuN);   // 交点：地球穿过尘埃带的位置
        if (tb < 1.2) ring(c, nx, ny, 4 + 16 * tb / 1.2, 'rgba(255,220,150,' + (0.9 * (1 - tb / 1.2)).toFixed(3) + ')', 1.5);
        sunAt(c, sx, sy, 4.5);
        glow(c, ex, ey, 9, 'rgba(100,170,255,.5)'); disc(c, ex, ey, 3.2, '#4a8ce8');
        var cq = co(NUC), cxm = sx - cq[0], cym = sy - FL * cq[1], cl = Math.hypot(cxm - sx, cym - sy) || 1, tdx = (cxm - sx) / cl, tdy = (cym - sy) / cl;
        var tg = c.createLinearGradient(cxm, cym, cxm + tdx * 24, cym + tdy * 24);
        tg.addColorStop(0, 'rgba(200,230,255,.75)'); tg.addColorStop(1, 'rgba(200,230,255,0)');
        c.fillStyle = tg; c.beginPath(); c.moveTo(cxm - tdy * 1.5, cym + tdx * 1.5); c.lineTo(cxm + tdx * 24 - tdy * 5.5, cym + tdy * 24 + tdx * 5.5); c.lineTo(cxm + tdx * 24 + tdy * 5.5, cym + tdy * 24 - tdx * 5.5); c.lineTo(cxm + tdy * 1.5, cym - tdx * 1.5); c.closePath(); c.fill();
        glow(c, cxm, cym, 8, 'rgba(210,235,255,.8)'); disc(c, cxm, cym, 2.2, '#eef7ff');
        text(c, tb < 1.2 ? '★ 地球穿过尘埃带 → 流星雨' : '地球每年穿过彗星尘埃带一次', 268, 34, tb < 1.2 ? gold : dim, 10, 'left', tb < 1.2 ? '700' : '500');
        text(c, '尘埃带', nx + 6, ny - 14, orange, 9.5, 'left', '700');
        text(c, '太阳', sx, sy + 23, gold, 9.5, 'center'); text(c, '地球轨道', sx + 28, sy + 3, sky, 9.5);
        text(c, '彗星轨道', 438, 97, 'rgba(160,190,235,.8)', 9.5, 'right'); text(c, '母体：' + sh.parent, 268, 111, txtc, 9.5);
        text(c, '地球', Math.max(ex - 6, 290), ey - 12, sky, 9.5, 'right');
        // 右下：三大流星雨
        var TY = [144, 160, 176];
        c.strokeStyle = 'rgba(120,160,220,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(268, 119); c.lineTo(468, 119); c.moveTo(268, 186); c.lineTo(468, 186); c.stroke();
        text(c, '流星雨', 270, 129, dim, 9.5); text(c, '极大', 318, 129, dim, 9.5); text(c, 'ZHR', 410, 129, dim, 9.5, 'right'); text(c, '速度', 466, 129, dim, 9.5, 'right');
        for (i = 0; i < 3; i++) {
          var s2 = SH[i], on = i === idx;
          text(c, s2.name, 270, TY[i], on ? gold : txtc, 10.5, 'left', '700');
          text(c, s2.peak, 318, TY[i], on ? white : dim, 10);
          text(c, '' + s2.zhr, 410, TY[i], on ? white : dim, 10.5, 'right', on ? '700' : '500');
          text(c, s2.v + ' km/s', 466, TY[i], on ? white : dim, 10, 'right');
        }
        text(c, 'ZHR = 理想条件下每小时可见的流星数', 268, 199, txtc, 9.5);
        text(c, '（辐射点在天顶、极限星等 6.5 等）', 268, 211, dim, 9.5);
        text(c, '彗星尘埃沿轨道散布，地球穿过时形成流星雨；所有流星看起来都从辐射点射出', W / 2, H - 10, dim, 11, 'center');
      };
    })() }
,
      
  /* ---------- 1. 极光 ---------- */
  { id: 'aurora', t: '极光', tag: '空间天气',
    desc: '太阳风里的带电粒子（主要是电子）被地球磁场挡在外侧，绝大部分绕开地球；少部分被磁场俘获，在磁尾中被加速，再沿磁力线沉降到两极附近的高层大气，撞击氧原子和氮分子使其发光，形成环绕磁极的极光卵。',
    pts: ['氧原子发 557.7 nm 的绿光（100–150 km 最亮）和 630.0 nm 的红光（200 km 以上）', '氮分子离子发 427.8 nm 的蓝紫光，出现在极光下缘（约 100 km 处）', '太阳风越强、行星际磁场越乱，极光带越亮、越向低纬度扩张；磁暴时在中低纬度也能看到'],
    fact: '极光高度约 100–300 km；绿色主要来自氧原子 557.7 nm；极光卵在磁纬约 65–70°',
    wiki: 'Aurora',
    draw: (function () {
      var S = null;
      function build() {
        var s = 8128, out = [], i;
        function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
        for (i = 0; i < 52; i++) { var y0 = (rnd() * 2 - 1) * 88; if (Math.abs(y0) < 4) y0 = y0 < 0 ? -4 : 4; out.push({ y0: y0, ph: rnd(), v: 0.10 + 0.05 * rnd(), a: 0.3 + 0.5 * rnd() }); }
        return out;
      }
      function ym(x) { var d = x - 84; return d <= 0 ? 0 : 76 * Math.sqrt(1 - Math.exp(-d / 50)) + 0.05 * d; }   // 磁层顶（示意）
      function yb(x) { var d = x - 58; return d <= 0 ? 0 : 92 * Math.sqrt(1 - Math.exp(-d / 55)); }             // 弓激波（示意）
      function fl(c, ex, ey, er, L, xs, sg) {                                                                   // 偶极场线：L 为赤道处距离（地球半径）
        var l0 = Math.acos(Math.sqrt(1.12 / L)), n, la, r;
        c.beginPath();
        for (n = 0; n <= 40; n++) { la = -l0 + 2 * l0 * n / 40; r = L * er * Math.cos(la) * Math.cos(la); if (n) c.lineTo(ex + sg * xs * r * Math.cos(la), ey - r * Math.sin(la)); else c.moveTo(ex + sg * xs * r * Math.cos(la), ey - r * Math.sin(la)); }
        c.stroke();
      }
      function lbl(c, s, y, col) { c.fillStyle = 'rgba(4,7,15,.64)'; c.fillRect(383, y - 7, 91, 14); text(c, s, 469, y, col, 10, 'right', '700'); }
      return function (c, t) {
        if (!S) S = build();
        bg(c); starfield(c, 127, 30, 200);
        var k = Math.pow(0.5 - 0.5 * Math.cos(TAU * (t % 12) / 12), 1.4);       // 亚暴强度：平静 → 活跃 → 平静
        var ex = 132, ey = 126, er = 8, i, j, h, x, n, y;
        /* ---- 左：太阳风与磁层（侧视） ---- */
        sunAt(c, 10, ey, 9); text(c, '太阳', 14, ey + 24, gold, 10, 'center');
        for (i = 0; i < S.length; i++) {                                          // 太阳风粒子：遇到磁层顶绕行
          var p = S[i], xx = 22 + ((t * p.v + p.ph) % 1) * 240, x2 = xx - 9, sg = p.y0 < 0 ? -1 : 1;
          var yy = ey + sg * Math.sqrt(p.y0 * p.y0 + Math.pow(ym(xx) + 5, 2)), y2 = ey + sg * Math.sqrt(p.y0 * p.y0 + Math.pow(ym(x2) + 5, 2));
          var al = p.a * Math.max(0, Math.min(1, (xx - 22) / 14, (262 - xx) / 14));
          c.strokeStyle = 'rgba(255,236,190,' + al.toFixed(3) + ')'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x2, y2); c.lineTo(xx, yy); c.stroke();
          disc(c, xx, yy, 1.1, 'rgba(255,244,214,' + Math.min(1, al + 0.2).toFixed(3) + ')');
        }
        c.save(); c.lineWidth = 1; c.setLineDash([3, 4]); c.strokeStyle = 'rgba(255,156,106,.5)'; c.beginPath();      // 弓激波
        for (h = -1; h <= 1; h += 2) for (x = 58; x <= 262; x += 4) { if (x > 58) c.lineTo(x, ey + h * yb(x)); else c.moveTo(x, ey + h * yb(x)); }
        c.stroke(); c.restore();
        c.save(); c.strokeStyle = 'rgba(121,184,255,.75)'; c.lineWidth = 1.4; c.beginPath();                         // 磁层顶
        for (h = -1; h <= 1; h += 2) for (x = 84; x <= 262; x += 4) { if (x > 84) c.lineTo(x, ey + h * ym(x)); else c.moveTo(x, ey + h * ym(x)); }
        c.stroke(); c.restore();
        c.save(); c.strokeStyle = 'rgba(121,184,255,.32)'; c.lineWidth = 1;                                        // 磁力线：向日侧被压扁，背日侧被拉长
        fl(c, ex, ey, er, 2.3, 0.62, -1); fl(c, ex, ey, er, 3.6, 0.62, -1); fl(c, ex, ey, er, 5.2, 0.62, -1);
        fl(c, ex, ey, er, 2.6, 1.25, 1); fl(c, ex, ey, er, 4.5, 1.25, 1); fl(c, ex, ey, er, 7, 1.3, 1); fl(c, ex, ey, er, 10, 1.3, 1);
        for (j = 0; j < 4; j++) for (h = -1; h <= 1; h += 2) { c.beginPath(); c.moveTo(ex + 1.5, ey + h * 7.4); c.quadraticCurveTo(ex + 26, ey + h * (10 + 9 * j), 262, ey + h * (16 + 12 * j)); c.stroke(); }
        c.restore();
        c.fillStyle = 'rgba(255,156,106,.12)'; c.fillRect(176, ey - 2.5, 86, 5);                                   // 等离子体片
        for (j = 0; j < 5; j++) {                                                  // 沉降粒子：从等离子体片沿磁力线落向极区
          var u = (t * 0.4 + j / 5) % 1, la = 0.1 + u * 1.02, lb = la - 0.07;
          var r1 = 7 * er * Math.cos(la) * Math.cos(la), r0 = 7 * er * Math.cos(lb) * Math.cos(lb);
          for (h = -1; h <= 1; h += 2) {
            c.strokeStyle = 'rgba(190,255,210,' + (0.8 * Math.min(1, u * 5)).toFixed(3) + ')'; c.lineWidth = 1.3;
            c.beginPath(); c.moveTo(ex + 1.3 * r0 * Math.cos(lb), ey + h * r0 * Math.sin(lb)); c.lineTo(ex + 1.3 * r1 * Math.cos(la), ey + h * r1 * Math.sin(la)); c.stroke();
            disc(c, ex + 1.3 * r1 * Math.cos(la), ey + h * r1 * Math.sin(la), 1.3, '#d8ffe4');
          }
        }
        glow(c, ex + 2.5, ey - 7.2, 6 + 5 * k, 'rgba(90,255,150,' + (0.55 + 0.4 * k).toFixed(3) + ')');           // 极区上空的极光
        glow(c, ex + 2.5, ey + 7.2, 6 + 5 * k, 'rgba(90,255,150,' + (0.55 + 0.4 * k).toFixed(3) + ')');
        disc(c, ex, ey, er, '#3d7de0');
        c.save(); c.beginPath(); c.arc(ex, ey, er, 0, TAU); c.clip(); c.fillStyle = 'rgba(4,8,20,.6)'; c.fillRect(ex + 1, ey - er, er, 2 * er); c.restore();
        c.strokeStyle = 'rgba(234,242,255,.55)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(36, 63); c.lineTo(56, 63); c.stroke();
        c.fillStyle = 'rgba(234,242,255,.55)'; c.beginPath(); c.moveTo(60, 63); c.lineTo(54, 60); c.lineTo(54, 66); c.closePath(); c.fill();
        text(c, '太阳风', 34, 53, txtc, 10); text(c, '弓激波', 118, 40, orange, 10, 'center'); text(c, '磁层顶', 214, 59, blue, 10, 'center');
        text(c, '磁尾', 242, 116, txtc, 10, 'center'); text(c, '地球', ex, ey + 22, sky, 10, 'center');
        c.strokeStyle = 'rgba(234,242,255,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(ex + 6, ey - 9); c.lineTo(148, 100); c.stroke();
        text(c, '极光', 150, 97, white, 10, 'left', '700');
        /* ---- 右上：极光卵（北极上空俯视） ---- */
        var px = 308, py = 66, PR = 30, oa = PR * (0.60 + 0.10 * k), ob = PR * (0.50 + 0.07 * k), ox = px + 3.5 + 1.5 * k;
        disc(c, px, py, PR, '#2f6fd0');
        c.save(); c.beginPath(); c.arc(px, py, PR, 0, TAU); c.clip();
        c.fillStyle = 'rgba(4,8,20,.66)'; c.fillRect(px, py - PR, PR, PR);
        c.fillStyle = 'rgba(120,205,150,.45)'; c.beginPath(); c.ellipse(px - 12, py - 9, 7, 5, 0.5, 0, TAU); c.fill(); c.beginPath(); c.ellipse(px - 7, py + 12, 5, 7, 0.2, 0, TAU); c.fill();
        c.restore();
        ring(c, px, py, PR, 'rgba(150,180,220,.55)', 1);
        c.save(); c.globalCompositeOperation = 'lighter';
        c.strokeStyle = 'rgba(90,255,150,.38)'; c.lineWidth = 2; c.beginPath(); c.ellipse(ox, py, oa, ob, 0, 0, TAU); c.stroke();
        c.strokeStyle = 'rgba(90,255,150,' + (0.16 + 0.2 * k).toFixed(3) + ')'; c.lineWidth = 8; c.beginPath(); c.ellipse(ox, py, oa, ob, 0, -Math.PI / 2, Math.PI / 2); c.stroke();
        c.strokeStyle = 'rgba(120,255,170,' + (0.6 + 0.4 * k).toFixed(3) + ')'; c.lineWidth = 2.6; c.beginPath(); c.ellipse(ox, py, oa, ob, 0, -Math.PI / 2, Math.PI / 2); c.stroke();
        c.restore();
        disc(c, px, py, 1.6, white); text(c, 'N', px, py - 7, white, 9, 'center', '700');
        text(c, '昼', px - PR - 9, py, dim, 9.5, 'center'); text(c, '夜', px + PR + 9, py, dim, 9.5, 'center');
        text(c, '极光卵', 358, 46, gold, 12, 'left', '700'); text(c, '环绕磁极的环带', 358, 63, white, 10.5);
        text(c, '磁纬约 65–70°', 358, 78, txtc, 10); text(c, '向夜侧偏移，磁暴时扩张', 358, 92, txtc, 10);
        /* ---- 右下：极光的高度与颜色 ---- */
        var gy = 222, kk = 0.26, ax = 304;                                           // 0.26 px/km，地面在 y = 222
        var g = c.createLinearGradient(0, gy - kk * 400, 0, gy);
        g.addColorStop(0, 'rgba(255,90,90,0)'); g.addColorStop(0.25, 'rgba(255,96,96,.44)'); g.addColorStop(0.5, 'rgba(225,190,120,.36)');
        g.addColorStop(0.63, 'rgba(90,255,150,.62)'); g.addColorStop(0.72, 'rgba(80,255,140,1)'); g.addColorStop(0.765, 'rgba(160,125,255,.95)'); g.addColorStop(0.80, 'rgba(120,100,255,0)');
        c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g;
        c.strokeStyle = 'rgba(80,255,140,' + (0.10 + 0.08 * k).toFixed(3) + ')'; c.lineWidth = 12; c.beginPath();                 // 极光带的柔光
        for (x = 308; x <= 472; x += 4) { y = gy - kk * (104 + 5 * Math.sin(0.06 * x + t * 0.4)); if (x > 308) c.lineTo(x, y); else c.moveTo(x, y); }
        c.stroke();
        for (i = 0; i < 64; i++) {
          var xb = 310 + (i + 0.5) * 2.5, xf = xb + 7 * Math.sin(0.045 * xb + t * 0.5) + 3 * Math.sin(0.11 * xb - t * 0.8);
          var hb = 88 + 5 * Math.sin(0.06 * xb + t * 0.4), ht = 235 + 110 * (0.5 + 0.5 * Math.sin(0.05 * xb + t * 0.33 + 1.3)) * (0.55 + 0.45 * k);
          var fk = Math.pow(0.5 + 0.5 * Math.sin(t * 1.6 + i * 1.37), 2);
          c.globalAlpha = (0.3 + 0.6 * fk) * (0.55 + 0.45 * k); c.fillRect(xf - 1.5, gy - kk * ht, 3, kk * (ht - hb));
        }
        c.restore();
        c.strokeStyle = 'rgba(120,160,220,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(ax, 116); c.lineTo(ax, gy); c.stroke();
        for (n = 1; n <= 3; n++) { c.beginPath(); c.moveTo(ax - 3, gy - kk * 100 * n); c.lineTo(ax + 3, gy - kk * 100 * n); c.stroke(); text(c, 100 * n + ' km', ax - 5, gy - kk * 100 * n, dim, 9.5, 'right'); }
        c.fillStyle = '#07101c'; c.fillRect(ax, gy, 168, 6); c.strokeStyle = 'rgba(120,160,220,.4)'; c.beginPath(); c.moveTo(ax, gy); c.lineTo(472, gy); c.stroke();
        text(c, '地面', ax + 5, gy + 3.5, dim, 9);
        c.strokeStyle = 'rgba(234,242,255,.5)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(383, 144); c.lineTo(370, 149); c.moveTo(383, 180); c.lineTo(370, 190); c.moveTo(383, 207); c.lineTo(370, 199); c.stroke();
        lbl(c, '氧 630.0 nm · 红', 143, '#ff9c8a'); lbl(c, '氧 557.7 nm · 绿', 179, '#7dffb0'); lbl(c, '氮 427.8 nm · 蓝紫', 208, '#b9a8ff');
        text(c, '极光 · 太阳风与地球磁层', 14, 18, gold, 13, 'left', '700');
        text(c, k > 0.6 ? '磁暴 / 亚暴：极光带增强并向低纬扩张' : '平静期：极光带收缩在极区', W - 14, 18, gold, 12, 'right', '700');
        text(c, '太阳风粒子沿磁力线沉降到极区高层大气：氧发绿光、氮发蓝紫光', W / 2, H - 10, dim, 11, 'center');
      };
    })() },

  /* ---------- 2. 日行迹 ---------- */
  { id: 'analemma', t: '日行迹', tag: '地球运动',
    desc: '一年里每天在同一时刻（平太阳时）给太阳拍一张照片，把它的位置连起来，会得到一个「8」字：横向的摆动来自均时差——真太阳时与平太阳时的差；纵向的摆动来自太阳赤纬在 ±23.44° 之间的周年变化。',
    pts: ['均时差在 −14.2 分（2 月 11 日前后）到 +16.4 分（11 月 3 日前后）之间变化，一年有 4 次为 0', '两个原因叠加：地球轨道是椭圆（公转速度不均）和地轴倾斜 23.44°', '8 字上环小、下环大；世界各地看到的日行迹形状相同，只是随纬度倾斜、随经度转动'],
    fact: '均时差约 −14.2 至 +16.4 分钟；赤纬 ±23.44°（黄赤交角）',
    wiki: 'Analemma',
    draw: (function () {
      var D = null, TY = 18, ML = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], GX0 = 290, GW = 172;
      function eot(n) { var g = TAU * (n - 1) / 365; return 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g)); }
      function dec(n) { var g = TAU * (n - 1) / 365; return (0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)) * 57.29578; }
      function md(n) { var m = 0, d = Math.floor(n); while (m < 11 && d > ML[m]) { d -= ML[m]; m++; } return [m, d]; }
      function X(e) { return 112 + 5.2 * e; }                    // 左图：横向 = 均时差（分）
      function Y(d) { return 122 - 3.55 * d; }                  // 左图：纵向 = 赤纬（度）
      function GX(n) { return GX0 + (n - 0.5) / 365 * GW; }     // 右图：横向 = 年积日
      function build() {
        var pts = [], zeros = [], i, p = eot(0.25);
        for (i = 0; i <= 730; i++) pts.push([eot(i / 2), dec(i / 2)]);
        for (i = 1; i <= 1460; i++) { var e = eot(i / 4); if ((p < 0) !== (e < 0)) zeros.push(i / 4 - 0.25 + 0.25 * (0 - p) / (e - p)); p = e; }
        return { pts: pts, zeros: zeros, ms: [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334] };
      }
      return function (c, t) {
        if (!D) D = build();
        bg(c); starfield(c, 139, 24);
        var n = 1 + ((t / TY) % 1) * 364.999, E = eot(n), dd = dec(n), i, m = md(n), P = D.pts;
        var sx = X(E), sy = Y(dd), i1 = Math.min(730, Math.floor(2 * n));
        /* ---- 左：8 字曲线 ---- */
        c.save(); c.strokeStyle = 'rgba(120,160,220,.3)'; c.lineWidth = 1; c.setLineDash([2, 4]);
        c.beginPath(); c.moveTo(X(-15), 122); c.lineTo(X(17), 122); c.moveTo(112, 36); c.lineTo(112, 210); c.stroke(); c.restore();
        text(c, '−14′', X(-14.2), 217, dim, 9.5, 'center'); text(c, '0', 112, 217, dim, 9.5, 'center'); text(c, '+16′', X(16.4), 217, dim, 9.5, 'center');
        text(c, '+23.4°', 30, Y(23.44), dim, 9.5); text(c, '−23.4°', 30, Y(-23.44), dim, 9.5);
        text(c, '均时差 →', 208, 131, dim, 9.5, 'right'); text(c, '赤纬 ↑', 108, 31, dim, 9.5, 'right');
        ring(c, 153, 31, 2.6, dim, 1); text(c, '均时差为 0', 160, 31, dim, 9.5);
        c.strokeStyle = 'rgba(255,210,122,.32)'; c.lineWidth = 2; c.lineJoin = 'round'; c.beginPath();
        for (i = 2; i < P.length; i++) { if (i > 2) c.lineTo(X(P[i][0]), Y(P[i][1])); else c.moveTo(X(P[i][0]), Y(P[i][1])); }
        c.stroke();
        c.strokeStyle = gold; c.lineWidth = 2.4; c.beginPath(); c.moveTo(X(P[2][0]), Y(P[2][1]));
        for (i = 3; i <= i1; i++) c.lineTo(X(P[i][0]), Y(P[i][1]));
        c.lineTo(sx, sy); c.stroke();
        var KEY = [[172, '夏至', 122, 41, 'left'], [355, '冬至', 134, 207, 'left'], [80, '春分', 65, 111, 'right'], [266, '秋分', 159, 112, 'left']];
        for (i = 0; i < KEY.length; i++) {
          var kx = X(P[KEY[i][0] * 2][0]), ky = Y(P[KEY[i][0] * 2][1]);
          disc(c, kx, ky, 2.6, '#fff2c0'); text(c, KEY[i][1], KEY[i][2], KEY[i][3], gold, 10, KEY[i][4], '700');
        }
        for (i = 0; i < D.zeros.length; i++) ring(c, X(eot(D.zeros[i])), Y(dec(D.zeros[i])), 2.6, txtc, 1);
        disc(c, X(-14.24), Y(dec(42)), 2.4, orange); text(c, '2月11日 −14.2′', 44, 157, orange, 9.5);
        disc(c, X(16.37), Y(dec(307)), 2.4, orange); text(c, '11月3日 +16.4′', 187, 163, orange, 9.5, 'right');
        c.save(); c.strokeStyle = 'rgba(234,242,255,.38)'; c.lineWidth = 1; c.setLineDash([2, 3]);
        c.beginPath(); c.moveTo(112, sy); c.lineTo(sx, sy); c.lineTo(sx, 122); c.stroke(); c.restore();
        sunAt(c, sx, sy, 4.5);
        /* ---- 右：均时差与赤纬的周年变化 ---- */
        var EY = 84, ES = 1.9, DY = 172, DS = 1.3;
        function EYf(e) { return EY - ES * e; }
        function DYf(d) { return DY - DS * d; }
        text(c, '均时差（分钟）', GX0, 34, gold, 11, 'left', '700'); text(c, (E >= 0 ? '+' : '−') + Math.abs(E).toFixed(1) + ' 分', GX0 + GW, 34, white, 12, 'right', '700');
        text(c, '赤纬（°）', GX0, 134, gold, 11, 'left', '700'); text(c, (dd >= 0 ? '+' : '−') + Math.abs(dd).toFixed(1) + '°', GX0 + GW, 134, white, 12, 'right', '700');
        c.save(); c.strokeStyle = 'rgba(120,160,220,.4)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(GX0, 46); c.lineTo(GX0, 112); c.moveTo(GX0, EY); c.lineTo(GX0 + GW, EY); c.moveTo(GX0, 140); c.lineTo(GX0, 204); c.moveTo(GX0, DY); c.lineTo(GX0 + GW, DY);
        for (i = 0; i < 12; i++) { c.moveTo(GX(D.ms[i] + 1), 204); c.lineTo(GX(D.ms[i] + 1), 208); }
        c.stroke(); c.restore();
        text(c, '+16', GX0 - 4, EYf(16.4), dim, 9.5, 'right'); text(c, '0', GX0 - 4, EY, dim, 9.5, 'right'); text(c, '−14', GX0 - 4, EYf(-14.2), dim, 9.5, 'right');
        text(c, '+23', GX0 - 4, DYf(23.44), dim, 9.5, 'right'); text(c, '0', GX0 - 4, DY, dim, 9.5, 'right'); text(c, '−23', GX0 - 4, DYf(-23.44), dim, 9.5, 'right');
        for (i = 0; i < 12; i++) text(c, '' + (i + 1), GX(D.ms[i] + 16), 215, dim, 9, 'center');
        text(c, '月', GX0 - 9, 215, dim, 9, 'right');
        var g1 = c.createLinearGradient(0, EYf(17), 0, EY), g2 = c.createLinearGradient(0, EY, 0, EYf(-15));
        g1.addColorStop(0, 'rgba(159,227,160,.34)'); g1.addColorStop(1, 'rgba(159,227,160,.05)'); g2.addColorStop(0, 'rgba(255,156,106,.05)'); g2.addColorStop(1, 'rgba(255,156,106,.34)');
        c.save(); c.beginPath(); c.rect(GX0, 40, GW, EY - 40); c.clip(); c.beginPath(); c.moveTo(GX0, EY);
        for (i = 0; i < P.length; i++) c.lineTo(GX(i / 2), EYf(P[i][0]));
        c.lineTo(GX0 + GW, EY); c.closePath(); c.fillStyle = g1; c.fill(); c.restore();
        c.save(); c.beginPath(); c.rect(GX0, EY, GW, 30); c.clip(); c.beginPath(); c.moveTo(GX0, EY);
        for (i = 0; i < P.length; i++) c.lineTo(GX(i / 2), EYf(P[i][0]));
        c.lineTo(GX0 + GW, EY); c.closePath(); c.fillStyle = g2; c.fill(); c.restore();
        c.beginPath(); c.moveTo(GX0, EYf(P[0][0]));
        for (i = 1; i < P.length; i++) c.lineTo(GX(i / 2), EYf(P[i][0]));
        c.strokeStyle = gold; c.lineWidth = 1.6; c.stroke();
        c.beginPath(); c.moveTo(GX0, DYf(P[0][1]));
        for (i = 1; i < P.length; i++) c.lineTo(GX(i / 2), DYf(P[i][1]));
        c.strokeStyle = blue; c.lineWidth = 1.6; c.stroke();
        text(c, '11月3日 +16.4′', GX(305) - 20, 52, gold, 9.5, 'right'); text(c, '2月11日 −14.2′', GX(42) + 6, 121, orange, 9.5, 'center');
        text(c, '夏至', GX(172), DYf(23.44) + 11, gold, 9.5, 'center'); text(c, '冬至', GX(355) - 8, DYf(-23.44) - 9, gold, 9.5, 'center');
        text(c, '春分', GX(80), DY + 11, txtc, 9.5, 'center'); text(c, '秋分', GX(266), DY - 10, txtc, 9.5, 'center');
        var cx2 = GX(n);
        c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1; c.beginPath(); c.moveTo(cx2, 46); c.lineTo(cx2, 204); c.stroke();
        glow(c, cx2, EYf(E), 10, 'rgba(255,230,170,.75)'); disc(c, cx2, EYf(E), 3.2, '#fff2c0');
        glow(c, cx2, DYf(dd), 10, 'rgba(160,205,255,.75)'); disc(c, cx2, DYf(dd), 3.2, '#e3f0ff');
        text(c, '日行迹 · 每天同一时刻的太阳', 14, 18, gold, 13, 'left', '700');
        text(c, (m[0] + 1) + '月' + m[1] + '日', W - 14, 18, gold, 14, 'right', '700');
        text(c, '横向：均时差（椭圆轨道 + 地轴倾斜）· 纵向：赤纬（地轴倾斜）→ 合成 8 字', W / 2, H - 10, dim, 11, 'center');
      };
    })() },

  /* ---------- 3. 岁差 ---------- */
  { id: 'precession', t: '岁差', tag: '地球运动',
    desc: '地球自转轴并不是固定指向一点：太阳和月球的引力拉住赤道隆起，使地轴像陀螺一样绕黄道北极缓慢画圈，周期约 25772 年。北天极因此在星空里画出一个半径约 23.44° 的圆，靠近它的亮星轮流成为「北极星」。',
    pts: ['春分点每年西移约 50.3″；公元前 2 世纪喜帕恰斯比较恒星位置时发现了岁差', '约公元前 2800 年右枢（天龙座 α）是北极星；现在是指极星勾陈一，2100 年前后离北天极最近', '约 14000 年后织女星将成为北极星；约 23000 年后右枢会再次接近北天极'],
    fact: '岁差周期约 25772 年（约 26000 年）；北天极轨迹半径 23.44°；每世纪约 1.4°',
    wiki: 'Axial_precession',
    draw: (function () {
      var D = null, EPS = 23.44 * Math.PI / 180, PER = 25772, RATE = 360 / PER, TP = 36, DEG = 180 / Math.PI;
      var STARS = [['勾陈一', 37.9545, 89.2642], ['右枢', 211.0973, 64.3758], ['帝', 222.6764, 74.1555], ['少卫增八', 354.8369, 77.6323], ['天钩五', 319.6449, 62.5856], ['天津四', 310.3580, 45.2803], ['织女星', 279.2347, 38.7837]];
      var LAB = [[314, 54, 'center'], [346, 109, 'left'], [350, 88, 'left'], [279, 66, 'right'], [266, 125, 'center'], [254, 166, 'center'], [298, 201, 'center']];
      function build() {
        var e = 23.4392911 / DEG, out = [], i;
        for (i = 0; i < STARS.length; i++) {
          var a = STARS[i][1] / DEG, d = STARS[i][2] / DEG, sb = Math.sin(d) * Math.cos(e) - Math.cos(d) * Math.sin(e) * Math.sin(a);
          var lam = Math.atan2(Math.sin(a) * Math.cos(e) + Math.tan(d) * Math.sin(e), Math.cos(a)); if (lam < 0) lam += TAU;
          var be = Math.asin(sb) * DEG, lm = lam * DEG, Yc = 2000 + (90 - lm) / RATE;
          while (Yc > 13772) Yc -= PER; while (Yc <= -12000) Yc += PER;
          out.push({ name: STARS[i][0], lam: lm, be: be, th: (180 - lm) / DEG, Yc: Yc, dmin: Math.abs(be - (90 - 23.4393)), lab: LAB[i] });
        }
        out.sort(function (p, q) { return p.Yc - q.Yc; });
        return out;
      }
      return function (c, t) {
        if (!D) D = build();
        bg(c); starfield(c, 151, 40);
        var fr = (t / TP) % 1, Yr = 2000 + fr * PER, i, j, u, x, y;
        /* ---- 左：地轴的圆锥运动 ---- */
        var cx = 118, cy = 152, er = 22, La = 96, kr = 0.27, ang = 0.6 - TAU * fr;
        var ax = Math.sin(EPS) * Math.cos(ang), ay = Math.cos(EPS), az = Math.sin(EPS) * Math.sin(ang);
        var tx = cx + La * ax, ty = cy - La * ay + kr * La * az;
        c.save(); c.strokeStyle = 'rgba(120,160,220,.3)'; c.lineWidth = 1; c.setLineDash([3, 4]);
        c.beginPath(); c.ellipse(cx, cy, 98, 20, 0, 0, TAU); c.stroke();
        c.beginPath(); c.moveTo(cx, cy - er); c.lineTo(cx, 44); c.stroke(); c.restore();
        c.save(); c.strokeStyle = 'rgba(255,210,122,.5)'; c.lineWidth = 1; c.setLineDash([3, 4]); c.beginPath(); c.ellipse(cx, cy - La * Math.cos(EPS), La * Math.sin(EPS), kr * La * Math.sin(EPS), 0, 0, TAU); c.stroke(); c.restore();
        c.strokeStyle = 'rgba(255,210,122,.28)'; c.lineWidth = 1; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + La * Math.sin(EPS), cy - La * Math.cos(EPS)); c.stroke();
        c.strokeStyle = 'rgba(255,210,122,.6)'; c.beginPath(); c.arc(cx, cy, 46, -Math.PI / 2, -Math.PI / 2 + EPS); c.stroke();
        text(c, '23.44°', cx + 7, cy - 55, gold, 10, 'left', '700');
        text(c, '黄道北极', cx, 36, dim, 9.5, 'center'); text(c, '黄道面', 208, 143, dim, 9.5, 'right'); text(c, '地轴圆锥运动', 162, 65, gold, 10);
        // 赤道隆起环：后半（被地球挡住的部分先画）
        var e1x = Math.cos(EPS) * Math.cos(ang), e1y = -Math.sin(EPS), e1z = Math.cos(EPS) * Math.sin(ang), e2x = Math.sin(ang), e2z = -Math.cos(ang), rb = 25.5, ringPts = [];
        for (j = 0; j <= 60; j++) { u = j / 60 * TAU; var cu = Math.cos(u), su = Math.sin(u), pxx = rb * (cu * e1x + su * e2x), pyy = rb * cu * e1y, pzz = rb * (cu * e1z + su * e2z); ringPts.push([cx + pxx, cy - pyy + kr * pzz, pzz]); }
        c.strokeStyle = 'rgba(234,242,255,.3)'; c.lineWidth = 1.2; c.beginPath();
        for (j = 0; j < 60; j++) if (ringPts[j][2] < 0 && ringPts[j + 1][2] < 0) { c.moveTo(ringPts[j][0], ringPts[j][1]); c.lineTo(ringPts[j + 1][0], ringPts[j + 1][1]); }
        c.stroke();
        var eg = c.createRadialGradient(cx - 7, cy - 8, 3, cx, cy, er);
        eg.addColorStop(0, '#6fb0ff'); eg.addColorStop(1, '#2a5fc4'); disc(c, cx, cy, er, eg);
        c.save(); c.beginPath(); c.arc(cx, cy, er, 0, TAU); c.clip();
        c.fillStyle = 'rgba(120,205,150,.6)'; c.beginPath(); c.ellipse(cx - 8, cy - 6, 7, 5, 0.5, 0, TAU); c.fill(); c.beginPath(); c.ellipse(cx + 6, cy + 8, 6, 8, 0.2, 0, TAU); c.fill();
        c.fillStyle = 'rgba(4,8,20,.42)'; c.beginPath(); c.arc(cx + 15, cy, er + 2, 0, TAU); c.fill();
        c.restore();
        c.strokeStyle = 'rgba(234,242,255,.75)'; c.lineWidth = 1.2; c.beginPath();
        for (j = 0; j < 60; j++) if (ringPts[j][2] >= 0 && ringPts[j + 1][2] >= 0) { c.moveTo(ringPts[j][0], ringPts[j][1]); c.lineTo(ringPts[j + 1][0], ringPts[j + 1][1]); }
        c.stroke();
        // 地轴
        c.strokeStyle = gold; c.lineWidth = 2; c.beginPath(); c.moveTo(cx - ax * (er + 9), cy + ay * (er + 9) - kr * az * (er + 9)); c.lineTo(cx - ax * er, cy + ay * er - kr * az * er); c.moveTo(cx + ax * er, cy - ay * er + kr * az * er); c.lineTo(tx, ty); c.stroke();
        c.strokeStyle = 'rgba(255,210,122,.4)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(cx - ax * er, cy + ay * er - kr * az * er); c.lineTo(cx + ax * er, cy - ay * er + kr * az * er); c.stroke();
        glow(c, tx, ty, 12, 'rgba(255,230,170,.7)'); disc(c, tx, ty, 3.4, '#fff2c0'); text(c, 'N', tx, ty - 9, gold, 9.5, 'center', '700');
        // 进动方向箭头（逆行）
        var aa = ang - 0.55, a1x = cx + La * Math.sin(EPS) * Math.cos(aa), a1y = cy - La * Math.cos(EPS) + kr * La * Math.sin(EPS) * Math.sin(aa);
        var a2x = cx + La * Math.sin(EPS) * Math.cos(aa - 0.12), a2y = cy - La * Math.cos(EPS) + kr * La * Math.sin(EPS) * Math.sin(aa - 0.12);
        var ux = a2x - a1x, uy = a2y - a1y, ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
        c.fillStyle = gold; c.beginPath(); c.moveTo(a1x + ux * 6, a1y + uy * 6); c.lineTo(a1x - uy * 3.4, a1y + ux * 3.4); c.lineTo(a1x + uy * 3.4, a1y - ux * 3.4); c.closePath(); c.fill();
        // 太阳与引潮力
        sunAt(c, 29, 160, 8); text(c, '太阳', 29, 180, gold, 10, 'center');
        c.strokeStyle = orange; c.lineWidth = 2; c.beginPath(); c.moveTo(cx - 28, cy + 3); c.lineTo(cx - 47, cy + 5); c.stroke();
        c.fillStyle = orange; c.beginPath(); c.moveTo(cx - 53, cy + 5.5); c.lineTo(cx - 46, cy + 1); c.lineTo(cx - 46, cy + 9); c.closePath(); c.fill();
        c.lineWidth = 1.4; c.beginPath(); c.moveTo(cx + 28, cy - 3); c.lineTo(cx + 16, cy - 2); c.stroke();
        c.beginPath(); c.moveTo(cx + 11, cy - 1.7); c.lineTo(cx + 17, cy - 5); c.lineTo(cx + 17, cy + 1.5); c.closePath(); c.fill();
        text(c, '太阳、月球的引力拉赤道隆起', cx, 196, txtc, 10, 'center');
        /* ---- 右：北天极在星空中的轨迹 ---- */
        var qx = 316, qy = 124, sc = 2.4, rp = 23.44 * sc, thp = (90 + RATE * (Yr - 2000)) / DEG, ppx = qx + rp * Math.cos(thp), ppy = qy - rp * Math.sin(thp);
        c.save(); c.strokeStyle = 'rgba(255,210,122,.35)'; c.lineWidth = 1; c.setLineDash([3, 4]); c.beginPath(); c.arc(qx, qy, rp, 0, TAU); c.stroke();
        c.strokeStyle = 'rgba(234,242,255,.3)'; c.beginPath(); c.moveTo(qx, qy); c.lineTo(ppx, ppy); c.stroke(); c.restore();
        c.strokeStyle = gold; c.lineWidth = 1.8; c.beginPath(); c.arc(qx, qy, rp, -Math.PI / 2, -thp, true); c.stroke();
        c.strokeStyle = white; c.lineWidth = 1; c.beginPath(); c.moveTo(qx - 3, qy); c.lineTo(qx + 3, qy); c.moveTo(qx, qy - 3); c.lineTo(qx, qy + 3); c.stroke();
        text(c, '黄道北极', qx, qy - 9, dim, 9.5, 'center'); text(c, '半径 23.44°', qx, qy + 9, dim, 9, 'center');
        var lpp = 90 - RATE * (Yr - 2000), best = null, bd = 1e9;
        for (i = 0; i < D.length; i++) {
          var s = D[i], sxx = qx + sc * (90 - s.be) * Math.cos(s.th), syy = qy - sc * (90 - s.be) * Math.sin(s.th);
          var cd = Math.sin(s.be / DEG) * Math.sin(66.5607 / DEG) + Math.cos(s.be / DEG) * Math.cos(66.5607 / DEG) * Math.cos((s.lam - lpp) / DEG), ds = Math.acos(Math.max(-1, Math.min(1, cd))) * DEG;
          s.d = ds; if (ds < bd) { bd = ds; best = s; }
          var near = ds < 6;
          glow(c, sxx, syy, near ? 11 : 7, near ? 'rgba(255,240,200,.85)' : 'rgba(200,225,255,.55)'); disc(c, sxx, syy, near ? 2.6 : 2, near ? '#fff4c8' : '#dbe8ff');
          text(c, s.name, s.lab[0], s.lab[1], near ? gold : white, 9.5, s.lab[2], near ? '700' : '500');
        }
        glow(c, ppx, ppy, 12, 'rgba(255,230,170,.8)'); disc(c, ppx, ppy, 3.6, '#fff2c0');
        disc(c, 264, 222, 2.6, '#fff2c0'); text(c, '北天极（随年代移动）', 270, 222, dim, 9.5);
        // 北极星更替
        text(c, '北极星更替', 384, 50, gold, 11, 'left', '700');
        for (i = 0; i < D.length; i++) {
          var s2 = D[i], yy2 = 67 + i * 13.5, on = s2 === best && bd < 6;
          var ys = s2.Yc < 0 ? '前 ' + Math.round(-s2.Yc / 10) * 10 : '' + Math.round(s2.Yc / 10) * 10;
          if (on) { c.fillStyle = 'rgba(255,210,122,.14)'; c.fillRect(382, yy2 - 6.5, 88, 13); }
          text(c, ys, 424, yy2, on ? gold : dim, 9.5, 'right', on ? '700' : '500'); text(c, s2.name, 428, yy2, on ? gold : txtc, 10, 'left', on ? '700' : '500');
        }
        text(c, '离北天极最近的亮星', 384, 170, dim, 9.5);
        text(c, best.name, 384, 187, white, 12, 'left', '700'); text(c, bd.toFixed(1) + '°', 470, 187, gold, 12, 'right', '700');
        text(c, '约 ' + (best.Yc < 0 ? '前 ' + Math.round(-best.Yc / 10) * 10 : Math.round(best.Yc / 10) * 10) + ' 年最近', 384, 204, txtc, 9.5);
        text(c, '岁差', 14, 18, gold, 13, 'left', '700');
        text(c, '公元 ' + Math.floor(Yr) + ' 年', W - 14, 18, gold, 13, 'right', '700');
        text(c, '约 25772 年转一圈 · 每世纪 1.4°', W - 14, 36, txtc, 10, 'right');
        text(c, '地轴像陀螺一样摆动 → 北天极在星空里画圆，北极星轮流更替', W / 2, H - 10, dim, 11, 'center');
      };
    })() },

  /* ---------- 4. 掩星 ---------- */
  { id: 'occultation', t: '掩星', tag: '太阳系',
    desc: '一个天体从恒星前面经过、把它挡住，就叫掩星。月亮和恒星之间没有大气，所以月掩星是瞬间「消失」又瞬间「复现」；小行星掩星则只在一个很窄的地带内可见，持续几秒到几十秒，亮度是逐渐变化的。',
    pts: ['月掩星：恒星在月球暗缘消失、在亮缘复现；瞬间完成，精确计时可测出月球边缘的地形', '小行星掩星：阴影带宽度约等于小行星直径，多地同时计时得到多条「弦」，可拼出小行星的形状和大小', '2017 年小行星 2014 MU69（Arrokoth）掩星观测帮新视野号确定了飞掠目标的外形'],
    fact: '小行星掩星持续几秒到几十秒；阴影带宽度约等于小行星直径；月掩星消失/复现在毫秒级完成',
    wiki: 'Occultation',
    draw: (function () {
      var D = null, T = 12;
      function sm(x) { x = x < 0 ? 0 : (x > 1 ? 1 : x); return x * x * (3 - 2 * x); }
      function rad(a) { return 24 * (1 + 0.17 * Math.cos(2 * a + 0.6) + 0.09 * Math.cos(3 * a + 1.3) + 0.05 * Math.cos(5 * a + 0.4)); }   // 不规则的小行星轮廓
      function build() {
        var ys = [-12, 1, 12], ch = [], i, a;
        for (i = 0; i < 3; i++) {
          var y = ys[i], xl = 1e9, xr = -1e9;
          for (a = 0; a < TAU; a += 0.01) if (Math.abs(rad(a) * Math.sin(a) - y) < 0.7) { var x = rad(a) * Math.cos(a); if (x < xl) xl = x; if (x > xr) xr = x; }
          ch.push({ y: y, x0: xl, x1: xr });
        }
        return { ch: ch, poly: (function () { var p = []; for (a = 0; a < TAU; a += TAU / 72) p.push([rad(a) * Math.cos(a), rad(a) * Math.sin(a)]); return p; })() };
      }
      function star(c, x, y, r, g) { glow(c, x, y, g, 'rgba(255,240,200,.75)'); c.strokeStyle = 'rgba(255,244,210,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - r * 3.2, y); c.lineTo(x + r * 3.2, y); c.moveTo(x, y - r * 3.2); c.lineTo(x, y + r * 3.2); c.stroke(); disc(c, x, y, r, '#fff4c8'); }
      function axes(c, x0, x1) { c.strokeStyle = 'rgba(120,160,220,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, 140); c.lineTo(x0, 208); c.lineTo(x1, 208); for (var s = 1; s <= 6; s++) { c.moveTo(x0 + (x1 - x0) * s / 6, 208); c.lineTo(x0 + (x1 - x0) * s / 6, 211); } c.stroke(); text(c, '亮度', x0 - 8, 133, dim, 9.5, 'right'); text(c, '1', x0 - 5, 146, dim, 9.5, 'right'); text(c, '0', x0 - 5, 206, dim, 9.5, 'right'); for (var q = 0; q <= 6; q++) text(c, '' + q * 2, x0 + (x1 - x0) * q / 6, 219, dim, 9, 'center'); text(c, '秒', x1 + 6, 219, dim, 9); }
      return function (c, t) {
        if (!D) D = build();
        bg(c); starfield(c, 163, 40, 130);
        var u = (t % T) / T, i, x, y, Y1 = 146, Y0 = 206;
        c.strokeStyle = 'rgba(120,160,220,.18)'; c.lineWidth = 1; c.beginPath(); c.moveTo(244, 30); c.lineTo(244, 226); c.stroke();
        /* ---- 左：月掩星 ---- */
        var sx = 126, sy = 78, Rm = 36, mx = -10 + 272 * u, d1 = sx - Rm, d2 = sx + Rm, f1;
        f1 = 1 - sm((mx - d1) / 1.6 + 0.5) + sm((mx - d2) / 1.6 + 0.5);
        var hid = mx > d1 + 1 && mx < d2 - 1, ev1 = Math.exp(-Math.pow((u - (d1 + 10) / 272) / 0.022, 2)), ev2 = Math.exp(-Math.pow((u - (d2 + 10) / 272) / 0.022, 2));
        if (!hid) star(c, sx, sy, 3.2, 13);
        disc(c, mx, sy, Rm, '#e6ecf7');
        c.save(); c.beginPath(); c.arc(mx, sy, Rm, 0, TAU); c.clip();
        disc(c, mx - 5.5, sy, Rm + 0.6, '#141b2c');
        c.fillStyle = 'rgba(6,10,20,.5)'; c.beginPath(); c.ellipse(mx - 12, sy - 10, 9, 7, 0.4, 0, TAU); c.fill(); c.beginPath(); c.ellipse(mx - 2, sy + 12, 11, 7, -0.3, 0, TAU); c.fill(); c.beginPath(); c.ellipse(mx - 22, sy + 8, 5, 6, 0, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(120,140,180,.22)'; c.lineWidth = 1; ring(c, mx - 14, sy + 20, 3.2, 'rgba(120,140,180,.25)', 1); ring(c, mx + 6, sy - 20, 2.6, 'rgba(120,140,180,.25)', 1); ring(c, mx - 24, sy - 6, 2.2, 'rgba(120,140,180,.25)', 1);
        c.restore();
        ring(c, mx, sy, Rm, 'rgba(150,175,215,.5)', 1);
        text(c, '月球', Math.max(30, Math.min(212, mx)), 33, '#cfe0ff', 10, 'center');
        if (ev1 > 0.03) { c.save(); c.globalAlpha = ev1; text(c, '消失', sx, sy - 22, white, 12, 'center', '700'); c.restore(); }
        if (ev2 > 0.03) { c.save(); c.globalAlpha = ev2; text(c, '复现', sx, sy - 22, white, 12, 'center', '700'); c.restore(); }
        var X0 = 34, X1 = 226, xa = X0 + (X1 - X0) * (d1 + 10) / 272, xb = X0 + (X1 - X0) * (d2 + 10) / 272;
        axes(c, X0, X1);
        c.save(); c.strokeStyle = 'rgba(255,210,122,.4)'; c.lineWidth = 1; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(xa, 140); c.lineTo(xa, 208); c.moveTo(xb, 140); c.lineTo(xb, 208); c.stroke(); c.restore();
        c.beginPath(); c.moveTo(X0, Y0);
        for (x = X0; x <= X1 + 0.01; x += 0.5) { var mxx = -10 + 272 * (x - X0) / (X1 - X0); c.lineTo(x, Y1 + (Y0 - Y1) * (1 - (1 - sm((mxx - d1) / 1.6 + 0.5) + sm((mxx - d2) / 1.6 + 0.5)))); }
        c.lineTo(X1, Y0); c.closePath(); c.fillStyle = 'rgba(255,210,122,.10)'; c.fill();
        c.beginPath();
        for (x = X0; x <= X1 + 0.01; x += 0.5) { var m2 = -10 + 272 * (x - X0) / (X1 - X0), yy = Y1 + (Y0 - Y1) * (1 - (1 - sm((m2 - d1) / 1.6 + 0.5) + sm((m2 - d2) / 1.6 + 0.5))); if (x > X0) c.lineTo(x, yy); else c.moveTo(x, yy); }
        c.strokeStyle = gold; c.lineWidth = 1.7; c.stroke();
        text(c, '消失', xa, 132, gold, 10, 'center', '700'); text(c, '复现', xb, 132, gold, 10, 'center', '700');
        var cxx = X0 + (X1 - X0) * u, cyy = Y1 + (Y0 - Y1) * (1 - f1);
        c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(cxx, 140); c.lineTo(cxx, 208); c.stroke();
        glow(c, cxx, cyy, 10, 'rgba(255,230,170,.8)'); disc(c, cxx, cyy, 3.2, '#fff2c0');
        text(c, '月掩星', 14, 18, gold, 13, 'left', '700');
        text(c, hid ? '恒星被月球遮住 → 亮度骤降为 0' : '恒星可见 → 亮度正常', 238, 18, hid ? gold : txtc, 10.5, 'right', '700');
        /* ---- 右：小行星掩星 ---- */
        var acx = 318, acy = 78, ch = D.ch[1], x0 = 270, x1 = 384, a0 = acx + ch.x0, a1 = acx + ch.x1, xs = x0 + (x1 - x0) * u, ys = acy + ch.y;
        var f2 = 1 - sm((xs - a0) / 6 + 0.5) + sm((xs - a1) / 6 + 0.5), hid2 = f2 < 0.5;
        c.save(); c.lineWidth = 1; c.setLineDash([3, 4]);
        for (i = 0; i < 3; i++) { c.strokeStyle = i === 1 ? 'rgba(255,210,122,.6)' : 'rgba(121,184,255,.32)'; c.beginPath(); c.moveTo(x0, acy + D.ch[i].y); c.lineTo(x1, acy + D.ch[i].y); c.stroke(); }
        c.strokeStyle = 'rgba(255,210,122,.3)'; c.beginPath(); c.moveTo(a0, ys); c.lineTo(a0, 208); c.moveTo(a1, ys); c.lineTo(a1, 208); c.stroke(); c.restore();
        if (f2 > 0.02) { c.save(); c.globalAlpha = Math.min(1, f2 * 1.5); star(c, xs, ys, 2.1, 7); c.restore(); }
        c.beginPath(); for (i = 0; i < D.poly.length; i++) { if (i) c.lineTo(acx + D.poly[i][0], acy + D.poly[i][1]); else c.moveTo(acx + D.poly[i][0], acy + D.poly[i][1]); }
        c.closePath(); c.fillStyle = '#161d2e'; c.fill(); c.strokeStyle = 'rgba(160,185,225,.7)'; c.lineWidth = 1.2; c.stroke();
        disc(c, acx - 6, acy - 8, 3.2, 'rgba(8,12,22,.6)'); disc(c, acx + 9, acy + 6, 2.4, 'rgba(8,12,22,.6)');
        for (i = 0; i < 3; i++) { disc(c, acx + D.ch[i].x0, acy + D.ch[i].y, i === 1 ? 2.4 : 1.8, i === 1 ? gold : blue); disc(c, acx + D.ch[i].x1, acy + D.ch[i].y, i === 1 ? 2.4 : 1.8, i === 1 ? gold : blue); }
        text(c, '小行星', acx, acy - 31, '#cfe0ff', 10, 'center');
        text(c, '恒星沿弦移动', x0, acy + 39, dim, 9, 'left');
        text(c, ((a0 - x0) / (x1 - x0) * T).toFixed(1) + ' s', a0 - 3, ys - 9, gold, 9, 'right', '700'); text(c, ((a1 - x0) / (x1 - x0) * T).toFixed(1) + ' s', a1 + 3, ys - 9, gold, 9, 'left', '700');
        axes(c, x0, x1);
        c.beginPath(); c.moveTo(x0, Y0);
        for (x = x0; x <= x1 + 0.01; x += 0.5) c.lineTo(x, Y1 + (Y0 - Y1) * (sm((x - a0) / 6 + 0.5) - sm((x - a1) / 6 + 0.5)));
        c.lineTo(x1, Y0); c.closePath(); c.fillStyle = 'rgba(255,210,122,.10)'; c.fill();
        c.beginPath();
        for (x = x0; x <= x1 + 0.01; x += 0.5) { y = Y1 + (Y0 - Y1) * (sm((x - a0) / 6 + 0.5) - sm((x - a1) / 6 + 0.5)); if (x > x0) c.lineTo(x, y); else c.moveTo(x, y); }
        c.strokeStyle = gold; c.lineWidth = 1.7; c.stroke();
        text(c, '消失', a0, 132, gold, 10, 'center', '700'); text(c, '复现', a1, 132, gold, 10, 'center', '700');
        text(c, '历时 ' + ((a1 - a0) / (x1 - x0) * T).toFixed(1) + ' 秒', (a0 + a1) / 2, 160, white, 10, 'center');
        c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(xs, 140); c.lineTo(xs, 208); c.stroke();
        glow(c, xs, Y1 + (Y0 - Y1) * (1 - f2), 10, 'rgba(255,230,170,.8)'); disc(c, xs, Y1 + (Y0 - Y1) * (1 - f2), 3.2, '#fff2c0');
        // 地球上的阴影带
        var gx = 432, gyc = 74, gr = 24, ca = Math.cos(0.42), sa = Math.sin(0.42);
        disc(c, gx, gyc, gr, '#2f6fd0');
        c.save(); c.beginPath(); c.arc(gx, gyc, gr, 0, TAU); c.clip();
        c.fillStyle = 'rgba(120,205,150,.5)'; c.beginPath(); c.ellipse(gx - 9, gyc - 7, 7, 5, 0.5, 0, TAU); c.fill(); c.beginPath(); c.ellipse(gx + 6, gyc + 10, 6, 8, 0.2, 0, TAU); c.fill();
        c.translate(gx, gyc); c.rotate(0.42); c.fillStyle = 'rgba(4,7,15,.78)'; c.fillRect(-gr, -3, 2 * gr, 6);
        var sd = -gr + 2 * gr * u; disc(c, sd, 0, 3.2, 'rgba(150,180,230,.9)');
        disc(c, -gr + 2 * gr * (a0 + a1 - 2 * x0) / (2 * (x1 - x0)), 0, 1.8, '#ffffff');
        c.restore();
        ring(c, gx, gyc, gr, 'rgba(150,180,220,.5)', 1);
        text(c, '阴影带', gx, 108, txtc, 9.5, 'center'); text(c, '宽≈小行星直径', gx, 119, dim, 9, 'center');
        text(c, '小行星掩星', 252, 18, gold, 13, 'left', '700');
        text(c, hid2 ? '阴影扫过 → 恒星变暗' : '恒星可见 → 亮度正常', W - 14, 18, hid2 ? gold : txtc, 10.5, 'right', '700');
        text(c, '天体从恒星前经过 → 恒星“消失”再“复现”：光变曲线记录全过程', W / 2, H - 10, dim, 11, 'center');
      };
    })() },

  /* ---------- 5. 食双星 ---------- */
  { id: 'eclipsing_binary', t: '食双星', tag: '恒星',
    desc: '两颗恒星相互绕转，如果轨道面几乎正对视线，它们会轮流挡住对方：两颗星都在天上时最亮；较暗的小星挡住明亮的大星时（主食）亮度下降最多，大星挡住小星时（次食）下降较少。光变曲线的形状能反推出两星的半径、亮度和轨道倾角。',
    pts: ['大陵五（Algol）是典型的食双星：周期 2.867 天，主食时从 2.1 等降到 3.4 等', '从光变曲线可求出周期、两星半径之比、轨道倾角；配合视向速度还能求出两星质量', '寻找系外行星的「凌星法」用的是同一个原理：行星从恒星前经过，恒星亮度轻微下降'],
    fact: '大陵五周期 2.867 天；本例模型主食深约 26%、次食浅约 8%',
    wiki: 'Eclipsing_binary',
    draw: (function () {
      var P = 10, a = 82, CI = 0.0625, R1 = 19, R2 = 10, q = 0.42, S2 = 0.3;
      var r1 = R1 / a, r2 = R2 / a, A1 = Math.PI * r1 * r1, A2 = Math.PI * r2 * r2, DEP1 = A2 / (A1 + S2 * A2), DEP2 = S2 * A2 / (A1 + S2 * A2);
      function ovl(r1, r2, d) {
        if (d >= r1 + r2) return 0;
        if (d <= Math.abs(r1 - r2)) { var m = Math.min(r1, r2); return Math.PI * m * m; }
        var a1 = r1 * r1 * Math.acos((d * d + r1 * r1 - r2 * r2) / (2 * d * r1)), a2 = r2 * r2 * Math.acos((d * d + r2 * r2 - r1 * r1) / (2 * d * r2));
        return a1 + a2 - 0.5 * Math.sqrt((-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2));
      }
      function flux(th) {                                    // θ = 0：小星在前（主食）；θ = π：大星在前（次食）
        var s = Math.sin(th), co = Math.cos(th), d = Math.sqrt(s * s + CI * CI * co * co);
        return 1 - ovl(r1, r2, d) * (co > 0 ? 1 : S2) / (A1 + S2 * A2);
      }
      function PX(ph) { return 270 + (ph + 0.25) / 1.5 * 192; }
      function PY(f) { return 56 + (1 - f) * 340; }
      return function (c, t) {
        bg(c); starfield(c, 173, 24);
        var th = TAU * (t % P) / P, co = Math.cos(th), si = Math.sin(th), f = flux(th), i;
        /* ---- 左：侧视（视线几乎在轨道面内） ---- */
        var cx = 128, cy = 98, a2 = a / (1 + q), a1 = a2 * q, b2 = a2 * CI, b1 = a1 * CI;
        var x2 = cx + a2 * si, y2 = cy + b2 * co, x1 = cx - a1 * si, y1 = cy - b1 * co, d = Math.hypot(x2 - x1, y2 - y1);
        c.save(); c.lineWidth = 1;
        c.strokeStyle = 'rgba(255,156,106,.6)'; c.beginPath(); c.ellipse(cx, cy, a2, b2, 0, 0, Math.PI); c.stroke();
        c.strokeStyle = 'rgba(255,210,122,.5)'; c.beginPath(); c.ellipse(cx, cy, a1, b1, 0, 0, Math.PI); c.stroke();
        c.setLineDash([3, 4]); c.strokeStyle = 'rgba(255,156,106,.3)'; c.beginPath(); c.ellipse(cx, cy, a2, b2, 0, Math.PI, TAU); c.stroke();
        c.strokeStyle = 'rgba(255,210,122,.26)'; c.beginPath(); c.ellipse(cx, cy, a1, b1, 0, Math.PI, TAU); c.stroke(); c.restore();
        var aa = th + 0.5, hx = cx + a2 * Math.sin(aa), hy = cy + b2 * Math.cos(aa), ux = a2 * Math.cos(aa), uy = -b2 * Math.sin(aa), ul = Math.hypot(ux, uy); ux /= ul; uy /= ul;
        c.fillStyle = orange; c.beginPath(); c.moveTo(hx + ux * 6, hy + uy * 6); c.lineTo(hx - uy * 3.2, hy + ux * 3.2); c.lineTo(hx + uy * 3.2, hy - ux * 3.2); c.closePath(); c.fill();
        c.strokeStyle = white; c.lineWidth = 1.1; c.beginPath(); c.moveTo(cx - 5, cy); c.lineTo(cx + 5, cy); c.moveTo(cx, cy - 5); c.lineTo(cx, cy + 5); c.stroke();
        function big() { glow(c, x1, y1, 46, 'rgba(255,220,140,.4)'); disc(c, x1, y1, R1, '#ffe19a'); disc(c, x1, y1, R1 * 0.68, '#fff3c4'); }
        function small() { glow(c, x2, y2, 24, 'rgba(255,170,110,.36)'); disc(c, x2, y2, R2, '#ffb47a'); disc(c, x2, y2, R2 * 0.6, '#ffd9b8'); }
        if (co > 0) { big(); small(); } else { small(); big(); }      // co > 0：小星在朝向观测者的一侧
        text(c, '大星（热）', x1, y1 - R1 - 9, gold, 10, 'center');
        c.save(); c.globalAlpha = Math.max(0, Math.min(1, (d - 20) / 8)); text(c, '小星（冷）', x2, y2 + R2 + 10, orange, 10, 'center'); c.restore();
        text(c, '← 视线', 238, 78, dim, 9.5, 'right');
        // 俯视轨道
        var vx = 58, vy = 178, vr = 28;
        c.save(); c.strokeStyle = 'rgba(255,156,106,.45)'; c.lineWidth = 1; c.beginPath(); c.arc(vx, vy, vr, 0, TAU); c.stroke();
        c.strokeStyle = 'rgba(255,210,122,.4)'; c.beginPath(); c.arc(vx, vy, vr * q, 0, TAU); c.stroke();
        c.strokeStyle = 'rgba(234,242,255,.4)'; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(vx, vy - vr - 5); c.lineTo(vx, vy + vr + 5); c.stroke(); c.restore();
        disc(c, vx - vr * q * si, vy - vr * q * co, 5.5, '#ffe19a'); disc(c, vx + vr * si, vy + vr * co, 3, '#ffb47a');
        c.fillStyle = sky; c.beginPath(); c.moveTo(vx, vy + vr + 4); c.lineTo(vx - 4, vy + vr + 10); c.lineTo(vx + 4, vy + vr + 10); c.closePath(); c.fill();
        text(c, '俯视轨道', 20, 146, txtc, 9.5); text(c, 'θ = π', 66, 146, dim, 9); text(c, 'θ = 0', 72, 211, dim, 9); text(c, '观测者', vx, 223, sky, 9.5, 'center');
        text(c, 'θ = ' + Math.round(th * 180 / Math.PI) + '°（相位 ' + (th / TAU).toFixed(2) + '）', 104, 152, white, 12, 'left', '700');
        text(c, '大陵五：周期 2.867 天', 104, 169, txtc, 10);
        var ec1 = f < 1 - DEP1 * 0.5, ec2 = f < 1 - DEP2 * 0.5 && co < 0;
        text(c, ec1 ? '主食：小星挡住大星（深）' : (ec2 ? '次食：大星挡住小星（浅）' : '未掩食：两颗星都看得见'), 104, 187, ec1 || ec2 ? gold : txtc, 11.5, 'left', '700');
        text(c, 'θ = 0：小星在前 → 主食（深）', 104, 204, dim, 9.5); text(c, 'θ = π：大星在前 → 次食（浅）', 104, 216, dim, 9.5);
        /* ---- 右：光变曲线 ---- */
        text(c, '光变曲线', 270, 34, gold, 11, 'left', '700'); text(c, '亮度 ' + (f * 100).toFixed(0) + '%', 462, 34, white, 12, 'right', '700');
        c.strokeStyle = 'rgba(120,160,220,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(270, 48); c.lineTo(270, 150); c.lineTo(462, 150);
        for (i = 0; i <= 4; i++) { c.moveTo(270 + i * 48, 150); c.lineTo(270 + i * 48, 153); }
        c.stroke();
        c.save(); c.strokeStyle = 'rgba(120,160,220,.16)'; c.setLineDash([2, 4]); c.beginPath(); c.moveTo(270, PY(0.9)); c.lineTo(462, PY(0.9)); c.moveTo(270, PY(0.8)); c.lineTo(462, PY(0.8)); c.stroke(); c.restore();
        text(c, '1.0', 266, PY(1), dim, 9.5, 'right'); text(c, '0.9', 266, PY(0.9), dim, 9.5, 'right'); text(c, '0.8', 266, PY(0.8), dim, 9.5, 'right');
        text(c, '0', PX(0), 162, dim, 9.5, 'center'); text(c, '0.5', PX(0.5), 162, dim, 9.5, 'center'); text(c, '1.0', PX(1), 162, dim, 9.5, 'center'); text(c, '相位 →', 462, 174, dim, 9.5, 'right');
        c.beginPath(); c.moveTo(PX(-0.25), 150);
        for (i = 0; i <= 300; i++) c.lineTo(PX(-0.25 + 1.5 * i / 300), PY(flux(TAU * (-0.25 + 1.5 * i / 300))));
        c.lineTo(PX(1.25), 150); c.closePath(); c.fillStyle = 'rgba(255,210,122,.10)'; c.fill();
        c.beginPath();
        for (i = 0; i <= 300; i++) { var ph = -0.25 + 1.5 * i / 300; if (i) c.lineTo(PX(ph), PY(flux(TAU * ph))); else c.moveTo(PX(ph), PY(flux(TAU * ph))); }
        c.strokeStyle = gold; c.lineWidth = 1.8; c.stroke();
        text(c, '主食', PX(0), 46, gold, 10, 'center', '700'); text(c, '主食', PX(1), 46, gold, 10, 'center', '700'); text(c, '次食', PX(0.5) + 11, 70, txtc, 10);
        text(c, '−' + Math.round(DEP1 * 100) + '%', PX(0) + 8, 104, white, 9.5); text(c, '−' + Math.round(DEP2 * 100) + '%', PX(0.5) + 11, 88, white, 9.5);
        var cxp = PX(th / TAU);
        c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(cxp, 48); c.lineTo(cxp, 150); c.stroke();
        glow(c, cxp, PY(f), 11, 'rgba(255,230,170,.8)'); disc(c, cxp, PY(f), 3.4, '#fff2c0');
        text(c, '食双星 · 两星互相遮挡', 14, 18, gold, 13, 'left', '700');
        text(c, f < 0.995 ? '亮度下降 ' + ((1 - f) * 100).toFixed(0) + '%' : '未掩食：亮度不变', W - 14, 18, f < 0.995 ? gold : txtc, 12, 'right', '700');
        text(c, '轨道面几乎侧对视线：θ = 0 小星在前（主食深），θ = π 大星在前（次食浅）', W / 2, H - 10, dim, 11, 'center');
      };
    })() },

  /* ---------- 6. 引力透镜 ---------- */
  { id: 'lensing', t: '引力透镜', tag: '广义相对论',
    desc: '大质量天体使周围的时空弯曲，路过的光线被偏折，像一块透镜：背景源的光从透镜两侧绕过来，形成两个像；源恰好对准透镜时，两个像连成完整的爱因斯坦环；透镜有椭率时会出现四个像，呈十字形。',
    pts: ['点透镜成像公式：θ± = θE·(β ± √(β² + 4)) / 2；β = 0 时成为半径 θE 的环', '爱因斯坦预言星光掠过太阳边缘时偏折 1.75″（牛顿理论只有 0.87″）；1919 年日全食观测到 1.98″ ± 0.12″ 和 1.61″ ± 0.30″', '强透镜还能把星系拉成弧；弱透镜（星系形状的微小剪切）被用来绘制暗物质的大尺度分布'],
    fact: '太阳边缘偏折 1.75″（牛顿 0.87″），1919 年日全食观测证实；爱因斯坦环 θE = √(4GM/c² · Dls/(Dl·Ds))',
    wiki: 'Gravitational_lens',
    draw: (function () {
      var TE = 44, cx = 124, cy = 124, RHO = 0.08, NR = 28, T = 26;
      function sm(x) { x = x < 0 ? 0 : (x > 1 ? 1 : x); return x * x * (3 - 2 * x); }
      function src(tt) {                                       // 源的真实位置（单位 θE）与透镜轴比 q：[βx, βy, q]
        var p0 = -0.42, r, ph;
        if (tt < 9) { var s = -1.4 * Math.cos(Math.PI * tt / 9); return [s * Math.cos(p0), s * Math.sin(p0), 1]; }              // 穿过透镜中心
        if (tt < 11.5) { var u = sm((tt - 9) / 2.5); r = 1.4 - 0.9 * u; ph = p0 + 0.5 * u; return [r * Math.cos(ph), r * Math.sin(ph), 1]; }
        if (tt < 18.5) { ph = p0 + 0.5 + (tt - 11.5) * 0.46; return [0.5 * Math.cos(ph), 0.5 * Math.sin(ph), 1]; }                // 绕行：双弧
        if (tt < 20.5) { var u2 = sm((tt - 18.5) / 2); r = 0.5 * (1 - u2); ph = p0 + 3.72; return [r * Math.cos(ph), r * Math.sin(ph), 1]; }
        if (tt < 24.5) return [0, 0, 1 - 0.22 * (sm((tt - 20.5) / 1) - sm((tt - 23.5) / 1))];                                    // 椭率：十字
        var u3 = sm((tt - 24.5) / 1.5); r = 1.4 * u3; ph = p0 + Math.PI; return [r * Math.cos(ph), r * Math.sin(ph), 1];
      }
      function sie(bx, by, q, sx, sy) {                         // 椭圆等温透镜（ψ = θE·√(θx² + θy²/q²)）的像：牛顿迭代
        var x = sx, y = sy, it;
        for (it = 0; it < 16; it++) {
          var D = Math.sqrt(x * x + y * y / (q * q)) || 1e-6, D3 = D * D * D;
          var fx = x - x / D - bx, fy = y - y / (q * q * D) - by;
          var jxx = 1 - (1 / D - x * x / D3), jyy = 1 - (1 / (q * q * D) - y * y / (q * q * q * q * D3)), jxy = x * y / (q * q * D3), det = jxx * jyy - jxy * jxy;
          if (Math.abs(det) < 1e-7) break;
          var dx = (jyy * fx - jxy * fy) / det, dy = (jxx * fy - jxy * fx) / det;
          x -= dx; y -= dy;
          if (dx * dx + dy * dy < 1e-10) break;
        }
        return [x, y];
      }
      function path(c, pts, close) {
        c.beginPath();
        for (var n = 0; n < pts.length; n++) { if (n) c.lineTo(cx + pts[n][0] * TE, cy + pts[n][1] * TE); else c.moveTo(cx + pts[n][0] * TE, cy + pts[n][1] * TE); }
        if (close) c.closePath();
      }
      function img(c, pts, close) {
        path(c, pts, close); c.strokeStyle = 'rgba(120,180,255,.22)'; c.lineWidth = 6; c.stroke();
        path(c, pts, close); c.fillStyle = 'rgba(170,205,255,.6)'; c.fill(); c.strokeStyle = 'rgba(235,245,255,.9)'; c.lineWidth = 1; c.stroke();
      }
      return function (c, t) {
        bg(c); starfield(c, 199, 34);
        var tt = t % T, B = src(tt), bx = B[0], by = B[1], q = B[2], ub = Math.hypot(bx, by), n, i, a;
        var sx = cx + bx * TE, sy = cy + by * TE, A1 = [], A2 = [], BR = [];
        /* ---- 左：透镜平面上的像 ---- */
        c.save(); c.strokeStyle = 'rgba(255,210,122,.45)'; c.lineWidth = 1; c.setLineDash([3, 4]); c.beginPath(); c.arc(cx, cy, TE, 0, TAU); c.stroke(); c.restore();
        if (ub > 0.04) {
          var ux = bx / ub, uy = by / ub;
          c.save(); c.strokeStyle = 'rgba(234,242,255,.2)'; c.lineWidth = 1; c.setLineDash([2, 4]); c.beginPath(); c.moveTo(cx - ux * TE * 1.3, cy - uy * TE * 1.3); c.lineTo(cx + ux * TE * 2.1, cy + uy * TE * 2.1); c.stroke(); c.restore();
        }
        c.save(); c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round';
        if (q > 0.999) {                                          // 点透镜：θ± = (β ± √(β² + 4))/2
          for (n = 0; n < NR; n++) {
            a = n / NR * TAU; var px = bx + RHO * Math.cos(a), py = by + RHO * Math.sin(a), f = Math.sqrt(1 + 4 / (px * px + py * py));
            A1.push([px * (1 + f) / 2, py * (1 + f) / 2]); A2.push([px * (1 - f) / 2, py * (1 - f) / 2]);
          }
          img(c, A1, true); img(c, A2, true);
        } else {                                                  // 椭圆透镜：四个像
          var ST = [[1, 0], [-1, 0], [0, 1 / q], [0, -1 / q]];
          for (i = 0; i < 4; i++) {
            BR[i] = [];
            for (n = 0; n < NR; n++) { a = n / NR * TAU; BR[i].push(sie(RHO * Math.cos(a), RHO * Math.sin(a), q, ST[i][0], ST[i][1])); }
            img(c, BR[i], false);
          }
        }
        c.restore();
        glow(c, cx, cy, 20, 'rgba(255,220,150,.5)');
        c.fillStyle = '#ffe9b8'; c.beginPath(); c.ellipse(cx, cy, 5.5 / q, 5.5 * q, 0, 0, TAU); c.fill();
        if (ub > 0.04) { ring(c, sx, sy, 4.2, blue, 1.2); disc(c, sx, sy, 2.2, '#9cc6ff'); }
        text(c, '爱因斯坦环 θE', cx - TE * 0.72 - 4, cy - TE * 0.72 - 4, gold, 9.5, 'right');
        disc(c, cx - 96, 33, 3, '#ffe9b8'); text(c, '透镜星系', cx - 90, 33, gold, 9.5);
        ring(c, cx - 36, 33, 3.2, blue, 1.2); text(c, '源的真实位置', cx - 30, 33, blue, 9.5);
        c.strokeStyle = 'rgba(200,225,255,.9)'; c.lineWidth = 3; c.beginPath(); c.arc(cx + 38, 37, 6, -2.2, -0.9); c.stroke(); text(c, '透镜成的像', cx + 48, 33, white, 9.5);
        if (ub > 0.3) {
          var ix = A1[0][0] * TE + cx, iy = A1[0][1] * TE + cy, jx = A2[0][0] * TE + cx, jy = A2[0][1] * TE + cy, l1 = Math.hypot(A1[0][0], A1[0][1]) || 1, l2 = Math.hypot(A2[0][0], A2[0][1]) || 1;
          text(c, '像', ix + A1[0][0] / l1 * 12, iy + A1[0][1] / l1 * 12, white, 9.5, 'center'); text(c, '像', jx + A2[0][0] / l2 * 11, jy + A2[0][1] / l2 * 11, white, 9.5, 'center');
          if (ub > 0.12) text(c, '源', sx + (bx / ub > 0.3 ? 8 : (bx / ub < -0.3 ? -8 : 0)), sy + (by / ub > 0.3 ? 11 : (by / ub < -0.3 ? -11 : 0)), blue, 9.5, bx / ub > 0.3 ? 'left' : (bx / ub < -0.3 ? 'right' : 'center'));
        }
        text(c, 'θ± = θE (β ± √(β² + 4)) / 2', cx, 213, gold, 11, 'center', '700');
        if (q > 0.999 && ub > 0.03) {
          var mu = (ub * ub + 2) / (ub * Math.sqrt(ub * ub + 4));
          text(c, 'β = ' + ub.toFixed(2) + ' θE · 放大率 ×' + (mu + 0.5).toFixed(1) + ' / ×' + (mu - 0.5).toFixed(1), cx, 198, txtc, 9.5, 'center');
        } else if (q > 0.999) text(c, 'β ≈ 0 → 两个像连成环', cx, 198, txtc, 9.5, 'center');
        else text(c, 'q = ' + q.toFixed(2) + '（椭率）→ 四个像', cx, 198, txtc, 9.5, 'center');
        /* ---- 右：1919 年日全食验证 ---- */
        var OX = 280, OY = 112, PX = 352, PY = 94.5, TX = 466, TY = 82, AY = 66.8;
        text(c, '1919 年日全食验证', 262, 36, gold, 12, 'left', '700');
        sunAt(c, PX, OY, 14); disc(c, PX, OY, 13.2, '#0a0f1c'); ring(c, PX, OY, 14.6, 'rgba(255,235,190,.5)', 2);
        text(c, '太阳（日全食）', PX, 136, txtc, 9.5, 'center');
        c.save(); c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(OX, OY); c.lineTo(TX, AY); c.stroke(); c.restore();
        c.strokeStyle = gold; c.lineWidth = 1.5; c.beginPath(); c.moveTo(TX, TY); c.lineTo(PX, PY); c.lineTo(OX, OY); c.stroke();
        var mx = (PX + OX) / 2, my = (PY + OY) / 2, dx = OX - PX, dy = OY - PY, dl = Math.hypot(dx, dy); dx /= dl; dy /= dl;
        c.fillStyle = gold; c.beginPath(); c.moveTo(mx + dx * 6, my + dy * 6); c.lineTo(mx - dx * 2 - dy * 3.4, my - dy * 2 + dx * 3.4); c.lineTo(mx - dx * 2 + dy * 3.4, my - dy * 2 - dx * 3.4); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(255,210,122,.8)'; c.lineWidth = 1; c.beginPath(); c.arc(OX, OY, 46, -Math.atan2(OY - AY, TX - OX), -Math.atan2(OY - TY, TX - OX)); c.stroke();
        text(c, '偏折 1.75″', 300, 92, gold, 9.5, 'center', '700');
        glow(c, TX, TY, 10, 'rgba(255,240,200,.75)'); disc(c, TX, TY, 2.6, '#fff4c8'); text(c, '恒星', TX, TY + 12, gold, 9.5, 'right');
        ring(c, TX, AY, 3.4, 'rgba(255,255,255,.8)', 1, [2, 2]); text(c, '视位置', TX, AY - 11, white, 9.5, 'right');
        disc(c, OX, OY, 5.5, '#3d7de0'); text(c, '地球', OX, 126, sky, 9.5, 'center');
        // 偏折角对比
        text(c, '星光偏折角（角秒）', 262, 153, txtc, 10);
        var BX = 322, BS = 36, ROW = [['牛顿', 0.87, 0, dim, '0.87″'], ['爱因斯坦', 1.75, 0, gold, '1.75″'], ['1919 索布拉尔', 1.61, 0.30, blue, '1.61±0.30″'], ['1919 普林西比', 1.98, 0.12, blue, '1.98±0.12″']];
        c.save(); c.strokeStyle = 'rgba(255,210,122,.55)'; c.lineWidth = 1; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(BX + 1.75 * BS, 160); c.lineTo(BX + 1.75 * BS, 216); c.stroke(); c.restore();
        for (i = 0; i < 4; i++) {
          var r = ROW[i], yy = 167 + i * 14;
          text(c, r[0], BX - 4, yy, r[3] === dim ? txtc : white, 9.5, 'right');
          c.fillStyle = r[3] === gold ? 'rgba(255,210,122,.9)' : (r[3] === blue ? 'rgba(121,184,255,.8)' : 'rgba(95,116,146,.8)'); c.fillRect(BX, yy - 4, r[1] * BS, 8);
          if (r[2]) { c.strokeStyle = white; c.lineWidth = 1; c.beginPath(); c.moveTo(BX + (r[1] - r[2]) * BS, yy); c.lineTo(BX + (r[1] + r[2]) * BS, yy); c.moveTo(BX + (r[1] - r[2]) * BS, yy - 3); c.lineTo(BX + (r[1] - r[2]) * BS, yy + 3); c.moveTo(BX + (r[1] + r[2]) * BS, yy - 3); c.lineTo(BX + (r[1] + r[2]) * BS, yy + 3); c.stroke(); }
          text(c, r[4], BX + (r[1] + r[2]) * BS + 5, yy, r[3] === gold ? gold : white, 9.5, 'left', r[3] === gold ? '700' : '500');
        }
        c.strokeStyle = 'rgba(120,160,220,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(BX, 216); c.lineTo(BX + 2.5 * BS, 216);
        for (i = 0; i <= 2; i++) { c.moveTo(BX + i * BS, 216); c.lineTo(BX + i * BS, 219); }
        c.stroke();
        text(c, '0', BX, 226, dim, 9, 'center'); text(c, '1', BX + BS, 226, dim, 9, 'center'); text(c, '2″', BX + 2 * BS, 226, dim, 9, 'center');
        text(c, '引力透镜 · 源、透镜与像', 14, 18, gold, 13, 'left', '700');
        text(c, q < 0.985 ? '透镜有椭率 → 四重像（爱因斯坦十字）' : (ub < 0.16 ? '源与透镜对准 → 爱因斯坦环' : '源偏离 → 两个像（双弧）'), W - 14, 18, gold, 12, 'right', '700');
        text(c, '质量使时空弯曲 → 光线被偏折；1919 年日全食观测证实了爱因斯坦的预言', W / 2, H - 10, dim, 11, 'center');
      };
    })() }
]
    for (var ui = 0; ui < UP.length; ui++) { var uo = UP[ui]; for (var uj = 0; uj < LIST.length; uj++) { if (LIST[uj].id === uo.id) { LIST[uj] = uo; break; } } }
  })();

  /* ===== M4 升级：日月与地球（phen-m4-c） ===== */
  (function () {
    var UC = [
  /* ===== 1. 日食 ===== */
  { id: 'solar_eclipse', t: '日食', tag: '日月食',
    desc: '月球运行到太阳与地球之间（朔）时，月影落到地球上，影子里的人就看到太阳被遮住，这就是日食。月球离地球较近时，本影锥尖能到达地面，影子里看到的是日全食；月球离地球较远时，本影锥尖够不到地面，只有伪本影落到地球上，看到的是日环食；处在半影里的人则看到日偏食。',
    pts: ['日食只发生在朔（新月）前后；由于白道与黄道有约 5.1° 的夹角，并不是每个朔都有日食', '全食带（能看到全食的区域）很窄，通常只有一两百公里宽，同一地点平均约 400 年才遇一次日全食', '月球过近地点（约 35.65 万 km）前后容易发生日全食，过远地点（约 40.67 万 km）前后容易发生日环食；地球在远日点（7 月）时太阳视直径较小，也更有利于出现全食'],
    fact: '月球视直径 29.4′–33.5′，太阳视直径 31.4′–32.5′：月球看起来比太阳大才有日全食，比太阳小则是日环食',
    wiki: 'Solar_eclipse',
    draw: (function () {
      var LOOP = 26, PASS = 13, A = 0.0144;                       // 两轮：近地点朔（全食）/ 远地点朔（环食），每轮 13 秒
      var SX = -40, SY = 128, RS = 104, EX = 392, EY = 128, RE = 30, RM = 9.5;   // 太阳（圆心在画布外）/ 地球 / 月球
      var OA = 65, OE = 7 / 65, RP = OA * (1 - OE), RA = OA * (1 + OE), SUNAM = 31.99;   // 月球轨道近地点 58 px、远地点 72 px（偏心率夸大）
      var ICX = 232, ICY = 46, IR = 40, IRS = 25, GAM = 20 * Math.PI / 180;
      var STARS = [[-22, -18, 1.1], [14, -26, 0.8], [27, 8, 1.0], [-8, 22, 0.9], [-30, 6, 0.7], [6, 30, 0.8], [20, -8, 0.6], [-16, -30, 0.7]];
      function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
      function sstep(a, b, x) { var k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }
      function mix(a, b, k) { return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * k) + ',' + Math.round(a[1] + (b[1] - a[1]) * k) + ',' + Math.round(a[2] + (b[2] - a[2]) * k) + ')'; }
      function cover(k, rho) {                                    // 太阳圆面被遮住的比例
        var d = Math.abs(k);
        if (d >= 1 + rho) return 0;
        if (rho >= 1 && d <= rho - 1) return 1;
        if (rho < 1 && d <= 1 - rho) return rho * rho;
        var a1 = Math.acos(clamp((d * d + 1 - rho * rho) / (2 * d), -1, 1)), a2 = Math.acos(clamp((d * d + rho * rho - 1) / (2 * d * rho), -1, 1));
        return clamp((a1 + rho * rho * a2 - 0.5 * Math.sqrt((-d + 1 + rho) * (d + 1 - rho) * (d - 1 + rho) * (d + 1 + rho))) / Math.PI, 0, 1);
      }
      return function (c, t) {
        var tt = ((t % LOOP) + LOOP) % LOOP, pass = tt < PASS ? 0 : 1, u = (tt % PASS) / PASS * 2 - 1;
        var th = Math.PI * (A * u + (1 - A) * u * u * u), om = Math.PI * (tt - PASS / 2) / PASS;     // th：月球相对日地连线的角（0 = 朔）；om：近地点方向
        var r = OA * (1 - OE * OE) / (1 + OE * Math.cos(th - om));
        var mx = EX - r * Math.cos(th), my = EY + r * Math.sin(th);
        var dkm = 356500 + (r - RP) / (RA - RP) * 50200, mam = 2 * Math.atan(1737.4 / dkm) * 10800 / Math.PI, rho = mam / SUNAM;   // 月地距离 / 月球视直径（角分）/ 视半径比
        var dx = mx - SX, dy = my - SY, D = Math.sqrt(dx * dx + dy * dy), ax = dx / D, ay = dy / D, nx = ay, ny = -ax;
        var sa = (RS - RM) / D, ca = Math.sqrt(1 - sa * sa), sb = (RS + RM) / D, cb = Math.sqrt(1 - sb * sb);
        var ad = D * RS / (RS - RM), apx = SX + ax * ad, apy = SY + ay * ad, ta = sa / ca;              // 本影锥尖
        var ux = mx + RM * (ax * sa + nx * ca), uy = my + RM * (ay * sa + ny * ca), lx = mx - RM * (ax * sa + nx * ca), ly = my - RM * (ay * sa + ny * ca);
        var qx = mx + RM * (ax * sb + nx * cb), qy = my + RM * (ay * sb + ny * cb), px = mx - RM * (ax * sb + nx * cb), py = my - RM * (ay * sb + ny * cb);
        var dux = ax * cb + nx * sb, duy = ay * cb + ny * sb, dlx = ax * cb - nx * sb, dly = ay * cb - ny * sb, LF = 150;
        var e0x = SX - EX, e0y = SY - EY, bq = e0x * ax + e0y * ay, dsc = bq * bq - (e0x * e0x + e0y * e0y) + RE * RE;
        var hit = dsc > 0 ? ad + bq + Math.sqrt(dsc) : -1;                                              // >0：本影锥尖落在地面以内
        var la = clamp((0.38 - Math.abs(th)) / 0.14, 0, 1);                                             // 标注透明度（靠近朔时才显示）
        var PX = EX - RE, PY = EY, vx = mx - PX, vy = my - PY, vm = Math.sqrt(vx * vx + vy * vy);       // 观测点：地球正对太阳的一点
        var phi = Math.atan2(vy, -vx), phiC = Math.asin(RS / (PX - SX)) + Math.asin(RM / vm), k = phi / phiC * (1 + rho);   // 观测点看到的日月角距 → 月面相对日面的偏移（太阳半径为单位）
        var cov = cover(k, rho), dark = sstep(0.72, 1, cov);
        var tot = rho > 1 ? clamp((rho - 1 - Math.abs(k)) / 0.012, 0, 1) : 0, ann = rho < 1 ? clamp((1 - rho - Math.abs(k)) / 0.012, 0, 1) : 0;
        var mag = cov > 0 ? Math.max(0, (1 + rho - Math.abs(k)) / 2) : 0;
        var i, q, g, ox, oy;
        bg(c); starfield(c, 311, 46);
        // 太阳（圆心在画布外，只露出右侧弧）
        glow(c, SX, SY, RS + 74, 'rgba(255,196,110,.2)');
        g = c.createRadialGradient(SX, SY, RS * 0.55, SX, SY, RS);
        g.addColorStop(0, '#fff7d2'); g.addColorStop(0.82, '#ffe08f'); g.addColorStop(1, '#f3b451');
        disc(c, SX, SY, RS, g);
        text(c, '太阳', 30, SY, 'rgba(120,62,10,.92)', 12, 'center', '700');
        c.save(); c.strokeStyle = 'rgba(255,230,170,.14)'; c.lineWidth = 1; c.setLineDash([2, 5]);
        c.beginPath(); c.moveTo(66, EY); c.lineTo(EX - RE - 5, EY); c.stroke(); c.restore();
        // 月球轨道：地心在焦点的椭圆，近地点方向相对日地连线缓慢转动
        c.save(); c.beginPath();
        for (i = 0; i <= 90; i++) {
          var oa = TAU * i / 90, orr = OA * (1 - OE * OE) / (1 + OE * Math.cos(oa - om)), ox2 = EX - orr * Math.cos(oa), oy2 = EY + orr * Math.sin(oa);
          if (i) c.lineTo(ox2, oy2); else c.moveTo(ox2, oy2);
        }
        c.closePath(); c.strokeStyle = 'rgba(120,160,220,.3)'; c.lineWidth = 1; c.setLineDash([2, 4]); c.stroke(); c.restore();
        // 太阳边缘 → 月球边缘的光线：外切给出本影，内切给出半影
        c.save(); c.strokeStyle = 'rgba(255,232,170,.2)'; c.lineWidth = 1; c.setLineDash([3, 4]); c.beginPath();
        c.moveTo(SX + RS * (ax * sa + nx * ca), SY + RS * (ay * sa + ny * ca)); c.lineTo(ux, uy);
        c.moveTo(SX - RS * (ax * sa + nx * ca), SY - RS * (ay * sa + ny * ca)); c.lineTo(lx, ly);
        c.moveTo(SX + RS * (ax * sb + nx * cb), SY + RS * (ay * sb + ny * cb)); c.lineTo(px, py);
        c.moveTo(SX - RS * (ax * sb + nx * cb), SY - RS * (ay * sb + ny * cb)); c.lineTo(qx, qy);
        c.stroke(); c.restore();
        // 半影
        c.beginPath(); c.moveTo(qx, qy); c.lineTo(qx + dux * LF, qy + duy * LF); c.lineTo(px + dlx * LF, py + dly * LF); c.lineTo(px, py); c.closePath();
        c.fillStyle = 'rgba(150,175,220,.17)'; c.fill();
        c.save(); c.strokeStyle = 'rgba(170,195,240,.3)'; c.lineWidth = 1; c.beginPath(); c.moveTo(qx, qy); c.lineTo(qx + dux * LF, qy + duy * LF); c.moveTo(px, py); c.lineTo(px + dlx * LF, py + dly * LF); c.stroke(); c.restore();
        // 本影 + 伪本影
        c.beginPath(); c.moveTo(ux, uy); c.lineTo(apx, apy); c.lineTo(lx, ly); c.closePath(); c.fillStyle = 'rgba(2,3,8,.94)'; c.fill();
        var LA = hit < 0 ? -hit + 3 : 0;                           // 伪本影只在锥尖够不到地面时才有（地球会挡住它）
        if (LA > 0.5) {
          c.beginPath(); c.moveTo(apx, apy); c.lineTo(apx + (ax + nx * ta) * LA, apy + (ay + ny * ta) * LA); c.lineTo(apx + (ax - nx * ta) * LA, apy + (ay - ny * ta) * LA); c.closePath();
          c.fillStyle = 'rgba(255,156,106,.2)'; c.fill();
        }
        c.save(); c.strokeStyle = 'rgba(255,210,122,.55)'; c.lineWidth = 1; c.beginPath(); c.moveTo(ux, uy); c.lineTo(apx, apy); c.lineTo(lx, ly); c.stroke(); c.restore();
        // 地球
        ring(c, EX, EY, RE + 2, 'rgba(120,190,255,.28)', 1.5);
        g = c.createRadialGradient(EX - 10, EY - 8, 4, EX, EY, RE);
        g.addColorStop(0, '#5aa0ee'); g.addColorStop(1, '#2a62b8');
        disc(c, EX, EY, RE, g);
        c.save(); c.beginPath(); c.arc(EX, EY, RE, 0, TAU); c.clip();
        c.fillStyle = 'rgba(4,8,22,.6)'; c.beginPath(); c.arc(EX, EY, RE, -Math.PI / 2, Math.PI / 2); c.closePath(); c.fill();
        c.fillStyle = 'rgba(2,4,12,.5)'; c.beginPath(); c.moveTo(qx, qy); c.lineTo(qx + dux * LF, qy + duy * LF); c.lineTo(px + dlx * LF, py + dly * LF); c.lineTo(px, py); c.closePath(); c.fill();
        if (LA > 0.5) {
          c.fillStyle = 'rgba(255,156,106,.45)'; c.beginPath(); c.moveTo(apx, apy); c.lineTo(apx + (ax + nx * ta) * LF, apy + (ay + ny * ta) * LF); c.lineTo(apx + (ax - nx * ta) * LF, apy + (ay - ny * ta) * LF); c.closePath(); c.fill();
        }
        c.fillStyle = 'rgba(2,3,8,.92)'; c.beginPath(); c.moveTo(ux, uy); c.lineTo(apx, apy); c.lineTo(lx, ly); c.closePath(); c.fill();
        c.restore();
        // 全食带 / 环食带（沿地球向阳一侧）
        c.save(); c.globalAlpha = 0.75 * la; c.strokeStyle = gold; c.lineWidth = 2.4; c.setLineDash([2, 2]);
        c.beginPath(); c.arc(EX, EY, RE - 1.8, Math.PI - 1.1, Math.PI + 1.1); c.stroke(); c.restore();
        ring(c, PX, PY, 2.2, white, 1);
        text(c, '地球', EX, EY - RE - 8, sky, 10.5, 'center');
        // 月球（亮面朝向太阳）
        var mang = Math.atan2(SY - my, SX - mx);
        disc(c, mx, my, RM, '#232a3c');
        c.beginPath(); c.arc(mx, my, RM, mang - Math.PI / 2, mang + Math.PI / 2); c.closePath(); c.fillStyle = '#ece5d2'; c.fill();
        if (Math.abs(th) < 0.38) text(c, '月球 · 朔', mx - 14, my - 12, '#cfe0ff', 10.5, 'right');
        else if (mx > 436) text(c, '月球', mx - RM - 5, my, '#cfe0ff', 10.5, 'right');
        else text(c, '月球', mx + RM + 5, my, '#cfe0ff', 10.5, 'left');
        // 标注
        if (la > 0.01) {
          c.save(); c.globalAlpha = la; c.strokeStyle = 'rgba(234,242,255,.5)'; c.lineWidth = 1;
          c.beginPath(); c.moveTo(mx + 9, my - 26); c.lineTo(mx + 14, my - 4); c.stroke();
          text(c, '本影', mx + 8, my - 33, white, 10.5, 'center', '700');
          c.beginPath(); c.moveTo(mx + 5, my + 25); c.lineTo(mx + 13, my + 10); c.stroke();
          text(c, '半影', mx + 4, my + 32, '#b9c9e6', 10.5, 'center', '700');
          if (hit < 0) {
            c.beginPath(); c.moveTo(apx + 3, apy - 14); c.lineTo(apx + 2, apy - 3); c.stroke();
            text(c, '伪本影', apx + 4, apy - 21, orange, 10.5, 'center', '700');
          }
          c.beginPath(); c.moveTo(366, EY + 40); c.lineTo(363, EY + 10); c.stroke();
          text(c, hit > 0 ? '全食带' : '环食带', 366, EY + 46, gold, 10.5, 'left', '700');
          c.restore();
        }
        // 从地球看
        ox = -k * Math.cos(GAM) * IRS; oy = k * Math.sin(GAM) * IRS;
        c.save(); c.beginPath(); c.arc(ICX, ICY, IR, 0, TAU); c.clip();
        c.fillStyle = mix([52, 96, 150], [4, 7, 15], dark); c.fillRect(ICX - IR, ICY - IR, IR * 2, IR * 2);
        if (dark > 0.35) for (i = 0; i < STARS.length; i++) { c.globalAlpha = (dark - 0.35) / 0.65 * (0.55 + 0.35 * Math.sin(t * 2.2 + i * 1.7)); disc(c, ICX + STARS[i][0], ICY + STARS[i][1], STARS[i][2], '#eaf2ff'); }
        c.globalAlpha = 1;
        glow(c, ICX, ICY, IRS * 2.2, 'rgba(255,232,160,' + (0.5 * (1 - 0.85 * dark)).toFixed(3) + ')');
        if (tot > 0.01) {                                          // 日冕
          glow(c, ICX, ICY, IRS * 2.5, 'rgba(255,250,235,' + (0.5 * tot).toFixed(3) + ')');
          for (q = 0; q < 14; q++) {
            var an = q * TAU / 14 + 0.3 * Math.sin(q * 2.4), len = IRS * (1.6 + 0.75 * Math.abs(Math.sin(q * 1.7 + 0.4))), wd = IRS * (0.17 + 0.05 * Math.sin(q * 3.1));
            var bx = ICX + Math.cos(an) * IRS * 0.9, by = ICY + Math.sin(an) * IRS * 0.9, tx = ICX + Math.cos(an) * len, ty = ICY + Math.sin(an) * len, wx = -Math.sin(an) * wd, wy = Math.cos(an) * wd;
            g = c.createLinearGradient(bx, by, tx, ty);
            g.addColorStop(0, 'rgba(255,250,235,' + (0.62 * tot).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,250,235,0)');
            c.fillStyle = g; c.beginPath(); c.moveTo(bx + wx, by + wy); c.lineTo(tx, ty); c.lineTo(bx - wx, by - wy); c.closePath(); c.fill();
          }
        }
        g = c.createRadialGradient(ICX, ICY, IRS * 0.15, ICX, ICY, IRS);
        g.addColorStop(0, '#fffbe8'); g.addColorStop(0.72, '#ffe9a6'); g.addColorStop(1, '#f4c25f');
        disc(c, ICX, ICY, IRS, g);
        if (ann > 0.01) ring(c, ICX, ICY, IRS - 0.8, 'rgba(255,248,220,' + (0.95 * ann).toFixed(3) + ')', 2);
        disc(c, ICX + ox, ICY + oy, IRS * rho, '#05080f');
        if (tot > 0.01) { var PA = [0.7, 2.9, 4.4]; for (q = 0; q < 3; q++) disc(c, ICX + Math.cos(PA[q]) * IRS, ICY + Math.sin(PA[q]) * IRS, 1.4, 'rgba(255,120,150,' + (0.9 * tot).toFixed(3) + ')'); }   // 日珥
        if (rho > 1) {                                             // 钻石环 / 贝利珠
          var sl = Math.abs(k) - (rho - 1), ba = sl > 0 ? clamp(1 - sl / 0.1, 0, 1) : clamp(1 + sl / 0.012, 0, 1);
          if (ba > 0.01) {
            var ol = Math.sqrt(ox * ox + oy * oy) || 1, bax = ICX - ox / ol * IRS, bay = ICY - oy / ol * IRS, bang = Math.atan2(-oy, -ox);
            glow(c, bax, bay, 11, 'rgba(255,250,225,' + (0.95 * ba).toFixed(3) + ')'); disc(c, bax, bay, 2.4, 'rgba(255,255,250,' + ba.toFixed(3) + ')');
            for (q = 1; q <= 2; q++) for (var s2 = -1; s2 <= 1; s2 += 2) disc(c, ICX + Math.cos(bang + s2 * q * 0.2) * IRS, ICY + Math.sin(bang + s2 * q * 0.2) * IRS, 1.3 - 0.3 * q, 'rgba(255,250,230,' + (ba * (0.9 - 0.3 * q)).toFixed(3) + ')');
          }
        }
        c.restore();
        ring(c, ICX, ICY, IR, 'rgba(160,200,255,.5)', 1.2);
        text(c, '从地球看', ICX - IR - 8, ICY - 12, txtc, 10.5, 'right');
        var st = cov <= 0 ? '无日食' : (tot > 0.5 ? '日全食' : (ann > 0.5 ? '日环食' : '日偏食'));
        text(c, st, ICX - IR - 8, ICY + 3, cov <= 0 ? dim : gold, 14, 'right', '700');
        text(c, cov > 0 ? '食分 ' + mag.toFixed(2) : '月影未到', ICX - IR - 8, ICY + 18, cov > 0 ? white : dim, 10.5, 'right');
        text(c, '日食', 14, 16, gold, 13, 'left', '700');
        text(c, '月地距离 ' + (dkm / 10000).toFixed(1) + ' 万 km' + (Math.abs(th) < 0.7 ? (pass ? ' · 远地点附近' : ' · 近地点附近') : ''), W - 12, 13, white, 11.5, 'right', '700');
        text(c, '月球视直径 ' + mam.toFixed(1) + '′ ' + (rho >= 1 ? '＞' : '＜') + ' 太阳 32.0′', W - 12, 29, sky, 10.5, 'right');
        if (la > 0.01) { c.save(); c.globalAlpha = la; text(c, hit > 0 ? '本影锥尖到达地面 → 日全食' : '本影锥尖够不到地面 → 日环食', W - 12, 45, gold, 10.5, 'right', '700'); c.restore(); }
        // 图例
        c.fillStyle = 'rgba(2,3,8,.95)'; c.fillRect(58, 207, 10, 8); c.strokeStyle = 'rgba(255,210,122,.6)'; c.lineWidth = 1; c.strokeRect(57.5, 206.5, 11, 9);
        text(c, '本影：太阳被完全遮住', 73, 211, txtc, 9.5);
        c.fillStyle = 'rgba(150,175,220,.32)'; c.fillRect(196, 207, 10, 8); text(c, '半影：太阳被部分遮住', 211, 211, txtc, 9.5);
        c.fillStyle = 'rgba(255,156,106,.42)'; c.fillRect(58, 221, 10, 8); text(c, '伪本影：月球比太阳小（环食）', 73, 225, txtc, 9.5);
        text(c, '示意图：大小、距离均未按比例', 211, 225, dim, 9.5);
        text(c, '朔时月球挡住太阳：离地球近 → 本影达地面 → 全食；离得远 → 伪本影 → 环食', W / 2, H - 10, dim, 10.5, 'center');
      };
    })() },

  /* ===== 2. 月食 ===== */
  { id: 'lunar_eclipse', t: '月食', tag: '日月食',
    desc: '地球运行到太阳与月球之间（望）时，月球进入地球的影子就发生月食。月球只擦到半影时叫半影月食，月面几乎看不出变暗；进入本影后被遮住的月面逐渐变暗；整个月球都进入本影就是月全食——此时月球并没有完全消失，而是被地球大气折射进来的红光照亮，呈现暗红色，俗称“血月”。',
    pts: ['月食只发生在望（满月）前后；由于白道与黄道有约 5.1° 的夹角，大多数满月时月球都从地影的上方或下方掠过，所以不是每个月都有月食', '月全食的五个阶段：初亏（偏食开始）→ 食既（全食开始）→ 食甚 → 生光（全食结束）→ 复圆（偏食结束）', '月食在地球的夜半球各地同时可见，观测不需要任何滤镜；半影月食肉眼几乎察觉不到'],
    fact: '地球本影在月球距离处的直径约为月球的 2.6 倍；全食阶段最长约 1 小时 47 分，从初亏到复圆最长约 3 小时 40 分',
    wiki: 'Lunar_eclipse',
    draw: (function () {
      var LOOP = 24, A = 0.2, SX = -10, SY = 126, RS = 53, EX = 300, EY = 126, RE = 22, RM = 6, ORB = 62;
      var ICX = 120, ICY = 44, IR = 34, IMR = 12;
      var D = EX - SX, SA = (RS - RE) / D, CA = Math.sqrt(1 - SA * SA), SB = (RS + RE) / D, CB = Math.sqrt(1 - SB * SB);
      var WU = (RE - ORB * SA) / CA, WP = (RE + ORB * SB) / CB;                              // 月球轨道处的本影 / 半影半径
      var TH1 = Math.asin((WP + RM) / ORB) * 180 / Math.PI, TH2 = Math.asin((WU + RM) / ORB) * 180 / Math.PI, TH3 = Math.asin((WU - RM) / ORB) * 180 / Math.PI;   // 半影食始 / 初亏 / 食既
      function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
      function mixa(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
      function css(v) { return 'rgb(' + Math.round(v[0]) + ',' + Math.round(v[1]) + ',' + Math.round(v[2]) + ')'; }
      return function (c, t) {
        var u = (((t % LOOP) + LOOP) % LOOP) / LOOP * 2 - 1, th = Math.PI * (A * u + (1 - A) * u * u * u);   // th：相对望的位置角（0 = 望）
        var lam = Math.PI + th, mx = EX - ORB * Math.cos(lam), my = EY + ORB * Math.sin(lam), s = mx - EX, off = Math.abs(my - EY);
        var wu = (RE - s * SA) / CA, wp = (RE + s * SB) / CB, pen = 0, umb = 0;
        if (s > 0) { pen = clamp((wp - off) / (wp - wu), 0, 1); umb = clamp((wu + RM - off) / (2 * RM), 0, 1); }   // 只在地球背日一侧才可能被地影扫到
        var deg = th * 180 / Math.PI, ad = Math.abs(deg), q, i, g;
        bg(c); starfield(c, 331, 44);
        // 太阳
        glow(c, SX, SY, RS + 40, 'rgba(255,196,110,.22)');
        g = c.createRadialGradient(SX, SY, RS * 0.5, SX, SY, RS);
        g.addColorStop(0, '#fff7d2'); g.addColorStop(0.8, '#ffe08f'); g.addColorStop(1, '#f3b451');
        disc(c, SX, SY, RS, g);
        text(c, '太阳', 20, SY, 'rgba(120,62,10,.92)', 11.5, 'center', '700');
        // 光线：外切 → 本影，内切 → 半影
        c.save(); c.strokeStyle = 'rgba(255,232,170,.2)'; c.lineWidth = 1; c.setLineDash([3, 4]); c.beginPath();
        c.moveTo(SX + RS * SA, SY - RS * CA); c.lineTo(EX + RE * SA, EY - RE * CA);
        c.moveTo(SX - RS * SA, SY + RS * CA); c.lineTo(EX + RE * SA, EY + RE * CA);
        c.moveTo(SX - RS * SB, SY + RS * CB); c.lineTo(EX + RE * SB, EY - RE * CB);
        c.moveTo(SX + RS * SB, SY - RS * CB); c.lineTo(EX - RE * SB, EY + RE * CB);
        c.stroke(); c.restore();
        // 半影 / 本影
        var LF = 200;
        c.beginPath(); c.moveTo(EX + RE * SB, EY - RE * CB); c.lineTo(EX + RE * SB + CB * LF, EY - RE * CB - SB * LF); c.lineTo(EX - RE * SB + CB * LF, EY + RE * CB + SB * LF); c.lineTo(EX - RE * SB, EY + RE * CB); c.closePath();
        c.fillStyle = 'rgba(150,175,220,.16)'; c.fill();
        c.beginPath(); c.moveTo(EX + RE * SA, EY - RE * CA); c.lineTo(SX + D * RS / (RS - RE), EY); c.lineTo(EX + RE * SA, EY + RE * CA); c.closePath();
        c.fillStyle = 'rgba(2,3,8,.93)'; c.fill();
        text(c, '本影', 440, EY - 1, 'rgba(234,242,255,.88)', 10.5, 'center', '700');
        text(c, '半影', 440, EY + 38, '#b9c9e6', 10.5, 'center', '700');
        ring(c, EX, EY, ORB, 'rgba(120,160,220,.28)', 1, [2, 4]);
        // 地球
        ring(c, EX, EY, RE + 1.6, 'rgba(120,190,255,.45)', 1.4);
        disc(c, EX, EY, RE, '#3d7de0');
        c.save(); c.beginPath(); c.arc(EX, EY, RE, 0, TAU); c.clip();
        c.fillStyle = 'rgba(4,8,22,.6)'; c.beginPath(); c.arc(EX, EY, RE, -Math.PI / 2, Math.PI / 2); c.closePath(); c.fill(); c.restore();
        text(c, '地球', EX, EY - RE - 8, sky, 10.5, 'center');
        // 大气折射的红光（血月成因）
        if (umb > 0.02) {
          c.save(); c.globalAlpha = umb; c.strokeStyle = 'rgba(255,110,80,.9)'; c.lineWidth = 1.3; c.setLineDash([4, 3]);
          for (q = -1; q <= 1; q += 2) { c.beginPath(); c.moveTo(EX + 1, EY + q * (RE + 1)); c.quadraticCurveTo(EX + 30, EY + q * (RE - 3), mx - 5, my + q * 2); c.stroke(); }
          c.restore();
          c.save(); c.globalAlpha = umb; c.strokeStyle = 'rgba(255,150,120,.55)'; c.lineWidth = 1; c.beginPath(); c.moveTo(326, 165); c.lineTo(331, 142); c.stroke();
          text(c, '大气折射的红光', 322, 173, '#ff9c8a', 10, 'center'); c.restore();
        }
        // 月球
        var mang = Math.atan2(SY - my, SX - mx), mc = css(mixa(mixa([238, 232, 214], [150, 152, 162], pen), [176, 66, 46], umb));
        glow(c, mx, my, RM + 8, 'rgba(210,220,255,' + (0.3 * (1 - umb)).toFixed(3) + ')');
        disc(c, mx, my, RM, css(mixa([42, 48, 66], [120, 44, 34], umb)));
        c.beginPath(); c.arc(mx, my, RM, mang - Math.PI / 2, mang + Math.PI / 2); c.closePath(); c.fillStyle = mc; c.fill();
        text(c, ad < 20 ? '月球 · 望' : '月球', mx + RM + 5, my, '#cfe0ff', 10.5, 'left');
        // 左上：从地球看（地影扫过月面）
        var sx = (my - EY) / RM * IMR, sy = -0.28 * IMR + 0.1 * sx, UR = WU / RM * IMR, PRR = WP / RM * IMR;
        c.save(); c.beginPath(); c.arc(ICX, ICY, IR, 0, TAU); c.clip();
        c.fillStyle = '#05080f'; c.fillRect(ICX - IR, ICY - IR, IR * 2, IR * 2);
        disc(c, ICX, ICY, IMR, '#f1ead6');
        disc(c, ICX - 4, ICY - 3, 3.2, 'rgba(150,140,118,.4)'); disc(c, ICX + 3, ICY + 1, 2.6, 'rgba(150,140,118,.36)'); disc(c, ICX - 2, ICY + 5, 2.8, 'rgba(150,140,118,.34)'); disc(c, ICX + 5, ICY - 5, 1.8, 'rgba(150,140,118,.3)');
        g = c.createRadialGradient(ICX + sx, ICY + sy, UR, ICX + sx, ICY + sy, PRR);
        g.addColorStop(0, 'rgba(30,34,52,.6)'); g.addColorStop(1, 'rgba(30,34,52,0)');
        disc(c, ICX + sx, ICY + sy, PRR, g);
        c.save(); c.beginPath(); c.arc(ICX, ICY, IMR, 0, TAU); c.clip();
        g = c.createRadialGradient(ICX + sx, ICY + sy, 0, ICX + sx, ICY + sy, UR);
        g.addColorStop(0, 'rgba(66,16,10,.95)'); g.addColorStop(0.72, 'rgba(118,36,22,.92)'); g.addColorStop(1, 'rgba(176,74,42,.86)');
        disc(c, ICX + sx, ICY + sy, UR, g); c.restore();
        ring(c, ICX + sx, ICY + sy, UR, 'rgba(214,130,100,.55)', 1, [3, 3]);
        c.restore();
        ring(c, ICX, ICY, IR, 'rgba(160,200,255,.5)', 1.2);
        text(c, '从地球看', ICX - IR - 8, ICY - 8, txtc, 10.5, 'right');
        var stt = ad > TH1 ? '满月' : (ad > TH2 ? '半影月食' : (ad > TH3 ? '月偏食' : '月全食'));
        text(c, stt, ICX - IR - 8, ICY + 8, ad > TH1 ? txtc : gold, 13, 'right', '700');
        if (ad <= TH3) text(c, '（血月）', ICX - IR - 8, ICY + 22, orange, 10.5, 'right');
        // 右上：为何不是每月（侧视，白道面与黄道面夹角 5.1°）
        var TX = 252, TY = 34, TR = 40, TI = 22 * Math.PI / 180, ph = Math.PI / 2 * Math.sin(TAU * t / 14), cph = Math.cos(ph), sph = Math.sin(ph), ci = Math.cos(TI), si = Math.sin(TI);
        c.save(); c.strokeStyle = 'rgba(255,210,122,.35)'; c.lineWidth = 1; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(208, TY); c.lineTo(312, TY); c.stroke(); c.restore();
        c.fillStyle = 'rgba(150,175,220,.22)'; c.beginPath(); c.moveTo(TX, TY - 5); c.lineTo(TX + 62, TY - 7.9); c.lineTo(TX + 62, TY + 7.9); c.lineTo(TX, TY + 5); c.closePath(); c.fill();
        c.fillStyle = 'rgba(2,3,8,.92)'; c.beginPath(); c.moveTo(TX, TY - 5); c.lineTo(TX + 62, TY - 2.6); c.lineTo(TX + 62, TY + 2.6); c.lineTo(TX, TY + 5); c.closePath(); c.fill();
        c.save(); c.strokeStyle = 'rgba(160,200,255,.6)'; c.lineWidth = 1; c.beginPath();
        for (q = 0; q <= 48; q++) { var uu = TAU * q / 48, px3 = TX - TR * (Math.cos(uu) * cph - Math.sin(uu) * sph * ci), py3 = TY - TR * Math.sin(uu) * si; if (q) c.lineTo(px3, py3); else c.moveTo(px3, py3); }
        c.stroke(); c.restore();
        var um = Math.PI - ph, fx = TX - TR * (Math.cos(um) * cph - Math.sin(um) * sph * ci), fy = TY - TR * Math.sin(um) * si, zz = fy - TY, aum = Math.abs(zz) < 2.1, apart = Math.abs(zz) < 5.1, apen = Math.abs(zz) < 7.9;
        disc(c, TX, TY, 5, '#3d7de0');
        glow(c, fx, fy, 7, 'rgba(210,220,255,.4)'); disc(c, fx, fy, 2.2, '#f1ead6');
        var tga = clamp((Math.abs(sph) - 0.35) / 0.3, 0, 1), tilt = Math.atan(Math.tan(TI) * sph);
        if (tga > 0.01) { c.save(); c.globalAlpha = tga; c.strokeStyle = gold; c.lineWidth = 1; c.beginPath(); c.arc(TX, TY, 15, 0, tilt, tilt < 0); c.stroke(); text(c, '5.1°', TX + 24, TY + (tilt > 0 ? 9 : -9), gold, 9, 'center'); c.restore(); }
        text(c, '为何不是每月？', 316, 15, gold, 11, 'left', '700');
        text(c, aum ? '满月进入本影 → 月食' : (apart ? '满月进入本影 → 月偏食' : (apen ? '满月进入半影 → 半影月食' : (zz < 0 ? '满月在地影上方 → 无月食' : '满月在地影下方 → 无月食'))), 316, 32, aum || apart ? white : txtc, 10.5, 'left', aum ? '700' : '500');
        text(c, '白道与黄道夹角 5.1°（图中夸大）', 316, 48, dim, 9.5, 'left');
        // 时间轴：半影食始 → 初亏 → 食既 → 食甚 → 生光 → 复圆 → 半影食终
        var X0 = 240, XS = 4, YB = 214;
        function tx(d) { return X0 + d * XS; }
        function seg(a, b, col, lw) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(tx(a), YB); c.lineTo(tx(b), YB); c.stroke(); }
        seg(-50, -TH1, 'rgba(120,160,220,.28)', 4); seg(-TH1, -TH2, 'rgba(160,168,186,.62)', 4); seg(-TH2, -TH3, orange, 5); seg(-TH3, TH3, red, 6); seg(TH3, TH2, orange, 5); seg(TH2, TH1, 'rgba(160,168,186,.62)', 4); seg(TH1, 50, 'rgba(120,160,220,.28)', 4);
        var MK = [[-TH1, '半影食始'], [-TH2, '初亏'], [-TH3, '食既'], [0, '食甚'], [TH3, '生光'], [TH2, '复圆'], [TH1, '半影食终']];
        for (i = 0; i < MK.length; i++) {
          var on = Math.abs(deg - MK[i][0]) < 3;
          c.strokeStyle = on ? gold : 'rgba(234,242,255,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(tx(MK[i][0]), YB - 6); c.lineTo(tx(MK[i][0]), YB + 6); c.stroke();
          text(c, MK[i][1], tx(MK[i][0]), YB + 15, on ? gold : txtc, 9.5, 'center', on ? '700' : '500');
        }
        var cx0 = tx(clamp(deg, -50, 50));
        glow(c, cx0, YB, 10, 'rgba(255,230,170,.8)'); disc(c, cx0, YB, 3.2, '#fff2c0');
        text(c, ad > TH1 ? '月球在地影之外' : (ad > TH2 ? '半影月食：只进入半影，月面几乎不变暗' : (ad > TH3 ? '月偏食：本影逐步遮住月面' : '月全食：整个月球在本影里（血月）')), 240, 199, gold, 11, 'center', '700');
        text(c, '月食', 14, 16, gold, 13, 'left', '700');
        text(c, '望（满月）时月球进入地球的影子：半影 → 偏食 → 全食（血月）', W / 2, H - 10, dim, 10.5, 'center');
      };
    })() },

  /* ===== 3. 月相 ===== */
  { id: 'moon_phases', t: '月相', tag: '地月系统',
    desc: '月球本身不发光，我们看到的月光是它反射的太阳光。月球绕地球公转时，朝向地球的亮面比例不断变化，于是形成新月、上弦、满月、下弦的循环。月相只取决于日、地、月三者的相对位置（距角），与月球在轨道上的远近无关。',
    pts: ['从朔到望约 14.8 天，一个朔望月 29.53 天；月球绕地球转满一圈只需 27.32 天（恒星月），因为地球同时在绕太阳公转，月球要再多转约 29° 才能再次回到日地之间', '月相与农历日期对应：初一为朔，初七、初八为上弦，十五、十六为望，廿二、廿三为下弦', '北半球看，上半月（蛾眉月、盈凸月）亮面在右，下半月（亏凸月、残月）亮面在左；月亮每天大约推迟 50 分钟升起'],
    fact: '朔望月 29.53059 天，恒星月 27.32166 天，相差约 2.21 天',
    wiki: 'Lunar_phase',
    draw: (function () {
      var SYN = 29.53059, SID = 27.32166, LOOP = 16, EX = 132, EY = 104, ORB = 62, MR = 10, ER = 12, VX = 292, VY = 60, VR = 32;
      var LUN = ['初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十', '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十', '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'];
      var NM = ['新月', '蛾眉月', '上弦月', '盈凸月', '满月', '亏凸月', '下弦月', '残月'], LD = ['初一', '初四', '初八', '十二', '十五', '十九', '廿三', '廿六'];
      function phaseName(e) { var d = ((e % TAU) + TAU) % TAU; if (d < 0.2 || d > TAU - 0.2) return '新月（朔）'; if (d < 1.36) return '蛾眉月'; if (d < 1.78) return '上弦月'; if (d < 2.94) return '盈凸月'; if (d < 3.34) return '满月（望）'; if (d < 4.5) return '亏凸月'; if (d < 4.92) return '下弦月'; return '残月'; }
      function phaseDisc(c, cx, cy, r, e, rot, maria) {             // e：距角（0 = 朔，π = 望）；北半球：上半月亮面在右
        var d = ((e % TAU) + TAU) % TAU, rx = r * Math.abs(Math.cos(d)), wax = d < Math.PI;
        c.save(); c.translate(cx, cy); if (rot) c.rotate(rot);
        disc(c, 0, 0, r, '#19223a');
        if (d > 0.035 && d < TAU - 0.035) {
          c.save(); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip();
          c.beginPath();
          if (wax) { c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false); c.ellipse(0, 0, rx, r, 0, Math.PI / 2, -Math.PI / 2, d < Math.PI / 2); }
          else { c.arc(0, 0, r, Math.PI / 2, Math.PI * 1.5, false); c.ellipse(0, 0, rx, r, 0, -Math.PI / 2, Math.PI / 2, d > Math.PI * 1.5); }
          c.closePath(); c.fillStyle = '#f4e8c0'; c.fill();
          if (maria) { c.clip(); disc(c, -0.28 * r, -0.3 * r, 0.22 * r, 'rgba(150,140,118,.38)'); disc(c, 0.12 * r, -0.12 * r, 0.17 * r, 'rgba(150,140,118,.34)'); disc(c, -0.1 * r, 0.34 * r, 0.2 * r, 'rgba(150,140,118,.3)'); disc(c, 0.36 * r, 0.26 * r, 0.12 * r, 'rgba(150,140,118,.3)'); }
          c.restore();
        }
        c.restore();
      }
      return function (c, t) {
        var tt = ((t % LOOP) + LOOP) % LOOP, e = TAU * tt / LOOP, deg = e * 180 / Math.PI, age = SYN * tt / LOOP, i, g;
        var mx = EX - ORB * Math.cos(e), my = EY + ORB * Math.sin(e), ux = (mx - EX) / ORB, uy = (my - EY) / ORB;
        var lit = (1 - Math.cos(e)) / 2, day = Math.floor(age) % 30;
        bg(c); starfield(c, 353, 40);
        // 太阳光（平行光，自左向右）
        sunAt(c, 12, EY, 9);
        text(c, '太阳', 12, EY + 22, gold, 10.5, 'center');
        c.save(); c.strokeStyle = 'rgba(255,220,140,.32)'; c.lineWidth = 1; c.setLineDash([4, 4]);
        for (i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(28, EY + i * 16); c.lineTo(58, EY + i * 16); c.stroke(); }
        c.restore();
        // 月球轨道与四个位置
        ring(c, EX, EY, ORB, 'rgba(120,160,220,.28)', 1, [2, 4]);
        text(c, '朔', EX - ORB - 3, EY - 16, dim, 10, 'center'); text(c, '望', EX + ORB + 12, EY, dim, 10, 'center');
        text(c, '上弦', EX + 46, EY + ORB - 4, dim, 10, 'center'); text(c, '下弦', EX - 56, EY - ORB - 2, dim, 10, 'center');
        // 视线与距角
        c.save(); c.strokeStyle = 'rgba(255,156,106,.6)'; c.lineWidth = 1.2; c.setLineDash([3, 4]);
        c.beginPath(); c.moveTo(EX + ux * (ER + 2), EY + uy * (ER + 2)); c.lineTo(mx - ux * (MR + 2), my - uy * (MR + 2)); c.stroke(); c.restore();
        c.save(); c.strokeStyle = gold; c.lineWidth = 1.2; c.beginPath(); c.arc(EX, EY, 26, Math.PI, Math.PI - e, true); c.stroke(); c.restore();
        text(c, '距角 ' + deg.toFixed(0) + '°', EX + 37 * Math.cos(Math.PI - e / 2), EY + 37 * Math.sin(Math.PI - e / 2), gold, 9.5, 'center');
        // 地球
        glow(c, EX, EY, 26, 'rgba(100,170,255,.3)'); disc(c, EX, EY, ER, '#3d7de0');
        c.save(); c.beginPath(); c.arc(EX, EY, ER, 0, TAU); c.clip();
        c.fillStyle = 'rgba(4,8,22,.62)'; c.beginPath(); c.arc(EX, EY, ER, -Math.PI / 2, Math.PI / 2); c.closePath(); c.fill(); c.restore();
        text(c, '地球', EX, EY - ER - 8, sky, 10, 'center');
        // 月球（亮面永远朝向太阳）
        glow(c, mx, my, MR + 8, 'rgba(210,220,255,.28)');
        disc(c, mx, my, MR, '#252c40');
        c.beginPath(); c.arc(mx, my, MR, Math.PI / 2, Math.PI * 1.5); c.closePath(); c.fillStyle = '#f4e8c0'; c.fill();
        if (Math.abs(uy) >= Math.abs(ux)) text(c, '月球', mx + (my > EY ? MR + 5 : -MR - 5), my, '#cfe0ff', 10, my > EY ? 'left' : 'right');
        else text(c, '月球', mx + ux * (MR + 11), my + uy * (MR + 11), '#cfe0ff', 10, 'center');
        // 右侧：从地球看
        text(c, '从地球看（北半球）', VX, 16, txtc, 10.5, 'center');
        glow(c, VX, VY, VR + 14, 'rgba(210,220,255,.16)');
        phaseDisc(c, VX, VY, VR, e, 0.785 * Math.sin(e) * Math.abs(Math.cos(e / 2)), true);
        text(c, phaseName(e), 340, 30, gold, 14, 'left', '700');
        text(c, '亮面比例 ' + Math.round(lit * 100) + '%', 340, 49, white, 11, 'left');
        text(c, '距角 ' + deg.toFixed(0) + '°', 340, 64, sky, 11, 'left');
        text(c, '月龄 ' + age.toFixed(1) + ' 天', 340, 79, txtc, 11, 'left');
        text(c, '农历 ' + LUN[day], 340, 94, gold, 11.5, 'left', '700');
        // 右下：恒星月 27.32 天 vs 朔望月 29.53 天
        var IX = 246, IY = 168, IO = 56, IM = 14, cyc = 13, tau = ((t % cyc) + cyc) % cyc / cyc;
        tau = tau > 0.86 ? 1 : tau / 0.86;
        var ea = (30 + 29.1 * tau) * Math.PI / 180, epx = IX + IO * Math.cos(ea), epy = IY - IO * Math.sin(ea);
        var psi = TAU * (SYN / SID) * tau, mpx = epx + IM * Math.cos(210 * Math.PI / 180 + psi), mpy = epy - IM * Math.sin(210 * Math.PI / 180 + psi);
        c.save(); c.strokeStyle = 'rgba(120,160,220,.32)'; c.lineWidth = 1; c.setLineDash([2, 4]); c.beginPath(); c.arc(IX, IY, IO, -78 * Math.PI / 180, -12 * Math.PI / 180); c.stroke(); c.restore();
        sunAt(c, IX, IY, 4);
        ring(c, epx, epy, IM, 'rgba(160,200,255,.28)', 1);
        c.save(); c.strokeStyle = 'rgba(121,184,255,.7)'; c.lineWidth = 1; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(epx, epy); c.lineTo(epx + 23 * Math.cos(150 * Math.PI / 180), epy + 23 * Math.sin(150 * Math.PI / 180)); c.stroke(); c.restore();
        c.save(); c.strokeStyle = 'rgba(255,210,122,.6)'; c.lineWidth = 1; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(epx, epy); c.lineTo(epx + (IX - epx) / IO * 23, epy + (IY - epy) / IO * 23); c.stroke(); c.restore();
        disc(c, epx + IM * Math.cos(150 * Math.PI / 180), epy + IM * Math.sin(150 * Math.PI / 180), 1.8, blue);
        disc(c, epx, epy, 4.5, '#3d7de0'); glow(c, mpx, mpy, 7, 'rgba(210,220,255,.45)'); disc(c, mpx, mpy, 2.4, '#f4e8c0');
        text(c, '恒星月 27.32 天', 326, 118, blue, 11, 'left', '700'); text(c, '：转满一圈', 408, 118, txtc, 10, 'left');
        text(c, '朔望月 29.53 天', 326, 135, gold, 11, 'left', '700'); text(c, '：多转 29°', 408, 135, txtc, 10, 'left');
        text(c, '第 ' + (SYN * tau).toFixed(1) + ' 天', 326, 153, white, 11.5, 'left', '700');
        text(c, '地球也绕太阳走了 ' + (29.1 * tau).toFixed(0) + '°', 326, 169, dim, 9.5, 'left');
        // 底部：八个相位与对应农历
        var SX0 = 44, SDX = 56, SY0 = 197, cur = Math.round(deg / 45) % 8;
        c.strokeStyle = 'rgba(120,160,220,.3)'; c.lineWidth = 1; c.beginPath(); c.moveTo(SX0, SY0 - 13); c.lineTo(SX0 + 7 * SDX, SY0 - 13); c.stroke();
        for (i = 0; i < 8; i++) {
          var px = SX0 + i * SDX, on = i === cur;
          phaseDisc(c, px, SY0, 8.5, i * TAU / 8, 0, false);
          if (on) ring(c, px, SY0, 11.5, gold, 1.4);
          text(c, NM[i], px, SY0 + 18, on ? gold : txtc, 9.5, 'center', on ? '700' : '500');
          text(c, LD[i], px, SY0 + 28, on ? white : dim, 9, 'center');
        }
        var cx2 = SX0 + 7 * SDX * (deg / 360);
        glow(c, cx2, SY0 - 13, 8, 'rgba(255,230,170,.8)'); disc(c, cx2, SY0 - 13, 2.6, '#fff2c0');
        text(c, '月相', 14, 16, gold, 13, 'left', '700');
        text(c, '月球亮面永远朝向太阳；朝向地球的亮面比例随距角变化 → 月相（朔望月 29.53 天）', W / 2, H - 10, dim, 10.5, 'center');
      };
    })() },

  /* ===== 4. 四季 ===== */
  { id: 'seasons', t: '四季', tag: '地球运动',
    desc: '地球绕太阳公转时，地轴始终倾斜约 23.44°，并且在空间中指向几乎不变（目前指向北极星附近）。于是上半年北半球倾向太阳、太阳直射点位于北半球，昼长夜短，是夏天；下半年北半球背离太阳，太阳直射点移到南半球，是冬天——南北半球的季节正好相反。',
    pts: ['四季的主因是地轴倾斜，而不是日地距离：地球在 1 月初过近日点（1.471 亿 km），7 月初过远日点（1.521 亿 km），北半球却是冬季', '太阳直射点在南北回归线（±23.44°）之间往返移动：春分 3 月 20 日前后直射赤道，夏至 6 月 21 日前后直射北回归线，秋分 9 月 23 日前后直射赤道，冬至 12 月 22 日前后直射南回归线', '二至前后出现极昼极夜：北极圈（66.56°N）及其以北，夏至前后太阳整天不落；南极圈则相反'],
    fact: '黄赤交角 23.44°；近日点 1 月 4 日前后（1.471 亿 km），远日点 7 月 4 日前后（1.521 亿 km）',
    wiki: 'Season',
    draw: (function () {
      var YEAR = 22, SX = 158, SY = 118, A = 118, E = 0.167, K = 0.42, NUP = 13 * Math.PI / 180, TILT = 23.44 * Math.PI / 180;
      var CUM = [31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365];
      function pos(psi) { var r = A * (1 - E * E) / (1 + E * Math.cos(psi - NUP)); return [SX + r * Math.cos(psi), SY - r * Math.sin(psi) * K]; }
      function dateStr(day) { var d = ((Math.floor(day) - 1) % 365 + 365) % 365 + 1, m = 0; while (m < 11 && d > CUM[m]) m++; return (m + 1) + '月' + (d - (m ? CUM[m - 1] : 0)) + '日'; }
      function dayOf(lamd) { return lamd < 90 ? 79 + 93 * lamd / 90 : (lamd < 180 ? 172 + 94 * (lamd - 90) / 90 : (lamd < 270 ? 266 + 90 * (lamd - 180) / 90 : 356 + 88 * (lamd - 270) / 90)); }   // 太阳黄经 → 年内日序（按二分二至的实际间隔）
      function daylen(lat, dec) { var x = -Math.tan(lat) * Math.tan(dec); if (x <= -1) return 24; if (x >= 1) return 0; return 2 * Math.acos(x) * 12 / Math.PI; }
      function arrow(c, x0, y0, x1, y1, col, lw) {
        var dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy); if (l < 0.5) return;
        var ux = dx / l, uy = dy / l, h = Math.min(4, l * 0.6);
        c.save(); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = lw || 1.2;
        c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 - ux * h, y1 - uy * h); c.stroke();
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - ux * (h + 1.5) - uy * h * 0.7, y1 - uy * (h + 1.5) + ux * h * 0.7); c.lineTo(x1 - ux * (h + 1.5) + uy * h * 0.7, y1 - uy * (h + 1.5) - ux * h * 0.7); c.closePath(); c.fill();
        c.restore();
      }
      return function (c, t) {
        var tau = (((t % YEAR) + YEAR) % YEAR) / YEAR, psi = Math.PI + TAU * tau, lamd = (90 + 360 * tau) % 360;
        var dec = TILT * Math.cos(TAU * tau), decd = dec * 180 / Math.PI, P = pos(psi), ex = P[0], ey = P[1], i, g;
        var ns = lamd < 90 ? '春' : (lamd < 180 ? '夏' : (lamd < 270 ? '秋' : '冬')), ss = lamd < 90 ? '秋' : (lamd < 180 ? '冬' : (lamd < 270 ? '春' : '夏'));
        bg(c); starfield(c, 373, 40);
        // 轨道（偏心率已夸大）与太阳
        c.save(); c.beginPath();
        for (i = 0; i <= 120; i++) { var q = pos(TAU * i / 120); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }
        c.closePath(); c.strokeStyle = 'rgba(120,160,220,.34)'; c.lineWidth = 1; c.stroke(); c.restore();
        var pa = pos(3.9), pb = pos(3.99); arrow(c, pa[0], pa[1], pb[0], pb[1], 'rgba(160,200,255,.8)', 1.3);
        sunAt(c, SX, SY, 12);
        text(c, '太阳', SX - 20, SY, gold, 10.5, 'right');
        // 二分二至与近、远日点
        var MK = [[180, '夏至', '6月21日', 24, 74, 85], [270, '秋分', '9月23日', 158, 190, 201], [0, '冬至', '12月22日', 258, 74, 85], [90, '春分', '3月20日', 200, 52, 40]];
        for (i = 0; i < 4; i++) {
          var mp = pos(MK[i][0] * Math.PI / 180), near = Math.abs(((lamd - MK[i][0] + 540) % 360) - 180) < 9;
          ring(c, mp[0], mp[1], 3, near ? gold : 'rgba(160,200,255,.6)', near ? 1.6 : 1);
          text(c, MK[i][1], MK[i][3], MK[i][4], near ? gold : white, 11, 'center', '700');
          text(c, MK[i][2], MK[i][3], MK[i][5], near ? gold : dim, 9.5, 'center');
        }
        var pp = pos(NUP), ap = pos(NUP + Math.PI);
        c.strokeStyle = orange; c.lineWidth = 1.2; c.beginPath(); c.moveTo(pp[0] - 3, pp[1] - 5); c.lineTo(pp[0] + 3, pp[1] + 5); c.stroke();
        text(c, '近日点', 268, 141, orange, 10, 'center'); text(c, '1月4日', 268, 152, dim, 9, 'center');
        c.strokeStyle = blue; c.beginPath(); c.moveTo(ap[0] - 3, ap[1] - 5); c.lineTo(ap[0] + 3, ap[1] + 5); c.stroke();
        text(c, '远日点', 26, 147, blue, 10, 'center'); text(c, '7月4日', 26, 158, dim, 9, 'center');
        // 地球：地轴倾斜 23.44°，指向不变；夜半球背向太阳
        var ax = Math.sin(TILT), ay = -Math.cos(TILT), sang = Math.atan2(SY - ey, SX - ex);
        glow(c, ex, ey, 22, 'rgba(100,170,255,.3)'); disc(c, ex, ey, 9.5, '#3d7de0');
        c.save(); c.beginPath(); c.arc(ex, ey, 9.5, 0, TAU); c.clip();
        c.fillStyle = 'rgba(4,8,20,.72)'; c.beginPath(); c.arc(ex, ey, 9.5, sang + Math.PI / 2, sang + Math.PI * 1.5); c.closePath(); c.fill(); c.restore();
        c.strokeStyle = gold; c.lineWidth = 1.6; c.beginPath(); c.moveTo(ex - ax * 16, ey - ay * 16); c.lineTo(ex + ax * 16, ey + ay * 16); c.stroke();
        text(c, 'N', ex + ax * 20, ey + ay * 20, gold, 9, 'center', '700');
        // 右侧：太阳直射点（侧视）
        var PX = 392, PY = 100, PR = 44, eqx = Math.cos(TILT), eqy = Math.sin(TILT);
        function latLine(latd, col, dash, lw) {
          var la = latd * Math.PI / 180, cx0 = PX + PR * Math.sin(la) * ax, cy0 = PY + PR * Math.sin(la) * ay, hw = PR * Math.cos(la);
          c.save(); c.strokeStyle = col; c.lineWidth = lw || 1; if (dash) c.setLineDash(dash);
          c.beginPath(); c.moveTo(cx0 - hw * eqx, cy0 - hw * eqy); c.lineTo(cx0 + hw * eqx, cy0 + hw * eqy); c.stroke(); c.restore();
          return [cx0 - hw * eqx, cy0 - hw * eqy];
        }
        text(c, '太阳直射点（侧视）', PX, 16, txtc, 10.5, 'center');
        for (i = -2; i <= 2; i++) if (i) { var ry = PY + i * 13, rx0 = PX + Math.sqrt(PR * PR - (ry - PY) * (ry - PY)) + 4; arrow(c, 470, ry, rx0, ry, 'rgba(255,220,140,.4)', 1); }
        glow(c, PX, PY, PR + 16, 'rgba(100,170,255,.22)');
        g = c.createRadialGradient(PX + 12, PY - 10, 6, PX, PY, PR);
        g.addColorStop(0, '#5aa0ee'); g.addColorStop(1, '#2a62b8');
        disc(c, PX, PY, PR, g);
        c.save(); c.beginPath(); c.arc(PX, PY, PR, 0, TAU); c.clip();
        c.fillStyle = 'rgba(4,8,22,.68)'; c.fillRect(PX - PR, PY - PR, PR, PR * 2); c.restore();
        var L1 = latLine(66.56, 'rgba(121,184,255,.7)', [3, 3], 1), L2 = latLine(23.44, 'rgba(255,210,122,.8)', [3, 3], 1), L3 = latLine(0, 'rgba(234,242,255,.75)', null, 1.2), L4 = latLine(-23.44, 'rgba(255,210,122,.8)', [3, 3], 1), L5 = latLine(-66.56, 'rgba(121,184,255,.7)', [3, 3], 1);
        text(c, '66.56°N', L1[0] - 5, L1[1] - 2, blue, 9, 'right'); text(c, '23.44°N', L2[0] - 5, L2[1] - 2, gold, 9, 'right'); text(c, '赤道', L3[0] - 5, L3[1] - 1, white, 9, 'right');
        text(c, '23.44°S', L4[0] - 5, L4[1] + 2, gold, 9, 'right'); text(c, '66.56°S', L5[0] - 5, L5[1] + 3, blue, 9, 'right');
        c.strokeStyle = gold; c.lineWidth = 1.6; c.beginPath(); c.moveTo(PX - ax * 58, PY - ay * 58); c.lineTo(PX + ax * 58, PY + ay * 58); c.stroke();
        text(c, 'N', PX + ax * 63, PY + ay * 63, gold, 10, 'center', '700'); text(c, 'S', PX - ax * 63, PY - ay * 63, gold, 9, 'center', '700');
        var spx = PX + PR * (Math.cos(dec) * eqx + Math.sin(dec) * ax), spy = PY + PR * (Math.cos(dec) * eqy + Math.sin(dec) * ay);
        arrow(c, 470, spy, spx + 5, spy, gold, 1.6);
        glow(c, spx, spy, 10, 'rgba(255,240,190,.85)'); disc(c, spx, spy, 2.8, '#fffbe8');
        text(c, '太阳直射：' + (Math.abs(decd) < 0.05 ? '赤道 0.0°' : (decd > 0 ? '北纬 ' : '南纬 ') + Math.abs(decd).toFixed(1) + '°'), PX, 174, gold, 11.5, 'center', '700');
        text(c, '昼长  40°N ' + daylen(40 * Math.PI / 180, dec).toFixed(1) + ' h  ·  40°S ' + daylen(-40 * Math.PI / 180, dec).toFixed(1) + ' h', PX, 189, white, 10, 'center');
        var pka = Math.max(0, Math.min(1, (Math.abs(decd) - 10) / 8));
        if (pka > 0.01) { c.save(); c.globalAlpha = pka; text(c, '北极圈：' + (decd > 0 ? '极昼' : '极夜') + ' · 南极圈：' + (decd > 0 ? '极夜' : '极昼'), PX, 204, txtc, 9.5, 'center'); c.restore(); }
        text(c, '四季', 14, 16, gold, 13, 'left', '700');
        text(c, dateStr(dayOf(lamd)), 14, 34, white, 12, 'left', '700');
        text(c, '北半球：' + ns + '季', 14, 206, gold, 12, 'left', '700');
        text(c, '南半球：' + ss + '季', 14, 222, sky, 12, 'left', '700');
        text(c, '地轴倾斜 23.44° 且指向不变 → 太阳直射点南北往返 → 四季（南北半球相反）', W / 2, H - 10, dim, 10.5, 'center');
      };
    })() },

  /* ===== 5. 潮汐 ===== */
  { id: 'tides', t: '潮汐', tag: '地月系统',
    desc: '月球（以及太阳）对地球各处引力的差异——引潮力——把海水沿地月连线方向拉长成椭球：对着月球和背着月球的两端鼓起，两侧凹下。地球每天自转一圈，沿海地点一天大约经历两次涨落（满潮、干潮）。日、地、月成一线时（朔、望）引潮力叠加，潮差最大，叫大潮；成直角时（上弦、下弦）相互抵消，潮差最小，叫小潮。',
    pts: ['太阳的引潮力约为月球的 46%（太阳质量大但距离远，引潮力与距离的三次方成反比）', '地球自转比月球公转快，海水隆起被地球“带着走”，总比月球超前几个角度，所以满潮总是出现在月球过中天之后——这就是潮汐滞后', '潮汐摩擦使地球自转逐渐变慢（每世纪日长增加约 1.7 毫秒），同时把月球慢慢推远（每年约 3.8 厘米）'],
    fact: '一天两次涨落；大潮出现在朔、望，小潮出现在上弦、下弦；月球引潮力约为太阳的 2.2 倍',
    wiki: 'Tide',
    draw: (function () {
      var EX = 138, EY = 104, RE = 22, ORB = 70, SUN = 0.46, LAG = 10 * Math.PI / 180, TM = 16, TE = 4;
      var GX = 272, GX1 = 466, GY = 66, GA = 17, WIN = 12, TX0 = 282, TX1 = 462, TYB = 180, TH = 36;
      function amp(th) { return Math.sqrt(1 + SUN * SUN + 2 * SUN * Math.cos(2 * th)); }               // 合成引潮力（以月球为 1）
      function axisOf(th) { return 0.5 * Math.atan2(-Math.sin(2 * th), Math.cos(2 * th) + SUN); }        // 隆起长轴方向（画布角）
      function lev(tp) { var thp = TAU * (((tp % TM) + TM) % TM) / TM; return amp(thp) * Math.cos(2 * (-TAU * tp / TE + 2.2 - (axisOf(thp) - LAG))); }
      function arrow(c, x0, y0, x1, y1, col, lw) {
        var dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy); if (l < 0.5) return;
        var ux = dx / l, uy = dy / l, h = Math.min(4, l * 0.6);
        c.save(); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = lw || 1.2;
        c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 - ux * h, y1 - uy * h); c.stroke();
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - ux * (h + 1.5) - uy * h * 0.7, y1 - uy * (h + 1.5) + ux * h * 0.7); c.lineTo(x1 - ux * (h + 1.5) + uy * h * 0.7, y1 - uy * (h + 1.5) - ux * h * 0.7); c.closePath(); c.fill();
        c.restore();
      }
      return function (c, t) {
        var th = TAU * (((t % TM) + TM) % TM) / TM, thM = Math.PI - th, A = amp(th), phi = axisOf(th) - LAG, q, i, x, tp;
        var mx = EX - ORB * Math.cos(th), my = EY + ORB * Math.sin(th), al = -TAU * t / TE + 2.2;            // 观测点随地球自转（逆时针）
        bg(c); starfield(c, 397, 34);
        // 太阳光（自左向右）
        sunAt(c, 12, EY, 9);
        text(c, '太阳', 12, EY + 22, gold, 10.5, 'center');
        c.save(); c.strokeStyle = 'rgba(255,220,140,.3)'; c.lineWidth = 1; c.setLineDash([4, 4]);
        for (i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(28, EY + i * 16); c.lineTo(50, EY + i * 16); c.stroke(); }
        c.restore();
        ring(c, EX, EY, ORB, 'rgba(120,160,220,.26)', 1, [2, 4]);
        c.save(); c.strokeStyle = 'rgba(234,242,255,.18)'; c.lineWidth = 1; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(EX + RE, EY); c.lineTo(mx, my); c.stroke(); c.restore();
        // 引潮椭球（隆起长轴比月球方向超前 LAG）
        c.save(); c.translate(EX, EY); c.rotate(phi);
        c.beginPath(); c.ellipse(0, 0, RE * (1 + 0.115 * A), RE * (1 - 0.115 * A), 0, 0, TAU);
        c.fillStyle = 'rgba(70,150,255,.34)'; c.fill(); c.strokeStyle = 'rgba(130,195,255,.75)'; c.lineWidth = 1.2; c.stroke(); c.restore();
        // 月球引潮力（差值引力）箭头
        for (q = 0; q < 8; q++) {
          var gq = q * TAU / 8, fx = 2 * Math.cos(gq), fy = -Math.sin(gq);
          var px = EX + (RE + 7) * Math.cos(thM + gq), py = EY + (RE + 7) * Math.sin(thM + gq);
          var vx = fx * Math.cos(thM) - fy * Math.sin(thM), vy = fx * Math.sin(thM) + fy * Math.cos(thM), vl = Math.sqrt(vx * vx + vy * vy) || 1, L = 5.2 * vl;
          arrow(c, px, py, px + vx / vl * L, py + vy / vl * L, 'rgba(255,210,122,.88)', 1.2);
        }
        // 地球与观测点
        disc(c, EX, EY, RE, '#2f66b4'); disc(c, EX - 5, EY - 6, 8, 'rgba(120,190,255,.28)');
        disc(c, EX + (RE + 1) * Math.cos(al), EY + (RE + 1) * Math.sin(al), 2.6, red);
        // 潮汐滞后角
        c.save(); c.strokeStyle = 'rgba(255,156,106,.8)'; c.lineWidth = 1.2; c.beginPath(); c.arc(EX, EY, 44, thM, thM - LAG, true); c.stroke(); c.restore();
        text(c, '滞后', EX + 50 * Math.cos(thM - LAG / 2), EY + 50 * Math.sin(thM - LAG / 2), orange, 9.5, 'center', '700');
        // 月球
        var mang = Math.atan2(EY - my, 12 - mx);
        glow(c, mx, my, 16, 'rgba(210,220,255,.32)');
        disc(c, mx, my, 8, '#2a3042');
        c.beginPath(); c.arc(mx, my, 8, mang - Math.PI / 2, mang + Math.PI / 2); c.closePath(); c.fillStyle = '#e9e2d0'; c.fill();
        text(c, '月球', mx + (mx > EX ? 13 : -13), my - 12, '#cfe0ff', 10, mx > EX ? 'left' : 'right');
        text(c, '地球', EX + RE + 8, EY - RE - 6, sky, 10, 'left');
        text(c, '→ 月球引潮力（差值引力）', 14, 197, gold, 9.5, 'left');
        text(c, '● 观测点（随地球自转）', 150, 197, red, 9.5, 'left');
        text(c, '引潮力＝各处引力与地心处引力之差：两端向外拉、两侧向内压 → 海水沿地月连线隆起', 14, 212, txtc, 9.5, 'left');
        // 右侧：观测点潮位（一天两潮）
        text(c, '观测点潮位', GX, 16, txtc, 10, 'left');
        text(c, A > 1.3 ? '大潮（朔、望前后）' : (A < 0.7 ? '小潮（上、下弦前后）' : '大潮 ↔ 小潮之间'), GX1, 16, gold, 12, 'right', '700');
        c.strokeStyle = 'rgba(120,160,220,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(GX, GY - 30); c.lineTo(GX, GY + 30); c.lineTo(GX1, GY + 30); c.stroke();
        c.save(); c.strokeStyle = 'rgba(120,160,220,.16)'; c.setLineDash([2, 4]); c.beginPath(); c.moveTo(GX, GY); c.lineTo(GX1, GY); c.stroke(); c.restore();
        text(c, '满潮', GX - 5, GY - 22, gold, 9, 'right'); text(c, '干潮', GX - 5, GY + 22, dim, 9, 'right');
        c.beginPath();
        for (x = GX; x <= GX1 + 0.01; x += 1.5) { tp = t - (GX1 - x) / (GX1 - GX) * WIN; if (x > GX) c.lineTo(x, GY - lev(tp) * GA); else c.moveTo(x, GY - lev(tp) * GA); }
        c.strokeStyle = '#79b8ff'; c.lineWidth = 1.8; c.stroke();
        for (tp = t - WIN; tp < t; tp += 0.01) {                    // 月过中天 / 满潮标记
          var a0 = -TAU * tp / TE + 2.2 - (Math.PI - TAU * (((tp % TM) + TM) % TM) / TM), a1 = -TAU * (tp + 0.01) / TE + 2.2 - (Math.PI - TAU * ((((tp + 0.01) % TM) + TM) % TM) / TM);
          var b0 = -TAU * tp / TE + 2.2 - (axisOf(TAU * (((tp % TM) + TM) % TM) / TM) - LAG), b1 = -TAU * (tp + 0.01) / TE + 2.2 - (axisOf(TAU * ((((tp + 0.01) % TM) + TM) % TM) / TM) - LAG);
          var xm = GX1 - (t - tp) / WIN * (GX1 - GX);
          if (Math.sin(2 * a0) < 0 && Math.sin(2 * a1) >= 0) { c.save(); c.strokeStyle = 'rgba(207,224,255,.45)'; c.lineWidth = 1; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(xm, GY + 30); c.lineTo(xm, GY - 30); c.stroke(); c.restore(); disc(c, xm, GY - 35, 3, '#cfe0ff'); }
          if (Math.sin(2 * b0) < 0 && Math.sin(2 * b1) >= 0) disc(c, xm, GY - lev(tp) * GA, 2.8, gold);
        }
        glow(c, GX1, GY - lev(t) * GA, 10, 'rgba(160,210,255,.8)'); disc(c, GX1, GY - lev(t) * GA, 3.4, '#ffffff');
        text(c, '│ 月过中天   ● 满潮（略晚 → 潮汐滞后）', GX, 110, dim, 9, 'left');
        // 潮差随月相变化（朔望月）
        text(c, '潮差随月相变化', TX0, 126, txtc, 9.5, 'left');
        text(c, '合成引潮力 ' + A.toFixed(2), TX1, 126, white, 10.5, 'right', '700');
        c.beginPath(); c.moveTo(TX0, TYB);
        for (i = 0; i <= 60; i++) c.lineTo(TX0 + (TX1 - TX0) * i / 60, TYB - amp(TAU * i / 60) / 1.46 * TH);
        c.lineTo(TX1, TYB); c.closePath(); c.fillStyle = 'rgba(121,184,255,.15)'; c.fill();
        c.beginPath();
        for (i = 0; i <= 60; i++) { if (i) c.lineTo(TX0 + (TX1 - TX0) * i / 60, TYB - amp(TAU * i / 60) / 1.46 * TH); else c.moveTo(TX0, TYB - TH); }
        c.strokeStyle = 'rgba(121,184,255,.9)'; c.lineWidth = 1.5; c.stroke();
        c.strokeStyle = 'rgba(120,160,220,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(TX0, TYB); c.lineTo(TX1, TYB); c.stroke();
        var PN = ['朔', '上弦', '望', '下弦'];
        for (i = 0; i < 4; i++) {
          var txp = TX0 + (TX1 - TX0) * i / 4, on = Math.abs(th - i * TAU / 4) < 0.3 || Math.abs(th - TAU - i * TAU / 4) < 0.3;
          c.strokeStyle = on ? gold : 'rgba(234,242,255,.6)'; c.beginPath(); c.moveTo(txp, TYB - 3); c.lineTo(txp, TYB + 3); c.stroke();
          text(c, PN[i], txp, TYB + 11, on ? gold : txtc, 9.5, 'center', on ? '700' : '500');
          text(c, i % 2 ? '小潮' : '大潮', txp, i % 2 ? TYB - 0.37 * TH - 6 : TYB - TH - 6, i % 2 ? sky : gold, 9.5, 'center', '700');
        }
        var cxp = TX0 + (TX1 - TX0) * th / TAU;
        c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1; c.beginPath(); c.moveTo(cxp, TYB); c.lineTo(cxp, TYB - A / 1.46 * TH); c.stroke();
        glow(c, cxp, TYB - A / 1.46 * TH, 9, 'rgba(255,230,170,.8)'); disc(c, cxp, TYB - A / 1.46 * TH, 3, '#fff2c0');
        text(c, '潮汐', 14, 16, gold, 13, 'left', '700');
        text(c, '引潮力把海水拉成椭球 → 地球自转一天两潮；日月一线大潮、直角小潮', W / 2, H - 10, dim, 10.5, 'center');
      };
    })() },

  /* ===== 6. 行星逆行 ===== */
  { id: 'retrograde', t: '行星逆行', tag: '太阳系',
    desc: '从地球看，外行星大部分时间在恒星背景上自西向东“顺行”，但在冲日前后，它会先停住（留），然后向西倒退一段（逆行），再停住、恢复顺行。这并不是行星真的倒着走，而是地球在内圈公转得更快，每隔一个会合周期“超车”一次造成的视差效应。',
    pts: ['火星的会合周期约 780 天（约 26 个月）：地球每超车一次，火星就逆行一次，每次逆行持续约 72 天，倒退约 16°', '冲日时地球位于太阳与火星之间，火星整夜可见、与地球距离最近（平均约 0.52 AU），亮度也最高', '古代用“本轮”来解释逆行；哥白尼的日心说只需让地球在内圈转得更快就自然解释了'],
    fact: '火星会合周期 779.94 天（约 780 天）；每次逆行约 72 天、约 16°',
    wiki: 'Apparent_retrograde_motion',
    draw: (function () {
      var TE = 365.256, TM = 686.98, SYN = 1 / (1 / TE - 1 / TM), LOOP = 30, WARP = 0.35, N = 390;
      var SX = 100, SY = 122, RE = 36, RMA = RE * 1.524, RS = 78, GX0 = 272, GX1 = 462, GY0 = 32, GY1 = 196;
      var R = null;
      function build() {                                           // 预先算好一个会合周期内的视位置曲线（以冲日为 0）
        var pts = [], i, prev = 0, acc = 0;
        for (i = 0; i <= N; i++) {
          var s = SYN * i / N - SYN / 2, thE = TAU * s / TE, thM = TAU * s / TM;
          var a = Math.atan2(RMA * Math.sin(thM) - RE * Math.sin(thE), RMA * Math.cos(thM) - RE * Math.cos(thE));   // 数学坐标（y 向上）里的地心黄经：从北黄极看为逆时针增大
          if (i) { var d = a - prev; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; acc += d; } else acc = a;
          prev = a; pts.push([s, acc]);
        }
        var mid = pts[N / 2][1], mn = 1e9, mx = -1e9, i0 = -1, i1 = -1, rate = [], j;
        for (i = 0; i <= N; i++) { pts[i][1] -= mid; if (pts[i][1] < mn) mn = pts[i][1]; if (pts[i][1] > mx) mx = pts[i][1]; }   // 先整体平移（冲日 = 0°），再算变化率
        for (i = 0; i <= N; i++) {
          j = Math.max(0, i - 1);
          var r = (pts[Math.min(N, i + 1)][1] - pts[j][1]) / ((Math.min(N, i + 1) - j) * SYN / N);
          rate.push(r);
          if (r < 0) { if (i0 < 0) i0 = i; i1 = i; }
        }
        return { pts: pts, rate: rate, mn: mn, mx: mx, i0: i0, i1: i1, dur: pts[i1][0] - pts[i0][0], arc: (pts[i0][1] - pts[i1][1]) * 180 / Math.PI };
      }
      function X(s) { return GX0 + (s + SYN / 2) / SYN * (GX1 - GX0); }
      function Y(l) { return GY1 - (l - R.mn) / (R.mx - R.mn) * (GY1 - GY0); }
      return function (c, t) {
        if (!R) R = build();
        var tau = (((t % LOOP) + LOOP) % LOOP) / LOOP, xw = tau * 2 - 1, s = SYN / 2 * (WARP * xw + (1 - WARP) * xw * xw * xw);   // 冲日前后放慢
        var thE = TAU * s / TE, thM = TAU * s / TM, i, k;
        var ex = SX + RE * Math.cos(thE), ey = SY - RE * Math.sin(thE), mx = SX + RMA * Math.cos(thM), my = SY - RMA * Math.sin(thM);
        var dx = mx - ex, dy = my - ey, dl = Math.sqrt(dx * dx + dy * dy), ux = dx / dl, uy = dy / dl, e0x = ex - SX, e0y = ey - SY;
        var bq = e0x * ux + e0y * uy, uu = -bq + Math.sqrt(bq * bq - (e0x * e0x + e0y * e0y) + RS * RS), ax = ex + ux * uu, ay = ey + uy * uu;   // 视线与背景星圈的交点
        var fi = Math.max(0, Math.min(N, Math.round((s + SYN / 2) / SYN * N))), retro = R.rate[fi] < 0, still = Math.abs(R.rate[fi]) < 0.0008;
        bg(c); starfield(c, 419, 40);
        // 轨道俯视
        ring(c, SX, SY, RS, 'rgba(120,160,220,.22)', 1, [1, 4]);
        ring(c, SX, SY, RE, 'rgba(121,184,255,.5)', 1.1); ring(c, SX, SY, RMA, 'rgba(255,156,106,.5)', 1.1);
        for (i = 0; i < 18; i++) { var sa = i * TAU / 18 + 0.2 * Math.sin(i * 3.1), sr = RS + 4 * Math.sin(i * 1.9); disc(c, SX + sr * Math.cos(sa), SY + sr * Math.sin(sa), 0.8 + 0.5 * Math.abs(Math.sin(i * 2.3)), 'rgba(234,242,255,' + (0.45 + 0.35 * Math.abs(Math.sin(i * 1.3))).toFixed(3) + ')'); }
        sunAt(c, SX, SY, 6.5);
        // 视位置在背景星圈上的轨迹
        for (k = 60; k >= 1; k--) {
          var sk = s - k * 3, tE = TAU * sk / TE, tM = TAU * sk / TM, qx = SX + RE * Math.cos(tE), qy = SY - RE * Math.sin(tE), qmx = SX + RMA * Math.cos(tM), qmy = SY - RMA * Math.sin(tM);
          var qdx = qmx - qx, qdy = qmy - qy, ql = Math.sqrt(qdx * qdx + qdy * qdy), qb = (qx - SX) * qdx / ql + (qy - SY) * qdy / ql, qu = -qb + Math.sqrt(qb * qb - ((qx - SX) * (qx - SX) + (qy - SY) * (qy - SY)) + RS * RS);
          disc(c, qx + qdx / ql * qu, qy + qdy / ql * qu, 1.4, 'rgba(255,180,120,' + (0.6 * (1 - k / 61)).toFixed(3) + ')');
        }
        // 视线
        c.save(); c.strokeStyle = retro ? 'rgba(255,120,90,.75)' : 'rgba(255,210,122,.5)'; c.lineWidth = 1.2; c.setLineDash([3, 4]);
        c.beginPath(); c.moveTo(ex, ey); c.lineTo(ax, ay); c.stroke(); c.restore();
        if (Math.abs(s) < 45) { c.save(); c.globalAlpha = Math.max(0, 1 - Math.abs(s) / 45); c.strokeStyle = gold; c.lineWidth = 1.2; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(SX, SY); c.lineTo(mx, my); c.stroke(); c.restore(); }
        for (k = 14; k >= 1; k--) { disc(c, SX + RE * Math.cos(thE - k * 0.05), SY - RE * Math.sin(thE - k * 0.05), 1.5, 'rgba(121,184,255,' + (0.55 * (1 - k / 15)).toFixed(3) + ')'); disc(c, SX + RMA * Math.cos(thM - k * 0.027), SY - RMA * Math.sin(thM - k * 0.027), 1.5, 'rgba(255,156,106,' + (0.55 * (1 - k / 15)).toFixed(3) + ')'); }
        glow(c, ax, ay, 10, 'rgba(255,180,110,.7)'); disc(c, ax, ay, 3.2, retro ? '#ff8a6a' : '#ffd27a');
        glow(c, ex, ey, 12, 'rgba(100,170,255,.5)'); disc(c, ex, ey, 4.6, '#4a8ce8');
        glow(c, mx, my, 11, 'rgba(255,150,100,.5)'); disc(c, mx, my, 3.8, '#e2703a');
        text(c, '地球', ex, ey - 12, sky, 10, 'center');
        text(c, '火星', mx, my + 12, orange, 10, 'center');
        text(c, '太阳', SX, SY + 16, gold, 9.5, 'center');
        text(c, '背景恒星', SX, SY + RS + 8, dim, 9, 'center');
        if (Math.abs(s) < 45) { c.save(); c.globalAlpha = Math.max(0, 1 - Math.abs(s) / 45); text(c, '冲日', mx + 14, my - 20, gold, 11, 'left', '700'); c.restore(); }
        // 右侧：视位置曲线
        c.strokeStyle = 'rgba(120,160,220,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(GX0, GY0 - 4); c.lineTo(GX0, GY1); c.lineTo(GX1 + 4, GY1); c.stroke();
        for (k = -180; k <= 180; k += 90) {
          var yy = Y(k * Math.PI / 180); if (yy < GY0 - 2 || yy > GY1) continue;
          c.save(); c.strokeStyle = 'rgba(120,160,220,.14)'; c.setLineDash([2, 4]); c.beginPath(); c.moveTo(GX0, yy); c.lineTo(GX1, yy); c.stroke(); c.restore();
          text(c, (k > 0 ? '+' : (k < 0 ? '−' : '')) + Math.abs(k) + '°', GX0 - 5, yy, dim, 9, 'right');
        }
        text(c, '视位置', GX0 - 26, GY0 - 4, dim, 9, 'left');
        c.save(); c.strokeStyle = 'rgba(255,210,122,.5)'; c.lineWidth = 1; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(X(0), GY0 - 2); c.lineTo(X(0), GY1); c.stroke(); c.restore();
        text(c, '冲日', X(0), GY0 - 8, gold, 9.5, 'center', '700');
        text(c, '合', GX0 + 6, GY1 - 8, dim, 9.5, 'left'); text(c, '合', GX1 - 6, GY0 + 11, dim, 9.5, 'right');
        c.beginPath(); for (i = 0; i <= R.i0; i++) { if (i) c.lineTo(X(R.pts[i][0]), Y(R.pts[i][1])); else c.moveTo(X(R.pts[i][0]), Y(R.pts[i][1])); }
        c.strokeStyle = '#79b8ff'; c.lineWidth = 1.8; c.stroke();
        c.beginPath(); for (i = R.i0; i <= R.i1; i++) { if (i > R.i0) c.lineTo(X(R.pts[i][0]), Y(R.pts[i][1])); else c.moveTo(X(R.pts[i][0]), Y(R.pts[i][1])); }
        c.strokeStyle = '#ff8a6a'; c.lineWidth = 2.6; c.stroke();
        c.beginPath(); for (i = R.i1; i <= N; i++) { if (i > R.i1) c.lineTo(X(R.pts[i][0]), Y(R.pts[i][1])); else c.moveTo(X(R.pts[i][0]), Y(R.pts[i][1])); }
        c.strokeStyle = '#79b8ff'; c.lineWidth = 1.8; c.stroke();
        disc(c, X(R.pts[R.i0][0]), Y(R.pts[R.i0][1]), 2.4, white); disc(c, X(R.pts[R.i1][0]), Y(R.pts[R.i1][1]), 2.4, white);
        text(c, '留', X(R.pts[R.i0][0]) - 7, Y(R.pts[R.i0][1]) - 7, white, 9.5, 'center'); text(c, '留', X(R.pts[R.i1][0]) + 7, Y(R.pts[R.i1][1]) + 9, white, 9.5, 'center');
        text(c, '逆行 ' + R.dur.toFixed(1) + ' 天 · ' + R.arc.toFixed(1) + '°', X(0), Y(0) + 20, '#ff9c8a', 9.5, 'center', '700');
        text(c, '顺行', X(-250), Y(R.pts[Math.round(N * 0.18)][1]) - 10, blue, 9.5, 'center'); text(c, '顺行', X(250), Y(R.pts[Math.round(N * 0.82)][1]) + 12, blue, 9.5, 'center');
        text(c, '−390 天', GX0, GY1 + 11, dim, 9, 'left'); text(c, '+390 天', GX1, GY1 + 11, dim, 9, 'right'); text(c, '时间 →', X(0), GY1 + 11, dim, 9, 'center');
        var cxp = X(s), cyp = Y(R.pts[fi][1]);
        c.save(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(cxp, GY1); c.lineTo(cxp, cyp); c.stroke(); c.restore();
        glow(c, cxp, cyp, 12, 'rgba(255,230,170,.8)'); disc(c, cxp, cyp, 3.8, '#fff2c0');
        text(c, '地火距离 ' + (dl / RE).toFixed(2) + ' AU', GX1, 16, white, 11.5, 'right', '700');
        text(c, '火星视位置（相对冲日）', GX0 - 20, 16, txtc, 9.5, 'left');
        text(c, '行星逆行', 14, 16, gold, 13, 'left', '700');
        text(c, '第 ' + Math.round(s + SYN / 2) + ' 天 · 距冲日 ' + (s >= 0 ? '+' : '−') + Math.abs(Math.round(s)) + ' 天', 14, 33, white, 11, 'left');
        text(c, still ? '留' : (retro ? '逆行' : '顺行'), 14, 49, retro ? red : (still ? white : '#9fe3a0'), 13, 'left', '700');
        text(c, '地球在内圈“超车”火星 → 冲日前后火星视位置倒退（逆行）约 72 天', W / 2, H - 10, dim, 10.5, 'center');
      };
    })() }
];
    for (var ci = 0; ci < UC.length; ci++) { var co = UC[ci]; for (var cj = 0; cj < LIST.length; cj++) { if (LIST[cj].id === co.id) { LIST[cj] = co; break; } } }
  })();

  /* ===== M4 新增：系外行星凌星 / 磁星 / 超新星 / 新星（phen-m4-f） ===== */
  LIST.push.apply(LIST, [
  /* ===== 1. 系外行星凌星 ===== */
  { id: 'exoplanet_transit', t: '系外行星凌星', tag: '系外行星',
    desc: '如果行星的轨道面恰好侧对地球，它每隔一个公转周期就会从恒星圆面前经过一次，挡住一小部分星光，恒星亮度随之轻微下降——这就是凌星法。凌星深度约等于行星与恒星半径比的平方 (Rp/Rs)²：木星大小的行星约 1%，地球只有约 0.008%。光变曲线上相邻两次变暗的间隔就是行星的公转周期；行星转到恒星背后（掩星）时，在红外波段还能看到一次更浅的下降。',
    pts: ['凌星深度 = (Rp/Rs)²：木星对太阳约 1%，海王星约 0.13%，地球仅约 0.0084%', '1995 年 Mayor 和 Queloz 用视向速度法发现飞马座 51 b（周期 4.23 天），2019 年获诺贝尔物理学奖；1999 年 HD 209458 b 成为第一颗被观测到凌星的系外行星', 'Kepler（2009–2013）用凌星法确认了 2700 多颗行星；TESS（2018 年起）巡天全天；JWST 用透射光谱在 WASP-39 b 的大气中检出了 CO₂（2022）'],
    fact: '凌星深度 = (Rp/Rs)²：木星 1.0%，地球 0.0084%；HD 209458 b 凌星深度约 1.7%、周期 3.52 天；已确认的系外行星超过 5000 颗',
    wiki: 'Methods_of_detecting_exoplanets',
    draw: (function () {
      var P = 10, CX = 112, CY = 114, R = 60, RP = 6, A = 96, B = 15.5, U = 0.6, S2 = 0.001, LC = null;
      var X0 = 252, X1 = 462, YB = 60, SC = 4800;
      function PX(p) { return X0 + (p + 0.25) / 2 * (X1 - X0); }                 // 横轴：轨道相位 −0.25 → 1.75
      function PY(v) { return YB + (1 - v) * SC; }                              // 纵轴：相对亮度
      function blocked(d) {                                                     // 行星遮住的恒星光（按恒星总光通量归一化，含临边昏暗）
        if (d >= R + RP) return 0;
        var r0 = Math.max(0, d - RP), r1 = Math.min(R, d + RP), n = 40, dr = (r1 - r0) / n, s = 0;
        for (var i = 0; i < n; i++) {
          var r = r0 + (i + 0.5) * dr, x = r / R, I = 1 - U * (1 - Math.sqrt(Math.max(0, 1 - x * x)));
          var k = d > 1e-6 ? (d * d + r * r - RP * RP) / (2 * d * r) : (r < RP ? -2 : 2);
          s += I * 2 * (k >= 1 ? 0 : (k <= -1 ? Math.PI : Math.acos(k))) * r * dr;
        }
        return s / (Math.PI * R * R * (1 - U / 3));
      }
      function ovl(d) {                                                         // 行星圆面被恒星遮住的比例（掩星 / 次食）
        if (d >= R + RP) return 0;
        if (d <= R - RP) return 1;
        var a1 = R * R * Math.acos((d * d + R * R - RP * RP) / (2 * d * R)), a2 = RP * RP * Math.acos((d * d + RP * RP - R * R) / (2 * d * RP));
        return (a1 + a2 - 0.5 * Math.sqrt((-d + R + RP) * (d + R - RP) * (d - R + RP) * (d + R + RP))) / (Math.PI * RP * RP);
      }
      function flux(th) {                                                       // θ = 0：行星在恒星正前方（凌星）；θ = π：在恒星背后（掩星）
        var s = Math.sin(th), co = Math.cos(th), d = Math.sqrt(A * A * s * s + B * B * co * co);
        return co > 0 ? 1 - blocked(d) : 1 - S2 * ovl(d);
      }
      function build() { var a = [], n = 420; for (var i = 0; i <= n; i++) a.push(flux(TAU * (-0.25 + 2 * i / n))); return a; }
      return function (c, t) {
        if (!LC) LC = build();
        var ph = (t % P) / P, th = TAU * ph, s = Math.sin(th), co = Math.cos(th), front = co > 0, i, x;
        var px = CX + A * s, py = CY + B * co, d = Math.sqrt(A * A * s * s + B * B * co * co), f = flux(th), on = d < R + RP;
        bg(c); starfield(c, 43, 26);
        // 轨道远侧（虚线，画在恒星后面）
        c.save(); c.strokeStyle = 'rgba(150,185,235,.42)'; c.lineWidth = 1; c.setLineDash([3, 4]); c.beginPath(); c.ellipse(CX, CY, A, B, 0, 0, Math.PI, true); c.stroke(); c.restore();
        function planet() {
          if (on) disc(c, px, py, RP, '#090b13');
          else { disc(c, px, py, RP, front ? '#171d2e' : '#111622'); ring(c, px, py, RP, front ? 'rgba(205,222,255,.75)' : 'rgba(150,170,210,.4)', 1); }
        }
        if (!front) planet();
        // 恒星（带临边昏暗）
        glow(c, CX, CY, R * 2.1, 'rgba(255,200,110,.3)');
        var g = c.createRadialGradient(CX, CY, 0, CX, CY, R);
        g.addColorStop(0, '#fff9e2'); g.addColorStop(0.5, '#ffeaa8'); g.addColorStop(0.82, '#f8c565'); g.addColorStop(0.95, '#eb9f45'); g.addColorStop(1, '#d6802f');
        disc(c, CX, CY, R, g);
        // 轨道近侧（实线，画在恒星前面）
        c.save(); c.strokeStyle = 'rgba(175,208,255,.3)'; c.lineWidth = 1; c.beginPath(); c.ellipse(CX, CY, A, B, 0, 0, Math.PI, false); c.stroke(); c.restore();
        if (front) planet();
        text(c, '恒星', CX, CY - R - 13, gold, 12, 'center', '700');
        if (front && !on) text(c, '行星', Math.max(18, Math.min(212, px)), py - RP - 9, white, 10, 'center');
        text(c, '轨道面几乎侧对视线（倾角 ≈ 81°）', 14, 197, dim, 10);
        text(c, '实线：行星在恒星前方　虚线：在恒星后方', 14, 212, dim, 10);
        /* ---- 右：光变曲线 ---- */
        text(c, '光变曲线 · 相位', X0, 32, gold, 11, 'left', '700');
        text(c, '亮度 ' + (f * 100).toFixed(2) + '%', X1, 32, white, 12, 'right', '700');
        c.strokeStyle = 'rgba(120,160,220,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(X0, 50); c.lineTo(X0, 132); c.lineTo(X1, 132); c.stroke();
        c.save(); c.strokeStyle = 'rgba(120,160,220,.16)'; c.setLineDash([2, 4]); c.beginPath(); c.moveTo(X0, PY(0.99)); c.lineTo(X1, PY(0.99)); c.stroke(); c.restore();
        text(c, '1.00', X0 - 4, PY(1), dim, 9.5, 'right'); text(c, '0.99', X0 - 4, PY(0.99), dim, 9.5, 'right');
        for (i = 0; i < 4; i++) {
          x = PX(i * 0.5);
          c.strokeStyle = 'rgba(120,160,220,.5)'; c.beginPath(); c.moveTo(x, 132); c.lineTo(x, 135); c.stroke();
          text(c, i ? (i * 0.5).toFixed(1) : '0', x, 143, dim, 9.5, 'center');
        }
        c.beginPath();
        for (i = 0; i < LC.length; i++) { x = X0 + (X1 - X0) * i / (LC.length - 1); if (i) c.lineTo(x, PY(LC[i])); else c.moveTo(x, PY(LC[i])); }
        c.strokeStyle = gold; c.lineWidth = 1.8; c.stroke();
        c.strokeStyle = 'rgba(255,210,122,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(PX(0), 54); c.lineTo(PX(0), 49); c.lineTo(PX(1), 49); c.lineTo(PX(1), 54); c.stroke();
        text(c, '周期 P', PX(1) - 4, 42, gold, 10, 'right', '700');
        text(c, '凌星', PX(0) - 17, 92, txtc, 10, 'right'); text(c, '凌星', PX(1) - 17, 92, txtc, 10, 'right');
        text(c, '次食', PX(0.5), 73, dim, 10, 'center'); text(c, '次食', PX(1.5), 73, dim, 10, 'center');
        text(c, '−1%', PX(0) + 17, 112, white, 9.5); text(c, '−1%', PX(1) + 17, 112, white, 9.5);
        x = PX(ph);
        c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, 50); c.lineTo(x, 132); c.stroke();
        glow(c, x, PY(f), 11, 'rgba(255,230,170,.8)'); disc(c, x, PY(f), 3.4, '#fff2c0');
        /* ---- 右下：凌星深度对比（对数刻度） ---- */
        var bx = 300, bw = 126, by = 178, items = [['地球', 8.38e-5, '0.0084%', sky], ['海王星', 1.25e-3, '0.13%', blue], ['木星', 1.01e-2, '1.0%', gold]];
        text(c, '凌星深度 = (Rp/Rs)² · 对数刻度', X0, 161, txtc, 10);
        for (i = 0; i < 3; i++) {
          var it = items[i], w = Math.max(2, (Math.log(it[1]) / Math.LN10 + 4.5) / 3 * bw);
          text(c, it[0], bx - 6, by + i * 14, it[3], 10, 'right');
          c.globalAlpha = 0.8; c.fillStyle = it[3]; c.fillRect(bx, by + i * 14 - 3, w, 6); c.globalAlpha = 1;
          text(c, it[2], bx + w + 5, by + i * 14, white, 10);
        }
        text(c, '系外行星凌星 · 光变曲线法', 14, 18, gold, 13, 'left', '700');
        var st = '未凌星：亮度不变', sc = txtc;
        if (front && f < 0.9995) { st = '凌星中：亮度 −' + ((1 - f) * 100).toFixed(2) + '%'; sc = gold; }
        else if (!front && f < 0.99995) { st = '掩星（次食）：行星转到恒星背后'; sc = gold; }
        text(c, st, W - 14, 18, sc, 12, 'right', '700');
        text(c, '行星从恒星圆面前经过 → 恒星亮度轻微下降；凌星深度 = (Rp/Rs)²', W / 2, H - 12, dim, 11, 'center');
      };
    })() },

  /* ===== 2. 磁星 ===== */
  { id: 'magnetar', t: '磁星', tag: '中子星 · 强磁场',
    desc: '磁星是一类磁场极强的中子星，磁场强度约 10¹⁴–10¹⁵ 高斯，是地球磁场的约百万亿到千万亿倍。这么强的磁场会扭动并撕裂中子星的固体外壳，引发「星震」：磁力线突然重联，在不到一秒内释放出巨量能量，形成软伽马射线尖峰，随后是持续数分钟、随自转脉动的余辉。',
    pts: ['软伽马射线重复暴（SGR）和反常 X 射线脉冲星（AXP）后来被证实是同一类天体：磁星', '2004 年 12 月 27 日 SGR 1806-20 的巨耀发在约 0.2 秒内释放了约 10⁴⁶ 尔格的能量，相当于太阳 10 万年的辐射总量；此前的巨耀发出现在 1979 年（SGR 0526-66）和 1998 年（SGR 1900+14）', '磁星自转较慢（周期约 2–12 秒），磁场在约 1 万～10 万年内衰减；银河系中已确认约 30 颗'],
    fact: '磁场 10¹⁴–10¹⁵ 高斯（地球约 0.5 高斯）；SGR 1806-20 自转周期 7.56 秒，2004 年耀发的峰值光度约 10⁴⁷ 尔格/秒',
    wiki: 'Magnetar',
    draw: (function () {
      var T = 12, TQ = 2.4, PR = 1.2, FL = 6.3, SPAN = 45, SX = 120, SY = 122, AL = 1.05, ZE = 0.785, SWEEP = SPAN / FL;
      var ca = Math.cos(AL), sa = Math.sin(AL), cz = Math.cos(ZE), sz = Math.sin(ZE);
      var NL = 8, SH = [34, 58, 84], BUF = new Float32Array(NL * SH.length * 51);
      var X0 = 262, X1 = 458, Y0 = 130, HH = 78;
      function PX(tau) { return X0 + tau / SPAN * (X1 - X0); }
      function PY(l) { return Y0 - HH * l; }
      function pulse(tau) { var k = 0.5 + 0.5 * Math.cos(TAU * tau / 7.56); return k * k * k; }   // 热斑正对地球的程度
      function rate(tau) {                                  // 计数率的对数：0 = 宁静，1 = 尖峰
        if (tau < 0) return 0;
        if (tau < 0.3) return 1;
        var tail = 0.62 - 0.005 * tau + 0.2 * pulse(tau);
        return tail + (1 - tail) * Math.exp(-(tau - 0.3) / 0.18);
      }
      function compute(tw, wob, m, n1, n2) {                // 偶极磁力线 r = L·sin²θ，叠加扭转 tw 与晃动 wob
        var k = 0, s, j, i;
        for (s = 0; s < SH.length; s++) for (j = 0; j < NL; j++) for (i = 0; i <= 16; i++) {
          var th = 0.17 + (Math.PI - 0.34) * i / 16, st = Math.sin(th), ct = Math.cos(th);
          var r = SH[s] * st * st * (1 + wob * Math.sin(j * 1.9 + s * 2.3 + 0.7));
          var ps = j * TAU / NL + s * 0.39 + tw * st * st, cps = Math.cos(ps), sps = Math.sin(ps);
          BUF[k++] = r * (ct * m[0] + st * (cps * n1[0] + sps * n2[0]));
          BUF[k++] = r * (ct * m[1] + st * (cps * n1[1] + sps * n2[1]));
          BUF[k++] = r * (ct * m[2] + st * (cps * n1[2] + sps * n2[2]));
        }
      }
      function strokeLines(c, near, col, lw) {
        c.strokeStyle = col; c.lineWidth = lw; c.beginPath();
        for (var s = 0; s < SH.length; s++) for (var j = 0; j < NL; j++) {
          var o = (s * NL + j) * 51;
          for (var i = 0; i < 16; i++) {
            if (near && BUF[o + i * 3 + 2] + BUF[o + i * 3 + 5] <= 0) continue;
            c.moveTo(SX + BUF[o + i * 3], SY - BUF[o + i * 3 + 1]); c.lineTo(SX + BUF[o + i * 3 + 3], SY - BUF[o + i * 3 + 4]);
          }
        }
        c.stroke();
      }
      return function (c, t) {
        var tt = t % T, u = tt - TQ, tau = u * FL, i, q, x, y;
        var ph = TAU * (t - TQ) / PR - Math.PI / 2, cp = Math.cos(ph), sp = Math.sin(ph);       // 星震瞬间磁极正对地球
        var m = [sa * cp, ca * cz + sa * sp * sz, ca * sz - sa * sp * cz];                        // 磁轴（屏幕 x、向上的 y、朝向观察者的 z）
        var n1 = [ca * cp, -sa * cz + ca * sp * sz, -sa * sz - ca * sp * cz], n2 = [-sp, cp * sz, -cp * cz];
        var fl = u < 0 ? 0 : Math.exp(-u / 0.5);                                                  // 尖峰闪光
        var tail = u < 0 ? 0 : (u < SWEEP ? 1 : Math.max(0, 1 - (u - SWEEP) / (T - TQ - SWEEP)));  // 余辉
        var tw = u < 0 ? Math.pow(tt / TQ, 2) : Math.exp(-2.2 * u) * Math.cos(9 * u);             // 磁场扭转：积累 → 重联 → 阻尼振荡
        var wob = u < 0 ? 0 : 0.07 * Math.exp(-1.4 * u) * Math.sin(13 * u);
        var pu = u < 0 ? 0 : pulse(tau);
        bg(c); starfield(c, 53, 30);
        // 自转轴
        c.save(); c.strokeStyle = 'rgba(255,210,122,.5)'; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(SX, SY - 86); c.lineTo(SX, SY + 86); c.stroke(); c.restore();
        text(c, '自转轴', SX + 6, SY - 82, gold, 10);
        // 磁力线（远侧暗、近侧亮）
        compute(tw, wob, m, n1, n2);
        var fa = 0.3 + 0.5 * fl + 0.2 * tail;
        c.save(); c.lineCap = 'round';
        strokeLines(c, false, 'rgba(120,170,255,' + (fa * 0.5).toFixed(3) + ')', 1);
        strokeLines(c, true, 'rgba(145,195,255,' + fa.toFixed(3) + ')', 1.15);
        c.restore();
        // 星震闪光：光球、冲击环、射线
        if (fl > 0.02) {
          var k = 1 - fl;
          glow(c, SX, SY, 40 + 150 * k, 'rgba(215,232,255,' + (0.9 * fl).toFixed(3) + ')');
          ring(c, SX, SY, 12 + 118 * k, 'rgba(200,225,255,' + (0.85 * fl).toFixed(3) + ')', 2);
          c.save(); c.strokeStyle = 'rgba(238,246,255,' + (0.9 * fl).toFixed(3) + ')'; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath();
          for (i = 0; i < 12; i++) { var an = i * TAU / 12 + 0.3, r1 = 16 + 40 * k, r2 = r1 + 46 * fl; c.moveTo(SX + Math.cos(an) * r1, SY + Math.sin(an) * r1); c.lineTo(SX + Math.cos(an) * r2, SY + Math.sin(an) * r2); }
          c.stroke(); c.restore();
        }
        // 正负电子火球（余辉，随自转脉动）
        if (tail > 0.01) glow(c, SX, SY, 20 + 30 * (1 - Math.exp(-u * 2)), 'rgba(255,246,228,' + (0.85 * tail * (0.35 + 0.65 * pu) * (0.35 + 0.65 * Math.exp(-u / 3.5))).toFixed(3) + ')');
        // 磁轴与中子星
        c.strokeStyle = 'rgba(190,228,255,.8)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(SX - m[0] * 24, SY + m[1] * 24); c.lineTo(SX + m[0] * 24, SY - m[1] * 24); c.stroke();
        glow(c, SX, SY, 26, 'rgba(150,205,255,.6)'); disc(c, SX, SY, 8.5, '#e6f3ff'); disc(c, SX - 2.5, SY - 2.5, 3.2, '#ffffff');
        if (tail > 0.01 && m[2] > 0.05) disc(c, SX + m[0] * 7, SY - m[1] * 7, 2 + 4.5 * m[2] * tail, 'rgba(255,255,255,' + (0.95 * m[2] * tail * (0.5 + 0.5 * pu)).toFixed(3) + ')');
        if (m[2] > 0.25) { c.globalAlpha = Math.min(1, (m[2] - 0.25) / 0.4); text(c, '磁极', SX + m[0] * 35, SY - m[1] * 35, sky, 10, 'center'); c.globalAlpha = 1; }
        if (u >= 0 && u < 1.8) { c.globalAlpha = Math.min(1, (1.8 - u) / 0.6); text(c, '星震！', SX + 16, SY - 18, white, 13, 'left', '700'); c.globalAlpha = 1; }
        c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(SX - 8, SY + 8); c.lineTo(SX - 46, SY + 40); c.stroke();
        text(c, '中子星', SX - 48, SY + 44, white, 10, 'right', '700'); text(c, '半径约 12 km', SX - 48, SY + 57, dim, 9.5, 'right');
        c.strokeStyle = 'rgba(145,195,255,.95)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(14, 222); c.lineTo(28, 222); c.stroke();
        text(c, '磁力线（偶极场）', 33, 222, txtc, 10);
        /* ---- 右：SGR 1806-20 巨耀发的光变曲线（对数刻度） ---- */
        text(c, '2004 年 SGR 1806-20 巨耀发', X0, 32, gold, 11, 'left', '700');
        text(c, '软伽马射线计数率（对数刻度）', X0, 45, dim, 9.5);
        c.strokeStyle = 'rgba(120,160,220,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(X0, 50); c.lineTo(X0, Y0); c.lineTo(X1 + 4, Y0); c.stroke();
        c.beginPath(); c.moveTo(X0 - 4, Y0);
        for (q = 0; q <= SPAN + 0.001; q += 0.04) c.lineTo(PX(q), PY(rate(q)));
        c.strokeStyle = '#9fe3ff'; c.lineWidth = 1.7; c.stroke();
        text(c, '尖峰 ≈ 0.2 秒', X0 + 6, 60, white, 10); text(c, '尾巴 ≈ 380 秒', X1, 60, blue, 10, 'right');
        c.strokeStyle = 'rgba(255,210,122,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(PX(7.56), 104); c.lineTo(PX(7.56), 109); c.lineTo(PX(15.12), 109); c.lineTo(PX(15.12), 104); c.stroke();
        text(c, '7.56 秒脉动 = 自转周期', X0 + 6, 119, gold, 10, 'left', '700');
        for (i = 0; i <= 3; i++) {
          x = PX(i * 15);
          c.strokeStyle = 'rgba(120,160,220,.5)'; c.beginPath(); c.moveTo(x, Y0); c.lineTo(x, Y0 + 3); c.stroke();
          text(c, i === 3 ? '45 秒' : '' + i * 15, x, Y0 + 12, dim, 9.5, 'center');
        }
        var ca2 = u < 0 ? 1 : tail, ctau = u < 0 ? 0 : Math.min(SPAN, tau);
        if (ca2 > 0.02) {
          c.globalAlpha = ca2;
          c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(PX(ctau), 50); c.lineTo(PX(ctau), Y0); c.stroke();
          glow(c, PX(ctau), PY(rate(ctau)), 10, 'rgba(200,235,255,.8)'); disc(c, PX(ctau), PY(rate(ctau)), 3.2, '#ffffff');
          c.globalAlpha = 1;
        }
        /* ---- 右下：磁场强度对比（对数刻度） ---- */
        var gx0 = 262, gx1 = 458, gy = 187, mk = [['地球', 0.5, '0.5 G', sky, 0], ['太阳黑子', 3000, '3000 G', orange, 0], ['脉冲星', 1e12, '10¹² G', blue, -4], ['磁星', 1e15, '10¹⁵ G', white, 2]];
        text(c, '磁场强度（高斯，对数刻度）', gx0, 162, txtc, 10);
        c.strokeStyle = 'rgba(120,160,220,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(gx0, gy); c.lineTo(gx1, gy); c.stroke();
        for (i = 0; i < 4; i++) {
          x = gx0 + (Math.log(mk[i][1]) / Math.LN10 + 1) / 17 * (gx1 - gx0);
          text(c, mk[i][0], x, gy - 11, mk[i][3], 10, 'center', i === 3 ? '700' : '500');
          disc(c, x, gy, i === 3 ? 3.4 : 2.6, mk[i][3]);
          text(c, mk[i][2], x + mk[i][4], gy + 12, mk[i][3], 9.5, 'center');
        }
        text(c, '磁星 · 星震与软伽马射线耀发', 14, 18, gold, 13, 'left', '700');
        var st = u < 0 ? '磁场扭曲积累 → 星壳应力增大' : (u < 0.7 ? '星震！磁力线重联 → 耀发' : (u < SWEEP ? '余辉随自转脉动：热斑每 7.56 秒扫过地球' : '恢复平静，等待下一次星震'));
        text(c, st, W - 14, 18, u < 0 ? txtc : gold, 12, 'right', '700');
        text(c, '磁星：磁场强到能撕裂星壳，星震时释放出软伽马射线耀发', W / 2, H - 12, dim, 11, 'center');
      };
    })() },

  /* ===== 3. 超新星 ===== */
  { id: 'supernova', t: '超新星', tag: '恒星演化',
    desc: '超新星是恒星临终的大爆炸，亮度可与整个星系相当。主要分为两类：核心坍缩型（II、Ib、Ic 型）——大质量恒星核聚变到铁后，核心失去支撑而坍缩，冲击波炸开外层，中心留下中子星或黑洞；热核型（Ia 型）——白矮星质量接近钱德拉塞卡极限时碳聚变失控，整颗星被炸毁。',
    pts: ['光变曲线：几天到几周内快速增亮到峰值，随后缓慢衰减；II-P 型有持续约 100 天的平台，Ia 型峰值约 −19.3 等且非常一致', '1054 年超新星被北宋史官记为「客星」，最亮时白天可见，留下了蟹状星云和每秒自转约 30 圈的中子星', 'SN 1987A（大麦哲伦云，1987 年 2 月 23 日）：人类首次探测到超新星中微子；Ia 型作为「标准蜡烛」揭示了宇宙加速膨胀（1998 年，2011 年诺贝尔物理学奖）'],
    fact: '核心坍缩释放的引力能约 3×10⁵³ 尔格，约 99% 由中微子带走，抛射物动能约 10⁵¹ 尔格（10⁴⁴ 焦耳）；Ia 型峰值光度约为太阳的 50 亿倍；抛射物速度约 5000–20000 km/s',
    wiki: 'Supernova',
    draw: (function () {
      var T = 13, TB = 3.0, TX = 4.2, TE = 11.0, CX = 118, CY = 116, D = null;
      var X0 = 266, X1 = 458, Y0 = 58, Y1 = 152;
      function MX(d) { return X0 + d / 200 * (X1 - X0); }                            // 横轴：爆发后 0–200 天
      function MY(m) { return Y0 + (m + 20) / 7 * (Y1 - Y0); }                      // 纵轴：绝对星等 −20 → −13（越亮越靠上）
      function mII(d) {                                                             // II-P 型：增亮 → 约 100 天的平台 → 骤降 → 放射性衰变尾
        if (d <= 0) return -13;
        if (d < 6) return -17.6 + 4.6 * Math.pow(1 - d / 6, 2);
        if (d < 12) return -17.6 + 0.9 * (d - 6) / 6;
        if (d < 100) return -16.7 + 0.5 * (d - 12) / 88;
        if (d < 116) { var k = (d - 100) / 16; return -16.2 + 1.9 * k * k * (3 - 2 * k); }
        return -14.3 + 0.0098 * (d - 116);
      }
      function mIa(d) {                                                             // Ia 型：约 18 天增亮到 −19.3 等，15 天内下降约 1.1 等
        if (d <= 0) return -13;
        if (d < 18) return -19.3 + 6.3 * Math.pow(1 - d / 18, 2);
        var tau = d - 18;
        return tau < 15 ? -19.3 + 1.1 * tau / 15 : -18.2 + 0.022 * (tau - 15) + 0.45 * (1 - Math.exp(-(tau - 15) / 10));
      }
      function grow(u) { return (1 - Math.exp(-3.2 * u)) / (1 - Math.exp(-3.2)); }   // 壳层扩张：先快后慢
      function build() {
        var s = 2021054, i, fil = [], kn = [];
        function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
        for (i = 0; i < 80; i++) fil.push({ a: (i + rnd() * 0.8) / 80 * TAU, l: 0.1 + 0.3 * rnd(), w: 0.7 + 1.1 * rnd(), b: 0.35 + 0.65 * rnd(), q: rnd() * 2 - 1, o: rnd() * TAU });
        for (i = 0; i < 30; i++) kn.push({ a: rnd() * TAU, r: 0.7 + 0.28 * rnd(), s: 1.1 + 1.7 * rnd(), b: 0.4 + 0.6 * rnd() });
        return { fil: fil, kn: kn };
      }
      function ejecta(c, R, ue, kind, al, t) {                                      // 抛射物壳层：空心壳 + 纤维状抛射物 + 团块
        var i, f, x, y, hot = Math.max(0, 1 - ue / 0.14), edge = kind ? 0.58 : 0.44, col = kind ? '255,200,130' : '255,140,90';
        var gr = c.createRadialGradient(CX, CY, 0, CX, CY, R);
        gr.addColorStop(0, 'rgba(' + col + ',0)'); gr.addColorStop(edge, 'rgba(' + col + ',0)');
        gr.addColorStop(0.84, 'rgba(' + col + ',' + (al * (0.36 - 0.14 * ue)).toFixed(3) + ')');
        gr.addColorStop(0.95, 'rgba(255,238,205,' + (al * (0.5 - 0.24 * ue)).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(' + col + ',0)');
        disc(c, CX, CY, R, gr);
        if (hot > 0) glow(c, CX, CY, R * 1.35, 'rgba(255,250,235,' + (al * 0.85 * hot).toFixed(3) + ')');
        c.save(); c.lineCap = 'round';
        for (i = 0; i < D.fil.length; i++) {
          f = D.fil[i];
          var ro = R * (0.9 + 0.1 * f.b), ri = ro - R * f.l * (0.3 + 0.7 * ue), a = f.a + 0.04 * Math.sin(t * 1.2 + f.o), rm = (ri + ro) / 2, tw = f.q * R * 0.05;
          x = Math.cos(a); y = Math.sin(a);
          c.strokeStyle = 'rgba(' + (kind ? '255,220,160' : '255,150,100') + ',' + (al * f.b * (0.9 - 0.45 * ue)).toFixed(3) + ')';
          c.lineWidth = f.w;
          c.beginPath(); c.moveTo(CX + x * ri, CY + y * ri); c.quadraticCurveTo(CX + x * rm - y * tw, CY + y * rm + x * tw, CX + x * ro, CY + y * ro); c.stroke();
        }
        c.restore();
        for (i = 0; i < D.kn.length; i++) {
          f = D.kn[i];
          disc(c, CX + Math.cos(f.a) * R * f.r, CY + Math.sin(f.a) * R * f.r, f.s * (0.6 + 0.5 * ue), 'rgba(255,238,208,' + (al * f.b * (0.9 - 0.5 * ue)).toFixed(3) + ')');
        }
        ring(c, CX, CY, R * 1.035, 'rgba(190,215,255,' + (al * 0.4 * (1 - ue)).toFixed(3) + ')', 1.2);
      }
      return function (c, t) {
        if (!D) D = build();
        var kind = (t % (2 * T)) < T ? 0 : 1, tt = t % T, i;                       // 两轮：先核心坍缩型（II），后热核型（Ia）
        var uc = tt < TB ? 0 : Math.min(1, (tt - TB) / (TX - TB)), ex = tt >= TX, ue = ex ? Math.min(1, (tt - TX) / (TE - TX)) : 0;
        var fade = tt > TE + 0.6 ? Math.max(0, 1 - (tt - TE - 0.6) / 1.3) : 1, pa = Math.min(1, tt / 0.7), day = ue * 200;
        bg(c); starfield(c, 59, 30);
        if (!ex) {
          if (kind === 0) {
            // 红超巨星的洋葱状壳层；铁核失去支撑后坍缩，激波向外传
            var e = uc * uc * (3 - 2 * uc), rs = [46, 36, 27, 19, 12, 6.5], kk = [0.1, 0.16, 0.24, 0.34, 0.46, 0.62], cols = ['#b9442b', '#d5652f', '#e58f42', '#f0bd5e', '#f6e2a2', '#a9b8d6'];
            c.globalAlpha = pa;
            glow(c, CX, CY, 112, 'rgba(255,120,70,.22)');
            for (i = 0; i < 6; i++) disc(c, CX, CY, rs[i] * (1 - kk[i] * e), cols[i]);
            if (uc > 0.5) {
              var sk = (uc - 0.5) / 0.5;
              glow(c, CX, CY, 14 + 20 * sk, 'rgba(255,255,255,' + (0.8 * sk).toFixed(3) + ')'); ring(c, CX, CY, 3 + 38 * sk, 'rgba(255,255,255,' + (0.9 * sk).toFixed(3) + ')', 2);
            }
            c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(CX + 4, CY - 3); c.lineTo(CX + 58, CY - 36); c.stroke();
            text(c, '铁核', CX + 61, CY - 38, white, 10);
            text(c, uc > 0 ? '铁核坍缩' : '红超巨星', CX, CY - 56, orange, 12, 'center', '700');
            text(c, '洋葱状壳层：H · He · C/O · Ne/Mg · Si · Fe（铁核）', 14, 222, dim, 10);
            c.globalAlpha = 1;
          } else {
            // 碳氧白矮星：核心碳聚变失控，火焰从中心向外蔓延
            var rw = 12 + 5 * uc, rf = rw * Math.pow(uc, 1.5);
            c.globalAlpha = pa;
            glow(c, CX, CY, 40 + 70 * uc, 'rgba(200,225,255,' + (0.35 + 0.55 * uc).toFixed(3) + ')');
            disc(c, CX, CY, rw, '#dfeaff'); disc(c, CX - rw * 0.3, CY - rw * 0.3, rw * 0.4, 'rgba(255,255,255,.8)');
            if (uc > 0) {
              c.fillStyle = 'rgba(255,252,235,' + Math.min(1, 0.5 + uc).toFixed(3) + ')';
              for (i = 0; i < 9; i++) { var an = i * TAU / 9 + 0.4; disc(c, CX + Math.cos(an) * rf * 0.55, CY + Math.sin(an) * rf * 0.55, rf * 0.6 + 0.5, c.fillStyle); }
            }
            text(c, uc > 0 ? '碳聚变失控' : '白矮星', CX, CY - 36, sky, 12, 'center', '700');
            text(c, '质量接近钱德拉塞卡极限 ≈ 1.4 M☉', CX, CY + 36, txtc, 10, 'center');
            text(c, '碳氧白矮星：核心碳聚变失控，整颗星被炸毁', 14, 222, dim, 10);
            c.globalAlpha = 1;
          }
        } else {
          var R0 = kind === 0 ? 41.4 : 17, R = R0 + (92 - R0) * grow(ue);
          ejecta(c, R, ue, kind, fade, t);
          if (ue < 0.1) glow(c, CX, CY, 150, 'rgba(255,250,235,' + (0.95 * (1 - ue / 0.1) * fade).toFixed(3) + ')');
          if (kind === 0) {
            var na = Math.max(0, Math.min(1, (ue - 0.25) / 0.25)) * fade;
            if (na > 0) {
              glow(c, CX, CY, R * 0.55, 'rgba(110,160,255,' + (0.3 * na * Math.max(0, Math.min(1, (ue - 0.25) / 0.5))).toFixed(3) + ')');
              glow(c, CX, CY, 13, 'rgba(160,215,255,' + (0.8 * na).toFixed(3) + ')'); disc(c, CX, CY, 2.8, '#eaf4ff');
              c.globalAlpha = na; text(c, '中子星', CX, CY - 13, white, 10, 'center', '700'); c.globalAlpha = 1;
            }
          } else if (ue > 0.4) {
            c.globalAlpha = Math.min(1, (ue - 0.4) / 0.2) * fade; text(c, '没有残骸', CX, CY - 6, white, 10, 'center', '700'); c.globalAlpha = 1;
          }
          var la = Math.max(0, Math.min(1, (ue - 0.12) / 0.15)) * fade;
          if (la > 0) {
            c.globalAlpha = la;
            c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(CX + R * 0.72 * Math.cos(-0.82), CY + R * 0.72 * Math.sin(-0.82)); c.lineTo(CX + 66, CY - 80); c.stroke();
            text(c, kind === 0 ? '抛射物壳层' : '抛射物（富铁）', CX + 69, CY - 83, white, 10);
            c.globalAlpha = 1;
          }
        }
        /* ---- 右：光变曲线 ---- */
        var mm = kind ? mIa(day) : mII(day);
        text(c, '光变曲线 · 绝对星等', X0, 30, gold, 11, 'left', '700');
        text(c, ex && ue > 0.02 ? '第 ' + Math.round(day) + ' 天 · ' + mm.toFixed(1) + ' 等' : '爆发前', X1, 30, ex ? white : dim, 11, 'right', '700');
        c.strokeStyle = 'rgba(120,160,220,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(X0, Y0 - 4); c.lineTo(X0, Y1); c.lineTo(X1 + 4, Y1); c.stroke();
        c.save(); c.strokeStyle = 'rgba(120,160,220,.15)'; c.setLineDash([2, 4]); c.beginPath();
        for (i = 0; i < 4; i++) { c.moveTo(X0, MY(-14 - i * 2)); c.lineTo(X1, MY(-14 - i * 2)); }
        c.stroke(); c.restore();
        for (i = 0; i < 4; i++) text(c, '−' + (14 + i * 2), X0 - 5, MY(-14 - i * 2), dim, 9.5, 'right');
        for (i = 0; i <= 4; i++) {
          c.strokeStyle = 'rgba(120,160,220,.5)'; c.beginPath(); c.moveTo(MX(i * 50), Y1); c.lineTo(MX(i * 50), Y1 + 3); c.stroke();
          text(c, i === 4 ? '200 天' : '' + i * 50, MX(i * 50), Y1 + 12, dim, 9.5, 'center');
        }
        function curve(fn, col, lw, a) {
          c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = lw; c.beginPath();
          for (var q = 0; q <= 200; q++) { if (q) c.lineTo(MX(q), MY(fn(q))); else c.moveTo(MX(q), MY(fn(q))); }
          c.stroke(); c.globalAlpha = 1;
        }
        curve(mII, orange, kind === 0 ? 2.1 : 1.3, kind === 0 ? 1 : 0.55);
        curve(mIa, gold, kind === 1 ? 2.1 : 1.3, kind === 1 ? 1 : 0.55);
        text(c, '峰值 −19.3 等', MX(25), 64, gold, 10, 'left', '700');
        text(c, 'II-P 平台', MX(38), MY(-16.2) + 13, orange, 10, 'left', '700');
        if (ex) {
          c.globalAlpha = fade;
          c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(MX(day), Y0 - 4); c.lineTo(MX(day), Y1); c.stroke();
          glow(c, MX(day), MY(mm), 11, 'rgba(255,230,170,.8)'); disc(c, MX(day), MY(mm), 3.4, '#fff2c0');
          c.globalAlpha = 1;
        }
        c.strokeStyle = orange; c.lineWidth = 2; c.globalAlpha = kind === 0 ? 1 : 0.5; c.beginPath(); c.moveTo(250, 184); c.lineTo(264, 184); c.stroke();
        text(c, 'II 型：大质量恒星核心坍缩 → 中子星 / 黑洞', 268, 184, kind === 0 ? white : dim, 10, 'left', kind === 0 ? '700' : '500');
        c.strokeStyle = gold; c.globalAlpha = kind === 1 ? 1 : 0.5; c.beginPath(); c.moveTo(250, 202); c.lineTo(264, 202); c.stroke();
        text(c, 'Ia 型：白矮星热核失控 → 炸毁 · 标准蜡烛', 268, 202, kind === 1 ? white : dim, 10, 'left', kind === 1 ? '700' : '500');
        c.globalAlpha = 1;
        text(c, kind === 0 ? '超新星 · 核心坍缩型（II 型）' : '超新星 · 热核型（Ia 型）', 14, 18, gold, 13, 'left', '700');
        var st;
        if (!ex) st = kind === 0 ? (uc > 0 ? '铁核失去支撑 → 坍缩' : '大质量恒星（> 8 M☉）的晚年') : (uc > 0 ? '碳聚变失控' : '白矮星接近 1.4 M☉');
        else if (tt < TE) st = kind === 0 ? '爆发：抛射物壳层扩张，中心留下中子星' : '爆发：整颗星炸毁，没有残骸';
        else st = kind === 0 ? '遗迹：超新星遗迹 + 中子星（或黑洞）' : 'Ia 型亮度一致 → 宇宙的「标准蜡烛」';
        text(c, st, W - 14, 18, ex ? gold : txtc, 12, 'right', '700');
        text(c, '超新星：大质量恒星核心坍缩，或白矮星热核失控；光变曲线先骤亮、后缓慢衰减', W / 2, H - 12, dim, 11, 'center');
      };
    })() },

  /* ===== 4. 新星 ===== */
  { id: 'nova', t: '新星', tag: '双星 · 爆发',
    desc: '新星并不是新诞生的恒星，而是白矮星表面的爆发。白矮星从伴星吸积氢，氢在表面越积越厚，温度升到约 10⁷–10⁸ K 时发生热核失控，亮度骤增约 10 万倍，抛射出一层约 10⁻⁴ 太阳质量的气壳，随后在数周到数月内回落。白矮星本身完好无损，吸积可以重新开始，所以能反复爆发。',
    pts: ['与超新星不同：新星只炸掉表面一层，抛射物约 10⁻⁵–10⁻⁴ 太阳质量、速度约 1000 km/s；超新星抛射 1–10 个太阳质量，整颗星被炸毁或留下中子星', '再发新星：蛇夫座 RS（RS Oph）在 1898、1933、1958、1967、1985、2006、2021 年爆发；罗盘座 T（T Pyx）2011 年爆发，此前一次在 1966 年', '银河系每年约发生 20–50 次新星爆发（多数被尘埃遮住），每年实际发现约 10 颗；中国古称「客星」'],
    fact: '新星增亮约 10⁴–10⁶ 倍（典型约 10 万倍，即约 12.5 等）；抛射质量约 10⁻⁵–10⁻⁴ M☉，速度约 500–2000 km/s；白矮星不被炸毁',
    wiki: 'Nova',
    draw: (function () {
      var T = 14, TB = 4.6, TX = 5.2, TE = 11.2, A = 100, Q = 0.6, XW = 88, YW = 114, XS = XW + A, QD = 0.4, RD = 25, D = null;
      var X0 = 262, X1 = 458, Y0 = 52, Y1 = 128;
      function MX(d) { return X0 + d / 300 * (X1 - X0); }                            // 横轴：爆发后 0–300 天
      function MY(m) { return Y0 + (m + 10) / 15 * (Y1 - Y0); }                      // 纵轴：绝对星等 −10 → +5（越亮越靠上）
      function mN(d) {                                                               // 经典新星：约 1 天内增亮 12.5 等，随后数月回落
        if (d < 0.8) return 4 - 12.5 * d / 0.8;
        if (d < 60) return -8.5 + 3.5 * Math.pow((d - 0.8) / 59.2, 0.8);
        return -5 + 0.036 * (d - 60);
      }
      function sm(a, b, x) { var k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }
      function build() {
        var x1 = -Q / (1 + Q), x2 = 1 / (1 + Q), lo = x1 + 1e-4, hi = x2 - 1e-4, mid, i, k, s = 4242;
        for (i = 0; i < 60; i++) { mid = (lo + hi) / 2; if ((1 - Q) / ((mid - x1) * (mid - x1)) - Q / ((x2 - mid) * (x2 - mid)) - mid > 0) lo = mid; else hi = mid; }
        var xl = (lo + hi) / 2;                                                      // 内拉格朗日点 L1
        function phi(x, y) { var r1 = Math.sqrt((x - x1) * (x - x1) + y * y), r2 = Math.sqrt((x - x2) * (x - x2) + y * y); return -(1 - Q) / r1 - Q / r2 - 0.5 * (x * x + y * y); }
        var pl = phi(xl, 0);
        function lobe(xs, n, sc) {                                                   // 洛希瓣轮廓（无量纲坐标，绕恒星 xs）
          var pts = [];
          for (k = 0; k < n; k++) {
            var a = (k + 0.5) / n * TAU, ca = Math.cos(a), sa = Math.sin(a), r = 0.004;
            while (r < 1.6 && phi(xs + r * ca, r * sa) < pl) r += 0.004;
            var a0 = r - 0.004, a1 = r;
            for (i = 0; i < 30; i++) { mid = (a0 + a1) / 2; if (phi(xs + mid * ca, mid * sa) < pl) a0 = mid; else a1 = mid; }
            pts.push([xs + a1 * ca * sc, a1 * sa * sc]);
          }
          return pts;
        }
        function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
        var parts = [];
        for (i = 0; i < 34; i++) parts.push({ r: 9 + 15 * Math.sqrt(rnd()), th: rnd() * TAU, sz: 0.7 + rnd() * 0.8, a: 0.45 + 0.5 * rnd() });
        return { l1: xl, wd: lobe(x1, 72, 1), g: lobe(x2, 72, 0.985), parts: parts, cx: -x1 * A };
      }
      function path(c, pts, cx) { c.beginPath(); for (var i = 0; i < pts.length; i++) { if (i) c.lineTo(cx + A * pts[i][0], YW + A * pts[i][1]); else c.moveTo(cx + A * pts[i][0], YW + A * pts[i][1]); } c.closePath(); }
      return function (c, t) {
        if (!D) D = build();
        var tt = t % T, i, x, y, q, XC = D.cx;
        var ex = tt >= TX, ue = ex ? Math.min(1, (tt - TX) / (TE - TX)) : 0, day = ue * 300, uc = tt < TB ? 0 : Math.min(1, (tt - TB) / (TX - TB));
        var discA = ex ? sm(TE + 0.2, T - 0.6, tt) : 1;                               // 吸积盘：爆发时被吹散，之后重新形成
        var acc = tt < TB ? tt / TB : 0;                                             // 爆发前氢层堆积
        var br = ex ? Math.exp(-ue * 3.2) * (tt > TE ? Math.max(0, 1 - (tt - TE) / 1.5) : 1) : uc;   // 爆发亮度
        bg(c); starfield(c, 67, 28);
        // 白矮星的洛希瓣（虚线）
        c.save(); c.strokeStyle = 'rgba(150,185,235,.38)'; c.lineWidth = 1; c.setLineDash([3, 4]); path(c, D.wd, XC); c.stroke(); c.restore();
        // 伴星：红巨星，充满洛希瓣
        glow(c, XS, YW, 62, 'rgba(255,120,70,.18)');
        var gg = c.createRadialGradient(XS, YW, 2, XS, YW, 38);
        gg.addColorStop(0, '#ffc08a'); gg.addColorStop(0.55, '#ea7a45'); gg.addColorStop(1, '#a8351f');
        path(c, D.g, XC); c.fillStyle = gg; c.fill();
        // 吸积盘（远侧）→ 白矮星 → 吸积盘（近侧）
        function discHalf(near) {
          if (discA <= 0.01) return;
          c.save(); c.globalAlpha = discA; c.lineWidth = 2.5;
          for (var r = 9; r <= RD + 0.1; r += 2.3) {
            var k2 = (r - 9) / (RD - 9);
            c.strokeStyle = 'rgba(' + Math.round(255 - 40 * k2) + ',' + Math.round(240 - 120 * k2) + ',' + Math.round(210 - 140 * k2) + ',' + (0.85 - 0.4 * k2).toFixed(3) + ')';
            c.beginPath(); c.ellipse(XW, YW, r, r * QD, 0, near ? 0 : Math.PI, near ? Math.PI : TAU); c.stroke();
          }
          for (i = 0; i < D.parts.length; i++) {
            var p = D.parts[i], th = p.th + 2.4 * Math.pow(10 / p.r, 1.5) * t, sn = Math.sin(th);
            if ((sn >= 0) !== near) continue;
            disc(c, XW + p.r * Math.cos(th), YW + p.r * QD * sn, p.sz, 'rgba(255,248,228,' + p.a.toFixed(3) + ')');
          }
          c.restore();
        }
        discHalf(false);
        glow(c, XW, YW, 16 + 10 * acc + 70 * br, 'rgba(210,230,255,' + Math.min(1, 0.4 + 0.3 * acc + 0.5 * br).toFixed(3) + ')');
        disc(c, XW, YW, 5.5, '#e8f1ff'); disc(c, XW - 1.6, YW - 1.6, 2.2, '#ffffff');
        discHalf(true);
        // 吸积流：从 L1 流向吸积盘外缘的热点
        var P0x = XC + A * D.l1, P1x = P0x - 8, P1y = YW + 7, P2x = XW + RD * Math.cos(0.55), P2y = YW + RD * QD * Math.sin(0.55);
        if (discA > 0.01) {
          c.save(); c.globalAlpha = discA;
          c.strokeStyle = 'rgba(255,214,160,.55)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(P0x, YW); c.quadraticCurveTo(P1x, P1y, P2x, P2y); c.stroke();
          for (i = 0; i < 5; i++) {
            var s2 = (t * 0.8 + i / 5) % 1, q2 = 1 - s2;
            disc(c, q2 * q2 * P0x + 2 * q2 * s2 * P1x + s2 * s2 * P2x, q2 * q2 * YW + 2 * q2 * s2 * P1y + s2 * s2 * P2y, 1.2, 'rgba(255,244,214,.95)');
          }
          glow(c, P2x, P2y, 9, 'rgba(255,240,200,.75)'); disc(c, P2x, P2y, 1.8, '#fff6dc');
          c.restore();
        }
        // 爆发：热核失控 → 迅速膨胀的包层 → 抛射气壳
        if (ex) {
          var Re = 9 + 40 * (1 - Math.exp(-ue * 9)), env = Math.exp(-ue * 3.2), Rs = Re * 0.85 + 34 * (1 - Math.exp(-2.6 * ue)), sa = Math.pow(1 - ue, 0.8);
          if (ue < 0.06) glow(c, XW, YW, 150, 'rgba(255,252,240,' + (0.95 * (1 - ue / 0.06)).toFixed(3) + ')');
          if (env > 0.02) {
            glow(c, XW, YW, Re * 1.9, 'rgba(255,244,214,' + (0.8 * env).toFixed(3) + ')');
            disc(c, XW, YW, Re, 'rgba(255,251,238,' + (0.6 * env).toFixed(3) + ')');
          }
          if (sa > 0.02 && ue > 0.05) {
            var sg = c.createRadialGradient(XW, YW, 0, XW, YW, Rs);
            sg.addColorStop(0, 'rgba(255,190,130,0)'); sg.addColorStop(0.62, 'rgba(255,190,130,0)'); sg.addColorStop(0.88, 'rgba(255,196,140,' + (0.32 * sa).toFixed(3) + ')');
            sg.addColorStop(0.97, 'rgba(255,238,205,' + (0.6 * sa).toFixed(3) + ')'); sg.addColorStop(1, 'rgba(255,190,130,0)');
            disc(c, XW, YW, Rs, sg);
          }
        }
        // 标注
        text(c, '白矮星', XW, YW + 31, white, 10, 'center', '700');
        text(c, '红巨星伴星', XS + 2, YW, '#fff1e0', 10, 'center', '700');
        text(c, '洛希瓣', XW, 68, dim, 10, 'center');
        if (discA > 0.01) {
          c.save(); c.globalAlpha = discA;
          c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(46, 86); c.lineTo(70, 106); c.stroke();
          text(c, '吸积盘', 22, 79, txtc, 10);
          text(c, '吸积流', 128, 102, txtc, 10, 'right');
          c.restore();
        }
        if (ex && ue > 0.1 && ue < 0.75) {
          var la = Math.min(1, (ue - 0.1) / 0.1) * Math.min(1, (0.75 - ue) / 0.15);
          c.globalAlpha = la;
          c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(XW + Rs * 0.74 * Math.cos(-0.7), YW + Rs * 0.74 * Math.sin(-0.7)); c.lineTo(XW + 52, YW - 52); c.stroke();
          text(c, '抛射气壳', XW + 55, YW - 55, white, 10);
          c.globalAlpha = 1;
        }
        text(c, '（示意图，未按比例）', 14, 222, dim, 9.5);
        /* ---- 右：光变曲线 ---- */
        var mm = mN(day);
        text(c, '光变曲线 · 绝对星等', X0, 32, gold, 11, 'left', '700');
        text(c, ex ? '第 ' + Math.round(day) + ' 天 · ' + (mm > 0 ? '+' : '−') + Math.abs(mm).toFixed(1) + ' 等' : '爆发前：+4 等', X1, 32, ex ? white : dim, 11, 'right', '700');
        c.strokeStyle = 'rgba(120,160,220,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(X0, Y0 - 4); c.lineTo(X0, Y1); c.lineTo(X1 + 4, Y1); c.stroke();
        c.save(); c.strokeStyle = 'rgba(120,160,220,.15)'; c.setLineDash([2, 4]); c.beginPath();
        for (i = 0; i < 3; i++) { c.moveTo(X0, MY(-5 + i * 5)); c.lineTo(X1, MY(-5 + i * 5)); }
        c.moveTo(X0, MY(-8.5)); c.lineTo(MX(46), MY(-8.5)); c.moveTo(X0, MY(4)); c.lineTo(X1, MY(4));
        c.stroke(); c.restore();
        for (i = 0; i < 4; i++) text(c, (i ? '+' : '−') + Math.abs(-10 + i * 5), X0 - 5, MY(-10 + i * 5), dim, 9.5, 'right');
        for (i = 0; i <= 3; i++) {
          c.strokeStyle = 'rgba(120,160,220,.5)'; c.beginPath(); c.moveTo(MX(i * 100), Y1); c.lineTo(MX(i * 100), Y1 + 3); c.stroke();
          text(c, i === 3 ? '300 天' : '' + i * 100, MX(i * 100), Y1 + 12, dim, 9.5, 'center');
        }
        c.beginPath(); c.moveTo(X0 - 4, MY(4)); c.lineTo(X0, MY(4));
        for (q = 0; q <= 300; q++) c.lineTo(MX(q), MY(mN(q)));
        c.strokeStyle = gold; c.lineWidth = 1.8; c.stroke();
        text(c, '增亮约 10 万倍', X0 + 20, 100, gold, 10, 'left', '700'); text(c, '（≈ 12.5 等）', X0 + 16, 112, gold, 10);
        if (ex) {
          c.globalAlpha = 1 - sm(TE, T - 1, tt);
          x = MX(day);
          c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, Y0 - 4); c.lineTo(x, Y1); c.stroke();
          glow(c, x, MY(mm), 11, 'rgba(255,230,170,.8)'); disc(c, x, MY(mm), 3.4, '#fff2c0');
          c.globalAlpha = 1;
        }
        /* ---- 右下：再发新星蛇夫座 RS 的爆发记录 ---- */
        var rx0 = 262, rx1 = 458, ry = 194, yrs = [1898, 1933, 1958, 1967, 1985, 2006, 2021];
        text(c, '再发新星 · 蛇夫座 RS：约 20 年爆发一次', rx0, 163, txtc, 10);
        c.strokeStyle = 'rgba(120,160,220,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(rx0, ry); c.lineTo(rx1, ry); c.stroke();
        for (i = 0; i < 7; i++) {
          x = rx0 + (yrs[i] - 1890) / 140 * (rx1 - rx0);
          var hot = i === 6 ? 0.5 + 0.5 * Math.sin(t * 3) : 0, hy = ry - 16 - 6 * hot;
          c.strokeStyle = 'rgba(255,210,122,' + (0.55 + 0.45 * hot).toFixed(3) + ')'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, ry); c.lineTo(x, hy); c.stroke();
          glow(c, x, hy, 5 + 5 * hot, 'rgba(255,230,170,' + (0.5 + 0.4 * hot).toFixed(3) + ')'); disc(c, x, hy, 2, '#fff2c0');
          text(c, '’' + String(yrs[i]).slice(2), x, i % 2 ? ry + 19 : ry + 9, i === 6 ? gold : dim, 9.5, 'center');
        }
        text(c, '新星 · 白矮星表面爆发', 14, 18, gold, 13, 'left', '700');
        var st;
        if (tt < TB) st = '吸积：氢在白矮星表面越积越厚';
        else if (tt < TX) st = '热核失控！';
        else if (tt < TE) st = ue < 0.15 ? '爆发：亮度骤增约 10 万倍' : (ue < 0.6 ? '抛射气壳：约 10⁻⁴ M☉' : '亮度回落，白矮星完好');
        else st = '重新吸积，等待下一次爆发';
        text(c, st, W - 14, 18, tt < TB ? txtc : gold, 12, 'right', '700');
        text(c, '新星：白矮星表面热核失控，亮度骤增约 10 万倍；白矮星不被炸毁，可反复爆发', W / 2, H - 12, dim, 11, 'center');
      };
    })() }
]);

  /* ===== M4 新增：恒星演化（phen-m4-g） ===== */
  LIST.push.apply(LIST, [
  /* ===== 恒星演化 · 一颗恒星的一生（质量分岔） ===== */
  { id: 'stellar_evolution', t: '恒星演化', tag: '恒星',
    desc: '恒星的一生由它的初始质量决定。分子云在引力下坍缩成原恒星，核心点燃氢聚变后进入主序；质量不到约 0.08 M☉ 的永远点不着氢，成为褐矮星。类太阳恒星在主序上燃烧约 100 亿年，然后膨胀成红巨星，吹出行星状星云，留下白矮星；约 8 M☉ 以上的大质量恒星只活几百万到几千万年，依次变成红超巨星和超新星，留下中子星或黑洞。',
    pts: ['质量越大，核心越热、越亮，燃料也烧得越快：太阳主序寿命约 100 亿年，10 M☉ 约 2000 万年，25 M☉ 只有约 700 万年', '白矮星只有地球大小，质量却约为太阳的 0.6 倍；中子星直径约 20 km，质量超过太阳', '质量不到 0.5 M☉ 的红矮星寿命长达数百亿年，比宇宙年龄（138 亿年）还长，至今没有一颗演化到终点'],
    fact: '初始质量决定结局：< 0.08 M☉ → 褐矮星；0.08–8 M☉ → 白矮星；约 8–25 M☉ → 超新星 → 中子星；≥ 25 M☉ → 超新星 → 黑洞。太阳主序寿命约 100 亿年，25 M☉ 约 700 万年',
    wiki: 'Stellar_evolution',
    draw: (function () {
      var T = 24;                                                        // 一个循环 24 秒
      function sm(a, b, x) { var k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }
      function ease(x) { x = x < 0 ? 0 : (x > 1 ? 1 : x); return x * x * (3 - 2 * x); }
      function bez(a, b, cv) {                                           // 一条边：直线，或水平进出的 S 形曲线
        var k = cv ? (b[0] - a[0]) * 0.55 : 0, c1 = a[0] + k, c2 = b[0] - k;
        return function (u) {
          if (!cv) return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
          var v = 1 - u, w0 = v * v * v, w1 = 3 * v * v * u, w2 = 3 * v * u * u, w3 = u * u * u;
          return [w0 * a[0] + w1 * c1 + w2 * c2 + w3 * b[0], (w0 + w1) * a[1] + (w2 + w3) * b[1]];
        };
      }
      var CL = [[-9, -4, 13, '96,130,235', 0.75], [6, -8, 12, '150,110,230', 0.7], [4, 7, 13, '70,140,225', 0.75], [-8, 8, 11, '190,110,200', 0.65], [12, 2, 10, '100,180,240', 0.65], [-1, -1, 9, '205,220,255', 0.9]];
      var SNF = (function () {                                           // 超新星遗迹的纤维状抛射物
        var s = 1054, a = [], i;
        function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
        for (i = 0; i < 22; i++) a.push([(i + rnd() * 0.8) / 22 * TAU, 0.22 + 0.36 * rnd(), 0.86 + 0.13 * rnd(), rnd() > 0.6 ? 1 : 0, 0.4 + 0.6 * rnd(), 0.5 + 0.7 * rnd(), (rnd() - 0.5) * 0.6]);
        return a;
      })();

      /* ---------- 各阶段的图标 ---------- */
      function iconCloud(c, x, y, on, t) {                               // 分子云：冷气体团 + 尘埃暗带；点亮后向中心收缩、中心变暖
        var s = 1 - 0.16 * on, i, b;
        for (i = 0; i < CL.length; i++) { b = CL[i]; glow(c, x + b[0] * s, y + b[1] * s, b[2] * (1.55 - 0.2 * on), 'rgba(' + b[3] + ',' + (b[4] * (0.6 + 0.4 * on)).toFixed(3) + ')'); }
        c.fillStyle = 'rgba(6,9,20,.5)'; c.beginPath(); c.ellipse(x - 2 * s, y + 2 * s, 11 * s, 2.4 * s, -0.5, 0, TAU); c.fill();
        disc(c, x + 12 * s, y - 10 * s, 0.9, '#eaf2ff'); disc(c, x - 13 * s, y + 9 * s, 0.7, '#ffe7c0'); disc(c, x + 3 * s, y + 12 * s, 0.6, '#cfe0ff');
        if (on > 0) glow(c, x, y, 8 + 5 * on, 'rgba(255,214,160,' + (0.6 * on).toFixed(3) + ')');
      }
      function iconProto(c, x, y, on, t) {                               // 原恒星：暗包层里的亮核 + 吸积盘 + 两极喷流
        var jl = (10 + 8 * on) * (0.85 + 0.15 * Math.sin(t * 5.1)), ja = (0.25 + 0.6 * on).toFixed(3);
        glow(c, x, y, 20, 'rgba(126,88,72,.6)'); glow(c, x, y, 13, 'rgba(30,22,34,.9)');   // 尘埃包层
        c.save(); c.translate(x, y); c.rotate(-0.38); c.lineCap = 'round';
        c.strokeStyle = 'rgba(170,215,255,' + ja + ')'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, -3); c.lineTo(0, -jl); c.moveTo(0, 3); c.lineTo(0, jl); c.stroke();
        disc(c, 0, -jl - 1, 1.3, 'rgba(200,228,255,' + ja + ')'); disc(c, 0, jl + 1, 1.3, 'rgba(200,228,255,' + ja + ')');
        c.strokeStyle = 'rgba(255,160,100,.8)'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, 12, 3.6, 0, Math.PI, TAU); c.stroke();
        glow(c, 0, 0, 9, 'rgba(255,180,110,.95)'); disc(c, 0, 0, 3.3, '#ffe6c0');
        c.strokeStyle = 'rgba(255,205,150,.95)'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, 12, 3.6, 0, 0, Math.PI); c.stroke();
        c.restore();
      }
      function iconMS(c, x, y, on, t) {                                  // 主序：三种质量的恒星——蓝白、黄、红
        function st(dx, dy, r, c1, c2, ph) { var rr = r * (0.95 + 0.05 * Math.sin(t * 3 + ph)); glow(c, x + dx, y + dy, rr * 2.6, c1); disc(c, x + dx, y + dy, rr, c2); }
        st(-5.5, -5, 6.2, 'rgba(140,190,255,.55)', '#dbe9ff', 0);
        st(6, 3.5, 4.5, 'rgba(255,205,110,.55)', '#ffe9a8', 2);
        st(-4.5, 8, 2.9, 'rgba(255,120,90,.5)', '#ffb49a', 4);
      }
      function iconGiant(c, x, y, R, on, t, c0, c1, c2, c3) {             // 红巨星 / 红超巨星：缓慢脉动 + 对流斑
        var r = R * (1 + 0.025 * on * Math.sin(t * 2.1)), g = c.createRadialGradient(x - r * 0.28, y - r * 0.32, r * 0.1, x, y, r), i, a, d;
        glow(c, x, y, r * 1.9, 'rgba(255,105,55,.34)');
        g.addColorStop(0, c0); g.addColorStop(0.5, c1); g.addColorStop(0.86, c2); g.addColorStop(1, c3);
        c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip();
        disc(c, x, y, r, g);
        for (i = 0; i < 6; i++) {
          a = i * 2.4 + t * 0.12; d = r * (0.22 + 0.55 * ((i * 0.37) % 1));
          c.fillStyle = i % 2 ? 'rgba(255,214,170,.2)' : 'rgba(110,24,10,.24)';
          c.beginPath(); c.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9, r * 0.3, r * 0.2, a, 0, TAU); c.fill();
        }
        c.restore();
      }
      function iconRSG(c, x, y, on, t) { iconGiant(c, x, y, 18.5, on, t, '#ffc592', '#f2733f', '#c7411f', '#8a2212'); }
      function iconRG(c, x, y, on, t) { iconGiant(c, x, y, 15.5, on, t, '#ffd7a3', '#f6914c', '#d2592b', '#9a341a'); }
      function iconSN(c, x, y, on, t, k) {                                // 超新星：到达瞬间闪光，随后抛射物壳层扩张
        var kk = Math.max(0, k), R = 7 + 11.5 * (1 - Math.exp(-kk * 2.2)), fl = k >= 0 ? Math.exp(-kk / 0.35) : 0, g, i, f, an, r1, r2, rm;
        if (on < 1) {                                                    // 未点亮：暗淡的壳层
          g = c.createRadialGradient(x, y, 0, x, y, 16);
          g.addColorStop(0, 'rgba(255,150,100,0)'); g.addColorStop(0.5, 'rgba(255,150,100,0)'); g.addColorStop(0.84, 'rgba(255,170,120,' + (0.45 * (1 - on)).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,140,90,0)');
          disc(c, x, y, 16, g);
        }
        if (on <= 0) return;
        g = c.createRadialGradient(x, y, 0, x, y, R);
        glow(c, x, y, R * 1.3, 'rgba(255,130,80,' + (0.2 * on).toFixed(3) + ')');
        g.addColorStop(0, 'rgba(110,215,235,' + (0.34 * on).toFixed(3) + ')'); g.addColorStop(0.5, 'rgba(110,215,235,' + (0.24 * on).toFixed(3) + ')');
        g.addColorStop(0.74, 'rgba(255,140,100,' + (0.2 * on).toFixed(3) + ')'); g.addColorStop(0.9, 'rgba(255,214,180,' + (0.5 * on).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255,140,90,0)');
        disc(c, x, y, R, g);
        c.save(); c.lineCap = 'round';
        for (i = 0; i < SNF.length; i++) {                               // 纤维状抛射物：从内侧伸向壳层边缘，略微弯曲
          f = SNF[i]; an = f[0] + 0.05 * Math.sin(t * 1.3 + i); r1 = R * f[1]; r2 = R * f[2]; rm = (r1 + r2) / 2;
          c.strokeStyle = 'rgba(255,' + (f[3] ? 232 : 158) + ',' + (f[3] ? 200 : 112) + ',' + (0.85 * on * f[4]).toFixed(3) + ')'; c.lineWidth = f[5];
          c.beginPath(); c.moveTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1);
          c.quadraticCurveTo(x + Math.cos(an + f[6]) * rm, y + Math.sin(an + f[6]) * rm, x + Math.cos(an) * r2, y + Math.sin(an) * r2); c.stroke();
          if (i % 3 === 0) disc(c, x + Math.cos(an) * r2, y + Math.sin(an) * r2, 0.8, 'rgba(255,240,215,' + (0.7 * on).toFixed(3) + ')');
        }
        c.restore();
        if (fl > 0.01) { glow(c, x, y, 30 + 50 * (1 - fl), 'rgba(255,250,235,' + (0.95 * fl).toFixed(3) + ')'); ring(c, x, y, 8 + 30 * (1 - fl), 'rgba(255,240,215,' + (0.8 * fl).toFixed(3) + ')', 1.6); }
        disc(c, x, y, 1.8, 'rgba(220,238,255,' + (0.9 * on).toFixed(3) + ')');   // 中心的遗骸
      }
      function iconNS(c, x, y, on, t) {                                  // 中子星：旋转的辐射束
        var a = t * 4.2, ca = Math.cos(a), sa = Math.sin(a), L = 8 + 6 * on;
        glow(c, x, y, 13, 'rgba(140,200,255,.7)');
        c.strokeStyle = 'rgba(130,180,255,.42)'; c.lineWidth = 1; c.beginPath(); c.ellipse(x, y, 4.6, 9.5, a, 0, TAU); c.stroke();
        c.save(); c.lineCap = 'round'; c.strokeStyle = 'rgba(175,228,255,' + (0.35 + 0.5 * on).toFixed(3) + ')'; c.lineWidth = 1.8;
        c.beginPath(); c.moveTo(x - ca * L, y - sa * L); c.lineTo(x + ca * L, y + sa * L); c.stroke(); c.restore();
        disc(c, x, y, 3.3, '#e6f3ff'); disc(c, x - 0.9, y - 0.9, 1.3, '#ffffff');
      }
      function iconBH(c, x, y, on, t) {                                  // 黑洞：事件视界 + 被透镜抬起的吸积盘
        var sw = (0.7 + 0.3 * on).toFixed(3), a = t * 2.6;
        glow(c, x, y, 18, 'rgba(255,150,80,' + (0.32 * sw) + ')');
        c.save(); c.lineCap = 'round';
        c.strokeStyle = 'rgba(255,160,90,' + (0.7 * sw) + ')'; c.lineWidth = 2.2; c.beginPath(); c.ellipse(x, y + 0.6, 12.5, 3.5, 0, Math.PI, TAU); c.stroke();
        c.strokeStyle = 'rgba(255,205,150,' + (0.6 * sw) + ')'; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, 8.4, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
        disc(c, x, y, 6.4, '#02040a'); ring(c, x, y, 6.7, 'rgba(255,196,130,' + (0.9 * sw) + ')', 0.9);
        c.strokeStyle = 'rgba(255,214,160,' + (0.95 * sw) + ')'; c.lineWidth = 2.4; c.beginPath(); c.ellipse(x, y + 0.6, 12.5, 3.5, 0, 0, Math.PI); c.stroke();
        c.restore();
        disc(c, x + Math.cos(a) * 12.5, y + 0.6 + Math.sin(a) * 3.5, 1.1, 'rgba(255,250,235,' + (0.9 * sw) + ')');
      }
      function iconPN(c, x, y, on, t) {                                  // 行星状星云：青绿色的电离氧壳层 + 红色的氢边缘，中央是裸露的核心
        var R = 16 * (1 + 0.03 * on * Math.sin(t * 1.4)), g = c.createRadialGradient(x, y, 0, x, y, R);
        g.addColorStop(0, 'rgba(110,220,215,0)'); g.addColorStop(0.28, 'rgba(110,220,215,.14)'); g.addColorStop(0.6, 'rgba(90,225,205,.4)');
        g.addColorStop(0.8, 'rgba(80,200,190,.34)'); g.addColorStop(0.9, 'rgba(255,122,105,.62)'); g.addColorStop(1, 'rgba(255,90,80,0)');
        disc(c, x, y, R, g);
        ring(c, x, y, R + 2.2, 'rgba(255,110,100,.22)', 1);
        glow(c, x, y, 5, 'rgba(205,232,255,.85)'); disc(c, x, y, 1.5, '#f2f8ff');
      }
      function iconWD(c, x, y, on, t) {                                  // 白矮星：又小又白，慢慢冷却
        var k = 0.85 + 0.15 * Math.sin(t * 3.3);
        glow(c, x, y, 11, 'rgba(195,225,255,' + (0.55 + 0.3 * on * k).toFixed(3) + ')');
        c.save(); c.strokeStyle = 'rgba(215,235,255,.55)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 8, y); c.lineTo(x + 8, y); c.moveTo(x, y - 8); c.lineTo(x, y + 8); c.stroke(); c.restore();
        disc(c, x, y, 3.3, '#eef5ff'); disc(c, x - 0.9, y - 0.9, 1.2, '#ffffff');
      }
      function iconBD(c, x, y, on, t) {                                  // 褐矮星：暗红的“失败的恒星”，带条纹
        var g = c.createRadialGradient(x - 2, y - 2.5, 1, x, y, 7);
        glow(c, x, y, 14, 'rgba(190,80,90,.42)');
        g.addColorStop(0, '#d98a86'); g.addColorStop(0.6, '#a8484f'); g.addColorStop(1, '#64222e');
        c.save(); c.beginPath(); c.arc(x, y, 7, 0, TAU); c.clip();
        disc(c, x, y, 7, g);
        c.fillStyle = 'rgba(50,14,26,.32)'; c.fillRect(x - 7, y - 2.6, 14, 1.5); c.fillRect(x - 7, y + 1.8, 14, 1.2);
        c.restore();
      }

      /* ---------- 流程图：节点、路径、时刻表 ---------- */
      var N = {
        cloud: { x: 44, y: 128, r: 21, ic: iconCloud, nm: '分子云', sb: '冷气体 · 约 10 K', sc: sky, lx: 0, ly: -36 },
        proto: { x: 122, y: 128, r: 16, ic: iconProto, nm: '原恒星', sb: '尚未点燃氢聚变', sc: orange, lx: 0, ly: -36 },
        ms: { x: 192, y: 128, r: 17, ic: iconMS, nm: '主序', sb: '核心氢聚变', sc: gold, lx: 0, ly: -36 },
        bd: { x: 205, y: 188, r: 11, ic: iconBD, nm: '褐矮星', sb: '点不着氢聚变', sc: '#e9a3ad', lx: 0, ly: 21 },
        rsg: { x: 264, y: 60, r: 22, ic: iconRSG, nm: '红超巨星', sb: '核心聚变到铁', sc: orange, lx: 0, ly: 28 },
        sn: { x: 340, y: 60, r: 21, ic: iconSN, nm: '超新星', sb: '铁核坍缩', sc: gold, lx: 0, ly: 28, ta: 10.4 },
        ns: { x: 416, y: 42, r: 10, ic: iconNS, nm: '中子星', sb: '8–25 M☉', sc: blue, lx: 17, ly: -4 },
        bh: { x: 416, y: 84, r: 14, ic: iconBH, nm: '黑洞', sb: '≥ 25 M☉', sc: orange, lx: 17, ly: -4 },
        rg: { x: 264, y: 128, r: 19, ic: iconRG, nm: '红巨星', sb: '表面约 3500 K', sc: orange, lx: 0, ly: 28 },
        pn: { x: 340, y: 128, r: 20, ic: iconPN, nm: '行星状星云', sb: '外层被吹散', sc: '#86e3d2', lx: 0, ly: 28 },
        wd: { x: 416, y: 128, r: 9, ic: iconWD, nm: '白矮星', sb: '地球大小', sc: sky, lx: 0, ly: 28 }
      };
      var KEYS = ['cloud', 'proto', 'ms', 'bd', 'rsg', 'sn', 'ns', 'bh', 'rg', 'pn', 'wd'];
      // arr：到达各节点的时刻；dep：从该节点出发的时刻（最后一个为 0）。大质量恒星先走完一生，类太阳恒星这才离开主序
      var P = [
        { col: gold, rgb: '255,214,130', core: '#fff6dc', nd: ['cloud', 'proto', 'ms'], arr: [0.2, 3.0, 5.4], dep: [1.4, 3.7, 0], cv: [0, 0] },
        { col: '#e39aa6', rgb: '227,150,166', core: '#ffdde0', nd: ['proto', 'bd'], arr: [3.0, 5.6], dep: [3.7, 0], cv: [1] },
        { col: blue, rgb: '150,200,255', core: '#eaf4ff', nd: ['ms', 'rsg', 'sn', 'ns'], arr: [5.4, 8.2, 10.4, 12.4], dep: [6.4, 8.8, 11.0, 0], cv: [1, 0, 1] },
        { col: blue, rgb: '150,200,255', core: '#eaf4ff', nd: ['sn', 'bh'], arr: [10.4, 12.4], dep: [11.0, 0], cv: [1] },
        { col: gold, rgb: '255,214,130', core: '#fff2c0', nd: ['ms', 'rg', 'pn', 'wd'], arr: [5.4, 16.0, 19.0, 21.6], dep: [13.4, 16.6, 19.6, 0], cv: [0, 0, 0] }
      ];
      var i, j, p;
      for (i = 0; i < P.length; i++) {
        p = P[i]; p.ed = [];
        for (j = 0; j < p.nd.length - 1; j++) p.ed.push(bez([N[p.nd[j]].x, N[p.nd[j]].y], [N[p.nd[j + 1]].x, N[p.nd[j + 1]].y], p.cv[j]));
      }
      var ST = [[0, '分子云：气体和尘埃在引力下坍缩'], [3.0, '原恒星：核心升温；质量太小则成为褐矮星'], [5.4, '主序：核心氢聚变，恒星稳定燃烧'],
        [6.4, '大质量恒星：主序只有几百万到几千万年'], [8.2, '红超巨星：核心一路聚变到铁'], [10.4, '超新星：铁核坍缩，外层被炸飞'],
        [12.4, '中子星 / 黑洞：大质量恒星的遗骸'], [13.4, '类太阳恒星：这才离开主序，寿命约 100 亿年'], [16.0, '红巨星：外层膨胀，表面变冷变红'],
        [19.0, '行星状星云：外层被吹散，露出核心'], [21.6, '白矮星：致密的核心，慢慢冷却']];
      var LG = [[blue, '大质量恒星', '≥ 8 M☉', 2], [gold, '类太阳恒星', '0.08–8 M☉', 4], ['#e39aa6', '褐矮星', '< 0.08 M☉', 1]];
      var LR = [['25 M☉', 6.845, '约 700 万年', blue], ['10 M☉', 7.3, '约 2000 万年', blue], ['太阳', 10, '约 100 亿年', gold], ['0.5 M☉', 10.7, '约 500 亿年', orange]];
      var LX = 292, LD = 22;                                             // 寿命条：10⁶ 年起，每十倍 22 px

      return function (c, t) {
        var tt = ((t % T) + T) % T, fout = 1 - sm(22.9, 23.8, tt), i, j, k, p, n, u, q, a, x, y, al, st = '';
        var ON = {};
        for (i = 0; i < KEYS.length; i++) ON[KEYS[i]] = 0;
        for (i = 0; i < P.length; i++) for (j = 0; j < P[i].nd.length; j++) ON[P[i].nd[j]] = Math.max(ON[P[i].nd[j]], sm(P[i].arr[j] - 0.25, P[i].arr[j] + 0.35, tt));
        for (i = 0; i < KEYS.length; i++) ON[KEYS[i]] *= fout;
        function act(idx) { return tt >= (idx ? P[idx].dep[0] - 0.4 : 0) && tt < P[idx].arr[P[idx].arr.length - 1] + 0.8 ? fout : 0; }   // 该路径是否正在上演
        bg(c); starfield(c, 71, 26);

        /* 路径：底线 + 已走过的部分 */
        c.save(); c.lineCap = 'round';
        for (i = 0; i < P.length; i++) for (j = 0; j < P[i].ed.length; j++) {
          c.beginPath();
          for (k = 0; k <= 16; k++) { q = P[i].ed[j](k / 16); if (k) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }
          c.strokeStyle = 'rgba(120,160,220,.3)'; c.lineWidth = 1.2; c.stroke();
        }
        for (i = 0; i < P.length; i++) {
          p = P[i];
          for (j = 0; j < p.ed.length; j++) {
            u = ease((tt - p.dep[j]) / (p.arr[j + 1] - p.dep[j]));
            if (u <= 0) continue;
            c.beginPath();
            for (k = 0; k <= 16; k++) { q = p.ed[j](u * k / 16); if (k) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }
            c.strokeStyle = 'rgba(' + p.rgb + ',' + (0.85 * fout).toFixed(3) + ')'; c.lineWidth = 1.8; c.stroke();
          }
        }
        c.restore();

        /* 阶段图标（未到达时暗淡） */
        for (i = 0; i < KEYS.length; i++) { n = N[KEYS[i]]; c.globalAlpha = KEYS[i] === 'sn' ? 1 : 0.42 + 0.58 * ON[KEYS[i]]; n.ic(c, n.x, n.y, ON[KEYS[i]], t, n.ta === undefined ? 0 : tt - n.ta); }
        c.globalAlpha = 1;

        /* 到达时的脉冲环、停留时的光晕、沿路径移动的光点 */
        for (i = 0; i < P.length; i++) {
          p = P[i];
          for (j = 0; j < p.nd.length; j++) {
            n = N[p.nd[j]]; a = tt - p.arr[j];
            if (a >= 0 && a < 0.8 && fout > 0) ring(c, n.x, n.y, n.r + 12 * a / 0.8, 'rgba(' + p.rgb + ',' + (0.7 * (1 - a / 0.8) * fout).toFixed(3) + ')', 1.4);
            if (p.dep[j] ? (tt >= p.arr[j] && tt < p.dep[j]) : (a >= 0 && a < 1.2)) {
              a = fout * (p.dep[j] ? 1 : Math.min(1, (1.2 - (tt - p.arr[j])) / 0.5));
              glow(c, n.x, n.y, n.r * 1.35, 'rgba(' + p.rgb + ',' + (0.13 * a).toFixed(3) + ')');
              ring(c, n.x, n.y, n.r + 2 + 1.2 * Math.sin(t * 5), 'rgba(' + p.rgb + ',' + (0.6 * a).toFixed(3) + ')', 1.3);
            }
          }
          for (j = 0; j < p.ed.length; j++) {
            if (tt <= p.dep[j] || tt >= p.arr[j + 1]) continue;
            u = ease((tt - p.dep[j]) / (p.arr[j + 1] - p.dep[j]));
            for (k = 5; k >= 1; k--) { q = p.ed[j](Math.max(0, u - k * 0.04)); disc(c, q[0], q[1], 2.5 - k * 0.32, 'rgba(' + p.rgb + ',' + (0.5 - k * 0.08).toFixed(3) + ')'); }
            q = p.ed[j](u);
            glow(c, q[0], q[1], 12, 'rgba(' + p.rgb + ',.85)'); disc(c, q[0], q[1], 2.8, p.core);
          }
        }

        /* 标注 */
        for (i = 0; i < KEYS.length; i++) {
          n = N[KEYS[i]]; a = ON[KEYS[i]]; al = n.lx ? 'left' : 'center'; x = n.x + n.lx;
          c.globalAlpha = 0.45 + 0.55 * a;
          text(c, n.nm, x, n.y + n.ly, white, 11, al, '700');
          text(c, n.sb, x, n.y + n.ly + 11, txtc, 9.5, al);
          c.globalAlpha = a * (0.45 + 0.55 * a);
          text(c, n.sb, x, n.y + n.ly + 11, n.sc, 9.5, al);
        }
        c.globalAlpha = 1;
        c.strokeStyle = 'rgba(120,160,220,.55)'; c.lineWidth = 1; c.beginPath(); c.moveTo(432, 128); c.lineTo(462, 128); c.moveTo(457, 124.5); c.lineTo(462, 128); c.lineTo(457, 131.5); c.stroke();
        text(c, '时间', 447, 117, dim, 9.5, 'center');

        /* 左下：三类质量图例 */
        for (i = 0; i < 3; i++) {
          y = 186 + i * 15; c.globalAlpha = act(LG[i][3]) ? 1 : 0.62;
          c.strokeStyle = LG[i][0]; c.lineWidth = 1.8; c.beginPath(); c.moveTo(16, y); c.lineTo(34, y); c.stroke(); disc(c, 25, y, 2.5, LG[i][0]);
          text(c, LG[i][1], 40, y, white, 10.5, 'left', '700'); text(c, LG[i][2], 100, y, LG[i][0], 10, 'left', '700');
        }
        c.globalAlpha = 1;

        /* 右下：主序寿命对比（对数刻度） */
        text(c, '主序寿命（对数刻度）', 248, 181, txtc, 10);
        for (i = 0; i < 4; i++) {
          y = 193 + i * 9.5; a = (i < 2 ? act(2) : (i === 2 ? act(4) : 0)) ? 1 : 0.62;
          text(c, LR[i][0], 286, y, LR[i][3], 9.5, 'right', '700');
          c.globalAlpha = 0.85 * a; c.fillStyle = LR[i][3]; c.fillRect(LX, y - 2.5, (LR[i][1] - 6) * LD, 5); c.globalAlpha = 1;
          text(c, LR[i][2], 466, y, white, 9.5, 'right');
        }
        x = LX + Math.log(1.38e10 / 1e6) / Math.LN10 * LD;                    // 宇宙年龄 138 亿年
        c.save(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.setLineDash([2, 2]); c.beginPath(); c.moveTo(x, 187); c.lineTo(x, 226); c.stroke(); c.restore();
        text(c, '宇宙年龄 138 亿年', x + 4, 181, txtc, 9.5);

        /* 标题、当前阶段、说明 */
        for (i = 0; i < ST.length; i++) if (tt >= ST[i][0]) st = ST[i][1];
        text(c, '恒星演化 · 质量决定命运', 14, 18, gold, 13, 'left', '700');
        text(c, st, W - 14, 18, gold, 12, 'right', '700');
        text(c, '质量决定恒星的一生：质量越大越亮、寿命越短（示意图，未按比例）', W / 2, H - 12, dim, 11, 'center');
      };
    })() }
]);

  var t0 = 0, running = false, raf = 0, paused = false;
  function renderAll(ts) {
    raf = requestAnimationFrame(renderAll);
    var page = document.getElementById('phenpage');
    if (!page || page.hidden) return;
    if (!t0) t0 = ts;
    if (paused) return;
    var t = (ts - t0) / 1000;
    var cvs = document.querySelectorAll('#phengrid canvas');
    for (var i = 0; i < cvs.length; i++) {
      var cv = cvs[i];
      var r = cv.getBoundingClientRect();
      if (r.bottom < -40 || r.top > window.innerHeight + 40) continue;
      var c = cv.__ctx;
      if (!c) continue;
      c.setTransform(2, 0, 0, 2, 0, 0);
      c.clearRect(0, 0, W, H);
      LIST[i].draw(c, t);
    }
  }
  function build() {
    var grid = document.getElementById('phengrid'); if (!grid) return;
    var h = '';
    for (var i = 0; i < LIST.length; i++) {
      var p = LIST[i];
      h += '<div class="pcard" id="phen-' + p.id + '">' +
        '<div class="pcanv"><canvas width="960" height="500"></canvas></div>' +
        '<div class="pbody"><div class="ptop"><h3>' + p.t + '</h3><span class="ptag">' + p.tag + '</span></div>' +
        '<p class="pdesc">' + p.desc + '</p>' +
        (p.fact ? '<p class="pfact">◈ ' + p.fact + '</p>' : '') +
        '<ul class="ppts">' + p.pts.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
        '<div class="plinks">' + (p.wiki ? '<a href="https://en.wikipedia.org/wiki/' + p.wiki + '" target="_blank" rel="noopener">Wikipedia（英）↗</a><a href="https://zh.wikipedia.org/w/index.php?search=' + encodeURIComponent(p.t) + '" target="_blank" rel="noopener">Wikipedia（中）↗</a>' : '') + '</div></div></div>';
    }
    grid.innerHTML = h;
    var cvs = grid.querySelectorAll('canvas');
    for (var k = 0; k < cvs.length; k++) cvs[k].__ctx = cvs[k].getContext('2d');
    var meta = document.getElementById('phen-meta');
    if (meta) meta.textContent = LIST.length + ' 个天文现象 · 简约动画 + 文字说明';
    var foot = document.getElementById('phenfoot'); if (foot) foot.textContent = LIST.length + ' 个天文现象 · 简约动画 + 文字说明 + 关键数据 + 维基链接 · 动画为示意（比例/时间经夸张简化）· Esc 关闭';
  }
  function open() {
    var page = document.getElementById('phenpage'); if (!page) return;
    page.hidden = false; page.scrollTop = 0; t0 = 0; paused = false;
    var b = document.getElementById('phen-pause'); if (b) b.textContent = '⏸ 暂停动画';
    if (!running) { running = true; raf = requestAnimationFrame(renderAll); }
  }
  function close() { var page = document.getElementById('phenpage'); if (page) page.hidden = true; }

  function init() {
    var page = document.getElementById('phenpage'); if (!page) return;
    build();
    var bp = document.getElementById('btn-phen'); if (bp) bp.addEventListener('click', open);
    var bc = document.getElementById('phen-close'); if (bc) bc.addEventListener('click', close);
    var bpa = document.getElementById('phen-pause');
    if (bpa) bpa.addEventListener('click', function () { paused = !paused; this.textContent = paused ? '▶ 继续动画' : '⏸ 暂停动画'; if (!paused) t0 = 0; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && page && !page.hidden) { e.preventDefault(); e.stopPropagation(); close(); } }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.__phen = { list: LIST, open: open, close: close };
})();
