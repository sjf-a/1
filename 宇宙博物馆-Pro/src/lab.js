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
    key: 'sun-earth', G: G_AU, dt: 0.02, t: 0, playing: false, speed: 8, prec: 8, ord: 6,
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
        var a = 2.8, vp = Math.sqrt(G_AU * (m1 + m2) / a), inc = 0.35;   // 4.5 AU（双星间距 1 AU）才够稳；2.8 AU 会被双星散射
        var A = body('star', 'A 星', x1, 0, 0, 0, -v1, 0, m1);
        var B = body('star', 'B 星', x2, 0, 0, 0, v2, 0, m2); B.c = '#ff9c6a'; B.size = 9;
        var P = body('earth', '行星', a, 0, 0, 0, vp * Math.cos(inc), vp * Math.sin(inc), 1e-5);   // 切向速度（轨道倾角 inc）   // 切向速度（轨道倾角 inc）：原先写成 (vp cos, vp sin) 是径向速度 → 抛物线飞走、根数乱跳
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
    'earth-moon': {
      G: G_AU, dt: 0.005, label: '地球 + 月球（地月系统）',
      mk: function () {
        var me = 3.0035e-6, mm = 3.694e-8, r = 384400 / AU_KM;
        var v = Math.sqrt(G_AU * (me + mm) / r);
        var E = body('earth', '地球', -r * mm / (me + mm), 0, 0, 0, -v * mm / (me + mm), 0, me);
        var M = body('earth', '月球', r * me / (me + mm), 0, 0, 0, v * me / (me + mm), 0, mm);
        M.r = 1737 / AU_KM; M.c = '#cfcfcf'; M.size = 3; M.n = '月球';
        return [E, M];
      }
    },
    'trappist1': {
      G: G_AU, dt: 0.01, label: 'TRAPPIST-1 · 七颗行星',
      mk: function () {
        var ms = 0.0898, me = 3.0035e-6;
        var pl = [['b', 0.01154, 1.374, '#d9a066', 2.6], ['c', 0.01580, 1.308, '#d9b380', 2.8],
                  ['d', 0.02227, 0.388, '#c9c9d9', 2.2], ['e', 0.02925, 0.692, '#7fc0ff', 2.5],
                  ['f', 0.03849, 1.039, '#8fd8c8', 2.7], ['g', 0.04683, 1.321, '#9fd08a', 2.9],
                  ['h', 0.06189, 0.326, '#b0c8ff', 2.2]];
        var b = [body('star', 'TRAPPIST-1', 0, 0, 0, 0, 0, 0, ms)];
        b[0].c = '#ff9a6a'; b[0].size = 9;
        for (var i = 0; i < pl.length; i++) {
          var a = pl[i][1], th = i * 1.15, mm = pl[i][2] * me;
          var v = Math.sqrt(G_AU * (ms + mm) / a);
          var bb = body('earth', pl[i][0], a * Math.cos(th), a * Math.sin(th), 0, -v * Math.sin(th), v * Math.cos(th), 0, mm);
          bb.c = pl[i][3]; bb.size = pl[i][4];
          b.push(bb);
        }
        return b;
      }
    },
    'proxima': {
      G: G_AU, dt: 0.01, label: '比邻星 · 比邻星 b + c',
      mk: function () {
        var ms = 0.1221, me = 3.0035e-6;
        var st = body('star', '比邻星', 0, 0, 0, 0, 0, 0, ms); st.c = '#ff8a5c'; st.size = 7; st.r = 0.154 * RSUN_AU;
        var a1 = 0.0485, e1 = 0.02, m1 = 1.17 * me;
        var rp1 = a1 * (1 - e1), vp1 = Math.sqrt(G_AU * (ms + m1) * (1 + e1) / (a1 * (1 - e1)));
        var b1 = body('earth', '比邻星 b', rp1, 0, 0, 0, vp1, 0, m1); b1.c = '#7fc0ff'; b1.size = 4;
        var a2 = 1.489, m2 = 5.8 * me, v2 = Math.sqrt(G_AU * (ms + m2) / a2);
        var b2 = body('jupiter', '比邻星 c', a2, 0, 0, 0, v2, 0, m2); b2.c = '#c7b8a0'; b2.size = 3.5;
        return [st, b1, b2];
      }
    },
    'trojan': {
      G: G_AU, dt: 0.5, label: '太阳 + 木星 + 特洛伊群（L4 / L5）',
      mk: function () {
        var mj = 9.5458e-4, a = 5.2044;
        var v = Math.sqrt(G_AU * (1 + mj) / a);
        var b = [body('star', '太阳', 0, 0, 0, 0, 0, 0)];
        b.push(body('jupiter', '木星', a, 0, 0, 0, v, 0, mj));
        var tl = [[60, '特洛伊 L4', '#9fd0ff'], [-60, '特洛伊 L5', '#ffb87a']];
        for (var i = 0; i < tl.length; i++) {
          var t = tl[i][0] * Math.PI / 180;
          var bb = body('earth', tl[i][1], a * Math.cos(t), a * Math.sin(t), 0, -v * Math.sin(t), v * Math.cos(t), 0, 1e-8);
          bb.c = tl[i][2]; bb.size = 2.5;
          b.push(bb);
        }
        var vx = 0, vy = 0;
        for (i = 1; i < b.length; i++) { vx += b[i].m * b[i].vx; vy += b[i].m * b[i].vy; }
        b[0].vx = -vx; b[0].vy = -vy;
        return b;
      }
    },
    'lagrange-tri': {
      G: G_AU, dt: 0.05, label: '拉格朗日三体 · 等边三角形（等质量）',
      mk: function () {
        var m = 1, L = 2, r = L / Math.sqrt(3);
        var w = Math.sqrt(3 * G_AU * m / (L * L * L));
        var cols = ['#ffd27a', '#7fc0ff', '#ff9c6a'], names = ['A', 'B', 'C'], b = [];
        for (var i = 0; i < 3; i++) {
          var th = Math.PI / 2 + i * 2 * Math.PI / 3;
          var bb = body('star', names[i], r * Math.cos(th), r * Math.sin(th), 0, -w * r * Math.sin(th), w * r * Math.cos(th), 0, m);
          bb.c = cols[i];
          b.push(bb);
        }
        return b;
      }
    },
    'square4': {
      G: G_AU, dt: 0.05, label: '四体 · 正方形（等质量旋转）',
      mk: function () {
        var m = 1, L = 2, r = L / Math.SQRT2;
        var w = Math.sqrt((2 + 1 / Math.SQRT2) * G_AU * m / (L * L * L));
        var cols = ['#ffd27a', '#7fc0ff', '#ff9c6a', '#8fe38f'], names = ['A', 'B', 'C', 'D'], b = [];
        for (var i = 0; i < 4; i++) {
          var th = Math.PI / 4 + i * Math.PI / 2;
          var bb = body('star', names[i], r * Math.cos(th), r * Math.sin(th), 0, -w * r * Math.sin(th), w * r * Math.cos(th), 0, m);
          bb.c = cols[i];
          b.push(bb);
        }
        return b;
      }
    },
    'hot-jupiter': {
      G: G_AU, dt: 0.005, label: '热木星 · 51 Peg b 型（a = 0.0527 AU）',
      mk: function () {
        var ms = 1.06, mp = 4.4e-4, a = 0.0527;
        var v = Math.sqrt(G_AU * (ms + mp) / a);
        var st = body('star', '类太阳恒星', 0, 0, 0, 0, -mp * v / ms, 0, ms);
        var p = body('jupiter', '热木星', a, 0, 0, 0, v, 0, mp); p.c = '#e0a070'; p.size = 6;
        return [st, p];
      }
    },
    'bh-binary': {
      G: G_AU, dt: 0.02, label: '双黑洞 · 36 + 29 M☉（GW150914 型）',
      mk: function () {
        var m1 = 36, m2 = 29, a = 1.0;
        var vrel = Math.sqrt(G_AU * (m1 + m2) / a);
        var x1 = -a * m2 / (m1 + m2), x2 = a * m1 / (m1 + m2);
        var v1 = vrel * m2 / (m1 + m2), v2 = vrel * m1 / (m1 + m2);
        var A = body('bh', '黑洞 A', x1, 0, 0, 0, -v1, 0, m1);
        var B = body('bh', '黑洞 B', x2, 0, 0, 0, v2, 0, m2);
        B.c = '#8fd0ff';
        return [A, B];
      }
    },
    'comet': {
      G: G_AU, dt: 1.0, label: '彗星轨道 · 大偏心率（a = 10 AU · e = 0.9）',
      mk: function () {
        var a = 10, e = 0.9, m = 1e-12;
        var rp = a * (1 - e), vp = Math.sqrt(G_AU * (1 + m) * (1 + e) / (a * (1 - e)));
        var b = [body('star', '太阳', 0, 0, 0, 0, -m * vp, 0)];
        var c = body('earth', '彗星', rp, 0, 0, 0, vp, 0, m); c.c = '#bfe6ff'; c.size = 2.5;
        return [b[0], c];
      }
    },
    'inner-planets': {
      G: G_AU, dt: 0.05, label: '太阳系 · 四颗类地行星',
      mk: function () {
        var list = [
          ['水星', 1.6601e-7, 0.3871, 2440, '#b8b0a0', 0.0, 2.6],
          ['金星', 2.4478e-6, 0.7233, 6052, '#e8d08a', 1.05, 4.2],
          ['地球', 3.0035e-6, 1.0, 6371, '#7fc0ff', 2.1, 4.5],
          ['火星', 3.2272e-7, 1.5237, 3390, '#e08060', 3.15, 3.0]
        ];
        var b = [body('star', '太阳', 0, 0, 0, 0, 0, 0)];
        for (var i = 0; i < list.length; i++) {
          var it = list[i], a = it[2], th = it[5];
          var v = Math.sqrt(G_AU * (1 + it[1]) / a);
          var bb = body('earth', it[0], a * Math.cos(th), a * Math.sin(th), 0, -v * Math.sin(th), v * Math.cos(th), 0, it[1]);
          bb.r = it[3] / AU_KM; bb.c = it[4]; bb.size = it[6];
          b.push(bb);
        }
        var vx = 0, vy = 0;
        for (i = 1; i < b.length; i++) { vx += b[i].m * b[i].vx; vy += b[i].m * b[i].vy; }
        b[0].vx = -vx; b[0].vy = -vy;
        return b;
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
    },
'kepler16': {
    G: G_AU, dt: 0.1,
    label: 'Kepler-16 · 环双星行星（双星 A+B 与行星 b）',
    mk: function () {
      // 真实系统（Doyle et al. 2011, Science 333, 1602；Kepler-16）：
      //   A: 0.6897 M☉, B: 0.20255 M☉, 双星 a=0.22431 AU, e=0.15944（P=41.079 d）
      //   行星 b: a=0.7048 AU, e=0.0069, M=0.333 M_J, R=0.7538 R_J（P≈228.8 d, 环双星 P 型）
      // 初始相位：双星在近星点（x 轴），行星 b 在真近点角 90° 处。真实系统几乎共面（i≈0.03°），故 z=0。
      var m1 = 0.6897, m2 = 0.20255, ab = 0.22431, eb = 0.15944;
      var MA = m1 + m2, rp = ab * (1 - eb), vrel = Math.sqrt(G_AU * MA * (1 + eb) / (ab * (1 - eb)));
      var A = body('star', 'Kepler-16 A', -rp * m2 / MA, 0, 0, 0, -vrel * m2 / MA, 0, m1);
      A.r = 0.65 * RSUN_AU;                       // 真实半径 0.6489 R☉
      var B = body('star', 'Kepler-16 B', rp * m1 / MA, 0, 0, 0, vrel * m1 / MA, 0, m2);
      B.r = 0.23 * RSUN_AU; B.c = '#ff9c6a'; B.size = 9;   // 真实半径 0.2262 R☉

      var ap = 0.7048, ep = 0.0069, mp = 0.333 * 9.5458e-4, mu = G_AU * (MA + mp);
      var rr = ap * (1 - ep * ep);                // 真近点角 90°: r = a(1-e²)
      var vr = Math.sqrt(mu / rr) * ep, vt = Math.sqrt(mu / rr);
      var P = body('jupiter', 'Kepler-16 b', 0, rr, 0, -vt, vr, 0, mp);
      P.r = 0.7538 * RJ_AU; P.c = '#e8b07a'; P.size = 6.5;

      var b = [A, B, P], M = 0, cx = 0, cy = 0, cz = 0, cvx = 0, cvy = 0, cvz = 0, i;
      for (i = 0; i < b.length; i++) {
        M += b[i].m; cx += b[i].m * b[i].x; cy += b[i].m * b[i].y; cz += b[i].m * b[i].z;
        cvx += b[i].m * b[i].vx; cvy += b[i].m * b[i].vy; cvz += b[i].m * b[i].vz;
      }
      for (i = 0; i < b.length; i++) {             // 整体平移到系统质心（相对位置/速度不变）
        b[i].x -= cx / M; b[i].y -= cy / M; b[i].z -= cz / M;
        b[i].vx -= cvx / M; b[i].vy -= cvy / M; b[i].vz -= cvz / M;
      }
      return b;
    }
  },

  'laplace': {
    G: G_AU, dt: 0.002,
    label: '木星 + 伽利略四卫星（1:2:4 拉普拉斯共振）',
    mk: function () {
      // 真实系统（Lari 2018, CeMDA 130, 36, Table 1；J2000 平均根数）：
      //   木星 9.5458e-4 M☉；Io/Europa/Ganymede/Callisto 的 a、e、i、质量、半径均取自表 1。
      //   轨道周期 1.7691 / 3.5512 / 7.1546 / 16.689 d —— 前三颗严格 4:2:1，四颗平均运动 203.49/101.37/50.32/21.57 °/d。
      // 初始平经度放在拉普拉斯共振中心（相位按经典共振角选取）：
      //   λ_Io=0, λ_Eu=0, λ_Ga=90°, λ_Ca=270°; ϖ_Io=0, ϖ_Eu=180°, ϖ_Ga=90°, ϖ_Ca=90°
      //   ⇒ φ1=λ_Io−2λ_Eu+ϖ_Io=0°, φ2=λ_Eu−2λ_Ga+ϖ_Eu=0°, φL=λ_Io−3λ_Eu+2λ_Ga=180°
      // 实测（纯牛顿 N 体，本实验内核）：φ1 在 ±17°、φ2 在 −5°…+9°、φL 在 161°…180° 内摆动 → 真锁相。
      var D = Math.PI / 180;
      function st(a, e, incDeg, nodeDeg, periDeg, Ldeg, mu) {
        var inc = incDeg * D, Om = nodeDeg * D, w = (periDeg - nodeDeg) * D;
        var M = (Ldeg - periDeg) * D;
        M = ((M + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
        var E = M, k, dE;
        for (k = 0; k < 40; k++) { dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= dE; if (Math.abs(dE) < 1e-15) break; }
        var cE = Math.cos(E), sE = Math.sin(E), sq = Math.sqrt(1 - e * e);
        var n = Math.sqrt(mu / (a * a * a)), r = a * (1 - e * cE);
        var xp = a * (cE - e), yp = a * sq * sE, vxp = -n * a * a * sE / r, vyp = n * a * a * sq * cE / r;
        var cO = Math.cos(Om), sO = Math.sin(Om), cw = Math.cos(w), sw = Math.sin(w), ci = Math.cos(inc), si = Math.sin(inc);
        var px = cO * cw - sO * sw * ci, py = sO * cw + cO * sw * ci, pz = sw * si;
        var qx = -cO * sw - sO * cw * ci, qy = -sO * sw + cO * cw * ci, qz = cw * si;
        return { x: px * xp + qx * yp, y: py * xp + qy * yp, z: pz * xp + qz * yp,
                 vx: px * vxp + qx * vyp, vy: py * vxp + qy * vyp, vz: pz * vxp + qz * vyp };
      }

      var mj = 9.5458e-4;
      var J = body('jupiter', '木星', 0, 0, 0, 0, 0, 0, mj);
      J.r = 71492 / AU_KM; J.c = '#e0b98a'; J.size = 13;
      var b = [J];
      // name, mass(kg), radius(km), a(km), e, i(deg), λ(deg), ϖ(deg), color, size
      var moons = [
        ['木卫一 Io',       8.932e22, 1821,  422000, 0.0042, 0.04,   0,   0, '#e8d06a', 3.6],
        ['木卫二 Europa',   4.800e22, 1565,  671300, 0.0095, 0.46,   0, 180, '#d6e0ee', 3.3],
        ['木卫三 Ganymede', 14.819e22, 2631, 1070600, 0.0013, 0.21,  90,  90, '#b8c4d8', 4.4],
        ['木卫四 Callisto', 10.759e22, 2410, 1883100, 0.0074, 0.20, 270,  90, '#8f8f8f', 4.0]
      ];
      var i, s, m, bb;
      for (i = 0; i < moons.length; i++) {
        var q = moons[i];
        m = q[1] / MSUN_KG;
        s = st(q[3] / AU_KM, q[4], q[5], 0, q[7], q[6], G_AU * (mj + m));
        bb = body('earth', q[0], s.x, s.y, s.z, s.vx, s.vy, s.vz, m);
        bb.r = q[2] / AU_KM; bb.c = q[8]; bb.size = q[9];
        b.push(bb);
      }
      // 整体平移到木星-卫星系统质心（木星只移动约 10^-4 AU）
      var M = 0, cx = 0, cy = 0, cz = 0, cvx = 0, cvy = 0, cvz = 0;
      for (i = 0; i < b.length; i++) { M += b[i].m; cx += b[i].m * b[i].x; cy += b[i].m * b[i].y; cz += b[i].m * b[i].z; cvx += b[i].m * b[i].vx; cvy += b[i].m * b[i].vy; cvz += b[i].m * b[i].vz; }
      for (i = 0; i < b.length; i++) { b[i].x -= cx / M; b[i].y -= cy / M; b[i].z -= cz / M; b[i].vx -= cvx / M; b[i].vy -= cvy / M; b[i].vz -= cvz / M; }
      return b;
    }
  },

  'psr-planets': {
    G: G_AU, dt: 0.02,
    label: 'PSR B1257+12 · 脉冲星 + 三颗行星（Draugr / Poltergeist / Phobetor）',
    mk: function () {
      // 真实系统（Wolszczan & Frail 1992；Konacki & Wolszczan 2003；行星参数见 Wolszczan 1994 / NASA Exoplanet Archive）：
      //   PSR B1257+12（Lich）：1.4 M☉ 毫秒脉冲星，用 MODELS.neutron 模型。
      //   b / Draugr：a=0.19 AU, m=0.020 M⊕, e=0；c / Poltergeist：a=0.36 AU, m=4.3 M⊕, e=0.0186；
      //   d / Phobetor：a=0.46 AU, m=3.9 M⊕, e=0.0252。
      // 注：视向速度只测到 m sin i；这里按 1.4 M☉ 中子星 + 近共面取为真实质量（对动力学无影响）。
      // 初始平经度/近心点经度是为了把三颗行星散开而选定的示意相位（质量太小，相位不影响稳定性）。
      var D = Math.PI / 180;
      function st(a, e, incDeg, nodeDeg, periDeg, Ldeg, mu) {
        var inc = incDeg * D, Om = nodeDeg * D, w = (periDeg - nodeDeg) * D;
        var M = (Ldeg - periDeg) * D;
        M = ((M + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
        var E = M, k, dE;
        for (k = 0; k < 40; k++) { dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= dE; if (Math.abs(dE) < 1e-15) break; }
        var cE = Math.cos(E), sE = Math.sin(E), sq = Math.sqrt(1 - e * e);
        var n = Math.sqrt(mu / (a * a * a)), r = a * (1 - e * cE);
        var xp = a * (cE - e), yp = a * sq * sE, vxp = -n * a * a * sE / r, vyp = n * a * a * sq * cE / r;
        var cO = Math.cos(Om), sO = Math.sin(Om), cw = Math.cos(w), sw = Math.sin(w), ci = Math.cos(inc), si = Math.sin(inc);
        var px = cO * cw - sO * sw * ci, py = sO * cw + cO * sw * ci, pz = sw * si;
        var qx = -cO * sw - sO * cw * ci, qy = -sO * sw + cO * cw * ci, qz = cw * si;
        return { x: px * xp + qx * yp, y: py * xp + qy * yp, z: pz * xp + qz * yp,
                 vx: px * vxp + qx * vyp, vy: py * vxp + qy * vyp, vz: pz * vxp + qz * vyp };
      }

      var mpsr = 1.4, me = 3.00349e-6;
      var b = [body('neutron', 'PSR B1257+12', 0, 0, 0, 0, 0, 0, mpsr)];
      b[0].c = '#bfe6ff'; b[0].size = 5.5;
      // a(AU), e, ϖ(deg), L(deg), m(M☉), name, color, size
      var pl = [
        [0.19, 0.0,     0,  40, 0.020 * me, '行星 b · Draugr',     '#c9d6e8', 2.4],
        [0.36, 0.0186, 70, 170, 4.3 * me,   '行星 c · Poltergeist', '#7fc0ff', 3.6],
        [0.46, 0.0252, 230, 300, 3.9 * me,  '行星 d · Phobetor',    '#9fd0b8', 3.3]
      ];
      var i, q, s, bb;
      for (i = 0; i < pl.length; i++) {
        q = pl[i];
        s = st(q[0], q[1], 0, 0, q[2], q[3], G_AU * (mpsr + q[4]));
        bb = body('earth', q[5], s.x, s.y, s.z, s.vx, s.vy, s.vz, q[4]);
        bb.r = RE_AU * Math.cbrt(q[4] / me);      // 类地密度，按质量缩放半径
        bb.c = q[6]; bb.size = q[7];
        b.push(bb);
      }
      // 移到脉冲星-行星系统质心
      var M = 0, cx = 0, cy = 0, cz = 0, cvx = 0, cvy = 0, cvz = 0;
      for (i = 0; i < b.length; i++) { M += b[i].m; cx += b[i].m * b[i].x; cy += b[i].m * b[i].y; cz += b[i].m * b[i].z; cvx += b[i].m * b[i].vx; cvy += b[i].m * b[i].vy; cvz += b[i].m * b[i].vz; }
      for (i = 0; i < b.length; i++) { b[i].x -= cx / M; b[i].y -= cy / M; b[i].z -= cz / M; b[i].vx -= cvx / M; b[i].vy -= cvy / M; b[i].vz -= cvz / M; }
      return b;
    }
  },

  'cluster': {
    G: G_AU, dt: 12,
    label: 'Plummer 星团 · 16 颗 1 M☉ 恒星（自引力 N 体）',
    mk: function () {
      // 理想化 Plummer (1911) 球：N=16，每颗 1 M☉，总质量 16 M☉，Plummer 半径 a=150 AU（真实疏散星团尺度的“压缩版”，
      // 便于在实验的 AU/天单位下看到动力学）。位力半径 r_v≈1.3a≈195 AU，一维速度弥散 σ≈sqrt(GM/6a)≈3.97 km/s，
      // 穿越时标 t_cross≈a/σ≈179 yr。
      // 初值由 Plummer 分布函数抽样：r = a/sqrt(u^(-2/3)-1)；v = q·v_esc(r)（q 的分布 ∝ q²(1-q²)^(7/2)，舍选）；
      // 位置/速度方向各向同性；抽样后整体去质心。随机种子固定为 101 → 下面的 16 行数字是硬编码结果（无随机数，
      // 每次重置完全一样）：每行 [x, y, z, vx, vy, vz]，单位 AU、AU/天（已按初始半径从内到外排序）。
      var C = [
        [   75.160760,   79.649878,   44.166408, -0.000149, -0.000843, -0.002896],
        [  152.069098,  -30.293103,   72.806378, -0.000399, -0.003171,  0.003387],
        [  125.597820,   -6.551047,   -6.123019,  0.000327,  0.002006,  0.002406],
        [    6.550815,   -8.396068,  111.016689,  0.000233, -0.002027, -0.001126],
        [  110.885143,   78.165809,    2.992759, -0.000886, -0.003605,  0.003909],
        [   44.842392,  -36.194959,  -49.520678,  0.002009,  0.002926, -0.002226],
        [  168.680747,   46.524539,  -30.543558, -0.000163,  0.003654, -0.000349],
        [   46.115232,   10.191689,  -77.072428, -0.002593, -0.002952, -0.000969],
        [  -48.304397,   13.547202,  138.433392, -0.000359,  0.001505,  0.000437],
        [  -20.078329,  112.232647,  -54.208609,  0.000185, -0.000998, -0.000116],
        [  111.771554,  -59.516366, -106.062518,  0.002903, -0.000897,  0.001535],
        [   72.539142,    1.164433, -137.585242, -0.002049,  0.001697, -0.002881],
        [ -150.815128,  -47.806808,  -16.597708, -0.001870,  0.001076, -0.000350],
        [  -14.241407, -228.949397,   51.127536,  0.001702,  0.000543, -0.000394],
        [ -244.029268, -126.457771,   52.712379,  0.001326, -0.000930,  0.000530],
        [ -436.744173,  202.689321,    4.458218, -0.000217,  0.002016, -0.000897]
      ];
      var cols = ['#ffd27a', '#ffe2a6', '#ffc46a', '#fff0c8'];
      var b = [], i, q, bb;
      for (i = 0; i < C.length; i++) {
        q = C[i];
        bb = body('star', '恒星 ' + (i < 9 ? '0' : '') + (i + 1), q[0], q[1], q[2], q[3], q[4], q[5], 1.0);
        bb.c = cols[i % cols.length];
        b.push(bb);
      }
      return b;
    }
  },

  's2-smbh': {
    G: G_AU, dt: 1.0,
    label: 'Sgr A*（4.3×10⁶ M☉）+ S2 型强椭圆轨道星 + 示意伴星',
    mk: function () {
      // Sgr A*：4.3e6 M☉（GRAVITY/VLT 等测得的 ~4.3×10⁶ M☉）。用 MODELS.bh，半径改成真实史瓦西半径（≈0.085 AU）。
      // S2 型星：a=1000 AU, e=0.88（真实 S2：a≈1000–1030 AU, e=0.884, P≈16 yr, 近心点≈120 AU；这里取整为 1000/0.88，
      //   P=15.25 yr, r_peri=120 AU, v_peri≈4.5 AU/天≈7700 km/s）。质量取 14 M☉（S2 为 B 型主序星，约 14 M☉）。
      //   轨道取向取 i=60°, Ω=20°, ω=30°，并从远心点附近（M=−90°）出发 —— 取向/相位是示意，未复刻 S2 在天球上的精确位置角。
      // 示意伴星：a=1600 AU, e=0.55, i=78°, Ω=140°, ω=220°, M=100°, 8 M☉（不是真实 S1 的拟合值，只用来让系统更立体）。
      // 纯牛顿引力：不含 GR 的 Schwarzschild 进动（真实 S2 每圈约 12′）。
      var D = Math.PI / 180;
      function st(a, e, incDeg, nodeDeg, periDeg, Ldeg, mu) {
        var inc = incDeg * D, Om = nodeDeg * D, w = (periDeg - nodeDeg) * D;
        var M = (Ldeg - periDeg) * D;
        M = ((M + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
        var E = M, k, dE;
        for (k = 0; k < 40; k++) { dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= dE; if (Math.abs(dE) < 1e-15) break; }
        var cE = Math.cos(E), sE = Math.sin(E), sq = Math.sqrt(1 - e * e);
        var n = Math.sqrt(mu / (a * a * a)), r = a * (1 - e * cE);
        var xp = a * (cE - e), yp = a * sq * sE, vxp = -n * a * a * sE / r, vyp = n * a * a * sq * cE / r;
        var cO = Math.cos(Om), sO = Math.sin(Om), cw = Math.cos(w), sw = Math.sin(w), ci = Math.cos(inc), si = Math.sin(inc);
        var px = cO * cw - sO * sw * ci, py = sO * cw + cO * sw * ci, pz = sw * si;
        var qx = -cO * sw - sO * cw * ci, qy = -sO * sw + cO * cw * ci, qz = cw * si;
        return { x: px * xp + qx * yp, y: py * xp + qy * yp, z: pz * xp + qz * yp,
                 vx: px * vxp + qx * vyp, vy: py * vxp + qy * vyp, vz: pz * vxp + qz * vyp };
      }

      var mbh = 4.3e6, m2 = 14, m3 = 8;
      var BH = body('bh', 'Sgr A*', 0, 0, 0, 0, 0, 0, mbh);
      BH.r = 2 * 6.674e-11 * mbh * MSUN_KG / (299792458 * 299792458) / (AU_KM * 1000); // 史瓦西半径
      BH.c = '#b7a6ff'; BH.size = 10;
      var b = [BH];

      var s2 = st(1000, 0.88, 60, 20, 50, -40, G_AU * (mbh + m2));   // M = L−ϖ = −90°
      var star2 = body('star', 'S2 型星（a=1000 AU, e=0.88）', s2.x, s2.y, s2.z, s2.vx, s2.vy, s2.vz, m2);
      star2.c = '#bfe0ff'; star2.size = 8.5;
      b.push(star2);

      var s3 = st(1600, 0.55, 78, 140, 360, 100, G_AU * (mbh + m3));  // ϖ=Ω+ω=360°→0°, M=100°
      var star3 = body('star', '伴星（示意，a=1600 AU）', s3.x, s3.y, s3.z, s3.vx, s3.vy, s3.vz, m3);
      star3.c = '#ffd27a'; star3.size = 7.5;
      b.push(star3);

      var M = 0, cx = 0, cy = 0, cz = 0, cvx = 0, cvy = 0, cvz = 0, i;
      for (i = 0; i < b.length; i++) { M += b[i].m; cx += b[i].m * b[i].x; cy += b[i].m * b[i].y; cz += b[i].m * b[i].z; cvx += b[i].m * b[i].vx; cvy += b[i].m * b[i].vy; cvz += b[i].m * b[i].vz; }
      for (i = 0; i < b.length; i++) { b[i].x -= cx / M; b[i].y -= cy / M; b[i].z -= cz / M; b[i].vx -= cvx / M; b[i].vy -= cvy / M; b[i].vz -= cvz / M; }
      return b;
    }
  },

  'roche': {
    G: G_AU, dt: 0.004,
    label: '洛希极限 · 偏心热木星（近心点潮汐解体）',
    mk: function () {
      // 理想化但用真实常数：1 M☉ 恒星 + 1 M_J 的“流体”热木星（MODELS.jupiter → 洛希系数 2.44）。
      // 行星轨道 a=0.08 AU, e=0.90：远心点 0.152 AU，近心点 0.008 AU。
      // 流体洛希极限（lab.js 的 rocheLimit 公式）：
      //   r_R = 2.44 R☉ (ρ☉/ρ_J)^(1/3) ≈ 2.44×0.00465×1.044 ≈ 0.01185 AU ≈ 2.55 R☉
      // 因此它从远心点（M=180°）出发，约 3.5 天后在到达近心点之前就进入洛希极限 → lab 弹出“潮汐解体”并移除该天体。
      // 这是一个“事件型”预设：看一次大约 2 秒（默认速度），重置即可重看。真实的潮汐流/碎片盘并未建模。
      var D = Math.PI / 180;
      function st(a, e, incDeg, nodeDeg, periDeg, Ldeg, mu) {
        var inc = incDeg * D, Om = nodeDeg * D, w = (periDeg - nodeDeg) * D;
        var M = (Ldeg - periDeg) * D;
        M = ((M + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
        var E = M, k, dE;
        for (k = 0; k < 40; k++) { dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= dE; if (Math.abs(dE) < 1e-15) break; }
        var cE = Math.cos(E), sE = Math.sin(E), sq = Math.sqrt(1 - e * e);
        var n = Math.sqrt(mu / (a * a * a)), r = a * (1 - e * cE);
        var xp = a * (cE - e), yp = a * sq * sE, vxp = -n * a * a * sE / r, vyp = n * a * a * sq * cE / r;
        var cO = Math.cos(Om), sO = Math.sin(Om), cw = Math.cos(w), sw = Math.sin(w), ci = Math.cos(inc), si = Math.sin(inc);
        var px = cO * cw - sO * sw * ci, py = sO * cw + cO * sw * ci, pz = sw * si;
        var qx = -cO * sw - sO * cw * ci, qy = -sO * sw + cO * cw * ci, qz = cw * si;
        return { x: px * xp + qx * yp, y: py * xp + qy * yp, z: pz * xp + qz * yp,
                 vx: px * vxp + qx * vyp, vy: py * vxp + qy * vyp, vz: pz * vxp + qz * vyp };
      }

      var ms = 1.0, mp = 9.5458e-4, a = 0.08, e = 0.90;
      var star = body('star', '太阳型恒星', 0, 0, 0, 0, 0, 0, ms);
      var s = st(a, e, 0, 0, 0, 180, G_AU * (ms + mp));      // L=180° → M=180°（远心点）
      var p = body('jupiter', '热木星（流体）', s.x, s.y, s.z, s.vx, s.vy, s.vz, mp);
      p.r = RJ_AU; p.c = '#e8a070'; p.size = 7.5;
      var b = [star, p], M = ms + mp;
      var cx = (ms * star.x + mp * p.x) / M, cy = (ms * star.y + mp * p.y) / M, cz = (ms * star.z + mp * p.z) / M;
      var cvx = (ms * star.vx + mp * p.vx) / M, cvy = (ms * star.vy + mp * p.vy) / M, cvz = (ms * star.vz + mp * p.vz) / M;
      for (var i = 0; i < b.length; i++) {
        b[i].x -= cx; b[i].y -= cy; b[i].z -= cz;
        b[i].vx -= cvx; b[i].vy -= cvy; b[i].vz -= cvz;
      }
      return b;
    }
  },

  'double-binary': {
    G: G_AU, dt: 0.5,
    label: '四体双星 · 两对双星互相绕转（2+2 层级四体）',
    mk: function () {
      // 理想化层级四体（2+2，结构类似 HD 98800 / Kepler-64 一类的双星-双星系统）：
      //   A 对：1.0 + 0.8 M☉，a=1.0 AU, e=0.10（P≈0.745 yr≈272 d，xy 平面，t=0 在近星点）
      //   B 对：0.9 + 0.7 M☉，a=1.2 AU, e=0.08（P≈1.04 yr≈379 d），轨道面绕 x 轴倾斜 40°（共面内为顺行）
      //   外轨道：a=6.5 AU, e=0.12（P≈8.99 yr；近星点 5.72 AU >> 内双星 a，满足 Mardling 稳定性层级），t=0 在外远星点
      // 需要的稳定性：a_out(1−e_out)/a_in ≈ 5.7–4.8 → 层级分离足够；实测 100 yr（≈11 圈外轨道）内无碰撞、无解体、能量漂移 ≈10^-13 量级。
      var mA1 = 1.0, mA2 = 0.8, aA = 1.0, eA = 0.10;
      var mB1 = 0.9, mB2 = 0.7, aB = 1.2, eB = 0.08;
      var aOut = 6.5, eOut = 0.12, incB = 40, D = Math.PI / 180;
      var MA = mA1 + mA2, MB = mB1 + mB2, MT = MA + MB;

      // 内双星 A（近星点，x 轴，速度 +y）
      var rA = aA * (1 - eA), vA = Math.sqrt(G_AU * MA * (1 + eA) / (aA * (1 - eA)));
      var A1 = body('star', 'A 星 a', -rA * mA2 / MA, 0, 0, 0, -vA * mA2 / MA, 0, mA1);
      var A2 = body('star', 'A 星 b',  rA * mA1 / MA, 0, 0, 0,  vA * mA1 / MA, 0, mA2);
      A2.c = '#ff9c6a'; A2.size = 9;

      // 内双星 B（近星点沿 x，轨道面绕 x 倾斜 40° → 速度分量 (0, v cos i, v sin i)）
      var rB = aB * (1 - eB), vB = Math.sqrt(G_AU * MB * (1 + eB) / (aB * (1 - eB)));
      var ci = Math.cos(incB * D), si = Math.sin(incB * D);
      var B1 = body('star', 'B 星 a', -rB * mB2 / MB, 0, 0, 0, -vB * mB2 / MB * ci, -vB * mB2 / MB * si, mB1);
      var B2 = body('star', 'B 星 b',  rB * mB1 / MB, 0, 0, 0,  vB * mB1 / MB * ci,  vB * mB1 / MB * si, mB2);
      B1.c = '#9fd0ff'; B1.size = 10; B2.c = '#b8e0a8'; B2.size = 8;

      // 外轨道：A、B 的质心在外远星点（x 轴），速度 ±y
      var rOut = aOut * (1 + eOut), vOut = Math.sqrt(G_AU * MT * (1 - eOut) / (aOut * (1 + eOut)));
      var xA = -rOut * MB / MT, xB = rOut * MA / MT;
      var vAout = -vOut * MB / MT, vBout = vOut * MA / MT;
      A1.x += xA; A2.x += xA; B1.x += xB; B2.x += xB;
      A1.vy += vAout; A2.vy += vAout; B1.vy += vBout; B2.vy += vBout;

      var b = [A1, A2, B1, B2];
      // 数值上去质心（理论上已为 0）
      var M = 0, cx = 0, cy = 0, cz = 0, cvx = 0, cvy = 0, cvz = 0, i;
      for (i = 0; i < b.length; i++) { M += b[i].m; cx += b[i].m * b[i].x; cy += b[i].m * b[i].y; cz += b[i].m * b[i].z; cvx += b[i].m * b[i].vx; cvy += b[i].m * b[i].vy; cvz += b[i].m * b[i].vz; }
      for (i = 0; i < b.length; i++) { b[i].x -= cx / M; b[i].y -= cy / M; b[i].z -= cz / M; b[i].vx -= cvx / M; b[i].vy -= cvy / M; b[i].vz -= cvz / M; }
      return b;
    }
  },

  'binary-planets': {
    G: G_AU, dt: 0.08,
    label: '双星 + 两颗环双星行星（P 型 · 类 Kepler-47）',
    mk: function () {
      // 理想化 P 型（circumbinary）多行星系统，参数参考 Kepler-47 的架构（双星很紧、行星在数倍 a_bin 之外）：
      //   A+B：1.0 + 0.5 M☉，a_bin=0.18 AU, e_bin=0.08（P≈22.8 d；近星点 0.1656 AU）
      //   环双星行星 b：a=0.75 AU, e=0.02, 2 M⊕；c：a=1.25 AU, e=0.03, 6 M⊕
      // 稳定性：Holman & Wiegert (1999) 对 μ=1/3, e=0.08 的临界半长轴 a_c≈0.485 AU（≈2.7 a_bin）；
      //   0.75 AU 是 1.55 a_c，且两行星间距 0.5 AU（约 28 个相互 Hill 半径）→ 长期稳定。
      // 初始相位：双星在近星点（x 轴）；行星 b 平经度 60°、c 平经度 230°（示意，错开）。
      var D = Math.PI / 180;
      function st(a, e, incDeg, nodeDeg, periDeg, Ldeg, mu) {
        var inc = incDeg * D, Om = nodeDeg * D, w = (periDeg - nodeDeg) * D;
        var M = (Ldeg - periDeg) * D;
        M = ((M + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
        var E = M, k, dE;
        for (k = 0; k < 40; k++) { dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= dE; if (Math.abs(dE) < 1e-15) break; }
        var cE = Math.cos(E), sE = Math.sin(E), sq = Math.sqrt(1 - e * e);
        var n = Math.sqrt(mu / (a * a * a)), r = a * (1 - e * cE);
        var xp = a * (cE - e), yp = a * sq * sE, vxp = -n * a * a * sE / r, vyp = n * a * a * sq * cE / r;
        var cO = Math.cos(Om), sO = Math.sin(Om), cw = Math.cos(w), sw = Math.sin(w), ci = Math.cos(inc), si = Math.sin(inc);
        var px = cO * cw - sO * sw * ci, py = sO * cw + cO * sw * ci, pz = sw * si;
        var qx = -cO * sw - sO * cw * ci, qy = -sO * sw + cO * cw * ci, qz = cw * si;
        return { x: px * xp + qx * yp, y: py * xp + qy * yp, z: pz * xp + qz * yp,
                 vx: px * vxp + qx * vyp, vy: py * vxp + qy * vyp, vz: pz * vxp + qz * vyp };
      }

      var m1 = 1.0, m2 = 0.5, ab = 0.18, eb = 0.08, MT = m1 + m2;
      var rp = ab * (1 - eb), vrel = Math.sqrt(G_AU * MT * (1 + eb) / (ab * (1 - eb)));
      var A = body('star', 'A 星', -rp * m2 / MT, 0, 0, 0, -vrel * m2 / MT, 0, m1);
      var B = body('star', 'B 星',  rp * m1 / MT, 0, 0, 0,  vrel * m1 / MT, 0, m2);
      B.c = '#ff9c6a'; B.size = 9;
      var b = [A, B];
      // a(AU), e, M(deg), m(M☉), name, color, size
      var pl = [
        [0.75, 0.02,  60, 6.0e-6, '环双星行星 b', '#7fc0ff', 4.2],
        [1.25, 0.03, 230, 1.8e-5, '环双星行星 c', '#9fe0c8', 4.8]
      ];
      var i, q, s, bb;
      for (i = 0; i < pl.length; i++) {
        q = pl[i];
        s = st(q[0], q[1], 0, 0, 0, q[2], G_AU * (MT + q[3]));
        bb = body('earth', q[4], s.x, s.y, s.z, s.vx, s.vy, s.vz, q[3]);
        bb.r = RE_AU * Math.cbrt(q[3] / 3.00349e-6);
        bb.c = q[5]; bb.size = q[6];
        b.push(bb);
      }
      var M = 0, cx = 0, cy = 0, cz = 0, cvx = 0, cvy = 0, cvz = 0;
      for (i = 0; i < b.length; i++) { M += b[i].m; cx += b[i].m * b[i].x; cy += b[i].m * b[i].y; cz += b[i].m * b[i].z; cvx += b[i].m * b[i].vx; cvy += b[i].m * b[i].vy; cvz += b[i].m * b[i].vz; }
      for (i = 0; i < b.length; i++) { b[i].x -= cx / M; b[i].y -= cy / M; b[i].z -= cz / M; b[i].vx -= cvx / M; b[i].vy -= cvy / M; b[i].vz -= cvz / M; }
      return b;
    }
  },

  'chaos3': {
    G: G_AU, dt: 0.5,
    label: '三体混沌 · 等质量双星 + 闯入者（最终抛射一颗）',
    mk: function () {
      // 经典“双星–单星散射”混沌三体（理想化；等质量 1+1+1 M☉）：
      //   A、B：圆双星，a=1 AU（P≈258 d），各 1 M☉，t=0 位于 x=∓0.5 AU、速度沿 y 反向。
      //   C：从 (0, 4 AU) 以 0.35× 该处圆速度沿 −x 落入（速度 0.00426 AU/天）；C 的轨道偏心率高，约 1300 天后与双星发生
      //      强混沌三体相遇（约 5 个双星周期），随后 A 被抛射，B+C 形成一个高偏心双星（a≈0.41 AU, e≈0.93, P≈68 d）。
      //   已做初值敏感性测试：把 C 的 x 改 0.0001 AU 就变成 B+C 碰撞合并；改 0.001 AU 变成 B 被抛射；速度改 0.0001 AU/天
      //   终态比能也明显不同（详见 notes）→ 真混沌。
      // 总动量：先给 C 一个 −x 速度，再整体减去系统质心速度（相对运动不变），使总动量为 0。
      var m = 1.0, vbin = Math.sqrt(G_AU * 2 / 1.0) / 2;   // 圆双星相对速度的一半
      var vc = Math.sqrt(G_AU * 2 / 4.0);                 // 4 AU 处圆速度
      var A = body('star', 'A 星', -0.5, 0, 0, 0, -vbin, 0, m);
      var B = body('star', 'B 星',  0.5, 0, 0, 0,  vbin, 0, m); B.c = '#7fc0ff'; B.size = 9;
      var C = body('star', '闯入者 C', 0, 4, 0, -0.35 * vc, 0, 0, m); C.c = '#ff9c6a'; C.size = 9;
      var b = [A, B, C], cvx = (A.vx + B.vx + C.vx) / 3, cvy = (A.vy + B.vy + C.vy) / 3, cvz = (A.vz + B.vz + C.vz) / 3, i;
      for (i = 0; i < 3; i++) { b[i].vx -= cvx; b[i].vy -= cvy; b[i].vz -= cvz; }
      return b;
    }
  },

  'solar-real': {
    G: G_AU, dt: 0.1,
    label: '太阳系 · 八大行星（J2000 真实偏心率/倾角）',
    mk: function () {
      // JPL/Standish “Approximate Positions of the Planets” Table 1（J2000.0 的 mean elements，适用 1800–2050）：
      //   a(AU), e, I(deg), L(deg, 平黄经), ϖ(deg, 近日点黄经), Ω(deg, 升交点黄经)
      //   Mercury 0.38709927 0.20563593 7.00497902 252.25032350 77.45779628 48.33076593
      //   Venus   0.72333566 0.00677672 3.39467605 181.97909950 131.60246718 76.67984255
      //   Earth   1.00000261 0.01671123 -0.00001531 100.46457166 102.93768193 0.0
      //   Mars    1.52371034 0.09339410 1.84969142 -4.55343205 -23.94362959 49.55953891
      //   Jupiter 5.20288700 0.04838624 1.30439695 34.39644051 14.72847983 100.47390909
      //   Saturn  9.53667594 0.05386179 2.48599187 49.95424423 92.59887831 113.66242448
      //   Uranus  19.18916464 0.04725744 0.77263783 313.23810451 170.95427630 74.01692503
      //   Neptune 30.06992276 0.00859048 1.77004347 -55.12002969 44.96476227 131.78422574
      // 用精确开普勒方程把这些平均根数换算到日心笛卡尔 (x,y,z,vx,vy,vz)（J2000）；质量/半径/颜色沿用现有 solar-system 预设；
      // 最后整体平移到太阳系质心。与近似圆轨道的 'solar-system' 对比：水星 e=0.206、火星 e=0.093、木星/土星 e≈0.05、倾角 1–7°。
      var D = Math.PI / 180;
      function st(a, e, incDeg, nodeDeg, periDeg, Ldeg, mu) {
        var inc = incDeg * D, Om = nodeDeg * D, w = (periDeg - nodeDeg) * D;
        var M = (Ldeg - periDeg) * D;
        M = ((M + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
        var E = M, k, dE;
        for (k = 0; k < 40; k++) { dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= dE; if (Math.abs(dE) < 1e-15) break; }
        var cE = Math.cos(E), sE = Math.sin(E), sq = Math.sqrt(1 - e * e);
        var n = Math.sqrt(mu / (a * a * a)), r = a * (1 - e * cE);
        var xp = a * (cE - e), yp = a * sq * sE, vxp = -n * a * a * sE / r, vyp = n * a * a * sq * cE / r;
        var cO = Math.cos(Om), sO = Math.sin(Om), cw = Math.cos(w), sw = Math.sin(w), ci = Math.cos(inc), si = Math.sin(inc);
        var px = cO * cw - sO * sw * ci, py = sO * cw + cO * sw * ci, pz = sw * si;
        var qx = -cO * sw - sO * cw * ci, qy = -sO * sw + cO * cw * ci, qz = cw * si;
        return { x: px * xp + qx * yp, y: py * xp + qy * yp, z: pz * xp + qz * yp,
                 vx: px * vxp + qx * vyp, vy: py * vxp + qy * vyp, vz: pz * vxp + qz * vyp };
      }

      var list = [
        ['水星',  1.6601e-7, 2440,  '#b8b0a0', 2.6, 0.38709927, 0.20563593,  7.00497902, 252.25032350,  77.45779628,  48.33076593],
        ['金星',  2.4478e-6, 6052,  '#e8d08a', 4.2, 0.72333566, 0.00677672,  3.39467605, 181.97909950, 131.60246718,  76.67984255],
        ['地球',  3.0035e-6, 6371,  '#7fc0ff', 4.5, 1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193,   0.0],
        ['火星',  3.2272e-7, 3390,  '#e08060', 3.0, 1.52371034, 0.09339410,  1.84969142,  -4.55343205, -23.94362959,  49.55953891],
        ['木星',  9.5458e-4, 71492, '#e0b98a', 8.0, 5.20288700, 0.04838624,  1.30439695,  34.39644051,  14.72847983, 100.47390909],
        ['土星',  2.8578e-4, 60268, '#e8d9a8', 7.0, 9.53667594, 0.05386179,  2.48599187,  49.95424423,  92.59887831, 113.66242448],
        ['天王星', 4.3662e-5, 25559, '#9fe0e8', 5.5, 19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630,  74.01692503],
        ['海王星', 5.1514e-5, 24764, '#6f8fe8', 5.4, 30.06992276, 0.00859048, 1.77004347, -55.12002969,  44.96476227, 131.78422574]
      ];
      var b = [body('star', '太阳', 0, 0, 0, 0, 0, 0)];
      var i, q, s, bb;
      for (i = 0; i < list.length; i++) {
        q = list[i];
        s = st(q[5], q[6], q[7], q[10], q[9], q[8], G_AU * (1 + q[1]));
        bb = body(q[1] > 1e-4 ? 'jupiter' : 'earth', q[0], s.x, s.y, s.z, s.vx, s.vy, s.vz, q[1]);
        bb.r = q[2] / AU_KM; bb.c = q[3]; bb.size = q[4];
        b.push(bb);
      }
      var M = 0, cx = 0, cy = 0, cz = 0, cvx = 0, cvy = 0, cvz = 0;
      for (i = 0; i < b.length; i++) { M += b[i].m; cx += b[i].m * b[i].x; cy += b[i].m * b[i].y; cz += b[i].m * b[i].z; cvx += b[i].m * b[i].vx; cvy += b[i].m * b[i].vy; cvz += b[i].m * b[i].vz; }
      for (i = 0; i < b.length; i++) { b[i].x -= cx / M; b[i].y -= cy / M; b[i].z -= cz / M; b[i].vx -= cvx / M; b[i].vy -= cvy / M; b[i].vz -= cvz / M; }
      return b;
    }
  },

  'kuiper': {
    G: G_AU, dt: 10,
    label: '柯伊伯带 · 太阳 + 海王星 + 冥族小天体 / 经典 KBO',
    mk: function () {
      // 真实/近似真实根数（J2000）：
      //   海王星、冥王星：JPL/Standish Table 1 的 J2000 平均根数（a,e,I,L,ϖ,Ω 见下）。
      //   亡神星 Orcus (90482)：a=39.29 AU, e=0.2231, i=20.56°, Ω=268.39°, ω=73.58°；m≈6.4e20 kg。
      //   妊神星 Haumea：a=43.06 AU, e=0.1944, i=28.2°, Ω=121.8°, ω=240.7°（MPC）；m≈4.0e21 kg；M 由 MPC 历元线性回推至 J2000。
      //   Arrokoth (486958)：a=44.5814 AU, e=0.041725, i=2.451°, Ω=158.998°, ω=174.418°；M 回推到 J2000（P≈294.7 yr）。
      //   冥族天体 B、Twotino 是“示意”的测试粒子（质量 1e-10 M☉），其平经度按共振角取在中心：
      //     2:3 共振（plutino）：φ=3λ−2λ_N−ϖ=180°； 1:2 共振（twotino）：φ=2λ−λ_N−ϖ=180°。
      //   Orcus 也按 2:3 共振中心 φ=180° 取平经度；冥王星保留 JPL 的真实 J2000 相位（φ≈243°，处在 180°±82° 的 libration 岛内）。
      // 只保留太阳 + 海王星 + KBO：太阳系内行星略去（否则时间步长被水星拖到 0.05 天，30 AU 的轨道会慢到没法看）。
      var D = Math.PI / 180;
      function st(a, e, incDeg, nodeDeg, periDeg, Ldeg, mu) {
        var inc = incDeg * D, Om = nodeDeg * D, w = (periDeg - nodeDeg) * D;
        var M = (Ldeg - periDeg) * D;
        M = ((M + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
        var E = M, k, dE;
        for (k = 0; k < 40; k++) { dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= dE; if (Math.abs(dE) < 1e-15) break; }
        var cE = Math.cos(E), sE = Math.sin(E), sq = Math.sqrt(1 - e * e);
        var n = Math.sqrt(mu / (a * a * a)), r = a * (1 - e * cE);
        var xp = a * (cE - e), yp = a * sq * sE, vxp = -n * a * a * sE / r, vyp = n * a * a * sq * cE / r;
        var cO = Math.cos(Om), sO = Math.sin(Om), cw = Math.cos(w), sw = Math.sin(w), ci = Math.cos(inc), si = Math.sin(inc);
        var px = cO * cw - sO * sw * ci, py = sO * cw + cO * sw * ci, pz = sw * si;
        var qx = -cO * sw - sO * cw * ci, qy = -sO * sw + cO * cw * ci, qz = cw * si;
        return { x: px * xp + qx * yp, y: py * xp + qy * yp, z: pz * xp + qz * yp,
                 vx: px * vxp + qx * vyp, vy: py * vxp + qy * vyp, vz: pz * vxp + qz * vyp };
      }

      var b = [body('star', '太阳', 0, 0, 0, 0, 0, 0)];
      var mSun = 1.0;

      // 海王星（JPL J2000）
      var aN = 30.06992276, eN = 0.00859048, iN = 1.77004347, LN = -55.12002969, periN = 44.96476227, nodeN = 131.78422574;
      var sN = st(aN, eN, iN, nodeN, periN, LN, G_AU * (mSun + 5.1514e-5));
      var nep = body('jupiter', '海王星 Neptune', sN.x, sN.y, sN.z, sN.vx, sN.vy, sN.vz, 5.1514e-5);
      nep.r = 24764 / AU_KM; nep.c = '#6f8fe8'; nep.size = 6.0;
      b.push(nep);

      // 冥王星（JPL J2000；e=0.249、i=17.1°，2:3 共振）
      var sP = st(39.48211675, 0.24882730, 17.14001206, 110.30393684, 224.06891629, 238.92903833, G_AU * (mSun + 1.303e22 / MSUN_KG));
      var pluto = body('earth', '冥王星 Pluto', sP.x, sP.y, sP.z, sP.vx, sP.vy, sP.vz, 1.303e22 / MSUN_KG);
      pluto.r = 1188 / AU_KM; pluto.c = '#d8c8b0'; pluto.size = 3.6;
      b.push(pluto);

      // 亡神星 Orcus（2:3；L 按 φ=180° 取：λ=(180+2λN+ϖ)/3）
      var aO = 39.29, eO = 0.2231, iO = 20.56, nodeO = 268.39, periO = 341.97;
      var LO = (180 + 2 * LN + periO) / 3;
      var sO = st(aO, eO, iO, nodeO, periO, LO, G_AU * (mSun + 6.4e20 / MSUN_KG));
      var orcus = body('earth', '亡神星 Orcus（2:3）', sO.x, sO.y, sO.z, sO.vx, sO.vy, sO.vz, 6.4e20 / MSUN_KG);
      orcus.r = 458 / AU_KM; orcus.c = '#c8c0b0'; orcus.size = 2.7;
      b.push(orcus);

      // 冥族小天体 B（示意；2:3，φ=180°）
      var aB = 39.45, eB = 0.16, iB = 7.0, nodeB = 60.0, periB = 150.0;
      var LB = (180 + 2 * LN + periB) / 3;
      var sB = st(aB, eB, iB, nodeB, periB, LB, G_AU * (mSun + 1e-10));
      var kboB = body('earth', '冥族天体 B（2:3，示意）', sB.x, sB.y, sB.z, sB.vx, sB.vy, sB.vz, 1e-10);
      kboB.r = 180 / AU_KM; kboB.c = '#9fd0c8'; kboB.size = 2.4;
      b.push(kboB);

      // Twotino（示意；1:2 外共振，φ=2λ−λN−ϖ=180° → λ=(180+λN+ϖ)/2）
      var aT = 47.75, eT = 0.25, iT = 12.0, nodeT = 80.0, periT = 120.0;
      var LT = (180 + LN + periT) / 2;
      var sT = st(aT, eT, iT, nodeT, periT, LT, G_AU * (mSun + 1e-10));
      var two = body('earth', 'Twotino（1:2，示意）', sT.x, sT.y, sT.z, sT.vx, sT.vy, sT.vz, 1e-10);
      two.r = 200 / AU_KM; two.c = '#e8c07a'; two.size = 2.5;
      b.push(two);

      // 妊神星 Haumea（热经典 KBO；i=28.2°）
      var sH = st(43.06, 0.1944, 28.2, 121.8, 2.5, 192.07, G_AU * (mSun + 4.006e21 / MSUN_KG));
      var haumea = body('earth', '妊神星 Haumea', sH.x, sH.y, sH.z, sH.vx, sH.vy, sH.vz, 4.006e21 / MSUN_KG);
      haumea.r = 780 / AU_KM; haumea.c = '#e8e8f0'; haumea.size = 2.8;
      b.push(haumea);

      // Arrokoth（冷经典 KBO；i=2.45°，e=0.042）
      var sA = st(44.5814, 0.041725, 2.451, 158.998, 333.416, 266.37, G_AU * (mSun + 1e-15));
      var arrokoth = body('earth', 'Arrokoth（冷经典）', sA.x, sA.y, sA.z, sA.vx, sA.vy, sA.vz, 1e-15);
      arrokoth.r = 18 / AU_KM; arrokoth.c = '#c8b090'; arrokoth.size = 2.2;
      b.push(arrokoth);

      var M = 0, cx = 0, cy = 0, cz = 0, cvx = 0, cvy = 0, cvz = 0, i;
      for (i = 0; i < b.length; i++) { M += b[i].m; cx += b[i].m * b[i].x; cy += b[i].m * b[i].y; cz += b[i].m * b[i].z; cvx += b[i].m * b[i].vx; cvy += b[i].m * b[i].vy; cvz += b[i].m * b[i].vz; }
      for (i = 0; i < b.length; i++) { b[i].x -= cx / M; b[i].y -= cy / M; b[i].z -= cz / M; b[i].vx -= cvx / M; b[i].vy -= cvy / M; b[i].vz -= cvz / M; }
      return b;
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
    var key = LAB.sel + '|' + days + '|' + LAB.dim + '|' + LAB.G + '|' + (LAB.ord | 0) + '|' + Math.round(LAB.prec || 1) + '|';
    for (var i = 0; i < LAB.bodies.length; i++) {
      var q = LAB.bodies[i];
      key += [q.x, q.y, q.z, q.vx, q.vy, q.vz, q.m].map(function (v) { return (+v).toPrecision(9); }).join(',') + ';';
    }
    if (predCache.key === key) return predCache.pts;
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    var need = Math.max(80, (predCache.cost || 0) * 4);   // 按上次计算耗时自适应限流（一次 >80ms 时避免逐帧重算卡死）
    if (predCache.pts && (now - predCache.t) < need) return predCache.pts;
    predCache.key = key; predCache.t = now;
    var t0 = now;
    predCache.pts = computePrediction(LAB.sel, days);
    predCache.cost = ((window.performance && performance.now) ? performance.now() : Date.now()) - t0;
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

  // ---- 速度曲线 / 最高最低速度（选中天体，单位 km/s · AU/天 · 相对光速）----
  function vFmt(v, unit) {
    if (unit === 'kms') return (v * 1731.456).toFixed(2) + ' km/s';
    if (unit === 'c') return (v / 173.1446327).toExponential(3) + ' c';
    return v.toFixed(5) + ' AU/天';
  }
  function drawVChart() {
    var cv = document.getElementById('lab-vcv'); if (!cv) return;
    var st = document.getElementById('lab-vstat');
    var showEl = document.getElementById('lab-vshow');
    if (showEl && !showEl.checked) { cv.style.display = 'none'; return; }
    cv.style.display = 'block';
    var unitEl = document.getElementById('lab-vunit'); var unit = unitEl ? unitEl.value : 'aud';
    var sel = LAB.sel, b = sel >= 0 ? LAB.bodies[sel] : null;
    var dpr = window.devicePixelRatio || 1;
    var w = cv.clientWidth || 280, h = 86;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    var g = cv.getContext('2d'); if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#08101f'; g.fillRect(0, 0, w, h);
    g.font = '11px "Microsoft YaHei",sans-serif';
    if (!b || !b.vlog || b.vlog.length < 2) {
      if (st) st.textContent = b ? (b.n + '：还没数据 —— 点「▶ 播放」开始记录速度') : '选中一个天体 → 查看它的速度曲线 / 最高最低速度';
      g.fillStyle = '#5f7390'; g.fillText(b ? '等待播放记录…' : '未选中天体', 10, 46);
      return;
    }
    var lg = b.vlog, i, vmin = Infinity, vmax = -Infinity, tmin = 0, tmax = 0;
    for (i = 0; i < lg.length; i++) { var vv = lg[i][1]; if (vv < vmin) { vmin = vv; tmin = lg[i][0]; } if (vv > vmax) { vmax = vv; tmax = lg[i][0]; } }
    var cur = Math.hypot(b.vx, b.vy, b.vz);
    if (st) st.innerHTML = '<b style="color:#ffd27a">' + b.n + '</b> 最高 ' + vFmt(vmax, unit) + ' <span style="color:#8fa5c8">(t=' + tmax.toFixed(1) + 'd)</span> · 最低 ' + vFmt(vmin, unit) + ' <span style="color:#8fa5c8">(t=' + tmin.toFixed(1) + 'd)</span> · 当前 ' + vFmt(cur, unit);
    var pl = 6, pr = 6, pt = 12, pb = 13;
    var t0 = lg[0][0], t1 = lg[lg.length - 1][0];
    var span = (vmax - vmin) || Math.max(vmax * 0.2, 1e-12);
    var y0 = vmin - span * 0.15, y1 = vmax + span * 0.15;
    function X(t) { return pl + (t - t0) / Math.max(1e-9, t1 - t0) * (w - pl - pr); }
    function Y(v) { return pt + (1 - (v - y0) / (y1 - y0)) * (h - pt - pb); }
    // 最高 / 最低参考线
    g.setLineDash([2, 3]); g.lineWidth = 1;
    g.strokeStyle = 'rgba(255,120,120,.55)'; g.beginPath(); g.moveTo(pl, Y(vmax)); g.lineTo(w - pr, Y(vmax)); g.stroke();
    g.strokeStyle = 'rgba(120,200,255,.55)'; g.beginPath(); g.moveTo(pl, Y(vmin)); g.lineTo(w - pr, Y(vmin)); g.stroke();
    g.setLineDash([]);
    // 曲线
    g.beginPath();
    for (i = 0; i < lg.length; i++) { var px = X(lg[i][0]), py = Y(lg[i][1]); if (i === 0) g.moveTo(px, py); else g.lineTo(px, py); }
    g.strokeStyle = '#ffd27a'; g.lineWidth = 1.4; g.stroke();
    // 当前点
    var lpx = X(lg[lg.length - 1][0]), lpy = Y(lg[lg.length - 1][1]);
    g.beginPath(); g.arc(lpx, lpy, 2.5, 0, 6.2832); g.fillStyle = '#ffd27a'; g.fill();
    // 标签
    g.fillStyle = '#ff9a9a'; g.fillText('最高 ' + vFmt(vmax, unit), pl + 2, Y(vmax) - 2 > 10 ? Y(vmax) - 2 : Y(vmax) + 11);
    g.fillStyle = '#8fc8ff'; g.fillText('最低 ' + vFmt(vmin, unit), pl + 2, Y(vmin) + 11);
    g.fillStyle = '#8fa5c8'; g.fillText('t=0', pl, h - 2);
    var t1s = 't=' + t1.toFixed(1) + ' 天'; g.fillText(t1s, w - pr - g.measureText(t1s).width, h - 2);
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
        var op = proj(0, 0, 0);
        if (op[0] > 0 && op[0] < W && op[1] > 0 && op[1] < H) {
          var originFree = true;
          for (var ob0 = 0; ob0 < b.length; ob0++) { var po0 = proj(b[ob0].x, b[ob0].y, b[ob0].z); if (Math.hypot(po0[0] - op[0], po0[1] - op[1]) < 34) { originFree = false; break; } }
          if (originFree) { ctx.fillStyle = 'rgba(150,180,220,.7)'; ctx.fillText('0', op[0] + 4, op[1] + 13); }
        }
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
        var vZero = vmag0 < 1e-6;   // 近似静止（如太阳的质心残差 ~5e-8 AU/天）→ 方向用默认 +x，不随数值噪声乱指
        var hux = (!vZero && hvlen > 1e-9) ? hvx1 / hvlen : 1, huy = (!vZero && hvlen > 1e-9) ? -hvy2 / hvlen : 0;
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
        var ltxt = vZero
          ? ('速度 ≈ 0 · 拖圆点可设方向 + 拉伸变速 · 线长比例 ×' + hsl.toFixed(2))
          : ('速度 ' + vmag0.toFixed(4) + ' AU/天 · 拖圆点 = 方向 + 拉伸变速 · 点速度框后滚轮也可调' + (hClamped ? ' · 已到屏幕边' : '') + ' · 线长比例 ×' + hsl.toFixed(2));
        var ltx = Math.min(W - 40, Math.max(20, velH.x + 10) ); if (velH.x > W - 420) ltx = Math.max(8, velH.x - 400);
        var lty = velH.y - 9;
        if (Math.abs(velH.y - hp[1]) < 46) lty = velH.y + 24;   // 箭头接近水平/很短 → 文字放下面，别压住天体名字
        ctx.fillText(ltxt, ltx, lty);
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
    drawVChart();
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
      var scTr = (view ? view.base : 1) * LAB.zoom;
      for (var k0 = 0; k0 < LAB.bodies.length; k0++) {
        var b0 = LAB.bodies[k0];
        if (!b0.vlog) b0.vlog = [];
        if (b0.trail.length === 0) b0.vlog = [];   // 轨迹被清空（改初值/回退）→ 速度记录也重来
      }
      for (var i = 0; i < n; i++) {
        step(hStep, LAB.G);
        for (var k = 0; k < LAB.bodies.length; k++) {
          // 自适应轨迹采样：屏幕位移 >1.2px 才记一点（速度快时自动加密 → 曲线连贯；慢时省点）
          var bb0 = LAB.bodies[k], tr = bb0.trail, lp = tr[tr.length - 1];
          if (!lp || Math.hypot(bb0.x - lp[0], bb0.y - lp[1], bb0.z - lp[2]) * scTr > 1.2) {
            tr.push([bb0.x, bb0.y, bb0.z]);
            if (tr.length > 3000) tr.shift();
          }
        }
      }
      for (var k2 = 0; k2 < LAB.bodies.length; k2++) {
        var b2 = LAB.bodies[k2];
        b2.vlog.push([LAB.t, Math.hypot(b2.vx, b2.vy, b2.vz)]);
        if (b2.vlog.length > 3000) b2.vlog.shift();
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
        if (p.a > 0) s += '平均距离 r̄ = ' + p.a.toFixed(3) + ' AU · 长轴 ' + (2 * p.a).toFixed(3) + ' · 短轴 ' + (2 * p.a * Math.sqrt(Math.max(0, 1 - p.e * p.e))).toFixed(3) + ' AU · e = ' + p.e.toFixed(3) + ' · i = ' + p.inc.toFixed(1) + '° · T = ' + (p.T > 365 ? (p.T / 365.25).toFixed(2) + ' 年' : p.T.toFixed(2) + ' 天') + ' · 近 ' + (p.a * (1 - p.e)).toFixed(3) + ' / 远 ' + (p.a * (1 + p.e)).toFixed(3) + ' AU';
        else s += '平均距离 r̄ = ' + p.a.toFixed(3) + ' AU（双曲） · e = ' + p.e.toFixed(2) + ' · i = ' + p.inc.toFixed(1) + '°';
        var rl = rocheLimit(prim, bb);
        if (isFinite(rl)) {
          var dd0 = Math.hypot(bb.x - prim.x, bb.y - prim.y, bb.z - prim.z);
          s += '<br>洛希极限（' + (prim.model === 'bh' ? '潮汐半径' : rocheKind(bb)) + '）' + rl.toFixed(4) + ' AU · 当前 ' + dd0.toFixed(3) + ' AU ' + (dd0 < rl ? '<span style="color:#ff8c8c">⚠ 已进入 → 会解体</span>' : '<span style="color:#8fe38f">✓ 安全</span>');
        }
        hh += '<div class="orbitline">' + s + '</div>';
      }
      ob.innerHTML = hh || '<div class="note">（相对最大质量天体计算：平均距离/长轴/短轴、e、i、T、近/远点）</div>';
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


  // ---- 轨道尺度：修改基准三选一（长轴 2a / 短轴 2b / 平均距离 r̄ = a）----
  function labAxisVals() {
    var a = parseFloat(document.getElementById('lab-a').value), e = parseFloat(document.getElementById('lab-e').value);
    if (!(a > 0) || !isFinite(a)) return null;
    if (!(e >= 0 && e < 1)) e = 0;
    return { a: a, e: e, oa: 2 * a, ob: 2 * a * Math.sqrt(1 - e * e), rm: a };
  }
  function labAxisSync() {   // 刷新只读显示（长轴/短轴/平均距离），此时正在输入的「基准值」不被覆盖
    var v = labAxisVals(); if (!v) return;
    var modeEl = document.getElementById('lab-axismode'); var mode = modeEl ? modeEl.value : 'oa';
    var valEl = document.getElementById('lab-axisval');
    if (valEl && document.activeElement !== valEl) valEl.value = v[mode].toFixed(4);
    var out = document.getElementById('lab-axisout');
    var ehint = mode === 'ob' ? '基准=短轴：改 e → 短轴保持、a 随动' : '改 e → 短轴 2b 随动';
    if (out) out.innerHTML = '长轴 2a = <b>' + v.oa.toFixed(4) + '</b> · 短轴 2b = <b>' + v.ob.toFixed(4) + '</b> · 平均距离 r̄（= a） = <b>' + v.rm.toFixed(4) + '</b> AU　（e = ' + v.e.toFixed(4) + '；只读 · ' + ehint + '）';
  }
  function labAxisApply() {   // 改「基准值」→ 按选的基准反推 a / e
    var modeEl = document.getElementById('lab-axismode'); var mode = modeEl ? modeEl.value : 'oa';
    var valEl = document.getElementById('lab-axisval'); if (!valEl) return;
    var v = parseFloat(valEl.value); if (!(v > 0) || !isFinite(v)) return;
    var cur = labAxisVals(); if (!cur) return;
    var a = cur.a, e = cur.e;
    if (mode === 'oa') a = v / 2;                                  // 长轴 2a → a = 2a/2（e 不变）
    else if (mode === 'ob') {                                      // 短轴 2b 为基准：e 不变 → a = b/√(1−e²)
      var b = v / 2; if (e > 0.9999) e = 0.9999;
      a = b / Math.sqrt(1 - e * e);
    }
    else a = v;                                                    // 平均距离 r̄ = a（e 不变）
    if (e > 0.9999) e = 0.9999;
    document.getElementById('lab-a').value = String(Math.round(a * 1e6) / 1e6);
    document.getElementById('lab-e').value = String(Math.round(e * 1e6) / 1e6);
    labAxisSync();
  }
  function labAxisEChanged() {   // 改 e：若基准=短轴，则短轴保持不动，a 跟着变（a = b/√(1−e²)）
    var modeEl = document.getElementById('lab-axismode'); var mode = modeEl ? modeEl.value : 'oa';
    if (mode === 'ob') {
      var valEl = document.getElementById('lab-axisval');
      var b = parseFloat(valEl.value) / 2, e = parseFloat(document.getElementById('lab-e').value);
      if (b > 0 && isFinite(b) && e >= 0 && e < 1) {
        var a = b / Math.sqrt(1 - e * e);
        document.getElementById('lab-a').value = String(Math.round(a * 1e6) / 1e6);
      }
    }
    labAxisSync();
  }
  function labSyncAEFromSelected() {   // 手动拖动（速度箭头 / 拖天体）后：用实际轨道回填 a、e（手动拖动优先级最高）
    if (LAB.sel < 0 || !LAB.bodies[LAB.sel]) return;
    var b = LAB.bodies, prim = null, i;
    for (i = 0; i < b.length; i++) if (i !== LAB.sel && (!prim || b[i].m > prim.m)) prim = b[i];
    if (!prim) return;
    var p = orbitParams(b[LAB.sel], prim, LAB.G);
    if (!p || !(p.a > 0) || !isFinite(p.e)) return;
    var la = document.getElementById('lab-a'), le = document.getElementById('lab-e');
    if (!la || !le) return;
    la.value = String(Math.round(p.a * 1e6) / 1e6);
    le.value = String(Math.round(p.e * 1e6) / 1e6);
    labAxisSync();
  }
  function labAxisModeChanged() {   // 换基准 → 把该量当前值填进「基准值」
    var v = labAxisVals(); if (!v) return;
    var modeEl = document.getElementById('lab-axismode'); var mode = modeEl ? modeEl.value : 'oa';
    var valEl = document.getElementById('lab-axisval'); if (valEl) valEl.value = v[mode].toFixed(4);
    labAxisSync();
  }
  function syncUI() {
    var gw = document.getElementById('lab-galv-wrap'); if (gw) gw.style.display = LAB.key === 'solar-system' ? 'block' : 'none';
    var sel = document.getElementById('lab-preset'); if (sel) sel.value = LAB.key;
    var pb = document.getElementById('lab-play'); if (pb) pb.textContent = LAB.playing ? '⏸ 暂停' : '▶ 播放';
    rebuildBodyList(); updateInfo(); labAxisSync();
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
    var vunitEl = document.getElementById('lab-vunit'); if (vunitEl) vunitEl.addEventListener('change', drawVChart);
    var vshowEl = document.getElementById('lab-vshow'); if (vshowEl) vshowEl.addEventListener('change', drawVChart);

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
        LAB.msg = '按 平均距离 ' + a + ' AU, e=' + e + ', i=' + incd + '°：已移到近点 r_p=' + ap.rp.toFixed(3) + ' AU，v_p=' + ap.v.toFixed(5) + ' AU/天（' + (dir > 0 ? '顺行' : '逆行') + '，改位置）';
        draw();
        return;
      }
      var sol = velFromAE(dx, dy, a, e, mu, dir, incd);
      if (!sol) {
        alert('当前位置 r = ' + rr.toFixed(3) + ' AU 不在 a=' + a + ', e=' + e + ' 的椭圆范围 [' + (a * (1 - e)).toFixed(3) + ', ' + (a * (1 + e)).toFixed(3) + '] AU 内。\n位置不变：请改 长轴/短轴/平均距离（或 e），或把 x / y 改到该范围内（或勾选「改位置」）。');
        return;
      }
      // 不改 x / y / z（初始位置保持）——只把按 a/e 算出的速度填进 vx/vy/vz
      document.getElementById('lab-vx').value = sol.vx.toFixed(5);
      document.getElementById('lab-vy').value = sol.vy.toFixed(5);
      if (document.getElementById('lab-vz')) document.getElementById('lab-vz').value = sol.vz.toFixed(5);
      LAB.msg = '按 平均距离 ' + a + ' AU, e=' + e + ', i=' + incd + '°：当前位置 r=' + rr.toFixed(4) + ' AU 不变，|v|=' + sol.v.toFixed(5) + ' AU/天（' + (dir > 0 ? '顺行' : '逆行') + '）';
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
        LAB.msg = me.n + ' ← 按 平均距离 a=' + a + ' AU, e=' + e + ', i=' + incd + '°（已移到近点 r_p=' + ap.rp.toFixed(3) + ' AU · v_p=' + ap.v.toFixed(5) + ' AU/天 · ' + (dir > 0 ? '顺行' : '逆行') + '）';
        syncUI(); draw();
        return;
      }
      var sol = velFromAE(dx, dy, a, e, mu, dir, incd);
      if (!sol) {
        alert(me.n + ' 当前位置 r = ' + rr.toFixed(4) + ' AU 不在 a=' + a + ', e=' + e + ' 的椭圆范围 [' + (a * (1 - e)).toFixed(3) + ', ' + (a * (1 + e)).toFixed(3) + '] AU 内。\n位置不变：请改 长轴/短轴/平均距离（或 e），或先拖到合适位置（或勾选「改位置」）。');
        return;
      }
      // 不改位置（x/y/z 保持）——按当前位置套 a/e/i 求速度
      me.vx = sol.vx; me.vy = sol.vy; me.vz = sol.vz;
      me.trail = []; LAB.E0 = energy(LAB.bodies, LAB.G);
      LAB.msg = me.n + ' ← 按 平均距离 a=' + a + ' AU, e=' + e + ', i=' + incd + '°（位置不变 · |v|=' + sol.v.toFixed(5) + ' AU/天 · ' + (dir > 0 ? '顺行' : '逆行') + '）';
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
    var la_ = document.getElementById('lab-a'); if (la_) la_.addEventListener('input', labAxisSync);
    var le_ = document.getElementById('lab-e'); if (le_) le_.addEventListener('input', labAxisEChanged);
    var axm_ = document.getElementById('lab-axismode'); if (axm_) axm_.addEventListener('change', labAxisModeChanged);
    var axv_ = document.getElementById('lab-axisval');
    if (axv_) {
      axv_.addEventListener('input', labAxisApply);
      axv_.addEventListener('change', function () { labAxisApply(); orbitFromAE(); });
    }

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
        refreshLive(); updateInfo();
        labSyncAEFromSelected();   // 手动拖动优先级最高 → 用新轨道回填 a/e 与基准显示
        draw();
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
        labSyncAEFromSelected();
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
      var nz = Math.max(0.001, Math.min(1000000, LAB.zoom * Math.exp(-e.deltaY * 0.0012)));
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
