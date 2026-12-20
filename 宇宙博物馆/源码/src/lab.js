/* ===== 宇宙博物馆 · N 体天体系统模拟 v8 —— 3D =====
   单位：AU / 天 / 太阳质量；G = 0.0002959122082855911 AU³/(Msun·d²)（真实物理量）
   - 3D 坐标 (x,y,z)、速度 (vx,vy,vz)；四阶 Yoshida 辛积分（3D）
   - 模型：恒星 / 中子星 / 黑洞 / 类地行星 / 类木行星 / 自定义（质量 + 物理半径）
   - 视图：拖空白 = 旋转（yaw/pitch）· 滚轮 = 以指针为中心缩放 · 右键/Shift 拖 = 平移
   - 右侧列表点选天体 → 在画布上拖它（在屏幕平面内移动，沿深度保持）
   - 轨道参数（相对最大质量天体）：a / e / i / T / 近远点；洛希极限；碰撞合并
   - 初始轨道：a, e, i + 方向 → 沿轨道切向速度（可再精确手改）
*/
(function () {
  'use strict';
  var G_AU = 0.0002959122082855911;
  var AU_KM = 149597870.7, MSUN = 1.98847e30;
  var VGAL = 220 * 86400 / 149597870.7;   // 220 km/s → AU/天 ≈ 0.12706（太阳系绕银河系中心公转速度）
  var RSUN_AU = 695700 / AU_KM, RE_AU = 6371 / AU_KM, RJ_AU = 71492 / AU_KM;
  var MSUN_KG = 1.98847e30, MEARTH_KG = 5.9722e24, MEARTH_MSUN = MEARTH_KG / MSUN_KG;
  var MASS_UNITS = { msun: { n: 'M☉', f: 1 }, mearth: { n: 'M⊕', f: 1 / MEARTH_MSUN }, kg: { n: 'kg', f: MSUN_KG } };

  function fmtNum(v, exp) { if (!isFinite(v)) return ''; if (exp || (v !== 0 && (Math.abs(v) >= 1e6 || Math.abs(v) < 1e-3))) return v.toExponential(4); return String(+v.toPrecision(5)); }
  function massText(mMsun) { var u = LAB.munit; return fmtNum(mMsun * MASS_UNITS[u].f, u === 'kg'); }

  // 理论模型：m 质量(M☉) · r 物理半径(AU) · c 颜色 · size 屏幕上显示半径(px，比例合理：恒星>类木>类地，中子星小但亮)
  var MODELS = {
    earth: { n: '类地行星', m: 3.00349e-6, r: RE_AU, c: '#7fc0ff', size: 4.5 },
    jupiter: { n: '类木行星', m: 9.5458e-4, r: RJ_AU, c: '#e0b98a', size: 8 },
    star: { n: '恒星', m: 1.0, r: RSUN_AU, c: '#ffd27a', size: 12 },
    neutron: { n: '中子星', m: 1.4, r: 12 / AU_KM, c: '#bfe6ff', size: 3.5 },
    bh: { n: '黑洞', m: 10.0, r: 2 * 6.674e-11 * 10 * MSUN / (299792458 * 299792458) / (AU_KM * 1000), c: '#b7a6ff', size: 7 }
  };

  var velH = null;   // 选中天体的速度把手位置（屏幕坐标）
  var VEL_K = 4000;   // 速度 → 屏幕像素：1 AU/天 = 4000 px（地球 0.0172 → 69 px）
  var predCache = { key: '', t: 0, pts: null, cost: 0 };
  var LAB = {
    key: 'sun-earth', G: G_AU, dt: 0.02, t: 0, playing: false, speed: 8, prec: 1, ord: 6,
    bodies: [], E0: 0, open: false,
    yaw: 0.7, pitch: 0.5, panx: 0, pany: 0, zoom: 1,
    sel: -1, msg: '', merges: 0, munit: 'msun', pendingM: 3.00349e-6, track: -1, dim: 3, galv: false,
    pred: 0, vscale: 1
  };
  window.__lab = LAB;

  function body(model, name, x, y, z, vx, vy, vz, mOverride) {
    var M = MODELS[model] || MODELS.earth;
    var mm = (mOverride !== undefined ? mOverride : M.m);
    return { n: name || M.n, model: model, m: mm, baseM: mm, r: M.r, x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, c: M.c, trail: [] };
  }

  var PRESETS = {
    'sun-earth': {
      G: G_AU, dt: 0.02, label: '太阳 + 地球（圆轨道）',
      mk: function () {
        var v = Math.sqrt(G_AU / 1.0);
        return [body('star', '太阳', 0, 0, 0, 0, -3.0035e-6 * v, 0), body('earth', '地球', 1, 0, 0, 0, v, 0)];
      }
    },
    'giants': {
      G: G_AU, dt: 0.5, label: '太阳 + 木星 + 土星',
      mk: function () {
        var b = [body('star', '太阳', 0, 0, 0, 0, 0, 0)];
        var a1 = 5.204, a2 = 9.58;
        b.push(body('jupiter', '木星', a1, 0, 0, 0, Math.sqrt(G_AU / a1), 0));
        var th = 1.15;
        b.push(body('jupiter', '土星', a2 * Math.cos(th), a2 * Math.sin(th), 0, -Math.sqrt(G_AU / a2) * Math.sin(th), Math.sqrt(G_AU / a2) * Math.cos(th), 0));
        b[2].m = 0.0002857; b[2].baseM = 0.0002857; b[2].c = '#e8d9a8'; b[2].n = '土星'; b[2].r = 60268 / AU_KM;
        var px = 0, py = 0, vx = 0, vy = 0;
        for (var i = 1; i < b.length; i++) { px += b[i].m * b[i].x; py += b[i].m * b[i].y; vx += b[i].m * b[i].vx; vy += b[i].m * b[i].vy; }
        b[0].vx = -vx; b[0].vy = -vy;
        return b;
      }
    },
    'binary': {
      G: G_AU, dt: 0.05, label: '双星 + 行星',
      mk: function () {
        var m1 = 1.0, m2 = 0.7, r = 1.0;
        var vrel = Math.sqrt(G_AU * (m1 + m2) / r);
        var x1 = -r * m2 / (m1 + m2), x2 = r * m1 / (m1 + m2);
        var v1 = vrel * m2 / (m1 + m2), v2 = vrel * m1 / (m1 + m2);
        var a = 2.8, vp = Math.sqrt(G_AU * (m1 + m2) / a), inc = 0.35;
        var A = body('star', 'A 星', x1, 0, 0, 0, -v1, 0, m1);
        var B = body('star', 'B 星', x2, 0, 0, 0, v2, 0, m2); B.c = '#ff9c6a'; B.size = 9;
        var P = body('earth', '行星', a, 0, 0, 0, vp * Math.cos(inc), vp * Math.sin(inc), 1e-5);
        return [A, B, P];
      }
    },
    'figure8': {
      G: 1.0, dt: 0.0015, label: '图-8 三体舞蹈（G=1 单位制）',
      mk: function () {
        function f(nm, x, y, vx, vy, c) { return { n: nm, model: 'star', m: 1, baseM: 1, r: 0.02, x: x, y: y, z: 0, vx: vx, vy: vy, vz: 0, c: c, trail: [] }; }
        return [f('A', -0.97000436, 0.24308753, 0.466203685, 0.43236573, '#ffd27a'),
                f('B', 0.97000436, -0.24308753, 0.466203685, 0.43236573, '#7fc0ff'),
                f('C', 0, 0, -0.93240737, -0.86473146, '#ff9c6a')];
      }
    },
    'bh-star': {
      G: G_AU, dt: 0.2, label: '黑洞（10 M☉）+ 恒星（1 M☉）',
      mk: function () {
        var m1 = 10, m2 = 1, r = 5;
        var vrel = Math.sqrt(G_AU * (m1 + m2) / r);
        var x1 = -r * m2 / (m1 + m2), x2 = r * m1 / (m1 + m2);
        var v1 = vrel * m2 / (m1 + m2), v2 = vrel * m1 / (m1 + m2);
        return [body('bh', '黑洞', x1, 0, 0, 0, -v1, 0, m1), body('star', '恒星', x2, 0, 0, 0, v2, 0, m2)];
      }
    },
    'custom': {
      G: G_AU, dt: 0.05, label: '自定义（空白 · 完全自由）',
      mk: function () {
        return [];
      }
    },
    'solar-system': {
      G: G_AU, dt: 0.05, label: '太阳系 · 八大行星（近似圆轨道）',
      mk: function () {
        var list = [
          ['水星', 1.6601e-7, 0.3871, 2440, '#b8b0a0', 0.0, 2.6],
          ['金星', 2.4478e-6, 0.7233, 6052, '#e8d08a', 1.05, 4.2],
          ['地球', 3.0035e-6, 1.0, 6371, '#7fc0ff', 2.1, 4.5],
          ['火星', 3.2272e-7, 1.5237, 3390, '#e08060', 3.15, 3.0],
          ['木星', 9.5458e-4, 5.2044, 71492, '#e0b98a', 4.2, 8.0],
          ['土星', 2.8578e-4, 9.5826, 60268, '#e8d9a8', 0.9, 7.0],
          ['天王星', 4.3662e-5, 19.2184, 25559, '#9fe0e8', 2.6, 5.5],
          ['海王星', 5.1514e-5, 30.11, 24764, '#6f8fe8', 4.5, 5.4]
        ];
        var b = [body('star', '太阳', 0, 0, 0, 0, 0, 0)];
        for (var i = 0; i < list.length; i++) {
          var it = list[i], a = it[2], th = it[5];
          var v = Math.sqrt(G_AU * (1 + it[1]) / a);
          var mod = (i >= 4) ? 'jupiter' : 'earth';
          var bb = body(mod, it[0], a * Math.cos(th), a * Math.sin(th), 0, -v * Math.sin(th), v * Math.cos(th), 0, it[1]);
          bb.r = it[3] / AU_KM; bb.c = it[4]; bb.size = it[6];
          b.push(bb);
        }
        var vx = 0, vy = 0;
        for (i = 1; i < b.length; i++) { vx += b[i].m * b[i].vx; vy += b[i].m * b[i].vy; }
        b[0].vx = -vx; b[0].vy = -vy;
        return b;
      }
    },
    'neutron-star': {
      G: G_AU, dt: 0.002, label: '中子星（1.4 M☉）+ 类地行星',
      mk: function () {
        var m1 = 1.4, m2 = 3.00349e-6, r = 0.3;
        var vrel = Math.sqrt(G_AU * (m1 + m2) / r);
        var x1 = -r * m2 / (m1 + m2), x2 = r * m1 / (m1 + m2);
        var v1 = vrel * m2 / (m1 + m2), v2 = vrel * m1 / (m1 + m2);
        return [body('neutron', '中子星', x1, 0, 0, 0, -v1, 0, m1), body('earth', '类地行星', x2, 0, 0, 0, v2, 0, m2)];
      }
    }
  };

  function densityKg(b) {
    var rr = b.r * AU_KM * 1000;
    return b.m * MSUN_KG / (4 / 3 * Math.PI * rr * rr * rr);
  }
  // 洛希极限（按卫星类型分两种公式）：
  //   流体（类木行星/恒星）  d = 2.44 R_p (ρ_p/ρ_s)^(1/3)
  //   刚体（类地行星/中子星） d = 1.26 R_p (ρ_p/ρ_s)^(1/3)
  // 主星黑洞 → 潮汐半径 R_s (M/m)^(1/3)
  function rocheCoef(sat) { return (sat.model === 'jupiter' || sat.model === 'star') ? 2.44 : 1.26; }
  function rocheKind(sat) { return (sat.model === 'jupiter' || sat.model === 'star') ? '流体 2.44' : '刚体 1.26'; }
  function rocheLimit(prim, sat) {
    if (sat.m <= 0) return NaN;
    if (prim.model === 'bh') return sat.r * Math.cbrt(prim.m / sat.m);
    return rocheCoef(sat) * prim.r * Math.cbrt(densityKg(prim) / densityKg(sat));
  }

  function energy(bodies, G) {
    var K = 0, U = 0, i, j;
    for (i = 0; i < bodies.length; i++) {
      var b = bodies[i]; K += 0.5 * b.m * (b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
      for (j = 0; j < i; j++) {
        var d = bodies[j], dx = b.x - d.x, dy = b.y - d.y, dz = b.z - d.z;
        U -= G * b.m * d.m / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-12);
      }
    }
    return K + U;
  }

  function accel(bodies, G) {
    var n = bodies.length, ax = new Array(n).fill(0), ay = new Array(n).fill(0), az = new Array(n).fill(0), i, j;
    for (i = 0; i < n; i++) {
      for (j = i + 1; j < n; j++) {
        var dx = bodies[j].x - bodies[i].x, dy = bodies[j].y - bodies[i].y, dz = bodies[j].z - bodies[i].z;
        var r2 = dx * dx + dy * dy + dz * dz, rr = Math.sqrt(r2) || 1e-12;
        var f = G / (r2 * rr);
        ax[i] += f * bodies[j].m * dx; ay[i] += f * bodies[j].m * dy; az[i] += f * bodies[j].m * dz;
        ax[j] -= f * bodies[i].m * dx; ay[j] -= f * bodies[i].m * dy; az[j] -= f * bodies[i].m * dz;
      }
    }
    return [ax, ay, az];
  }

  var W1 = 1.0 / (2.0 - Math.pow(2.0, 1.0 / 3.0)), W0 = 1.0 - 2.0 * W1;
  var YC = [W1 / 2, (W1 + W0) / 2, (W1 + W0) / 2, W1 / 2], YD = [W1, W0, W1];
  // 6 阶 Yoshida（1990 解 A）：YD = [w3,w2,w1,w0,w1,w2,w3]；YC[k] = 相邻 YD 的平均（首尾取半）
  // 注意顺序：负系数 -1.17768 在中间两侧，错放会静默退化为 4 阶（已由独立脚本验证 p≈5.99）
  function mkYC(w) { var sn = w.length, c = new Array(sn + 1); c[0] = w[0] / 2; for (var i = 1; i < sn; i++) c[i] = (w[i - 1] + w[i]) / 2; c[sn] = w[sn - 1] / 2; return c; }
  var YD6 = [0.7845136104775573, 0.23557321335935813, -1.177679984178871, 1.3151863206839112, -1.177679984178871, 0.23557321335935813, 0.7845136104775573];
  var YC6 = mkYC(YD6);

  // 一次 Yoshida 4 阶辛积分步（作用于任意状态数组；天体对象需有 x,y,z,vx,vy,vz,m）—— 主循环与预测轨道共用
  function yoshida(st, dt, G, ord) {
    var is6 = (+ord || 4) === 6;
    var C = is6 ? YC6 : YC, D = is6 ? YD6 : YD, sn = D.length, n = st.length, i, k, c, a;
    for (k = 0; k < sn; k++) {
      c = C[k] * dt;
      for (i = 0; i < n; i++) { st[i].x += c * st[i].vx; st[i].y += c * st[i].vy; st[i].z += c * st[i].vz; }
      a = accel(st, G);
      c = D[k] * dt;
      for (i = 0; i < n; i++) { st[i].vx += c * a[0][i]; st[i].vy += c * a[1][i]; st[i].vz += c * a[2][i]; }
    }
    c = C[sn] * dt;
    for (i = 0; i < n; i++) { st[i].x += c * st[i].vx; st[i].y += c * st[i].vy; st[i].z += c * st[i].vz; }
  }
  var ADAPT_ETA = 5e-4;   // 4 阶自适应阈值：步长 ≤ eta × 最短两体轨道时标 τ=√(r³/(G(m1+m2)))
  var ADAPT_ETA6 = 5e-3;  // 6 阶：误差常数小，阈值可放宽 10×（验证：e=.9 彗星 400 天 漂移 1.05e-13 vs 4 阶 1.87e-13）
  function minTau(G) {     // 当前所有天体对里最短时标（天）：min(轨道时标 τ=√(r³/GM), 穿越时标 r/v)
    var b = LAB.bodies, n = b.length, i, j, tau = Infinity;
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
      var dx = b[j].x - b[i].x, dy = b[j].y - b[i].y, dz = b[j].z - b[i].z, r2 = dx * dx + dy * dy + dz * dz;
      var rr = Math.sqrt(r2);
      var t = Math.sqrt(r2 * rr / (G * (b[i].m + b[j].m)));
      var dvx = b[j].vx - b[i].vx, dvy = b[j].vy - b[i].vy, dvz = b[j].vz - b[i].vz;
      var tc = rr / (Math.sqrt(dvx * dvx + dvy * dvy + dvz * dvz) || 1e-30);   // 高速掠近也加密
      if (tc < t) t = tc;
      if (t < tau) tau = t;
    }
    return tau;
  }
  function step(dt, G) {
    if (!LAB.bodies.length) return;
    var etaA = ((LAB.ord | 0) === 4) ? ADAPT_ETA : ADAPT_ETA6;
    var remaining = dt, guard = 0;
    // 自适应 while：每个子步都重新算 τ（近掠时 τ 会急剧变小）；h ≤ η·τ。collide/rocheCheck 每子步都做（否则精度档会改变"是否相撞"）
    while (remaining > 1e-15 && guard < 20000) {
      var tau = LAB.bodies.length > 1 ? minTau(G) : Infinity;
      var h = remaining;
      if (isFinite(tau) && tau > 0) { var allowed = etaA * tau; if (h > allowed) h = allowed; }
      if (!(h > 1e-15)) h = remaining;
      yoshida(LAB.bodies, h, G, LAB.ord);
      LAB.t += h;
      collide(G);
      rocheCheck();
      remaining -= h;
      guard++;
      if (!LAB.bodies.length) break;
    }
    LAB.lastSub = guard;
  }

  // -------- 预测轨道（未来 N 天，真实 N 体引力；不修改当前状态）-------
  function computePrediction(bodyIndex, days) {
    var b = LAB.bodies, n = b.length;
    if (n === 0 || bodyIndex < 0 || !b[bodyIndex]) return null;
    var st = new Array(n), i, k, q;
    for (i = 0; i < n; i++) st[i] = { x: b[i].x, y: b[i].y, z: b[i].z, vx: b[i].vx, vy: b[i].vy, vz: b[i].vz, m: b[i].m };
    var pmP = Math.max(1, Math.round(LAB.prec || 1));
    var dt = Math.min(0.25, Math.max(0.002, LAB.dt / pmP));   // 预测也按精度用更小步长
    var capSteps = ((LAB.ord | 0) === 6) ? 20000 : 60000;   // 6 阶误差小，60000 步太费；20000 步足够准
    var steps = Math.max(1, Math.min(capSteps, Math.round(days / dt)));
    dt = days / steps;
    var sample = Math.max(1, Math.round(steps / 260));   // 采样更密（原来 90 点）→ 高偏心/高速时预测轨道也平滑
    var pts = [[st[bodyIndex].x, st[bodyIndex].y, st[bodyIndex].z]];
    var G = LAB.G;
    for (q = 1; q <= steps; q++) {
      yoshida(st, dt, G, LAB.ord);
      if (q % sample === 0 || q === steps) pts.push([st[bodyIndex].x, st[bodyIndex].y, st[bodyIndex].z]);
      // 数值溢出/飞走 → 提前结束
      if (!isFinite(st[bodyIndex].x) || Math.abs(st[bodyIndex].x) > 1e7) break;
    }
    return pts;
  }
  function velocityRef() {
    var vs = [], i;
    for (i = 0; i < LAB.bodies.length; i++) {
      if (i === LAB.sel) continue;
      var v = Math.hypot(LAB.bodies[i].vx, LAB.bodies[i].vy, LAB.bodies[i].vz);
      if (v > 1e-6) vs.push(v);
    }
    if (!vs.length) return 0.0172;
    vs.sort(function (a, b) { return a - b; });
    return vs[Math.floor(vs.length / 2)];
  }
  function getPrediction() {
    var days = +LAB.pred || 0;
    if (days <= 0 || LAB.sel < 0 || !LAB.bodies[LAB.sel]) return null;
    var key = LAB.sel + '|' + days + '|' + LAB.dim + '|' + LAB.G + '|';
    for (var i = 0; i < LAB.bodies.length; i++) {
      var q = LAB.bodies[i];
      key += [q.x, q.y, q.z, q.vx, q.vy, q.vz, q.m].map(function (v) { return (+v).toPrecision(9); }).join(',') + ';';
    }
    if (predCache.key === key) return predCache.pts;
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    var need = Math.max(80, (predCache.cost || 0) * 4);   // 按上次计算耗时自适应限流（一次 >80ms 时避免逐帧重算卡死）
    if (predCache.pts && (now - predCache.t) < need) return predCache.pts;
    predCache.key = key; predCache.t = now;
    var t0p = now;
    predCache.pts = computePrediction(LAB.sel, days);
    predCache.cost = ((window.performance && performance.now) ? performance.now() : Date.now()) - t0p;
    return predCache.pts;
  }

  function collide(G) {
    var b = LAB.bodies, i, j;
    for (i = 0; i < b.length; i++) {
      for (j = i + 1; j < b.length; j++) {
        var dx = b[j].x - b[i].x, dy = b[j].y - b[i].y, dz = b[j].z - b[i].z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d < b[i].r + b[j].r) {
          var big = b[i].m >= b[j].m ? i : j, sm = big === i ? j : i;
          var A = b[big], B = b[sm], M = A.m + B.m;
          A.x = (A.m * A.x + B.m * B.x) / M; A.y = (A.m * A.y + B.m * B.y) / M; A.z = (A.m * A.z + B.m * B.z) / M;
          A.vx = (A.m * A.vx + B.m * B.vx) / M; A.vy = (A.m * A.vy + B.m * B.vy) / M; A.vz = (A.m * A.vz + B.m * B.vz) / M;
          A.m = M; A.r = Math.cbrt(A.r * A.r * A.r + B.r * B.r * B.r); A.trail = [];
          b.splice(sm, 1);
          if (LAB.track === sm) LAB.track = big; else if (LAB.track > sm) LAB.track--;
          LAB.merges++; LAB.msg = '碰撞合并 → ' + A.n + '（M = ' + M.toExponential(2) + ' M☉）';
          if (LAB.sel === sm) LAB.sel = -1; else if (LAB.sel > sm) LAB.sel--;
          return collide(G);
        }
      }
    }
  }

  function rocheCheck() {
    var b = LAB.bodies, i; if (b.length < 2) return;
    var pi = 0; for (i = 1; i < b.length; i++) if (b[i].m > b[pi].m) pi = i;
    for (i = 0; i < b.length; i++) {
      if (i === pi) continue;
      var rl = rocheLimit(b[pi], b[i]); if (!isFinite(rl)) continue;
      var dd = Math.sqrt(Math.pow(b[i].x - b[pi].x, 2) + Math.pow(b[i].y - b[pi].y, 2) + Math.pow(b[i].z - b[pi].z, 2));
      if (dd < rl) {
        LAB.msg = '⚠ ' + b[i].n + ' 进入洛希极限（r = ' + dd.toFixed(3) + ' < ' + rl.toFixed(3) + ' AU）→ 潮汐解体';
        b.splice(i, 1);
        if (LAB.sel === i) LAB.sel = -1; else if (LAB.sel > i) LAB.sel--;
        return rocheCheck();
      }
    }
  }

  function initPreset(key) {
    LAB.key = key;
    var P = PRESETS[key] || PRESETS['sun-earth'];
    LAB.G = P.G; LAB.dt = P.dt; LAB.t = 0; LAB.playing = false;
    LAB.bodies = P.mk();
    for (var i = 0; i < LAB.bodies.length; i++) LAB.bodies[i].trail = [];
    LAB.E0 = energy(LAB.bodies, LAB.G);
    LAB.zoom = 1; LAB.panx = 0; LAB.pany = 0; LAB.yaw = 0.7; LAB.pitch = 0.5;
    LAB.merges = 0; LAB.msg = ''; LAB.sel = -1; LAB.track = -1; LAB.galv = false;
    LAB.pred = 0; var po0 = document.getElementById('lab-pred-on'); if (po0) po0.checked = false; var ps0 = document.getElementById('lab-pred'); if (ps0) ps0.value = '365';
    if (key === 'custom') { ['lab-vx', 'lab-vy', 'lab-vz', 'lab-x', 'lab-y', 'lab-z'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = '0'; }); predCache.key = ''; }
    var gcb = document.getElementById('lab-galv'); if (gcb) gcb.checked = false;
    view = null;
    saveSnap();
  }

  // -------- 回退：回到模拟开始时的状态（t = 0，保留全部天体数据）--------
  function snapBodies() {
    return LAB.bodies.map(function (q) {
      return { n: q.n, model: q.model, m: q.m, baseM: q.baseM, r: q.r, x: q.x, y: q.y, z: q.z, vx: q.vx, vy: q.vy, vz: q.vz, c: q.c, trail: [] };
    });
  }
  function saveSnap() {
    LAB.snap = { bodies: snapBodies(), t: LAB.t, E0: LAB.E0, merges: LAB.merges, sel: LAB.sel, track: LAB.track };
  }
  function rewindLab() {
    if (!LAB.snap) return;
    LAB.bodies = LAB.snap.bodies.map(function (q) { var o = {}; for (var k in q) o[k] = q[k]; o.trail = []; return o; });
    LAB.t = 0; LAB.E0 = LAB.snap.E0; LAB.merges = 0;
    LAB.playing = false;
    if (LAB.sel >= LAB.bodies.length) LAB.sel = -1;
    if (LAB.track >= LAB.bodies.length) LAB.track = -1;
    LAB.msg = '回退到模拟开始（t = 0）· 天体数据保留';
    predCache.key = '';
    syncUI(); draw();
  }

  // -------- 轨道参数（相对最大质量天体，3D） --------
  function orbitParams(b, prim, G) {
    var rx = b.x - prim.x, ry = b.y - prim.y, rz = b.z - prim.z;
    var vx = b.vx - prim.vx, vy = b.vy - prim.vy, vz = b.vz - prim.vz;
    var r = Math.sqrt(rx * rx + ry * ry + rz * rz), v2 = vx * vx + vy * vy + vz * vz, mu = G * (prim.m + b.m);
    if (r < 1e-12) return null;
    var a = 1 / (2 / r - v2 / mu);
    var rv = rx * vx + ry * vy + rz * vz;
    var ex = ((v2 - mu / r) * rx - rv * vx) / mu, ey = ((v2 - mu / r) * ry - rv * vy) / mu, ez = ((v2 - mu / r) * rz - rv * vz) / mu;
    var e = Math.sqrt(ex * ex + ey * ey + ez * ez);
    var hx = ry * vz - rz * vy, hy = rz * vx - rx * vz, hz = rx * vy - ry * vx;
    var h = Math.sqrt(hx * hx + hy * hy + hz * hz);
    var inc = h > 1e-14 ? Math.acos(Math.max(-1, Math.min(1, hz / h))) * 180 / Math.PI : 0;
    var T = a > 0 ? 2 * Math.PI * Math.sqrt(a * a * a / mu) : NaN;
    return { a: a, e: e, inc: inc, T: T };
  }

  var cv, ctx, dpr = 1, W = 0, H = 0, view = null, SP = [];

  function sizeCanvas() {
    if (!cv) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    var r = cv.getBoundingClientRect(); W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // 跟踪目标：月 -2 = 系统质心；>=0 = 该天体；-1 = 不跟踪
  function trackPos() {
    var b = LAB.bodies;
    if (LAB.track === -2 && b.length) {
      var M = 0, sx = 0, sy = 0, sz = 0;
      for (var i = 0; i < b.length; i++) { M += b[i].m; sx += b[i].m * b[i].x; sy += b[i].m * b[i].y; sz += b[i].m * b[i].z; }
      if (M > 0) return [sx / M, sy / M, sz / M];
    } else if (LAB.track >= 0 && b[LAB.track]) return [b[LAB.track].x, b[LAB.track].y, b[LAB.track].z];
    return null;
  }
  function trackName() {
    if (LAB.track === -2) return '系统质心';
    if (LAB.track >= 0 && LAB.bodies[LAB.track]) return LAB.bodies[LAB.track].n;
    return '无';
  }

  function computeView() {
    var b = LAB.bodies; if (!b.length) { view = { cx: 0, cy: 0, cz: 0, base: 1 }; return; }
    var minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity, minz = Infinity, maxz = -Infinity, i, j;
    function ext(x, y, z) {
      if (x < minx) minx = x; if (x > maxx) maxx = x;
      if (y < miny) miny = y; if (y > maxy) maxy = y;
      if (z < minz) minz = z; if (z > maxz) maxz = z;
    }
    for (i = 0; i < b.length; i++) {
      ext(b[i].x, b[i].y, b[i].z);
      var tr = b[i].trail;
      for (j = 0; j < tr.length; j += 4) ext(tr[j][0], tr[j][1], tr[j][2]);
    }
    var cx = (minx + maxx) / 2, cy = (miny + maxy) / 2, cz = (minz + maxz) / 2;
    var tp = trackPos();
    if (tp) { cx = tp[0]; cy = tp[1]; cz = tp[2]; }
    var R = 0;
    for (i = 0; i < b.length; i++) R = Math.max(R, Math.hypot(b[i].x - cx, b[i].y - cy, b[i].z - cz));
    for (i = 0; i < b.length; i++) {
      var tr = b[i].trail;
      for (j = 0; j < tr.length; j += 4) R = Math.max(R, Math.hypot(tr[j][0] - cx, tr[j][1] - cy, tr[j][2] - cz));
    }
    if (R <= 1e-9) R = 1;
    view = { cx: cx, cy: cy, cz: cz, base: Math.min(W, H) * 0.40 / R };
  }

  function drawRadius(b) {
    if (b.size) return b.size;
    if (b.model === 'custom') return Math.max(3, Math.min(14, 3 + 3.2 * Math.log10(1 + b.m / 1e-6)));
    var s = (MODELS[b.model] || MODELS.earth).size || 4;
    if (b.model === 'star') s = Math.max(6, Math.min(16, 8 + 4 * Math.log10(Math.max(0.05, b.m))));
    return s;
  }
  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = Math.max(0, Math.min(255, Math.round(r * f))); g = Math.max(0, Math.min(255, Math.round(g * f))); b = Math.max(0, Math.min(255, Math.round(b * f)));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }

  function draw() {
    if (!ctx) return;
    ctx.fillStyle = '#04070f'; ctx.fillRect(0, 0, W, H);
    var b = LAB.bodies, i, j;
    if (b.length) {
      if (!view) computeView();
      var sc = view.base * LAB.zoom;
      var tp = trackPos();
      var ocx = tp ? tp[0] : view.cx, ocy = tp ? tp[1] : view.cy, ocz = tp ? tp[2] : view.cz;
      var cyw = Math.cos(LAB.yaw), syw = Math.sin(LAB.yaw), cp = Math.cos(LAB.pitch), sp = Math.sin(LAB.pitch);
      function proj(x, y, z) {
        var wx = x - ocx, wy = y - ocy, wz = z - ocz;
        var x1 = wx * cyw - wy * syw, y1 = wx * syw + wy * cyw;
        var y2 = y1 * cp - wz * sp, z2 = y1 * sp + wz * cp;
        return [W / 2 + LAB.panx + x1 * sc, H / 2 + LAB.pany - y2 * sc, z2];
      }
      // 参考网格（z = 0 平面）—— 无限延伸：以视野中心铺满整个画布
      (function () {
        var sc2 = view.base * LAB.zoom;
        var raw = 70 / sc2;
        var pw = Math.pow(10, Math.floor(Math.log10(raw || 1)));
        var step = raw / pw < 2 ? pw : (raw / pw < 5 ? 2 * pw : 5 * pw);
        var cxs = Math.round(ocx / step) * step, cys = Math.round(ocy / step) * step;
        var nn = Math.ceil((Math.sqrt(W * W + H * H) / 2 + 60) / sc2 / step) + 1;
        var R = Math.hypot(ocx, ocy) + (Math.sqrt(W * W + H * H) / 2 + 80) / sc2;
        ctx.strokeStyle = 'rgba(70,100,140,.26)'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (var g = -nn; g <= nn; g++) {
          var p1 = proj(cxs + g * step, cys - nn * step, 0), p2 = proj(cxs + g * step, cys + nn * step, 0);
          ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]);
          var q1 = proj(cxs - nn * step, cys + g * step, 0), q2 = proj(cxs + nn * step, cys + g * step, 0);
          ctx.moveTo(q1[0], q1[1]); ctx.lineTo(q2[0], q2[1]);
        }
        ctx.stroke();
        // 加亮的 +x / +y 轴（过原点）
        ctx.strokeStyle = 'rgba(255,123,123,.42)'; ctx.beginPath();
        var ax1 = proj(-R, 0, 0), ax2 = proj(R, 0, 0); ctx.moveTo(ax1[0], ax1[1]); ctx.lineTo(ax2[0], ax2[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(143,227,143,.42)'; ctx.beginPath();
        var ay1 = proj(0, -R, 0), ay2 = proj(0, R, 0); ctx.moveTo(ay1[0], ay1[1]); ctx.lineTo(ay2[0], ay2[1]); ctx.stroke();
        // +x / +y 标签放在可见轴端；0 标签在原点
        function edgePos(wx, wy) {
          var bp = null, t;
          for (t = 0; t <= 160; t++) { var f = t / 160; var pp = proj(wx * f, wy * f, 0); if (pp[0] > 18 && pp[0] < W - 24 && pp[1] > 22 && pp[1] < H - 22) bp = pp; }
          return bp;
        }
        ctx.fillStyle = 'rgba(150,200,255,.85)'; ctx.font = '11px "Microsoft YaHei",sans-serif';
        var ep = edgePos(R, 0); if (ep) ctx.fillText('+x', ep[0] + 4, ep[1] - 4);
        ep = edgePos(0, R); if (ep) ctx.fillText('+y', ep[0] + 4, ep[1] - 4);
        var op = proj(0, 0, 0); if (op[0] > 0 && op[0] < W && op[1] > 0 && op[1] < H) { ctx.fillStyle = 'rgba(150,180,220,.7)'; ctx.fillText('0', op[0] + 4, op[1] + 13); }
        ctx.fillStyle = 'rgba(100,130,170,.6)'; ctx.fillText('参考平面 z = 0 · 网格 ' + (step >= 1 ? step.toFixed(0) : step.toPrecision(2)) + ' AU（无限延伸）', 12, 34);
      })();
      // 速度方向箭头（选中的天体单独画可拖动的速度箭头）
      for (i = 0; i < b.length; i++) {
        if (i === LAB.sel) continue;
        var vb = b[i], vvv = Math.sqrt(vb.vx * vb.vx + vb.vy * vb.vy + vb.vz * vb.vz);
        if (vvv < 1e-12) continue;
        var pr1 = proj(vb.x, vb.y, vb.z);
        var vx1 = vb.vx * cyw - vb.vy * syw, vy1 = vb.vx * syw + vb.vy * cyw;
        var vy2 = vy1 * cp - vb.vz * sp;
        var vl = Math.hypot(vx1, vy2) || 1;
        var ux = vx1 / vl, uy = -vy2 / vl;
        var rr0 = drawRadius(vb) + 2, rr1 = rr0 + 18;
        ctx.strokeStyle = 'rgba(170,205,255,.55)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(pr1[0] + ux * rr0, pr1[1] + uy * rr0); ctx.lineTo(pr1[0] + ux * rr1, pr1[1] + uy * rr1); ctx.stroke();
        ctx.fillStyle = 'rgba(170,205,255,.6)';
        ctx.beginPath(); ctx.moveTo(pr1[0] + ux * (rr1 + 5), pr1[1] + uy * (rr1 + 5));
        ctx.lineTo(pr1[0] + ux * rr1 - uy * 3.5, pr1[1] + uy * rr1 + ux * 3.5);
        ctx.lineTo(pr1[0] + ux * rr1 + uy * 3.5, pr1[1] + uy * rr1 - ux * 3.5); ctx.closePath(); ctx.fill();
      }
      // ---- 预测轨道（选中天体，未来 N 天）----
      velH = null;
      if (LAB.sel >= 0 && b[LAB.sel]) {
        var selb = b[LAB.sel];
        var ppts = getPrediction();
        if (ppts && ppts.length > 1) {
          ctx.save();
          ctx.setLineDash([3, 4]); ctx.lineWidth = 1.0; ctx.strokeStyle = 'rgba(255,214,120,.62)';
          ctx.beginPath();
          for (j = 0; j < ppts.length; j++) { var pq = proj(ppts[j][0], ppts[j][1], ppts[j][2]); if (!j) ctx.moveTo(pq[0], pq[1]); else ctx.lineTo(pq[0], pq[1]); }
          ctx.stroke(); ctx.restore();
          var pe = proj(ppts[ppts.length - 1][0], ppts[ppts.length - 1][1], ppts[ppts.length - 1][2]);
          ctx.beginPath(); ctx.arc(pe[0], pe[1], 2.2, 0, 6.2832); ctx.fillStyle = 'rgba(255,214,120,.8)'; ctx.fill();
          ctx.fillStyle = 'rgba(255,214,120,.85)'; ctx.font = '11px "Microsoft YaHei",sans-serif';
          ctx.fillText('预测 ' + (+LAB.pred >= 365 ? ((+LAB.pred) / 365).toFixed(0) + ' 年' : LAB.pred + ' 天'), pe[0] + 6, pe[1] - 5);
        }
        // 速度箭头 + 可拖把手
        var hp = proj(selb.x, selb.y, selb.z);
        var hvx1 = selb.vx * cyw - selb.vy * syw, hvy1 = selb.vx * syw + selb.vy * cyw;
        var hvy2 = hvy1 * cp - selb.vz * sp;
        var hvlen = Math.hypot(hvx1, hvy2);
        var vmag0 = Math.hypot(selb.vx, selb.vy, selb.vz);
        var vRef0 = velocityRef();
        // 自适应线长：0 速 = 24px 把手；v = vRef → 70px；sqrt 压缩（慢速也看得清，快速不被拉爆）
        // 线长比例 LAB.vscale 可多次 ×/÷1.25 叠加
        var hsl = Math.max(0.1, Math.min(50, LAB.vscale || 1));
        // 线长随速度：0 速 = 24px 把手；v = 参考速度 → 70px（× 线长比例）；√ 压缩（慢速也看得清，快速不被拉爆）
        var hlen = 24 + 46 * hsl * Math.sqrt(Math.min(vmag0 / vRef0, 400));
        var hux = hvlen > 1e-9 ? hvx1 / hvlen : 1, huy = hvlen > 1e-9 ? -hvy2 / hvlen : 0;
        // 不要超出屏幕：沿方向限制到画布内（留 14px 边）
        var tEdge = 1e9;
        if (hux > 1e-9) tEdge = Math.min(tEdge, (W - 14 - hp[0]) / hux);
        if (hux < -1e-9) tEdge = Math.min(tEdge, (14 - hp[0]) / hux);
        if (huy > 1e-9) tEdge = Math.min(tEdge, (H - 14 - hp[1]) / huy);
        if (huy < -1e-9) tEdge = Math.min(tEdge, (14 - hp[1]) / huy);
        var hClamped = hlen > tEdge;
        if (hClamped) hlen = Math.max(10, tEdge);
        var hsx = hux * hlen, hsy = huy * hlen;
        velH = { x: hp[0] + hsx, y: hp[1] + hsy, bx: hp[0], by: hp[1], len: hlen, vref: vRef0, vmag: vmag0, clamped: hClamped };
        ctx.strokeStyle = 'rgba(255,214,120,.95)'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(hp[0], hp[1]); ctx.lineTo(velH.x, velH.y); ctx.stroke();
        var ux2 = hsx / hlen, uy2 = hsy / hlen;
        ctx.fillStyle = 'rgba(255,214,120,.95)';
        ctx.beginPath(); ctx.moveTo(velH.x + ux2 * 5.5, velH.y + uy2 * 5.5);
        ctx.lineTo(velH.x - ux2 * 5.5 - uy2 * 3, velH.y - uy2 * 5.5 + ux2 * 3);
        ctx.lineTo(velH.x - ux2 * 5.5 + uy2 * 3, velH.y - uy2 * 5.5 - ux2 * 3); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(velH.x, velH.y, 6, 0, 6.2832); ctx.fillStyle = '#ffd27a'; ctx.fill();
        ctx.strokeStyle = '#1a1508'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = 'rgba(255,228,180,.95)'; ctx.font = '11px "Microsoft YaHei",sans-serif';
        var ltxt = '速度 ' + vmag0.toFixed(4) + ' AU/天 · 拖圆点 = 方向 + 拉伸变速 · 点速度框后滚轮也可调' + (hClamped ? ' · 已到屏幕边' : '') + ' · 线长比例 ×' + hsl.toFixed(2);
        var ltx = Math.min(W - 40, Math.max(20, velH.x + 10) ); if (velH.x > W - 420) ltx = Math.max(8, velH.x - 400);
        ctx.fillText(ltxt, ltx, velH.y - 9);
      }
      // 轨迹
      ctx.lineWidth = 0.8;
      for (i = 0; i < b.length; i++) {
        var tr = b[i].trail; if (tr.length < 2) continue;
        ctx.strokeStyle = hexA(b[i].c, 0.42); ctx.beginPath();
        for (j = 0; j < tr.length; j++) { var q = proj(tr[j][0], tr[j][1], tr[j][2]); if (!j) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]); }
        ctx.stroke();
      }
      // 投影 + 深度排序
      SP.length = 0;
      for (i = 0; i < b.length; i++) {
        var p = proj(b[i].x, b[i].y, b[i].z);
        SP.push({ i: i, x: p[0], y: p[1], z: p[2], r: drawRadius(b[i]) });
      }
      SP.sort(function (a, c) { return a.z - c.z; });
      for (var k = 0; k < SP.length; k++) {
        var s = SP[k], bb = b[s.i], bx = s.x, by = s.y, rr = s.r;
        // 光晕
        if (bb.model === 'star' || bb.model === 'neutron') {
          var gl = ctx.createRadialGradient(bx, by, rr * 0.4, bx, by, rr * 3.2);
          gl.addColorStop(0, hexA(bb.c, 0.55)); gl.addColorStop(1, hexA(bb.c, 0));
          ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(bx, by, rr * 3.2, 0, 6.2832); ctx.fill();
        }
        if (bb.model === 'bh') {
          ctx.beginPath(); ctx.arc(bx, by, rr, 0, 6.2832);
          ctx.fillStyle = '#010206'; ctx.fill();
          ctx.lineWidth = 2; ctx.strokeStyle = bb.c; ctx.stroke();
          var gl2 = ctx.createRadialGradient(bx, by, rr, bx, by, rr * 2.6);
          gl2.addColorStop(0, hexA(bb.c, 0.35)); gl2.addColorStop(1, hexA(bb.c, 0));
          ctx.fillStyle = gl2; ctx.beginPath(); ctx.arc(bx, by, rr * 2.6, 0, 6.2832); ctx.fill();
        } else {
          // 球体（受光：左上亮，右下暗）
          var g = ctx.createRadialGradient(bx - rr * 0.38, by - rr * 0.38, rr * 0.12, bx, by, rr);
          g.addColorStop(0, shade(bb.c, 1.55)); g.addColorStop(0.45, shade(bb.c, 1.0)); g.addColorStop(1, shade(bb.c, 0.28));
          ctx.beginPath(); ctx.arc(bx, by, rr, 0, 6.2832); ctx.fillStyle = g; ctx.fill();
        }
        if (s.i === LAB.sel) {
          ctx.beginPath(); ctx.arc(bx, by, rr + 5, 0, 6.2832);
          ctx.strokeStyle = 'rgba(127,192,255,.95)'; ctx.lineWidth = 1.5; ctx.stroke();
        }
        ctx.fillStyle = 'rgba(220,232,250,.92)';
        ctx.font = '600 12px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(bb.n, bx + rr + 5, by);
      }
      // 坐标轴指示器（右下角）
      (function () {
        var gx = W - 66, gy = H - 64;
        function dir(x, y, z) {
          var a1 = x * cyw - y * syw, b1 = x * syw + y * cyw;
          var b2 = b1 * cp - z * sp;
          return [a1, -b2];
        }
        var axes = [[1, 0, 0, '+x', '#ff7b7b'], [0, 1, 0, '+y', '#8fe38f'], [0, 0, 1, '+z', '#7fc0ff']];
        ctx.lineWidth = 2; ctx.font = '600 11px "Microsoft YaHei",sans-serif';
        for (var a = 0; a < 3; a++) {
          var d = dir(axes[a][0], axes[a][1], axes[a][2]);
          var ex = gx + d[0] * 30, ey = gy + d[1] * 30;
          ctx.strokeStyle = axes[a][4]; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(ex, ey); ctx.stroke();
          ctx.fillStyle = axes[a][4]; ctx.fillText(axes[a][3], ex + d[0] * 9 - 4, ey + d[1] * 9 + 4);
        }
        ctx.fillStyle = 'rgba(160,190,230,.9)'; ctx.beginPath(); ctx.arc(gx, gy, 2.5, 0, 6.2832); ctx.fill();
        ctx.fillStyle = 'rgba(110,140,180,.7)'; ctx.font = '10px "Microsoft YaHei",sans-serif';
        ctx.fillText('坐标轴', gx - 16, gy + 34);
      })();
      // 被跟踪目标处的 xyz 坐标轴图示
      (function () {
        var tx = null, ty = null, tn = null;
        if (LAB.track >= 0 && b[LAB.track]) {
          for (var q = 0; q < SP.length; q++) if (SP[q].i === LAB.track) { tx = SP[q].x; ty = SP[q].y; break; }
          tn = b[LAB.track].n;
        } else if (LAB.track === -2 && b.length) {
          var M0 = 0, sxx = 0, syy = 0, szt = 0;
          for (var q2 = 0; q2 < b.length; q2++) { M0 += b[q2].m; sxx += b[q2].m * b[q2].x; syy += b[q2].m * b[q2].y; szt += b[q2].m * b[q2].z; }
          if (M0 > 0) { var cp0 = proj(sxx / M0, syy / M0, szt / M0); tx = cp0[0]; ty = cp0[1]; tn = '系统质心'; }
        }
        if (tx === null) return;
        var L = 30;
        function av(wx, wy, wz) {
          var x1v = wx * cyw - wy * syw, y1v = wx * syw + wy * cyw;
          var y2v = y1v * cp - wz * sp;
          return [x1v * L, -y2v * L];
        }
        var AX = [[1, 0, 0, 'x', '#ff7b7b'], [0, 1, 0, 'y', '#8fe38f'], [0, 0, 1, 'z', '#7fc0ff']];
        ctx.lineWidth = 1.8; ctx.font = '600 11px "Microsoft YaHei",sans-serif';
        for (var a2 = 0; a2 < 3; a2++) {
          var dv = av(AX[a2][0], AX[a2][1], AX[a2][2]);
          var ex2 = tx + dv[0], ey2 = ty + dv[1];
          ctx.strokeStyle = AX[a2][4]; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(ex2, ey2); ctx.stroke();
          var dl = Math.hypot(dv[0], dv[1]) || 1;
          ctx.fillStyle = AX[a2][4];
          ctx.beginPath(); ctx.moveTo(ex2 + dv[0] / dl * 5, ey2 + dv[1] / dl * 5);
          ctx.lineTo(ex2 - dv[1] / dl * 3, ey2 + dv[0] / dl * 3);
          ctx.lineTo(ex2 + dv[1] / dl * 3, ey2 - dv[0] / dl * 3); ctx.closePath(); ctx.fill();
          ctx.fillText(AX[a2][3], ex2 + dv[0] / dl * 12 - 3, ey2 + dv[1] / dl * 12 + 4);
        }
        ctx.fillStyle = 'rgba(190,215,245,.9)'; ctx.font = '11px "Microsoft YaHei",sans-serif';
        ctx.fillText('跟踪: ' + tn, tx + 14, ty - 30);
      })();
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    }
    ctx.fillStyle = 'rgba(120,150,190,.75)'; ctx.font = '11px "Microsoft YaHei", sans-serif';
    ctx.fillText((LAB.dim === 2 ? '2D · 拖空白 = 平移' : '3D · 拖空白 = 旋转') + ' · 滚轮 = 缩放 · 右键拖 = 平移 · 右侧点选后可拖天体 · 双击天体 = 选择并跟踪 · 双击空白 = 取消/跟踪质心 · 箭头 = 速度方向', 12, H - 10);
    if (LAB.msg) { ctx.fillStyle = 'rgba(255,210,122,.92)'; ctx.fillText(LAB.msg, 12, 18); }
  }

  window.__labSP = SP;

  var raf = 0, lastT = 0;
  function loop(ts) {
    raf = requestAnimationFrame(loop);
    if (!LAB.open) return;
    lastT = ts;
    if (LAB.playing) {
      var pm = Math.max(1, Math.round(LAB.prec || 1));
      var n = Math.max(1, Math.round(LAB.speed)) * pm;
      var hStep = LAB.dt / pm;
      for (var i = 0; i < n; i++) step(hStep, LAB.G);
      for (var k = 0; k < LAB.bodies.length; k++) {
        var tr = LAB.bodies[k].trail;
        tr.push([LAB.bodies[k].x, LAB.bodies[k].y, LAB.bodies[k].z]);
        if (tr.length > 3000) tr.shift();
      }
      updateInfo();
      refreshLive();
    }
    if (!LAB.playing && LAB.t === 0) saveSnap();
    draw();
  }

  function updateInfo() {
    var el = document.getElementById('lab-info'); if (!el) return;
    var E = energy(LAB.bodies, LAB.G);
    var dE = Math.abs(E - LAB.E0) / Math.abs(LAB.E0 || 1);
    el.textContent = 't = ' + LAB.t.toFixed(2) + ' 天   ·   能量相对漂移 ' + dE.toExponential(2) +
      '   ·   ' + ((LAB.ord | 0) === 4 ? '4' : '6') + ' 阶 · dt = ' + (LAB.dt / Math.max(1, Math.round(LAB.prec || 1))).toPrecision(3) + ' 天 × ' + (Math.round(LAB.speed) * Math.max(1, Math.round(LAB.prec || 1))) + ' 步/帧（精度 ×' + Math.max(1, Math.round(LAB.prec || 1)) + '）' + (LAB.lastSub > 1 ? ' · 子步 ×' + LAB.lastSub : '') + '   ·   zoom ×' + LAB.zoom.toFixed(1) +
      '   ·   yaw ' + (LAB.yaw * 180 / Math.PI).toFixed(0) + '° pitch ' + (LAB.pitch * 180 / Math.PI).toFixed(0) + '°' +
      (LAB.track !== -1 ? '   ·   跟踪: ' + trackName() : '') + '   ·   ' + (LAB.dim === 2 ? '2D' : '3D') +
      (LAB.galv ? '   ·   绕银河 220 km/s' : '');
  }

  function rebuildBodyList() {
    var box = document.getElementById('lab-bodies'); if (!box) return;
    var h = '';
    for (var i = 0; i < LAB.bodies.length; i++) {
      var b = LAB.bodies[i];
      var edited = (b.baseM !== undefined && Math.abs(b.m - b.baseM) > Math.abs(b.baseM) * 1e-9 + 1e-30);
      h += '<div class="labrow' + (edited ? ' edited' : '') + (i === LAB.sel ? ' sel' : '') + '" data-row="' + i + '"><i style="background:' + b.c + '"></i><span>' + b.n + '</span>' + (i === LAB.sel ? '<span class="labtag selbar">▶ 可拖</span>' : '') + (edited ? '<span class="labtag">已改</span>' : '') + '<button data-i="' + i + '" class="labdel" title="移除">×</button></div>' +
        '<div class="labmline">质量 <input class="labm" data-i="' + i + '" value="' + massText(b.m) + '"> <span class="labunit">' + MASS_UNITS[LAB.munit].n + '</span></div>' +
        '<div class="labmline">x <input class="labx" data-i="' + i + '" value="' + b.x.toFixed(4) + '"> y <input class="laby" data-i="' + i + '" value="' + b.y.toFixed(4) + '"> z <input class="labz" data-i="' + i + '" value="' + b.z.toFixed(4) + '"> AU</div>' +
        '<div class="labmline">vx <input class="labvx" data-i="' + i + '" value="' + b.vx.toFixed(5) + '"> vy <input class="labvy" data-i="' + i + '" value="' + b.vy.toFixed(5) + '"> vz <input class="labvz" data-i="' + i + '" value="' + b.vz.toFixed(5) + '"> AU/天</div>' +
        '<div class="labmline">速度 |v| <input class="labv" data-i="' + i + '" value="' + Math.hypot(b.vx, b.vy, b.vz).toFixed(5) + '"> AU/天 <span style="color:#8fa5c8;font-size:10px">点此框后滚轮 ±5%</span></div>' +
        '<div class="labmline labrho">R = ' + (b.r * AU_KM).toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' km · ρ = ' + (densityKg(b) / 1000).toPrecision(4) + ' g/cm³</div>';
    }
    box.innerHTML = h;
    var ts = document.getElementById('lab-track');
    if (ts) {
      if (LAB.track >= LAB.bodies.length) LAB.track = -1;
      var oh = '<option value="-1">不跟踪</option><option value="-2">系统质心（质心）</option>';
      for (var t = 0; t < LAB.bodies.length; t++) oh += '<option value="' + t + '">' + LAB.bodies[t].n + '</option>';
      ts.innerHTML = oh; ts.value = String(LAB.track);
    }
    refreshLive();
  }

  function renderOrbits() {
    var ob = document.getElementById('lab-orbits');
    if (ob && !LAB.bodies.length) ob.innerHTML = '<div class="note">空白系统 · 完全自由：用「添加天体」加入第一颗（恒星 / 行星 / 黑洞 / 自定义）</div>';
    if (ob && LAB.bodies.length) {
      var prim = LAB.bodies[0];
      for (var k = 1; k < LAB.bodies.length; k++) if (LAB.bodies[k].m > prim.m) prim = LAB.bodies[k];
      var hh = '';
      for (var q = 0; q < LAB.bodies.length; q++) {
        var bb = LAB.bodies[q]; if (bb === prim) continue;
        // 参考点用「其余天体的质心」（总质量）—— 双星+行星这类系统相对最大质量天体测会让根数乱跳
        var rM = 0, rx0 = 0, ry0 = 0, rz0 = 0, rvx0 = 0, rvy0 = 0, rvz0 = 0;
        for (var q2 = 0; q2 < LAB.bodies.length; q2++) {
          var o2 = LAB.bodies[q2]; if (o2 === bb) continue;
          rM += o2.m; rx0 += o2.m * o2.x; ry0 += o2.m * o2.y; rz0 += o2.m * o2.z;
          rvx0 += o2.m * o2.vx; rvy0 += o2.m * o2.vy; rvz0 += o2.m * o2.vz;
        }
        if (!(rM > 0)) continue;
        var ref = { x: rx0 / rM, y: ry0 / rM, z: rz0 / rM, vx: rvx0 / rM, vy: rvy0 / rM, vz: rvz0 / rM, m: rM };
        var p = orbitParams(bb, ref, LAB.G); if (!p) continue;
        var s = '<b>' + bb.n + '</b>：';
        if (p.a > 0) s += 'a = ' + p.a.toFixed(3) + ' AU · e = ' + p.e.toFixed(3) + ' · i = ' + p.inc.toFixed(1) + '° · T = ' + (p.T > 365 ? (p.T / 365.25).toFixed(2) + ' 年' : p.T.toFixed(2) + ' 天') + ' · 近 ' + (p.a * (1 - p.e)).toFixed(3) + ' / 远 ' + (p.a * (1 + p.e)).toFixed(3) + ' AU';
        else s += 'a = ' + p.a.toFixed(3) + ' AU（双曲） · e = ' + p.e.toFixed(2) + ' · i = ' + p.inc.toFixed(1) + '°';
        var rl = rocheLimit(prim, bb);
        if (isFinite(rl)) {
          var dd0 = Math.hypot(bb.x - prim.x, bb.y - prim.y, bb.z - prim.z);
          s += '<br>洛希极限（' + (prim.model === 'bh' ? '潮汐半径' : rocheKind(bb)) + '）' + rl.toFixed(4) + ' AU · 当前 ' + dd0.toFixed(3) + ' AU ' + (dd0 < rl ? '<span style="color:#ff8c8c">⚠ 已进入 → 会解体</span>' : '<span style="color:#8fe38f">✓ 安全</span>');
        }
        hh += '<div class="orbitline">' + s + '</div>';
      }
      ob.innerHTML = hh || '<div class="note">（相对其余天体质心计算：a、e、i、T、近/远点）</div>';
    }
  }

  // 实时刷新：输入框数值（不重建列表 → 不影响输入与焦点）+ 轨道参数
  function refreshLive() {
    var ae = document.activeElement;
    var ins = document.querySelectorAll('#lab-bodies input[data-i]');
    for (var k = 0; k < ins.length; k++) {
      var el = ins[k]; if (el === ae) continue;
      var i = +el.getAttribute('data-i'); var b = LAB.bodies[i]; if (!b) continue;
      var cl = el.classList;
      if (cl.contains('labx')) el.value = b.x.toFixed(4);
      else if (cl.contains('laby')) el.value = b.y.toFixed(4);
      else if (cl.contains('labz')) el.value = b.z.toFixed(4);
      else if (cl.contains('labvx')) el.value = b.vx.toFixed(5);
      else if (cl.contains('labvy')) el.value = b.vy.toFixed(5);
      else if (cl.contains('labvz')) el.value = b.vz.toFixed(5);
      else if (cl.contains('labv')) el.value = Math.hypot(b.vx, b.vy, b.vz).toFixed(5);
      else if (cl.contains('labm')) el.value = massText(b.m);
    }
    if (document.getElementById('lab-orbits')) renderOrbits();
  }


  function syncUI() {
    var gw = document.getElementById('lab-galv-wrap'); if (gw) gw.style.display = LAB.key === 'solar-system' ? 'block' : 'none';
    var sel = document.getElementById('lab-preset'); if (sel) sel.value = LAB.key;
    var pb = document.getElementById('lab-play'); if (pb) pb.textContent = LAB.playing ? '⏸ 暂停' : '▶ 播放';
    rebuildBodyList(); updateInfo();
  }

  function openLab() {
    var p = document.getElementById('labpage'); if (!p) return;
    p.hidden = false; LAB.open = true;
    sizeCanvas();
    if (!LAB.bodies.length) initPreset(LAB.key);
    syncUI(); draw();
    if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(loop); }
  }
  function closeLab() {
    var p = document.getElementById('labpage'); if (!p) return;
    p.hidden = true; LAB.open = false; LAB.playing = false; syncUI();
  }

  function init() {
    cv = document.getElementById('labcv'); if (!cv) return;
    ctx = cv.getContext('2d');
    var btn = document.getElementById('btn-lab'); if (btn) btn.addEventListener('click', openLab);
    document.getElementById('lab-close').addEventListener('click', closeLab);
    document.getElementById('lab-preset').addEventListener('change', function () { initPreset(this.value); syncUI(); draw(); });
    var galvCb = document.getElementById('lab-galv');
    if (galvCb) galvCb.addEventListener('change', function () {
      var on = this.checked;
      if (LAB.key !== 'solar-system') { this.checked = false; return; }
      var dv = on ? VGAL : -VGAL;
      for (var i = 0; i < LAB.bodies.length; i++) LAB.bodies[i].vy += dv;
      LAB.galv = on;
      LAB.track = on ? -2 : -1;
      LAB.E0 = energy(LAB.bodies, LAB.G);
      LAB.msg = on ? ('已给全部天体加 绕银河公转速度 220 km/s（= ' + VGAL.toFixed(4) + ' AU/天，+y）→ 太阳系整体漂移；自动跟踪 → 系统质心')
                   : '已取消绕银河公转速度（−y 方向抵消）';
      view = null; computeView(); syncUI(); draw();
    });
    document.getElementById('lab-play').addEventListener('click', function () { if (!LAB.playing && LAB.t === 0) saveSnap(); LAB.playing = !LAB.playing; syncUI(); });
    document.getElementById('lab-reset').addEventListener('click', function () { initPreset(LAB.key); syncUI(); draw(); });
    document.getElementById('lab-speed').addEventListener('input', function () { LAB.speed = +this.value; updateInfo(); });
    var precEl = document.getElementById('lab-prec');
    if (precEl) {
      LAB.prec = Math.max(1, Math.round(+precEl.value || 1));
      precEl.addEventListener('change', function () { LAB.prec = Math.max(1, Math.round(+this.value || 1)); predCache.key = ''; updateInfo(); });
    }
    var ordEl = document.getElementById('lab-ord');
    if (ordEl) {
      LAB.ord = (+ordEl.value === 4) ? 4 : 6;
      ordEl.addEventListener('change', function () { LAB.ord = (+this.value === 4) ? 4 : 6; predCache.key = ''; updateInfo(); });
    }

    document.getElementById('lab-bodies').addEventListener('change', function (e) {
      var el = e.target;
      if (!el || !el.classList) return;
      var i = +el.getAttribute('data-i'); var b = LAB.bodies[i]; if (!b) return;
      var v = parseFloat(el.value);
      if (el.classList.contains('labm')) {
        var mm = v / MASS_UNITS[LAB.munit].f;
        if (!isFinite(mm) || mm <= 0) { alert('质量要 > 0'); el.value = massText(b.m); return; }
        b.m = mm;
        LAB.msg = b.n + ' 质量 → ' + massText(mm) + ' ' + MASS_UNITS[LAB.munit].n + '（已改）';
      } else if (el.classList.contains('labx')) { if (isFinite(v)) { b.x = v; b.trail = []; } }
      else if (el.classList.contains('laby')) { if (isFinite(v)) { b.y = v; b.trail = []; } }
      else if (el.classList.contains('labz')) { if (isFinite(v)) { b.z = v; b.trail = []; } }
      else if (el.classList.contains('labvx')) { if (isFinite(v)) b.vx = v; }
      else if (el.classList.contains('labvy')) { if (isFinite(v)) b.vy = v; }
      else if (el.classList.contains('labvz')) { if (isFinite(v)) b.vz = v; }
      else if (el.classList.contains('labv')) { if (isFinite(v) && v >= 0) { var cs = Math.hypot(b.vx, b.vy, b.vz); if (cs < 1e-12) { b.vx = v; b.vy = 0; b.vz = 0; } else { b.vx *= v / cs; b.vy *= v / cs; b.vz *= v / cs; } b.trail = []; } }
      LAB.E0 = energy(LAB.bodies, LAB.G);
      syncUI(); draw();
    });
    document.getElementById('lab-bodies').addEventListener('click', function (e) {
      var del = e.target.closest ? e.target.closest('.labdel') : null;
      if (del) {
        var i = +del.getAttribute('data-i');
        LAB.bodies.splice(i, 1);
        if (LAB.sel === i) LAB.sel = -1; else if (LAB.sel > i) LAB.sel--;
        if (LAB.track === i) LAB.track = -1; else if (LAB.track > i) LAB.track--;
        LAB.E0 = energy(LAB.bodies, LAB.G); view = null; computeView(); syncUI(); draw();
        return;
      }
      var row = e.target.closest ? e.target.closest('.labrow') : null;
      if (row && row.getAttribute('data-row') != null) {
        LAB.sel = +row.getAttribute('data-row');
        LAB.msg = '已选中 ' + (LAB.bodies[LAB.sel] ? LAB.bodies[LAB.sel].n : '') + ' → 现在可在画布上拖动它';
        syncUI(); draw();
      }
    });

    var modelSel = document.getElementById('lab-model');
    LAB.pendingM = (MODELS[modelSel.value] || MODELS.earth).m;
    document.getElementById('lab-m').value = massText(LAB.pendingM);
    document.getElementById('lab-munit').textContent = MASS_UNITS[LAB.munit].n;
    if (modelSel) modelSel.addEventListener('change', function () {
      var M = MODELS[this.value];
      if (M && this.value !== 'custom') { LAB.pendingM = M.m; document.getElementById('lab-m').value = massText(LAB.pendingM); }
    });
    document.getElementById('lab-m').addEventListener('input', function () {
      var v = parseFloat(this.value);
      if (isFinite(v) && v > 0) LAB.pendingM = v / MASS_UNITS[LAB.munit].f;
    });
    var unitSel = document.getElementById('lab-unit');
    if (unitSel) unitSel.addEventListener('change', function () {
      LAB.munit = this.value;
      document.getElementById('lab-munit').textContent = MASS_UNITS[LAB.munit].n;
      document.getElementById('lab-m').value = massText(LAB.pendingM);
      syncUI(); draw();
    });
    var trk = document.getElementById('lab-track');
    if (trk) trk.addEventListener('change', function () {
      LAB.track = +this.value;
      LAB.panx = 0; LAB.pany = 0; view = null; computeView();
      LAB.msg = LAB.track === -1 ? '取消自动跟踪' : '自动跟踪：' + trackName();
      syncUI(); draw();
    });
    function setViewPreset(yw, pt) {
      LAB.yaw = yw; LAB.pitch = pt; LAB.panx = 0; LAB.pany = 0; LAB.zoom = 1;
      view = null; computeView(); draw(); updateInfo();
    }
    function setDim(d) {
      LAB.dim = d;
      if (d === 2) {
        for (var i = 0; i < LAB.bodies.length; i++) {
          var bb = LAB.bodies[i]; bb.z = 0; bb.vz = 0;
          for (var j = 0; j < bb.trail.length; j++) bb.trail[j][2] = 0;
        }
        LAB.yaw = 0; LAB.pitch = 0;
      } else { LAB.yaw = 0.7; LAB.pitch = 0.5; }
      LAB.panx = 0; LAB.pany = 0; LAB.zoom = 1; view = null; computeView();
      var db = document.getElementById('lab-dim'); if (db) db.textContent = d === 2 ? '切到 3D' : '切到 2D';
      LAB.msg = d === 2 ? '2D 模式：z = 0、vz = 0（俯视；拖空白 = 平移）' : '3D 模式：拖空白 = 旋转视角';
      syncUI(); draw(); updateInfo();
    }
    var dimBtn = document.getElementById('lab-dim');
    if (dimBtn) dimBtn.addEventListener('click', function () { setDim(LAB.dim === 2 ? 3 : 2); });
    var vb1;
    if ((vb1 = document.getElementById('lab-iso'))) vb1.addEventListener('click', function () { if (LAB.dim === 2) { LAB.dim = 3; document.getElementById('lab-dim').textContent = '切到 2D'; } setViewPreset(0.7, 0.5); });
    if ((vb1 = document.getElementById('lab-top'))) vb1.addEventListener('click', function () { setViewPreset(0, 0); });
    if ((vb1 = document.getElementById('lab-side'))) vb1.addEventListener('click', function () { if (LAB.dim === 2) { LAB.dim = 3; document.getElementById('lab-dim').textContent = '切到 2D'; } setViewPreset(0, -1.45); });
    var fitBtn = document.getElementById('lab-fit');
    if (fitBtn) fitBtn.addEventListener('click', function () { LAB.zoom = 1; LAB.panx = 0; LAB.pany = 0; LAB.yaw = 0.7; LAB.pitch = 0.5; view = null; computeView(); draw(); });
    var homeBtn = document.getElementById('lab-home');
    if (homeBtn) homeBtn.addEventListener('click', function () { LAB.zoom = 1; LAB.panx = 0; LAB.pany = 0; LAB.yaw = 0.7; LAB.pitch = 0.5; view = null; computeView(); draw(); });

    // 给定相对位置 (dx,dy)、a、e、μ、方向、倾角 → 该椭圆在「当前位置」应在的速度
    //    vis-viva + 真近点角：h=√(μp)，v_r=(μ/h)e sinν，v_t=h/r；r 须在 [a(1−e), a(1+e)]
    function velFromAE(dx, dy, a, e, mu, dir, incd) {
      var rr = Math.hypot(dx, dy);
      if (!(rr > 0)) return null;
      var rp = a * (1 - e), ra = a * (1 + e);
      if (rr < rp * (1 - 1e-6) || rr > ra * (1 + 1e-6)) return null;
      var p = a * (1 - e * e), h = Math.sqrt(mu * p);
      var vr = 0, vt = h / rr;
      if (e > 1e-12) {
        var cosv = (p / rr - 1) / e; cosv = Math.max(-1, Math.min(1, cosv));
        vr = mu / h * e * Math.sqrt(Math.max(0, 1 - cosv * cosv));
      }
      var sgn = dir >= 0 ? 1 : -1;
      vr *= sgn; vt *= sgn;
      var ux = dx / rr, uy = dy / rr;
      var vxp = vr * ux - vt * uy, vyp = vr * uy + vt * ux;
      var v = Math.hypot(vxp, vyp), ic = incd * Math.PI / 180;
      return { vx: vxp * Math.cos(ic), vy: vyp * Math.cos(ic), vz: Math.sin(ic) * v * sgn, v: v, rr: rr, rp: rp, ra: ra };
    }
    // 旧行为（勾选「改位置」时）：把位置改到近点 r_p = a(1−e)（方向沿当前方位角），给近点速度
    function apsisState(dx, dy, a, e, mu, dir, incd) {
      var rr = Math.hypot(dx, dy), th = rr > 1e-9 ? Math.atan2(dy, dx) : 0;
      var rp = a * (1 - e), ic = incd * Math.PI / 180;
      var v = Math.sqrt(mu * (1 + e) / (a * (1 - e)));
      return { rp: rp, th: th, v: v, x: rp * Math.cos(th), y: rp * Math.sin(th),
               vx: -Math.sin(th) * Math.cos(ic) * v * dir, vy: Math.cos(th) * Math.cos(ic) * v * dir, vz: Math.sin(ic) * v * dir };
    }
    function orbitFromAE() {
      var b = LAB.bodies; if (!b.length) return;
      var prim = b[0]; for (var i = 1; i < b.length; i++) if (b[i].m > prim.m) prim = b[i];
      var a = parseFloat(document.getElementById('lab-a').value);
      var e = parseFloat(document.getElementById('lab-e').value);
      var incd = parseFloat(document.getElementById('lab-i') ? document.getElementById('lab-i').value : '0'); if (!isFinite(incd)) incd = 0;
      if (LAB.dim === 2) incd = 0;
      if (!(a > 0) || !isFinite(e) || e < 0 || e >= 1) { alert('要求 a > 0，0 ≤ e < 1'); return; }
      var dir = parseFloat(document.getElementById('lab-dir').value) || 1;
      var x0 = parseFloat(document.getElementById('lab-x').value), y0 = parseFloat(document.getElementById('lab-y').value);
      if (!isFinite(x0)) x0 = prim.x + a * (1 - e);
      if (!isFinite(y0)) y0 = prim.y;
      var dx = x0 - prim.x, dy = y0 - prim.y, rr = Math.hypot(dx, dy);
      var mu = LAB.G * (prim.m + LAB.pendingM);
      var movePos = !!(document.getElementById('lab-orbit-move') && document.getElementById('lab-orbit-move').checked);
      if (movePos) {
        var ap = apsisState(dx, dy, a, e, mu, dir, incd);
        document.getElementById('lab-x').value = (prim.x + ap.x).toFixed(4);
        document.getElementById('lab-y').value = (prim.y + ap.y).toFixed(4);
        if (document.getElementById('lab-z')) document.getElementById('lab-z').value = prim.z.toFixed(4);
        document.getElementById('lab-vx').value = ap.vx.toFixed(5);
        document.getElementById('lab-vy').value = ap.vy.toFixed(5);
        if (document.getElementById('lab-vz')) document.getElementById('lab-vz').value = ap.vz.toFixed(5);
        LAB.msg = '按 a=' + a + ' AU, e=' + e + ', i=' + incd + '°：已移到近点 r_p=' + ap.rp.toFixed(3) + ' AU，v_p=' + ap.v.toFixed(5) + ' AU/天（' + (dir > 0 ? '顺行' : '逆行') + '，改位置）';
        draw();
        return;
      }
      var sol = velFromAE(dx, dy, a, e, mu, dir, incd);
      if (!sol) {
        alert('当前位置 r = ' + rr.toFixed(3) + ' AU 不在 a=' + a + ', e=' + e + ' 的椭圆范围 [' + (a * (1 - e)).toFixed(3) + ', ' + (a * (1 + e)).toFixed(3) + '] AU 内。\n位置不变：请改 a / e，或把 x / y 改到该范围内（或勾选「改位置」）。');
        return;
      }
      // 不改 x / y / z（初始位置保持）——只把按 a/e 算出的速度填进 vx/vy/vz
      document.getElementById('lab-vx').value = sol.vx.toFixed(5);
      document.getElementById('lab-vy').value = sol.vy.toFixed(5);
      if (document.getElementById('lab-vz')) document.getElementById('lab-vz').value = sol.vz.toFixed(5);
      LAB.msg = '按 a=' + a + ' AU, e=' + e + ', i=' + incd + '°：当前位置 r=' + rr.toFixed(4) + ' AU 不变，|v|=' + sol.v.toFixed(5) + ' AU/天（' + (dir > 0 ? '顺行' : '逆行') + '）';
      draw();
    }
    var rwBtn = document.getElementById('lab-rewind');
    if (rwBtn) rwBtn.addEventListener('click', rewindLab);
    var orbBtn = document.getElementById('lab-orbit');
    if (orbBtn) orbBtn.addEventListener('click', orbitFromAE);
    function orbitApplySelected() {
      var i = LAB.sel, b = LAB.bodies;
      if (i < 0 || !b[i]) { alert('先在右侧列表选中一个天体（或双击它）'); return; }
      var me = b[i], prim = null;
      for (var k = 0; k < b.length; k++) if (k !== i && (!prim || b[k].m > prim.m)) prim = b[k];
      if (!prim) { alert('需要至少 2 个天体（先添加一颗中心天体）'); return; }
      var a = parseFloat(document.getElementById('lab-a').value), e = parseFloat(document.getElementById('lab-e').value);
      var incd = parseFloat(document.getElementById('lab-i').value); if (!isFinite(incd)) incd = 0;
      if (LAB.dim === 2) incd = 0;
      if (!(a > 0) || !isFinite(e) || e < 0 || e >= 1) { alert('要求 a > 0，0 ≤ e < 1'); return; }
      var dir = parseFloat(document.getElementById('lab-dir').value) || 1;
      var dx = me.x - prim.x, dy = me.y - prim.y, rr = Math.hypot(dx, dy);
      var mu = LAB.G * (prim.m + me.m);
      var movePos = !!(document.getElementById('lab-orbit-move') && document.getElementById('lab-orbit-move').checked);
      if (movePos) {
        var ap = apsisState(dx, dy, a, e, mu, dir, incd);
        me.x = prim.x + ap.x; me.y = prim.y + ap.y; me.z = prim.z;
        me.vx = ap.vx; me.vy = ap.vy; me.vz = ap.vz;
        me.trail = []; LAB.E0 = energy(LAB.bodies, LAB.G);
        LAB.msg = me.n + ' ← 按 a=' + a + ' AU, e=' + e + ', i=' + incd + '°（已移到近点 r_p=' + ap.rp.toFixed(3) + ' AU · v_p=' + ap.v.toFixed(5) + ' AU/天 · ' + (dir > 0 ? '顺行' : '逆行') + '）';
        syncUI(); draw();
        return;
      }
      var sol = velFromAE(dx, dy, a, e, mu, dir, incd);
      if (!sol) {
        alert(me.n + ' 当前位置 r = ' + rr.toFixed(4) + ' AU 不在 a=' + a + ', e=' + e + ' 的椭圆范围 [' + (a * (1 - e)).toFixed(3) + ', ' + (a * (1 + e)).toFixed(3) + '] AU 内。\n位置不变：请改 a / e，或先拖到合适位置（或勾选「改位置」）。');
        return;
      }
      // 不改位置（x/y/z 保持）——按当前位置套 a/e/i 求速度
      me.vx = sol.vx; me.vy = sol.vy; me.vz = sol.vz;
      me.trail = []; LAB.E0 = energy(LAB.bodies, LAB.G);
      LAB.msg = me.n + ' ← 按 a=' + a + ' AU, e=' + e + ', i=' + incd + '°（位置不变 · |v|=' + sol.v.toFixed(5) + ' AU/天 · ' + (dir > 0 ? '顺行' : '逆行') + '）';
      syncUI(); draw();
    }
    var orbApply = document.getElementById('lab-orbit-apply');
    if (orbApply) orbApply.addEventListener('click', orbitApplySelected);
    var predSel = document.getElementById('lab-pred');
    var predOn = document.getElementById('lab-pred-on');
    if (predSel) predSel.addEventListener('change', function () { if (predOn && predOn.checked) LAB.pred = +this.value || 365; predCache.key = ''; draw(); });
    if (predOn) predOn.addEventListener('change', function () { LAB.pred = this.checked ? (+(predSel ? predSel.value : 365) || 365) : 0; predCache.key = ''; draw(); });
    var vsVal = document.getElementById('lab-vs-val');
    function vsShow() { if (vsVal) vsVal.textContent = '×' + (LAB.vscale || 1).toFixed(2); }
    var vsUp = document.getElementById('lab-vs-up'), vsDown = document.getElementById('lab-vs-down');
    if (vsUp) vsUp.addEventListener('click', function () { LAB.vscale = Math.min(50, Math.round((LAB.vscale || 1) * 1.25 * 100) / 100); vsShow(); draw(); });
    if (vsDown) vsDown.addEventListener('click', function () { LAB.vscale = Math.max(0.1, Math.round((LAB.vscale || 1) / 1.25 * 100) / 100); vsShow(); draw(); });
    vsShow();
    // 点中速度数据框（vx / vy / vz / 速度 |v|）后：滚轮 ±5% 调速度大小（方向不变，不重建列表 → 焦点保留）
    document.addEventListener('wheel', function (e) {
      if (!LAB.open) return;
      var ae = document.activeElement;
      if (!ae || !ae.classList || !ae.closest || !ae.closest('#labpage')) return;
      if (!(ae.classList.contains('labv') || ae.classList.contains('labvx') || ae.classList.contains('labvy') || ae.classList.contains('labvz'))) return;
      var i = +ae.getAttribute('data-i'); var b = LAB.bodies[i]; if (!b) return;
      e.preventDefault();
      var sp = Math.hypot(b.vx, b.vy, b.vz);
      var f = e.deltaY < 0 ? 1.05 : 1 / 1.05;
      if (sp < 1e-12) { if (f > 1) { b.vx = 0.0172; b.vy = 0; b.vz = 0; sp = 0.0172; } }
      else { b.vx *= f; b.vy *= f; b.vz *= f; sp *= f; }
      b.trail = [];
      LAB.E0 = energy(LAB.bodies, LAB.G);
      // 先更新焦点框本身（refreshLive 会跳过 activeElement），再全量刷新其它字段 + 轨道参数
      if (ae.classList.contains('labv')) ae.value = sp.toFixed(5);
      else if (ae.classList.contains('labvx')) ae.value = b.vx.toFixed(5);
      else if (ae.classList.contains('labvy')) ae.value = b.vy.toFixed(5);
      else if (ae.classList.contains('labvz')) ae.value = b.vz.toFixed(5);
      refreshLive();
      LAB.msg = b.n + ' 速度 → ' + sp.toFixed(5) + ' AU/天（滚轮 ±5%/格，方向不变）';
      updateInfo(); draw();
    }, { passive: false });
    window.__labGetPred = getPrediction; window.__labVelH = function () { return velH; };
    ['lab-a', 'lab-e', 'lab-i', 'lab-dir'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('change', orbitFromAE);
    });

    function addAt(x, y, z) {
      var mv = modelSel ? modelSel.value : 'earth';
      var M = MODELS[mv] || MODELS.earth;
      var vx = parseFloat(document.getElementById('lab-vx').value); if (!isFinite(vx)) vx = 0;
      var vy = parseFloat(document.getElementById('lab-vy').value); if (!isFinite(vy)) vy = 0;
      var vz = parseFloat(document.getElementById('lab-vz').value); if (!isFinite(vz)) vz = 0;
      if (LAB.dim === 2) { z = 0; vz = 0; }
      var mm = LAB.pendingM;
      if (!isFinite(mm) || mm <= 0) { alert('质量要 > 0'); return; }
      // ---- 防重叠：候选位置与已有天体太近 → 绕中心天体错开 45° 直到空位 ----
      var shifted = false;
      if (LAB.bodies.length) {
        var pi = 0; for (var k = 1; k < LAB.bodies.length; k++) if (LAB.bodies[k].m > LAB.bodies[pi].m) pi = k;
        var pcx = LAB.bodies[pi].x, pcy = LAB.bodies[pi].y;
        var sep = 0.05;
        var overlapAt = function (xx, yy, zz) {
          for (var q = 0; q < LAB.bodies.length; q++) {
            var ob = LAB.bodies[q];
            if (Math.hypot(ob.x - xx, ob.y - yy, ob.z - zz) < Math.max(sep, ob.r + M.r)) return true;
          }
          return false;
        };
        if (overlapAt(x, y, z)) {
          var rr0 = Math.hypot(x - pcx, y - pcy); if (!(rr0 > 1e-9)) rr0 = 2;
          var th0 = Math.atan2(y - pcy, x - pcx);
          for (var t = 1; t <= 24; t++) {
            var th1 = th0 + t * Math.PI / 4;
            var nx = pcx + rr0 * Math.cos(th1), ny = pcy + rr0 * Math.sin(th1);
            if (!overlapAt(nx, ny, z)) { x = nx; y = ny; shifted = true; break; }
          }
        }
      }
      var label = M.n + ' ' + (LAB.bodies.length + 1);
      LAB.bodies.push({ n: label, model: mv, m: mm, baseM: mm, r: M.r, x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, c: M.c, trail: [] });
      LAB.sel = LAB.bodies.length - 1;
      LAB.E0 = energy(LAB.bodies, LAB.G);
      // 自定义预设：下一颗默认 = 同一半径、方位 +45°（反复点「添加」自动错开角度）
      var xi = document.getElementById('lab-x'), yi = document.getElementById('lab-y');
      if (LAB.key === 'custom' && xi && yi) {
        if (LAB.bodies.length === 1) { xi.value = '2'; yi.value = '0'; }
        else {
          var pc = LAB.bodies[0]; for (var kk = 1; kk < LAB.bodies.length; kk++) if (LAB.bodies[kk].m > pc.m) pc = LAB.bodies[kk];
          var lr = Math.hypot(x - pc.x, y - pc.y) || 2;
          var nth = Math.atan2(y - pc.y, x - pc.x) + Math.PI / 4;
          xi.value = (pc.x + lr * Math.cos(nth)).toFixed(2);
          yi.value = (pc.y + lr * Math.sin(nth)).toFixed(2);
        }
      }
      LAB.msg = '已添加 ' + label + ' @ (' + x.toFixed(2) + ', ' + y.toFixed(2) + ')' + (shifted ? '（位置重叠 → 已错开角度）' : '') + (LAB.key === 'custom' && xi ? ' · 下一颗默认 (' + xi.value + ', ' + yi.value + ')' : '');
      syncUI(); draw();
    }

    document.getElementById('lab-add').addEventListener('click', function () {
      var x = parseFloat(document.getElementById('lab-x').value), y = parseFloat(document.getElementById('lab-y').value);
      var z = parseFloat(document.getElementById('lab-z') ? document.getElementById('lab-z').value : '0'); if (!isFinite(z)) z = 0;
      if (!isFinite(x) || !isFinite(y)) { alert('x / y 要填数字（AU）'); return; }
      addAt(x, y, z);
    });

    // ---- 画布交互：拖空白 = 旋转；拖选中天体 = 移动；右键 = 平移；滚轮 = 缩放 ----
    var drag = null;
    function hitBody(mx, my) {
      // 天体重叠时优先「后加入的」（index 更大者）
      var best = -1;
      for (var i = 0; i < SP.length; i++) {
        var d = Math.hypot(SP[i].x - mx, SP[i].y - my);
        if (d <= Math.max(SP[i].r, 8) + 4 && SP[i].i > best) best = SP[i].i;
      }
      return best;
    }
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    cv.addEventListener('dblclick', function (e) {
      var r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      var hit = hitBody(mx, my);
      if (hit >= 0) {
        LAB.sel = hit;
        if (LAB.track === hit) { LAB.track = -1; LAB.msg = '取消跟踪：' + LAB.bodies[hit].n; }
        else { LAB.track = hit; LAB.msg = '跟踪天体：' + LAB.bodies[hit].n; }
      } else {
        if (LAB.track !== -1) { LAB.track = -1; LAB.msg = '取消跟踪（双击空白）'; }
        else { LAB.track = -2; LAB.msg = '跟踪系统质心（双击空白）'; }
      }
      LAB.panx = 0; LAB.pany = 0; view = null; computeView();
      syncUI(); draw();
      e.preventDefault();
    });
    cv.addEventListener('pointerdown', function (e) {
      // 点击画布开始拖动前：把焦点从输入框移开（否则 refreshLive 会跳过 activeElement → 坐标框不更新）
      if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur) document.activeElement.blur();
      var r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      if (e.button === 2 || e.shiftKey) { drag = { pan: true, x: e.clientX, y: e.clientY, px: LAB.panx, py: LAB.pany }; cv.setPointerCapture(e.pointerId); return; }
      if (velH && Math.hypot(mx - velH.x, my - velH.y) <= 13) {
        var _sb = LAB.bodies[LAB.sel];
        drag = { vel: true, bx: velH.bx, by: velH.by, speed: _sb ? Math.hypot(_sb.vx, _sb.vy, _sb.vz) : 0, wasPlaying: LAB.playing };
        LAB.playing = false; LAB.msg = '拖动箭头圆点 → 改方向 + 拉伸变速（实时）· 点速度框后滚轮也可调';
        cv.style.cursor = 'grabbing'; cv.setPointerCapture(e.pointerId); draw(); return;
      }
      var hit = hitBody(mx, my);
      if (hit >= 0 && hit === LAB.sel) {
        drag = { body: hit, lx: e.clientX, ly: e.clientY, wasPlaying: LAB.playing };
        LAB.playing = false; LAB.msg = '拖动 ' + LAB.bodies[hit].n + ' …';
        cv.style.cursor = 'grabbing';
        cv.setPointerCapture(e.pointerId);
        return;
      }
      if (hit >= 0 && hit !== LAB.sel) {
        LAB.msg = '先在右侧列表点选「' + LAB.bodies[hit].n + '」，再拖动它'; draw(); return;
      }
      if (LAB.dim === 2) drag = { pan: true, x: e.clientX, y: e.clientY, px: LAB.panx, py: LAB.pany };
      else drag = { rot: true, x: e.clientX, y: e.clientY, yaw: LAB.yaw, pitch: LAB.pitch };
      cv.style.cursor = 'grabbing';
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', function (e) {
      if (!drag) {
        var rH = cv.getBoundingClientRect(), hx = e.clientX - rH.left, hy = e.clientY - rH.top;
        if (velH) cv.style.cursor = Math.hypot(hx - velH.x, hy - velH.y) <= 13 ? 'grab' : '';
        return;
      }
      if (drag.vel) {
        var rV = cv.getBoundingClientRect(), mxV = e.clientX - rV.left, myV = e.clientY - rV.top;
        var vb2 = LAB.bodies[LAB.sel]; if (!vb2) return;
        var ddx = mxV - drag.bx, ddy = myV - drag.by, dlen = Math.hypot(ddx, ddy);
        if (dlen < 1e-9) return;
        var uxr = ddx / dlen, uyr = ddy / dlen;
        var vsl = Math.max(0.1, Math.min(50, LAB.vscale || 1));
        var vRef2 = velocityRef();
        // 屏幕内允许的最大线长（与 draw 的夹紧一致）
        var tE = 1e9;
        if (uxr > 1e-9) tE = Math.min(tE, (W - 14 - drag.bx) / uxr);
        if (uxr < -1e-9) tE = Math.min(tE, (14 - drag.bx) / uxr);
        if (uyr > 1e-9) tE = Math.min(tE, (H - 14 - drag.by) / uyr);
        if (uyr < -1e-9) tE = Math.min(tE, (14 - drag.by) / uyr);
        var eff = Math.min(dlen, Math.max(10, tE));
        // 反解：len = 24 + 46·比例·√(|v|/vRef) → |v| = vRef·((len−24)/(46·比例))²
        var spd = eff <= 24 ? 0 : vRef2 * Math.pow((eff - 24) / (46 * vsl), 2);
        var cywv = Math.cos(LAB.yaw), sywv = Math.sin(LAB.yaw), cpv = Math.cos(LAB.pitch), spv = Math.sin(LAB.pitch);
        if (spd <= 0) { vb2.vx = 0; vb2.vy = 0; vb2.vz = 0; }
        else {
          var a1 = uxr * spd, b2v = -uyr * spd;
          vb2.vx = a1 * cywv + b2v * sywv * cpv;
          vb2.vy = -a1 * sywv + b2v * cywv * cpv;
          vb2.vz = -b2v * spv;
          if (LAB.dim === 2) vb2.vz = 0;
        }
        vb2.trail = [];
        LAB.E0 = energy(LAB.bodies, LAB.G);
        LAB.msg = vb2.n + ' 方向/速度 → vx=' + vb2.vx.toFixed(5) + ' vy=' + vb2.vy.toFixed(5) + ' vz=' + vb2.vz.toFixed(5) + '（|v|=' + spd.toFixed(5) + ' AU/天）';
        refreshLive(); updateInfo(); draw();
        return;
      }
      if (drag.pan) { LAB.panx = drag.px + e.clientX - drag.x; LAB.pany = drag.py + e.clientY - drag.y; return; }
      if (drag.rot) {
        LAB.yaw = drag.yaw + (e.clientX - drag.x) * 0.008;
        LAB.pitch = Math.max(-1.45, Math.min(1.45, drag.pitch + (e.clientY - drag.y) * 0.008));
        return;
      }
      if (drag.body !== undefined) {
        var b = LAB.bodies[drag.body]; if (!b) return;
        if (!view) computeView();
        var sc = view.base * LAB.zoom;
        var dxs = e.clientX - drag.lx, dys = e.clientY - drag.ly;
        drag.lx = e.clientX; drag.ly = e.clientY;
        var cyw = Math.cos(LAB.yaw), syw = Math.sin(LAB.yaw), cp = Math.cos(LAB.pitch), sp = Math.sin(LAB.pitch);
        b.x += (dxs * cyw - dys * cp * syw) / sc;
        b.y += (-dxs * syw - dys * cp * cyw) / sc;
        b.z += (dys * sp) / sc;
        b.trail = [];
        LAB.msg = '拖动 ' + b.n + ' → x=' + b.x.toFixed(3) + ' y=' + b.y.toFixed(3) + ' z=' + b.z.toFixed(3) + ' AU';
        refreshLive();
        return;
      }
    });
    cv.addEventListener('pointerup', function (e) {
      if (!drag) return;
      if (drag.vel) {
        var vb3 = LAB.bodies[LAB.sel];
        if (vb3) LAB.msg = vb3.n + ' 速度已改 → vx=' + vb3.vx.toFixed(5) + ', vy=' + vb3.vy.toFixed(5) + ', vz=' + vb3.vz.toFixed(5) + ' AU/天';
        LAB.E0 = energy(LAB.bodies, LAB.G); LAB.playing = !!drag.wasPlaying; syncUI();
        drag = null; cv.style.cursor = ''; return;
      }
      if (drag.body !== undefined) {
        var b = LAB.bodies[drag.body];
        if (b) { LAB.E0 = energy(LAB.bodies, LAB.G); LAB.msg = b.n + ' 已移动 → x=' + b.x.toFixed(3) + ', y=' + b.y.toFixed(3) + ', z=' + b.z.toFixed(3) + ' AU'; }
        LAB.playing = !!drag.wasPlaying;
        syncUI();
      }
      drag = null;
      cv.style.cursor = '';
    });
    cv.addEventListener('wheel', function (e) {
      e.preventDefault();
      var r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      var nz = Math.max(0.25, Math.min(60, LAB.zoom * Math.exp(-e.deltaY * 0.0012)));
      var f = nz / LAB.zoom;
      LAB.zoom = nz;
      LAB.panx = mx - W / 2 - (mx - W / 2 - LAB.panx) * f;
      LAB.pany = my - H / 2 - (my - H / 2 - LAB.pany) * f;
      updateInfo();
    }, { passive: false });

    window.addEventListener('resize', function () { if (LAB.open) { sizeCanvas(); view = null; computeView(); draw(); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && LAB.open) closeLab(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
