/* 太阳系模拟器 · 主程序
 * 时间推进、天体位置、相机、绘制调度、2D 叠加层（标签、彗尾、选中框）与界面交互。
 */
(function () {
'use strict';
var A = window.Astro, B = window.BODIES, AU = A.AU_KM, TAU = Math.PI * 2, DEG = Math.PI / 180;
var FONT = '"Segoe UI","Microsoft YaHei","PingFang SC","Hiragino Sans GB","Noto Sans CJK SC",sans-serif';
var $ = function (id) { return document.getElementById(id); };
var glCanvas = $('gl'), ov = $('ov'), octx = ov.getContext('2d');
var R = null;
try { R = window.SolarGL.Renderer(glCanvas); } catch (e) { if (window.console) console.error(e); R = null; }
var hexRGB = window.SolarGL.hexRGB;
for (var k0 in window.EXTRA_ROT) A.ROT[k0] = window.EXTRA_ROT[k0];

/* ================= 状态 ================= */
var CITIES = [['北京', 39.9042, 116.4074], ['上海', 31.2304, 121.4737], ['广州', 23.1291, 113.2644], ['成都', 30.5728, 104.0668], ['西安', 34.3416, 108.9398],
  ['哈尔滨', 45.8038, 126.5350], ['乌鲁木齐', 43.8256, 87.6168], ['拉萨', 29.6525, 91.1721], ['香港', 22.3193, 114.1694], ['台北', 25.0330, 121.5654],
  ['东京', 35.6762, 139.6503], ['伦敦', 51.5074, -0.1278], ['纽约', 40.7128, -74.0060], ['悉尼', -33.8688, 151.2093]];
function loadLoc() {       // 观测地点：优先用上次保存的
  try {
    var o = JSON.parse(localStorage.getItem('solar_loc') || 'null');
    if (o && isFinite(o.lat) && isFinite(o.lon) && Math.abs(o.lat) <= 90 && Math.abs(o.lon) <= 180)
      return { lat: +o.lat, lon: +o.lon, name: String(o.name || '自定义地点'), source: String(o.source || 'manual') };
  } catch (e) { /* 忽略 */ }
  return { lat: 39.9042, lon: 116.4074, name: '北京', source: 'default' };
}
var S = {
  jd: A.dateToJD(Date.now()) + A.DT,          // 模拟时刻（力学时儒略日）
  playing: true, dir: 1, speed: 86400,        // 现实 1 秒对应的模拟秒数
  view: 'free',                               // free | top | side | earth | sky
  focus: 'sun', selected: null, mag: 1, zoomSpeed: 1,
  grid: 'horiz',                              // 星图网格：none | horiz（地平坐标） | equat（赤道坐标）
  proj: 'stereo',                             // 星图投影：persp 透视 | stereo 球极 | equid 等距 | equalarea 等积
  skyLock: null,                              // 星图锁定跟踪的目标（天体 id）
  earthLock: null,                            // 从地球看：锁定跟踪的目标（天体 id）
  focusNo: false,                             // 无聚焦状态：取消聚焦后镜头不动，等“回位”
  show: { orbits: true, labels: true, constellations: true, milkyway: true, starmap: true, belt: true, kuiper: true, comets: true, ecliptic: false, daylight: true, horizon: true, dsos: true, meteors: true, minor: true, minorc: true, oort: false, allast: true, lagrange: false, gravity: false, magfield: false, eorbits: false, night: false, groundTrans: false },
  loc: loadLoc(),
  tzMode: 'auto', tzOff: 480,                 // 时间标准：auto＝按观测地点（中国境内北京时间 UTC+8）；manual＝手动选固定时区（分钟）
  pos: {}, rot: {}, W: 0, H: 0, dpr: 1, time: 0, ready: false
};
var orbit = { yaw: 0.75, pitch: 0.55, yawGoal: 0.75, pitchGoal: 0.55, dist: 5, goalDist: 5, offset: [0, 0, 0], free: false };   // free：指针缩放后枢轴不自动回到聚焦天体
var earthCam = { az: 0, el: 0, fov: 40, azGoal: null, elGoal: null, fovGoal: null };
var skyCam = { az: Math.PI, alt: 0.6, fov: 90, azGoal: null, altGoal: null, fovGoal: null };   // 星图：方位（北=0，东=90°）、高度、视场角
var obs = null;                              // 星图模式下的观测者（地平坐标系），每帧更新
var cam = { pos: [0, 0, 0], right: [1, 0, 0], up: [0, 1, 0], back: [0, 0, 1], proj: new Float64Array(16), tanX: 1, tanY: 1, fov: 40 * DEG };

/* ================= 小工具 ================= */
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function dirFrom(az, el) { return [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)]; }   // 黄道面为 x–y，北黄极为 +z
function angDiff(a, b) { return ((a - b + Math.PI) % TAU + TAU) % TAU - Math.PI; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function rng(seed) { return function () { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }; }
function gauss(r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(TAU * r()); }
var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
function sci(v, digits) {
  if (!v) return '—';
  var e = Math.floor(Math.log10(Math.abs(v))), m = v / Math.pow(10, e);
  return m.toFixed(digits === undefined ? 2 : digits) + '×10' + String(e).split('').map(function (c) { return SUP[c] || c; }).join('');
}
function fmtAU(au) {
  var km = au * AU;
  if (au < 0.002) return Math.round(km).toLocaleString('en-US') + ' km';
  return au.toFixed(4) + ' AU（' + (km / 1e8).toFixed(km / 1e8 >= 100 ? 1 : 2) + ' 亿公里）';
}
function fmtLight(au) {
  var s = au / A.C_AU_DAY * 86400;
  if (s < 60) return s.toFixed(1) + ' 秒';
  if (s < 3600) return Math.floor(s / 60) + ' 分 ' + Math.round(s % 60) + ' 秒';
  if (s < 86400) return Math.floor(s / 3600) + ' 小时 ' + Math.round(s % 3600 / 60) + ' 分';
  return (s / 86400).toFixed(2) + ' 天';
}
function fmtDays(d) { return d >= 1000 ? (d / 365.25).toFixed(d >= 100000 ? 0 : 2) + ' 年' : d.toFixed(2) + ' 天'; }
function fmtHours(h) { var s = Math.abs(h) >= 72 ? (Math.abs(h) / 24).toFixed(2) + ' 天' : Math.abs(h).toFixed(2) + ' 小时'; return (h < 0 ? '逆行 ' : '') + s; }

/* ================= 天体位置 ================= */
function computePositions(jd) {
  var P = A.positions(jd), out = {}, id, rot = {};
  for (id in P) out[id] = P[id];
  for (id in A.MOON_EL) {
    var par = B[id].parent, r = rot[par] || (rot[par] = A.rotationMatrix(par, jd));
    var bs = A.equatorBasis(r), loc = A.moonLocal(id, jd), pp = P[par];
    out[id] = [pp[0] + bs[0] * loc[0] + bs[3] * loc[1] + bs[6] * loc[2],
               pp[1] + bs[1] * loc[0] + bs[4] * loc[1] + bs[7] * loc[2],
               pp[2] + bs[2] * loc[0] + bs[5] * loc[1] + bs[8] * loc[2], loc[3]];
  }
  return out;
}
function rotOf(id) { return S.rot[id] || (S.rot[id] = A.rotationMatrix(id, S.jd)); }

/* ================= 观测者（星图） ================= */
/* 观测地点在地心黄道坐标中的位置，以及地平坐标系的天顶、东、北方向 */
function observer() {
  var R = A.rotationMatrix('earth', S.jd), lat = S.loc.lat * DEG, lon = S.loc.lon * DEG, e = arguments[0] || S.pos.earth || [0, 0, 0];   // 自转矩阵现算：时间可能刚被改动，缓存还是上一帧的
  var cl = Math.cos(lat), sl = Math.sin(lat), co = Math.cos(lon), so = Math.sin(lon);
  function body(x, y, z) { return [x * R[0][0] + y * R[1][0] + z * R[2][0], x * R[0][1] + y * R[1][1] + z * R[2][1], x * R[0][2] + y * R[1][2] + z * R[2][2]]; }
  var up = body(cl * co, cl * so, sl), east = body(-so, co, 0), north = cross(up, east), re = 6371 / AU;
  return { pos: [e[0] + up[0] * re, e[1] + up[1] * re, e[2] + up[2] * re], up: up, east: east, north: north };
}
/* 方向向量 → 地平坐标（弧度）：高度 alt，方位 az（北=0，顺时针向东） */
function altAzOf(v, o) {
  o = o || obs;
  var l = Math.hypot(v[0], v[1], v[2]) || 1;
  return { alt: Math.asin(clamp((v[0] * o.up[0] + v[1] * o.up[1] + v[2] * o.up[2]) / l, -1, 1)),
           az: Math.atan2(v[0] * o.east[0] + v[1] * o.east[1] + v[2] * o.east[2], v[0] * o.north[0] + v[1] * o.north[1] + v[2] * o.north[2]) };
}
/* 白昼 / 晨昏 / 星空可见程度，由太阳高度决定 */
function skyState() {
  var o = obs, s = norm([-o.pos[0], -o.pos[1], -o.pos[2]]), sunAlt = Math.asin(clamp(dot(s, o.up), -1, 1));
  var on = S.show.daylight;
  return { sunDir: s, sunAlt: sunAlt,
           day: on ? smooth(-6 * DEG, 6 * DEG, sunAlt) : 0,
           tw: on ? smooth(-18 * DEG, -6 * DEG, sunAlt) * (1 - smooth(-2 * DEG, 8 * DEG, sunAlt)) : 0,
           dark: on ? 1 - smooth(-12 * DEG, -2 * DEG, sunAlt) : 1 };
}
var gridBuf = new Float32Array(2600 * 3), gridCount = 0;
function buildGrid(o) {     // 地平坐标网格：每 15° 一圈等高线，每 30° 一条方位线
  var n = 0, k, i, ca, sa, c, s;
  function put(alt, az) {
    ca = Math.cos(alt); sa = Math.sin(alt); c = Math.cos(az) * ca; s = Math.sin(az) * ca;
    gridBuf[n++] = c * o.north[0] + s * o.east[0] + sa * o.up[0];
    gridBuf[n++] = c * o.north[1] + s * o.east[1] + sa * o.up[1];
    gridBuf[n++] = c * o.north[2] + s * o.east[2] + sa * o.up[2];
  }
  for (k = 1; k <= 5; k++) for (i = 0; i < 72; i++) { put(k * 15 * DEG, i / 72 * TAU); put(k * 15 * DEG, (i + 1) / 72 * TAU); }
  for (k = 0; k < 12; k++) for (i = 0; i < 9; i++) { put(i * 10 * DEG, k * 30 * DEG); put((i + 1) * 10 * DEG, k * 30 * DEG); }
  gridCount = n / 3;
}
function buildEquGrid() {   // 赤道坐标网格：赤纬每 15° 一条圈，赤经每 2h 一条经线
  var n = 0, k, i, d, v;
  function put(ra, dec) {
    v = radecToEcl(ra, dec);
    gridBuf[n++] = v[0]; gridBuf[n++] = v[1]; gridBuf[n++] = v[2];
  }
  for (d = -75; d <= 75; d += 15) for (i = 0; i < 72; i++) { put(i / 72 * 360, d); put((i + 1) / 72 * 360, d); }
  for (k = 0; k < 24; k += 2) for (i = 0; i < 18; i++) { put(k * 15, -90 + i * 10); put(k * 15, -80 + i * 10); }
  gridCount = n / 3;
}

/* 天体放大倍数：有卫星的行星和卫星本身自动限幅，保证卫星轨道在行星之外 */
var nearestMoon = {};
(function () { for (var id in A.MOON_EL) { var par = B[id].parent, a = A.MOON_EL[id][0] / AU; if (!(par in nearestMoon) || a < nearestMoon[par]) nearestMoon[par] = a; } })();
var magCache = {};
function magOf(id) {
  if (magCache[id]) return magCache[id];
  var b = B[id], cap = Infinity;
  if (id === 'sun') cap = 1;
  else if (nearestMoon[id] !== undefined) cap = 0.6 * nearestMoon[id] / (b.radius / AU);
  else if (b.parent) { var par = B[b.parent], a = (A.MOON_EL[id] ? A.MOON_EL[id][0] : 384400) / AU; cap = 0.6 * Math.max(a - par.radius / AU * magOf(b.parent), 1e-10) / (b.radius / AU); }
  return (magCache[id] = Math.min(S.mag, cap));
}

/* ================= 星空数据 ================= */
var SKY = window.SKY, STARS = [], CONS = [], SNAMES = [];
function eqToEcl(x, y, z) { var ce = Math.cos(A.OBLIQ), se = Math.sin(A.OBLIQ); return [x, y * ce + z * se, -y * se + z * ce]; }
function radecToEcl(raDeg, decDeg) {
  var a = raDeg * DEG, d = decDeg * DEG;
  return eqToEcl(Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d));
}
var BV = [[-0.4, 0.62, 0.74, 1.0], [0.0, 0.80, 0.87, 1.0], [0.4, 0.97, 0.97, 1.0], [0.65, 1.0, 0.95, 0.86], [1.0, 1.0, 0.84, 0.64], [1.6, 1.0, 0.68, 0.44]];
function bvColor(bv) {
  var i = 0;
  while (i < BV.length - 2 && bv > BV[i + 1][0]) i++;
  var f = clamp((bv - BV[i][0]) / (BV[i + 1][0] - BV[i][0]), 0, 1);
  return [BV[i][1] + (BV[i + 1][1] - BV[i][1]) * f, BV[i][2] + (BV[i + 1][2] - BV[i][2]) * f, BV[i][3] + (BV[i + 1][3] - BV[i][3]) * f];
}
function b64bytes(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
var starDirs, starCols, starSizes, lineDirs, eclDirs;
(function () {
  var u = b64bytes(SKY.stars), dv = new DataView(u.buffer), n = SKY.starCount, i;
  starDirs = new Float32Array(n * 3); starCols = new Float32Array(n * 3); starSizes = new Float32Array(n);
  for (i = 0; i < n; i++) {
    var o = i * 7, ra = dv.getUint16(o, true) / 65535 * 360, dec = dv.getInt16(o + 2, true) / 32767 * 90, mag = dv.getInt16(o + 4, true) / 100;
    var d = radecToEcl(ra, dec), c = bvColor(dv.getUint8(o + 6) / 100 - 0.5), b = Math.min(1, 0.42 + 0.26 * (6 - mag));
    starDirs[i * 3] = d[0]; starDirs[i * 3 + 1] = d[1]; starDirs[i * 3 + 2] = d[2];
    starCols[i * 3] = c[0] * b; starCols[i * 3 + 1] = c[1] * b; starCols[i * 3 + 2] = c[2] * b;
    starSizes[i] = 1.3 + 1.0 * Math.pow(Math.max(0, 6 - mag), 0.62);
    STARS.push({ dir: d, mag: mag, b: b, size: starSizes[i] });
  }
  u = b64bytes(SKY.lines); dv = new DataView(u.buffer);
  var pts = [], p = 0, lp, k, stp, aa, bb, om, so, tA, tB, wA0, wA1, wB0, wB1;
  while (p < u.length) {
    var cnt = dv.getUint16(p, true); p += 2;
    lp = [];
    for (i = 0; i < cnt; i++) { lp.push(radecToEcl(dv.getUint16(p, true) / 65535 * 360, dv.getInt16(p + 2, true) / 32767 * 90)); p += 4; }
    for (i = 0; i + 1 < lp.length; i++) {
      // GL_LINES 要成对端点：每条折线逐段拆开（不能让折线首尾乱连）
      // 再沿大圆细分：透视投影里大圆就是直线，但球极 / 等距 / 等积投影下大圆弧是弯的，直连两端会“抄近路”
      aa = lp[i]; bb = lp[i + 1];
      om = Math.acos(clamp(aa[0] * bb[0] + aa[1] * bb[1] + aa[2] * bb[2], -1, 1));
      stp = Math.max(1, Math.ceil(om / (1.2 * DEG)));
      so = Math.sin(om) || 1e-9;
      for (k = 0; k < stp; k++) {
        tA = k / stp; tB = (k + 1) / stp;
        wA0 = Math.sin((1 - tA) * om) / so; wA1 = Math.sin(tA * om) / so;
        wB0 = Math.sin((1 - tB) * om) / so; wB1 = Math.sin(tB * om) / so;
        pts.push(aa[0] * wA0 + bb[0] * wA1, aa[1] * wA0 + bb[1] * wA1, aa[2] * wA0 + bb[2] * wA1);
        pts.push(aa[0] * wB0 + bb[0] * wB1, aa[1] * wB0 + bb[1] * wB1, aa[2] * wB0 + bb[2] * wB1);
      }
    }
  }
  lineDirs = new Float32Array(pts);
  eclDirs = new Float32Array(181 * 3);
  for (i = 0; i <= 180; i++) { eclDirs[i * 3] = Math.cos(i / 180 * TAU); eclDirs[i * 3 + 1] = Math.sin(i / 180 * TAU); }
  CONS = SKY.constellations.map(function (c) { return { zh: c.zh, dir: radecToEcl(c.ra, c.dec) }; });
  SNAMES = SKY.names.map(function (s) { return { zh: s.zh, mag: s.mag, dir: radecToEcl(s.ra, s.dec) }; });
})();
/* 较亮的深空天体：[编号, 中文名, 赤经, 赤纬, 星等, 类别] → 方向向量（黄道坐标，同星空数据） */
var DSOS = (window.DSO || []).map(function (o) {
  return { n: o[0], z: o[1], mag: o[4], k: o[5], dir: radecToEcl(o[2], o[3]) };
});

/* ================= 天象：流星雨 / 月相 / 节气 ================= */
// 主要流星雨：极大日期（常年均值）、辐射点赤经/赤纬（度）、ZHR、活跃期
var METEORS = [
  { zh: '象限仪座流星雨', en: 'Quadrantids', pk: '01-03', ra: 230, dec: 49, zhr: 110, from: '12-28', to: '01-12' },
  { zh: '天琴座流星雨', en: 'Lyrids', pk: '04-22', ra: 271, dec: 34, zhr: 18, from: '04-14', to: '04-30' },
  { zh: '宝瓶座η流星雨', en: 'Eta Aquariids', pk: '05-06', ra: 338, dec: -1, zhr: 50, from: '04-19', to: '05-28' },
  { zh: '宝瓶座δ南流星雨', en: 'Southern delta Aquariids', pk: '07-30', ra: 340, dec: -16, zhr: 25, from: '07-12', to: '08-23' },
  { zh: '摩羯座α流星雨', en: 'alpha Capricornids', pk: '07-30', ra: 307, dec: -10, zhr: 5, from: '07-03', to: '08-15' },
  { zh: '英仙座流星雨', en: 'Perseids', pk: '08-12', ra: 48, dec: 58, zhr: 100, from: '07-17', to: '08-24' },
  { zh: '九月英仙座ε流星雨', en: 'epsilon Perseids', pk: '09-09', ra: 54, dec: 42, zhr: 5, from: '09-05', to: '09-21' },
  { zh: '天龙座流星雨', en: 'Draconids', pk: '10-08', ra: 262, dec: 54, zhr: 10, from: '10-06', to: '10-10' },
  { zh: '猎户座流星雨', en: 'Orionids', pk: '10-21', ra: 95, dec: 16, zhr: 20, from: '10-02', to: '11-07' },
  { zh: '南金牛座流星雨', en: 'Southern Taurids', pk: '11-05', ra: 52, dec: 15, zhr: 5, from: '09-28', to: '11-20' },
  { zh: '北金牛座流星雨', en: 'Northern Taurids', pk: '11-12', ra: 58, dec: 22, zhr: 5, from: '10-20', to: '12-10' },
  { zh: '狮子座流星雨', en: 'Leonids', pk: '11-17', ra: 152, dec: 22, zhr: 15, from: '11-06', to: '11-30' },
  { zh: '双子座流星雨', en: 'Geminids', pk: '12-14', ra: 112, dec: 33, zhr: 150, from: '12-04', to: '12-17' },
  { zh: '小熊座流星雨', en: 'Ursids', pk: '12-22', ra: 217, dec: 75, zhr: 10, from: '12-17', to: '12-26' }
];
var MD_CUM = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
function meteorActive(ms, mm, dd) {      // 当天是否在该流星雨活跃期内（支持跨年：如 12-28 → 01-12）
  var d = MD_CUM[mm - 1] + dd, a = MD_CUM[+ms.from.slice(0, 2) - 1] + +ms.from.slice(3, 5), b = MD_CUM[+ms.to.slice(0, 2) - 1] + +ms.to.slice(3, 5);
  return a <= b ? (d >= a && d <= b) : (d >= a || d <= b);
}
function activeMeteorList(dateStr) {     // 当前（或指定“YYYY-MM-DD”）活跃的流星雨
  var s = dateStr || tzNowString(), mm = +s.slice(5, 7), dd = +s.slice(8, 10), out = [];
  for (var i = 0; i < METEORS.length; i++) if (meteorActive(METEORS[i], mm, dd)) out.push(METEORS[i]);
  return out;
}
function sunEclLonDeg(jd) {              // 太阳地心黄经（度，J2000 黄道）
  var e = A.planetHelio('earth', jd);
  return A.norm360(Math.atan2(-e[1], -e[0]) / DEG);
}
function moonPhaseAngle(jd) {            // 0=新月 90=上弦 180=满月 270=下弦
  return A.norm360(A.moonGeo(jd).lon - sunEclLonDeg(jd));
}
function crossEvents(fn, target, jd0, jd1) {      // fn 单调增（度）→ 求 target 的上升穿越（带二分细化）
  var out = [], jd, step = 0.25;
  var prev = ((fn(jd0 - 1) - target + 180) % 360 + 360) % 360 - 180;
  for (jd = jd0 - 1; jd < jd1 + 1; jd += step) {
    var nxt = ((fn(jd + step) - target + 180) % 360 + 360) % 360 - 180;
    if (prev < 0 && nxt >= 0) {
      var lo = jd, hi = jd + step, mid, g, it;
      for (it = 0; it < 40; it++) {
        mid = (lo + hi) / 2; g = ((fn(mid) - target + 180) % 360 + 360) % 360 - 180;
        if (g < 0) lo = mid; else hi = mid;
      }
      mid = (lo + hi) / 2;
      if (mid >= jd0 && mid < jd1) out.push(mid);
    }
    prev = nxt;
  }
  return out;
}
var TERM_NAMES = ['春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至', '小暑', '大暑', '立秋', '处暑', '白露',
  '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至', '小寒', '大寒', '立春', '雨水', '惊蛰'];
function monthEvents(y, m) {             // 某月天象：[{kind:'meteor'|'phase'|'term', jd, ...}]
  var tz = tzOffset();
  var jd0 = A.dateToJD(Date.UTC(y, m - 1, 1) - tz * 60000) + A.DT, jd1 = A.dateToJD(Date.UTC(y, m, 1) - tz * 60000) + A.DT;
  var ev = [], i, k, t;
  for (i = 0; i < METEORS.length; i++) {
    var ms = METEORS[i];
    if (+ms.pk.slice(0, 2) !== m) continue;
    ev.push({ kind: 'meteor', idx: i, jd: A.dateToJD(Date.UTC(y, m - 1, +ms.pk.slice(3, 5), 14)) + A.DT });   // 极大日 22:00（北京标准时）
  }
  var ph = [[0, '新月'], [90, '上弦月'], [180, '满月'], [270, '下弦月']];
  for (i = 0; i < ph.length; i++) {
    var xs = crossEvents(moonPhaseAngle, ph[i][0], jd0, jd1);
    for (k = 0; k < xs.length; k++) ev.push({ kind: 'phase', name: ph[i][1], jd: xs[k] });
  }
  for (i = 0; i < 24; i++) {
    var ts = crossEvents(sunEclLonDeg, i * 15, jd0, jd1);
    for (k = 0; k < ts.length; k++) ev.push({ kind: 'term', name: TERM_NAMES[i], jd: ts[k] });
  }
  ev.sort(function (a, b) { return a.jd - b.jd; });
  return ev;
}

/* ---------- 天象面板（侧边“天象”折叠块）：按月查询 + 点击跳转 ---------- */
var evMonth = null, evItems = null;
function evCurrentMonth() {
  var d = new Date(A.jdToDate(A.jdToUTC(S.jd)).getTime() + tzOffset() * 60000);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1 };
}
function evSetMonth(y, m) {
  while (m < 1) { m += 12; y--; }
  while (m > 12) { m -= 12; y++; }
  evMonth = { y: y, m: m };
  renderEvents();
}
function renderEvents() {
  var box = $('evlist'); if (!box) return;
  if (!evMonth) evMonth = evCurrentMonth();
  var y = evMonth.y, m = evMonth.m, tz = tzOffset();
  $('ev-month').textContent = y + '年' + m + '月';
  evItems = monthEvents(y, m);
  var html = '';
  for (var i = 0; i < evItems.length; i++) {
    var it = evItems[i];
    if (it.kind === 'meteor') {
      var ms = METEORS[it.idx];
      var raH = Math.floor(ms.ra / 15), raM = Math.round((ms.ra / 15 - raH) * 60);
      var raTxt = pad2(raH) + 'h' + pad2(raM) + 'm ' + (ms.dec >= 0 ? '+' : '−') + Math.abs(ms.dec) + '°';
      html += '<div class="evrow evmet" data-i="' + i + '"><span class="evd">' + pad2(+ms.pk.slice(3, 5)) + '</span><span class="evt"><b>' + ms.zh + '</b><small>ZHR ' + ms.zhr + ' · 辐射点 ' + raTxt + '</small></span></div>';
    } else {
      var dt = new Date(A.jdToDate(A.jdToUTC(it.jd)).getTime() + tz * 60000);
      html += '<div class="evrow" data-i="' + i + '"><span class="evd">' + pad2(dt.getUTCDate()) + '</span><span class="evt"><b>' + it.name + '</b></span><span class="evh">' + pad2(dt.getUTCHours()) + ':' + pad2(dt.getUTCMinutes()) + '</span></div>';
    }
  }
  box.innerHTML = html || '<p class="note">这个月没有收录的天象。</p>';
  var br = $('ev-brief'); if (br) br.textContent = y + '年' + m + '月 · ' + evItems.length + ' 项';
}
function evGo(it) {          // 点击天象条目：流星雨 → 跳到极大、切星图并瞄准辐射点；其它 → 跳到该时刻
  if (!it) return;
  if (it.kind === 'meteor') {
    var ms = METEORS[it.idx];
    if (S.view !== 'sky') { select(null); setView('sky'); }
    S.jd = it.jd; syncTimeInputs(true);
    var dir = radecToEcl(ms.ra, ms.dec);
    obs = observer();
    var aa = altAzOf(dir, obs);
    skyCam.az = aa.az; skyCam.alt = clamp(aa.alt, -89.5 * DEG, 89.5 * DEG);
    skyCam.azGoal = null; skyCam.altGoal = null;
    skyCam.fovGoal = Math.max(skyCam.fov, 70);
    S.skyLock = null;
  } else {
    S.jd = it.jd; syncTimeInputs(true);
  }
  updateClock();
}
function initEventUI() {
  if (!$('evbox')) return;
  evMonth = evCurrentMonth();
  $('ev-prev').addEventListener('click', function () { evSetMonth(evMonth.y, evMonth.m - 1); });
  $('ev-next').addEventListener('click', function () { evSetMonth(evMonth.y, evMonth.m + 1); });
  $('ev-now').addEventListener('click', function () { evMonth = evCurrentMonth(); renderEvents(); });
  $('evlist').addEventListener('click', function (e) {
    var row = e.target.closest ? e.target.closest('.evrow') : null;
    if (!row || !evItems) return;
    evGo(evItems[+row.getAttribute('data-i')]);
  });
  $('evbox').addEventListener('toggle', function () { if (this.open) renderEvents(); });
  renderEvents();
}

/* ================= 小行星带、柯伊伯带 ================= */
var K_GAUSS = 0.01720209895;
var BELTS = [];
(function () {
  var seed = 12345, r;
  function make(n, color, alpha, gen) {
    var el = new Float64Array(n * 7), col = new Float32Array(n * 4), i, o = 0;
    for (i = 0; i < n; i++) {
      var g = gen(), k = 0.55 + 0.45 * r();
      for (var j = 0; j < 7; j++) el[o++] = g[j];
      col[i * 4] = color[0] * k; col[i * 4 + 1] = color[1] * k; col[i * 4 + 2] = color[2] * k; col[i * 4 + 3] = alpha * (0.6 + 0.4 * r());
    }
    return { n: n, el: el, col: col, pos: new Float32Array(n * 3), colBuf: R ? R.makeColorBuffer(col) : null };
  }
  function gap(a) { return Math.abs(a - 2.50) < 0.025 || Math.abs(a - 2.82) < 0.02 || Math.abs(a - 2.95) < 0.015 || Math.abs(a - 3.27) < 0.02; }
  r = rng(seed);
  BELTS.push(make(3200, [0.66, 0.61, 0.54], 0.8, function () {          // 主带，避开柯克伍德空隙
    var a;
    do { a = 2.06 + 1.22 * r(); } while (gap(a));
    return [a, Math.min(0.35, Math.abs(gauss(r)) * 0.09), Math.min(30, Math.abs(gauss(r)) * 8) * DEG, r() * TAU, r() * TAU, r() * TAU, K_GAUSS / Math.pow(a, 1.5)];
  }));
  BELTS.push(make(700, [0.62, 0.57, 0.50], 0.75, function () {           // 木星特洛伊群（L4 / L5）
    var a = clamp(5.2 + gauss(r) * 0.08, 4.9, 5.5), node = r() * TAU, argp = r() * TAU;
    var lam = (34.396 + (r() < 0.5 ? 60 : -60) + gauss(r) * 9) * DEG;
    return [a, Math.min(0.2, Math.abs(gauss(r)) * 0.05), Math.min(30, Math.abs(gauss(r)) * 7) * DEG, node, argp, lam - node - argp, K_GAUSS / Math.pow(a, 1.5)];
  }));
  BELTS.push(make(2600, [0.55, 0.63, 0.76], 0.6, function () {           // 柯伊伯带
    var a = r() < 0.82 ? 39.5 + 8.5 * r() : 48 + 9 * r();
    return [a, 0.02 + 0.2 * r(), Math.min(35, Math.abs(gauss(r)) * 10) * DEG, r() * TAU, r() * TAU, r() * TAU, K_GAUSS / Math.pow(a, 1.5)];
  }));
})();
function updateBelt(b) {
  var d = S.jd - A.J2000, el = b.el, pos = b.pos, cx = cam.pos[0], cy = cam.pos[1], cz = cam.pos[2];
  for (var i = 0, o = 0, j = 0; i < b.n; i++, o += 7, j += 3) {
    var a = el[o], e = el[o + 1], M = (el[o + 5] + el[o + 6] * d) % TAU;
    if (M < 0) M += TAU;
    var E = M + e * Math.sin(M);
    for (var k = 0; k < 3; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    var xv = a * (Math.cos(E) - e), yv = a * Math.sqrt(1 - e * e) * Math.sin(E), u = el[o + 4] + Math.atan2(yv, xv), rr = Math.hypot(xv, yv);
    var cu = Math.cos(u), su = Math.sin(u), cO = Math.cos(el[o + 3]), sO = Math.sin(el[o + 3]), ci = Math.cos(el[o + 2]), si = Math.sin(el[o + 2]);
    pos[j] = rr * (cO * cu - sO * su * ci) - cx; pos[j + 1] = rr * (sO * cu + cO * su * ci) - cy; pos[j + 2] = rr * su * si - cz;
  }
}


/* ================= Pro：编号小天体 + 奥尔特云 ================= */
var MINOR = window.MINOR || { ast: [], com: [] };
var MNS = {
  nA: MINOR.ast.length, nC: MINOR.com.length,
  posA: new Float32Array(MINOR.ast.length * 3), colA: null,
  posC: new Float32Array(MINOR.com.length * 3), colC: null,
  oortPos: null, oortRel: null, oortCol: null, nOort: 0,
  radA: new Float32Array(MINOR.ast.length), radC: new Float32Array(MINOR.com.length),
  matches: []
};
var MINOR_IMG = MINOR.img || {};
var BODY_IMG = window.BODY_IMG || {};
var CRAFT = window.CRAFT || [];
var IDENT3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
function keplerE(M, e) {           // 批量用：从平近点角解偏近点角 E
  var E = e < 0.8 ? M + e * Math.sin(M) : (M < 0 ? -Math.PI : Math.PI), i, f, fp, d;
  for (i = 0; i < 40; i++) { f = E - e * Math.sin(E) - M; fp = 1 - e * Math.cos(E); d = f / fp; E -= d; if (Math.abs(d) < 1e-11) break; }
  return E;
}

function minorItem(kind, i) {          // 统一成 a 档的数组格式：[pdes, name, H, epochJD, e, a, i°, om°, w°, M°, n°/d]
  if (kind === 'a') return MINOR.ast[i];
  if (kind === 'c') return MINOR.com[i];
  var el = ALLAST.el; if (!el) return null;
  var a = el[i * 8], e = el[i * 8 + 1], inc = el[i * 8 + 2], om = el[i * 8 + 3], w = el[i * 8 + 4], Mr = el[i * 8 + 5], nn = el[i * 8 + 6], H = el[i * 8 + 7];
  var nm = (ALLAST.names && ALLAST.names[String(i + 1)]) || '';
  return [String(i + 1), nm, H, ALLAST.ref, e, a, inc / DEG, om / DEG, w / DEG, Mr / DEG, nn / DEG];
}

function minorWorldPos(kind, i) {
  if (kind === 'x') { var q = minorItem('x', i); var px = A.orbitXYZ(q[5], q[4], q[6] * DEG, q[7] * DEG, q[8] * DEG, (((q[9] + q[10] * (S.jd - q[3])) % 360) + 360) % 360 * DEG); return [px[0], px[1], px[2]]; }
  var it = kind === 'a' ? MINOR.ast[i] : MINOR.com[i], e, a, inc, om, w, M;
  if (kind === 'a') { e = it[4]; a = it[5]; inc = it[6] * DEG; om = it[7] * DEG; w = it[8] * DEG; M = (((it[9] + it[10] * (S.jd - it[3])) % 360) + 360) % 360 * DEG; }
  else { e = it[3]; a = it[4]; inc = it[5] * DEG; om = it[6] * DEG; w = it[7] * DEG; M = K_GAUSS / Math.pow(a, 1.5) * (S.jd - it[8]); }
  var p = A.orbitXYZ(a, e, inc, om, w, M);
  return [p[0], p[1], p[2]];
}
function updateMinors() {
  var jd = S.jd, cx = cam.pos[0], cy = cam.pos[1], cz = cam.pos[2], i, o, it, e, a, inc, om, w, M, E, cE, sE, xv, yv, rr, v, u, cu, su, cO, sO, ci, si, x, y, z;
  if (MNS.nA && (S.show.minor || S.minorFocus)) {
    for (i = 0; i < MNS.nA; i++) {
      it = MINOR.ast[i]; e = it[4]; a = it[5];
      M = (((it[9] + it[10] * (jd - it[3])) % 360) + 360) % 360 * DEG;
      E = keplerE(M, e); cE = Math.cos(E); sE = Math.sin(E);
      xv = a * (cE - e); yv = a * Math.sqrt(1 - e * e) * sE;
      rr = Math.hypot(xv, yv); v = Math.atan2(yv, xv);
      inc = it[6] * DEG; om = it[7] * DEG; w = it[8] * DEG;
      u = w + v; cu = Math.cos(u); su = Math.sin(u); cO = Math.cos(om); sO = Math.sin(om); ci = Math.cos(inc); si = Math.sin(inc);
      x = rr * (cO * cu - sO * su * ci); y = rr * (sO * cu + cO * su * ci); z = rr * su * si;
      o = i * 3; MNS.posA[o] = x - cx; MNS.posA[o + 1] = y - cy; MNS.posA[o + 2] = z - cz;
    }
  }
  if (MNS.nC && (S.show.minorc || S.minorFocus)) {
    for (i = 0; i < MNS.nC; i++) {
      it = MINOR.com[i]; e = it[3]; a = it[4];
      M = K_GAUSS / Math.pow(a, 1.5) * (jd - it[8]);
      E = keplerE(M, e); cE = Math.cos(E); sE = Math.sin(E);
      xv = a * (cE - e); yv = a * Math.sqrt(1 - e * e) * sE;
      rr = Math.hypot(xv, yv); v = Math.atan2(yv, xv);
      inc = it[5] * DEG; om = it[6] * DEG; w = it[7] * DEG;
      u = w + v; cu = Math.cos(u); su = Math.sin(u); cO = Math.cos(om); sO = Math.sin(om); ci = Math.cos(inc); si = Math.sin(inc);
      x = rr * (cO * cu - sO * su * ci); y = rr * (sO * cu + cO * su * ci); z = rr * su * si;
      o = i * 3; MNS.posC[o] = x - cx; MNS.posC[o + 1] = y - cy; MNS.posC[o + 2] = z - cz;
    }
  }
  if (MNS.oortRel && S.show.oort) {
    var op = MNS.oortPos, orl = MNS.oortRel, nn = MNS.nOort * 3;
    for (i = 0; i < nn; i += 3) { orl[i] = op[i] - cx; orl[i + 1] = op[i + 1] - cy; orl[i + 2] = op[i + 2] - cz; }
  }
}
function initMinorBuffers() {
  if (!R) return;
  var i, it, a, H, k, c, ca = new Float32Array(MINOR.ast.length * 4), cc = new Float32Array(MINOR.com.length * 4);
  for (i = 0; i < MINOR.ast.length; i++) {
    it = MINOR.ast[i]; a = it[5]; H = it[2];
    if (a < 1.5) c = [1.0, 0.62, 0.35];                  // 近地小行星
    else if (a < 3.3) c = [0.86, 0.79, 0.64];            // 主带
    else if (a < 5.5) c = [0.62, 0.82, 0.72];            // 木星特洛伊 / 其他
    else if (a < 30) c = [0.62, 0.74, 0.96];             // 半人马 / 外海王星
    else c = [0.52, 0.72, 1.0];                          // 海外天体（TNO）
    k = 0.4 + 0.6 * clamp((13 - H) / 12, 0, 1);
    ca[i * 4] = c[0]; ca[i * 4 + 1] = c[1]; ca[i * 4 + 2] = c[2]; ca[i * 4 + 3] = 0.30 + 0.70 * k;
  }
  for (i = 0; i < MINOR.com.length; i++) { cc[i * 4] = 0.55; cc[i * 4 + 1] = 0.86; cc[i * 4 + 2] = 1.0; cc[i * 4 + 3] = 0.62; }
  MNS.colA = R.makeColorBuffer(ca); MNS.colC = R.makeColorBuffer(cc);
  var D;
  for (i = 0; i < MINOR.ast.length; i++) { D = 1329 / Math.sqrt(0.15) * Math.pow(10, -MINOR.ast[i][2] / 5); MNS.radA[i] = D / 2; }   // 由 H 估算直径（反照率按 0.15）
  for (i = 0; i < MINOR.com.length; i++) MNS.radC[i] = 5;                              // 彗核：默认 5 km 半径
}
function initOort() {
  if (!R || MNS.oortCol) return;
  var n = 42000, pos = new Float32Array(n * 3), col = new Float32Array(n * 4), r = rng(20261218), i, rad, az, el, ct, st, cp, sp;
  for (i = 0; i < n; i++) {
    if (i < n * 0.28) {                       // Hills 云（内奥尔特）：偏扁的盘
      rad = 1800 * Math.pow(10, 0.95 * r());
      az = r() * TAU; el = gauss(r) * 0.10;
      pos[i * 3] = rad * Math.cos(el) * Math.cos(az); pos[i * 3 + 1] = rad * Math.cos(el) * Math.sin(az); pos[i * 3 + 2] = rad * Math.sin(el);
      col[i * 4] = 0.66; col[i * 4 + 1] = 0.72; col[i * 4 + 2] = 0.98;
    } else {                                   // 外奥尔特：球壳
      rad = 16000 * Math.pow(6.25, r());
      ct = 2 * r() - 1; st = Math.sqrt(1 - ct * ct); az = r() * TAU;
      pos[i * 3] = rad * st * Math.cos(az); pos[i * 3 + 1] = rad * st * Math.sin(az); pos[i * 3 + 2] = rad * ct;
      col[i * 4] = 0.58; col[i * 4 + 1] = 0.70; col[i * 4 + 2] = 1.0;
    }
    col[i * 4 + 3] = 0.10 + 0.26 * r();
  }
  MNS.oortPos = pos; MNS.oortRel = new Float32Array(n * 3); MNS.oortCol = R.makeColorBuffer(col); MNS.nOort = n;
}
function minorOrbitItem() {
  var mf = S.minorFocus; if (!mf) return null;
  if (mf.kind === 'x') { var q = minorItem('x', mf.i); return { id: '__minor', el: { a: q[5], e: q[4], i: q[6] * DEG, node: q[7] * DEG, argp: q[8] * DEG, M: (((q[9] + q[10] * (S.jd - q[3])) % 360) + 360) % 360 * DEG }, origin: null, basis: null, n: 240, rgba: [1.0, 0.82, 0.5, 0.8] }; }
  var it = mf.kind === 'a' ? MINOR.ast[mf.i] : MINOR.com[mf.i], el;
  if (mf.kind === 'a') el = { a: it[5], e: it[4], i: it[6] * DEG, node: it[7] * DEG, argp: it[8] * DEG, M: (((it[9] + it[10] * (S.jd - it[3])) % 360) + 360) % 360 * DEG };
  else el = { a: it[4], e: it[3], i: it[5] * DEG, node: it[6] * DEG, argp: it[7] * DEG, M: K_GAUSS / Math.pow(it[4], 1.5) * (S.jd - it[8]) };
  return { id: '__minor', el: el, origin: null, basis: null, n: mf.kind === 'a' ? 240 : 420, rgba: [1.0, 0.82, 0.5, 0.8] };
}
function minorClass(it, kind) {
  if (kind === 'c') return '编号彗星';
  var a = it[5];
  if (a < 1.5) return '近地小行星';
  if (a < 3.3) return '主带小行星';
  if (a < 5.5) return '木星特洛伊 / 其他';
  if (a < 30) return '半人马 / 外海王星';
  return '海外天体（TNO）';
}
function minorLabel(kind, i) { var it = minorItem(kind, i); return (kind === 'c' ? it[0] + (it[1] ? '/' + it[1] : '') : it[0] + (it[1] ? ' ' + it[1] : '')); }

var MINOR_BOOST = 8;                  // 灰球显示放大倍数：按 H 估算的半径 ×8（远处仍是点）
function minorDispRad(mf) {
  var km;
  if (mf.kind === 'x') { var q = minorItem('x', mf.i); km = 1329 / Math.sqrt(0.15) * Math.pow(10, -q[2] / 5) / 2; }
  else km = mf.kind === 'a' ? MNS.radA[mf.i] : MNS.radC[mf.i];
  return km / AU * S.mag * MINOR_BOOST;
}
function minorDefaultDist(mf) { return Math.max(minorDispRad(mf) * 4.5, 1e-13); }
function curMinDist() { return S.minorFollow ? Math.max(minorDispRad(S.minorFollow) * 1.3, 1e-14) : minDist(S.focus); }

function safeEnc(s) { return encodeURIComponent(s); }
function minorMore(kind, i) {
  var it = minorItem(kind, i); if (!it) return '';
  var nm = it[1] || '', pdes = it[0];
  var q = (pdes + ' ' + nm).trim();
  var h = '<div class="morelinks"><b>更多资料与影像：</b>';
  if (kind !== 'c') h += '<a href="https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=' + safeEnc(pdes) + '" target="_blank" rel="noopener">JPL SBDB 档案</a> · ';
  h += '<a href="https://en.wikipedia.org/w/index.php?search=' + safeEnc(q) + '" target="_blank" rel="noopener">Wikipedia 词条</a> · ';
  h += '<a href="https://images.nasa.gov/search?q=' + safeEnc(nm || pdes) + '" target="_blank" rel="noopener">NASA 影像库</a>';
  return h + '</div>';
}
function bodyMore(b) {
  return '<div class="morelinks"><b>更多资料与影像：</b><a href="https://en.wikipedia.org/w/index.php?search=' + safeEnc(b.zh + ' ' + b.en) + '" target="_blank" rel="noopener">Wikipedia 词条</a> · <a href="https://images.nasa.gov/search?q=' + safeEnc(b.en) + '" target="_blank" rel="noopener">NASA 影像库</a></div>';
}
function minorImgOf(kind, i) { if (kind === 'x') return null; var it = kind === 'a' ? MINOR.ast[i] : MINOR.com[i]; return MINOR_IMG[(kind === 'a' ? 'a:' : 'c:') + it[0]] || null; }
/* 编号小天体“灰球”：只有投影半径 >= 0.8px 时才画球（否则仍用点），按 H 估算的半径 × “天体放大” */
function drawMinorSpheres() {
  if (!R || !MNS.colA) return;
  var cx = cam.pos[0], cy = cam.pos[1], cz = cam.pos[2], i, k, kind, n, pos, px, py, pz, vz, rpx, rad;
  for (k = 0; k < 2; k++) {
    kind = k === 0 ? 'a' : 'c';
    n = k === 0 ? MNS.nA : MNS.nC; pos = k === 0 ? MNS.posA : MNS.posC;
    for (i = 0; i < n; i++) {
      if ((k === 0 ? !S.show.minor : !S.show.minorc) && !(S.minorFocus && S.minorFocus.kind === kind && S.minorFocus.i === i)) continue;   // 选中的那颗不受图层开关影响
      px = pos[i * 3]; py = pos[i * 3 + 1]; pz = pos[i * 3 + 2];
      vz = -(px * cam.back[0] + py * cam.back[1] + pz * cam.back[2]);
      if (vz <= 0) continue;
      rad = (k === 0 ? MNS.radA[i] : MNS.radC[i]) / AU * S.mag * MINOR_BOOST;
      rpx = rad * 0.5 * S.H / (vz * cam.tanY);
      if (rpx < 0.8) continue;
      R.body({ pos: [cx + px, cy + py, cz + pz], rot: IDENT3, radius: rad, flat: 0, tex: 'minor_grey', atmo: null, haze: null,
               ls: 0.35, ambient: 0.008, bright: 1.0, earth: false, cloudShift: 0 });
    }
  }
  if (S.minorFocus && S.minorFocus.kind === 'x') {        // 全量目录选中的那颗：也画灰球
    var mfx = S.minorFocus, wpx = minorWorldPos('x', mfx.i);
    var ddx = wpx[0] - cam.pos[0], ddy = wpx[1] - cam.pos[1], ddz = wpx[2] - cam.pos[2];
    var vzx = -(ddx * cam.back[0] + ddy * cam.back[1] + ddz * cam.back[2]);
    if (vzx > 0) {
      var radx = minorDispRad(mfx), rpxx = radx * 0.5 * S.H / (vzx * cam.tanY);
      if (rpxx >= 0.8) R.body({ pos: wpx, rot: IDENT3, radius: radx, flat: 0, tex: 'minor_grey', atmo: null, haze: null, ls: 0.35, ambient: 0.008, bright: 1.0, earth: false, cloudShift: 0 });
    }
  }
}

function focusMinor() {              // 双击聚焦编号小天体：镜头中心移到它，距离不变（不放大）
  var mf = S.minorFocus; if (!mf) return;
  var np = minorWorldPos(mf.kind, mf.i);
  var prev = S.minorFollow ? minorWorldPos(S.minorFollow.kind, S.minorFollow.i) : S.pos[S.focus];
  for (var i = 0; i < 3; i++) orbit.offset[i] = prev[i] + orbit.offset[i] - np[i];
  S.minorFollow = mf;
  S.focusNo = false;
  orbit.free = false;
  var l = Math.hypot(np[0], np[1], np[2]) || 1;
  orbit.yawGoal = Math.atan2(-np[1], -np[0]) + 0.75;
  orbit.pitchGoal = clamp(Math.asin(clamp(-np[2] / l, -1, 1)) + 0.35, -1.3, 1.3);
  drawFrame();
}
function zoomToMinor() {
  var mf = S.minorFocus; if (!mf) return;
  S.minorFollow = mf;
  orbit.offset = [0, 0, 0]; orbit.free = false;
  orbit.goalDist = minorDefaultDist(mf);
  var p = minorWorldPos(mf.kind, mf.i), l = Math.hypot(p[0], p[1], p[2]) || 1;
  orbit.yawGoal = Math.atan2(-p[1], -p[0]) + 0.75;
  orbit.pitchGoal = clamp(Math.asin(clamp(-p[2] / l, -1, 1)) + 0.35, -1.3, 1.3);
  drawFrame();
}
function renderMinorInfo(kind, i) {
  var it = minorItem(kind, i);
  var isAst = kind !== 'c';
  var e = isAst ? it[4] : it[3], a = isAst ? it[5] : it[4], inc = isAst ? it[6] : it[5];
  var q = a * (1 - e), Q = a * (1 + e), per = Math.pow(a, 1.5);
  var nm = isAst ? (it[1] || ('小行星 ' + it[0])) : (it[1] || it[0]);
  var label = isAst ? (it[0] + (it[1] ? ' ' + it[1] : '')) : (it[0] + (it[1] ? '/' + it[1] : ''));
  var img = minorImgOf(kind, i), rad = kind === 'x' ? (1329 / Math.sqrt(0.15) * Math.pow(10, -it[2] / 5) / 2) : (kind === 'a' ? MNS.radA[i] : MNS.radC[i]);
  var html = '<div class="ihead"><h2>' + nm + '</h2><span class="en">' + (isAst ? 'No. ' + it[0] : it[0]) + '</span><span class="tag">' + minorClass(it, kind) + '</span></div>';
  if (img) html += '<div class="mimg"><img src="' + img.u + '" alt="' + label + '"><div class="cr">影像：' + (img.c || 'NASA') + '</div></div>';
  html += '<p class="desc">' + (isAst ? '第 ' + it[0] + ' 号编号小行星。' : '编号周期彗星 ' + it[0] + '。') + '轨道根数来自 JPL Small-Body Database；灰球是按绝对星等估算的通用占位球（反照率按 0.15，显示时放大 ×8）。' + (kind === 'x' ? '' : '') + '</p>';
  html += '<table>';
  html += '<tr><td>编号 / 类型</td><td>' + it[0] + ' · ' + minorClass(it, kind) + '</td></tr>';
  if (isAst) html += '<tr><td>绝对星等 H</td><td>' + it[2].toFixed(2) + '</td></tr>';
  html += '<tr><td>轨道半长轴</td><td>' + a.toFixed(3) + ' AU</td></tr>';
  html += '<tr><td>偏心率 / 倾角</td><td>' + e.toFixed(4) + ' / ' + inc.toFixed(2) + '°</td></tr>';
  html += '<tr><td>近日点 / 远日点</td><td>' + q.toFixed(2) + ' / ' + Q.toFixed(2) + ' AU</td></tr>';
  html += '<tr><td>公转周期</td><td>' + (per < 1 ? per.toFixed(2) + ' 年' : per.toFixed(1) + ' 年') + '</td></tr>';
  if (isAst) html += '<tr><td>平均运动 n</td><td>' + it[10].toFixed(4) + ' °/天</td></tr>';
  html += '<tr><td>历元（JD）</td><td>' + it[3] + '</td></tr>';
  html += '<tr><td>估算直径</td><td>≈ ' + (rad * 2).toFixed(rad * 2 >= 100 ? 0 : (rad * 2 >= 10 ? 1 : 2)) + ' km' + (kind === 'c' ? '（默认彗核）' : '（由 H 估算）') + '</td></tr>';
  html += '</table>';
  html += minorMore(kind, i);
  html += '<div class="act"><button class="tb" id="i-mzoom" title="把镜头拉到它身边，看灰球实体">放大到它</button>' +
          '<button class="tb" id="i-morb" title="只控制当前选中的这颗编号小天体的轨道线">' + (S.minorOrbitOn === false ? '显示轨道' : '关闭轨道') + '</button>' +
          '<button class="tb" id="i-mclose">关闭</button></div>';
  $('info').innerHTML = html;
  $('i-mzoom').addEventListener('click', zoomToMinor);
  $('i-morb').addEventListener('click', function () {
    S.minorOrbitOn = S.minorOrbitOn === false ? true : false;
    renderMinorInfo(kind, i);
    drawFrame();
  });
  $('i-mclose').addEventListener('click', function () { closeMinor(); });
}

function releaseMinorCam() {          // 结束“跟随编号小天体”：把相机换成以 S.focus 为基准的固定偏移，位置不变
  if (!S.minorFollow) return;
  var mf = S.minorFollow, p = minorWorldPos(mf.kind, mf.i), f = S.pos[S.focus] || [0, 0, 0];
  orbit.offset[0] += p[0] - f[0]; orbit.offset[1] += p[1] - f[1]; orbit.offset[2] += p[2] - f[2];
  orbit.free = true;
  S.minorFollow = null;
}
function closeMinor() {               // 取消：只清选中/介绍/轨道/标记，镜头原地不动、正在进行的推拉/转向也停住
  orbit.yawGoal = orbit.yaw; orbit.pitchGoal = orbit.pitch;
  orbit.goalDist = orbit.dist;
  orbit.free = true;                    // 冻结残留的 offset 回中，镜头不再漂移
  S.minorFocus = null; S.minorOrbitOn = true; S.selected = null;
  S.focusNo = true;
  $('right-title').textContent = '天体信息';
  renderInfo();
  refreshList();
  drawFrame();
}
function gotoMinor(kind, i) {
  if (kind === 'a' && !(i >= 0 && i < MNS.nA)) return;
  if (kind === 'c' && !(i >= 0 && i < MNS.nC)) return;
  if (kind === 'x' && !(ALLAST.ready && i >= 0 && i < ALLAST.n)) return;
  // 查询 = 只选中：只显示介绍 / 影像 / 轨道 / 标记，不对相机做任何操作（不聚焦、不缩放、不切视角）
  S.minorFocus = { kind: kind, i: i };
  S.minorOrbitOn = true;
  S.selected = null;
  $('right-title').textContent = '编号天体';
  var info = $('minor-info');
  if (info) info.innerHTML = '<span style="color:#8fa5c8">已选中 <b style="color:#ffd27a">' + minorLabel(kind, i) + '</b>，介绍与影像见右侧。双击结果或点「放大到它」可聚焦（不改变缩放）。</span>';
  renderMinorInfo(kind, i);
  refreshList();
  drawFrame();
}
function initMinorUI() {
  var cnt = $('minor-cnt');
  if (cnt) cnt.textContent = '· ' + MNS.nA + ' + ' + MNS.nC + ' 颗';
  var inp = $('msearch'), box = $('mresults');
  if (!inp || !box) return;
  var lastQ = '';
  function render() {
    var q = (inp.value || '').trim().toLowerCase();
    if (q === lastQ) return; lastQ = q;
    if (!q) { box.innerHTML = ''; return; }
    var out = [], i, it, nm, num, kind, hit;
    for (i = 0; i < MNS.nA && out.length < 60; i++) {
      it = MINOR.ast[i]; num = it[0]; nm = (it[1] || '').toLowerCase();
      hit = num === q || num.indexOf(q) === 0 || nm.indexOf(q) >= 0;
      if (hit) out.push({ k: 'a', i: i, num: num, name: it[1], note: minorClass(it, 'a') + ' · a ' + it[5].toFixed(2) + ' AU', sc: num === q ? 0 : nm === q ? 1 : num.indexOf(q) === 0 ? 2 : nm.indexOf(q) === 0 ? 3 : 4 });
    }
    for (i = 0; i < MNS.nC && out.length < 90; i++) {
      it = MINOR.com[i]; num = it[0].toLowerCase(); nm = (it[1] || '').toLowerCase();
      hit = num === q || num.indexOf(q) === 0 || nm.indexOf(q) >= 0;
      if (hit) out.push({ k: 'c', i: i, num: it[0], name: it[1], note: '编号彗星 · a ' + it[4].toFixed(2) + ' AU', sc: num === q ? 0 : nm === q ? 1 : num.indexOf(q) === 0 ? 2 : nm.indexOf(q) === 0 ? 3 : 4 });
    }
    for (var ci = 0; ci < CRAFT.length; ci++) {
      var cc = CRAFT[ci], cz = (cc.zh || '').toLowerCase(), ce = (cc.en || '').toLowerCase();
      if (cz.indexOf(q) >= 0 || ce.indexOf(q) >= 0) {
        out.push({ k: 's', i: ci, num: cc.zh, name: cc.en, note: cc.kind + ' · 空间设备', sc: (cz === q || ce === q) ? 1 : ((cz.indexOf(q) === 0 || ce.indexOf(q) === 0) ? 3 : 4) });
      }
    }
    for (var bkey in B) {
      var bb = B[bkey];
      var bz = (bb.zh || '').toLowerCase(), be = (bb.en || '').toLowerCase();
      if (bz.indexOf(q) >= 0 || be.indexOf(q) >= 0) {
        out.push({ k: 'b', i: bkey, num: bb.zh, name: bb.en, note: bb.type + ' · 主列表', sc: (bz === q || be === q) ? 1 : ((bz.indexOf(q) === 0 || be.indexOf(q) === 0) ? 3 : 4) });
      }
    }
    if (ALLAST.ready) {
      var seenN = {};
      for (i = 0; i < out.length; i++) if (out[i].k !== 'x') seenN[out[i].num] = 1;
      if (/^\d+$/.test(q)) {
        var pn = parseInt(q, 10);
        if (pn >= 1 && pn <= ALLAST.n && !seenN[String(pn)] && out.length < 80) {
          var xi = pn - 1;
          out.push({ k: 'x', i: xi, num: String(pn), name: (ALLAST.names && ALLAST.names[String(pn)]) || '', note: '全量编号 · ' + minorClass(minorItem('x', xi), 'a') + ' · a ' + ALLAST.el[xi * 8].toFixed(2) + ' AU', sc: 0 });
        }
      }
      if (ALLAST.namelist && q.length >= 2) {
        var cntx = 0;
        for (i = 0; i < ALLAST.namelist.length && cntx < 25; i++) {
          var nk = ALLAST.namelist[i], xn = ALLAST.names[nk].toLowerCase();
          if (xn.indexOf(q) < 0 || seenN[nk]) continue;
          var xi2 = (+nk) - 1;
          out.push({ k: 'x', i: xi2, num: nk, name: ALLAST.names[nk], note: '全量编号 · ' + minorClass(minorItem('x', xi2), 'a') + ' · a ' + ALLAST.el[xi2 * 8].toFixed(2) + ' AU', sc: xn === q ? 1 : xn.indexOf(q) === 0 ? 3 : 4 });
          cntx++;
        }
      }
    }
    var rk = function (k) { return k === 'b' ? 0 : (k === 's' ? 1 : (k === 'a' ? 2 : (k === 'c' ? 3 : 4))); };
    out.sort(function (x, y) { return x.sc - y.sc || rk(x.k) - rk(y.k) || (x.k === 'b' || y.k === 'b' || x.k === 's' || y.k === 's' ? 0 : x.i - y.i); });
    var h = '';
    for (i = 0; i < Math.min(out.length, 14); i++) {
      var o = out[i];
      h += '<div class="mres" data-k="' + o.k + '" data-i="' + o.i + '"><b>' + o.num + (o.name ? ' ' + o.name : '') + '</b><small>' + o.note + '</small></div>';
    }
    if (!out.length) h = '<div class="note" style="padding:3px 2px">没有找到（试试编号如 433，或英文名如 Eros / Eris）</div>';
    else if (out.length > 14) h += '<div class="note" style="padding:2px">… 共 ' + out.length + ' 条，只显示前 14 条</div>';
    box.innerHTML = h;
  }
  inp.addEventListener('input', render);
  function activate(el, dbl) {          // 搜索结果：主列表天体 → select/focusOn；编号小天体 → gotoMinor/focusMinor
    if (!el) return;
    var k = el.getAttribute('data-k'), ii = el.getAttribute('data-i');
    if (k === 'b') { select(ii); if (dbl) focusOn(ii); }
    else if (k === 's') { showCraft(+ii); }
    else { gotoMinor(k, +ii); if (dbl) focusMinor(); }
  }
  box.addEventListener('click', function (e) {
    activate(e.target.closest ? e.target.closest('.mres') : null, false);
  });
  box.addEventListener('dblclick', function (e) {     // 双击搜索结果：选中 + 聚焦（只居中，不放大）
    activate(e.target.closest ? e.target.closest('.mres') : null, true);
  });
  inp.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') activate(box.querySelector('.mres'), false);
  });
}



/* ===== 天文探索编年史 ===== */
var CHRON = window.CHRON || [];


/* ===== 空间设备资料卡 ===== */
function renderCraftInfo(i) {
  var c = CRAFT[i]; if (!c) return;
  var html = '<div class="ihead"><h2>' + c.zh + '</h2><span class="en">' + c.en + '</span><span class="tag">' + c.kind + '</span></div>';
  if (c.img) html += '<div class="mimg"><img src="' + c.img + '" alt="' + c.en + '"><div class="cr">影像：' + (c.credit || 'NASA') + '</div></div>';
  html += '<p class="desc">' + c.desc + '</p>';
  html += '<table>' +
    '<tr><td>类型</td><td>' + c.kind + '</td></tr>' +
    '<tr><td>机构</td><td>' + c.org + '</td></tr>' +
    '<tr><td>发射</td><td>' + c.launched + '</td></tr>' +
    '<tr><td>目标 / 位置</td><td>' + c.target + '</td></tr>' +
    '<tr><td>状态</td><td>' + c.status + '</td></tr>' +
    '</table>';
  html += '<div class="morelinks"><b>更多资料与影像：</b><a href="https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(c.en) + '" target="_blank" rel="noopener">Wikipedia 词条</a>' +
    (c.site ? ' · <a href="' + c.site + '" target="_blank" rel="noopener">NASA 任务页</a>' : '') +
    ' · <a href="https://images.nasa.gov/search?q=' + encodeURIComponent(c.en) + '" target="_blank" rel="noopener">NASA 影像库</a></div>';
  html += '<div class="act"><button class="tb" id="i-close">关闭</button></div>';
  $('info').innerHTML = html;
  $('i-close').addEventListener('click', function () {
    $('right-title').textContent = '天体信息';
    renderInfo();
  });
}
function showCraft(i) {
  var c = CRAFT[i]; if (!c) return;
  S.minorFocus = null; S.minorOrbitOn = true; S.selected = null;
  $('right-title').textContent = '空间设备';
  renderCraftInfo(i);
  refreshList();
  drawFrame();
}
function initCraftUI() {
  var box = $('craftlist'); if (!box) return;
  var cnt = $('craft-cnt'); if (cnt) cnt.textContent = '· ' + CRAFT.length + ' 张资料卡';
  var h = '';
  for (var i = 0; i < CRAFT.length; i++) {
    h += '<div class="mres" data-i="' + i + '"><b>' + CRAFT[i].zh + '</b><small>' + CRAFT[i].kind + '</small></div>';
  }
  box.innerHTML = h;
  box.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('.mres') : null;
    if (el) showCraft(+el.getAttribute('data-i'));
  });
}
function initChronUI() {
  var box = $('chronlist'); if (!box) return;
  var h = '';
  for (var i = 0; i < CHRON.length; i++) h += '<div class="chronrow" data-i="' + i + '"><b>' + CHRON[i][0] + '</b> ' + CHRON[i][1] + '<div class="note">' + CHRON[i][2] + '</div></div>';
  box.innerHTML = h;
  var brief = $('chron-brief'); if (brief) brief.textContent = CHRON[0][0] + '–' + CHRON[CHRON.length - 1][0] + ' · ' + CHRON.length + ' 条';
  box.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('.chronrow') : null; if (!el) return;
    var y = CHRON[+el.getAttribute('data-i')][0];
    S.jd = A.dateToJD(Date.UTC(y, 0, 1)) + A.DT; syncTimeInputs(true); updateClock(); drawFrame();
  });
}

/* ===== 天文探索编年史：多级目录的《天文学发展全史》（卷→章→节→条目） ===== */
function initChronPage() {
  var page = $('chronpage'); if (!page) return;
  var grid = $('chrongrid'); if (!grid) return;
  var VOLS = (window.CHRON && window.CHRON.volumes) ? window.CHRON.volumes : window.CHRON;
  if (!VOLS || !VOLS.length || !VOLS[0].chapters) return;
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  var nCh = 0, nSec = 0, nEnt = 0;
  var toc = '', body = '';
  for (var vi = 0; vi < VOLS.length; vi++) {
    var V = VOLS[vi], vcnt = 0, vsec = 0, vch = 0;
    var vToc = '<details class="ctoc-vol"' + (vi === 0 ? ' open' : '') + '><summary>' + esc(V.title) + '</summary>';
    var vbody = '<section class="ch-vol" id="' + esc(V.id) + '">' +
      '<h2 class="ch-vol-h">' + esc(V.title) + '</h2>' +
      (V.range ? '<div class="ch-vol-range">' + esc(V.range) + '</div>' : '') +
      (V.intro ? '<p class="ch-vol-intro">' + esc(V.intro) + '</p>' : '');
    for (var ci = 0; ci < V.chapters.length; ci++) {
      var C = V.chapters[ci]; nCh++; vch++;
      var ccnt = 0;
      for (var si = 0; si < C.sections.length; si++) ccnt += C.sections[si].entries.length;
      vcnt += ccnt; nEnt += ccnt;
      var chId = C.id || (V.id + 'c' + (ci + 1));
      vToc += '<div class="ctoc-chap"><a href="#' + esc(chId) + '" data-ch="' + esc(chId) + '">' + esc(C.title) + ' <i>' + ccnt + '</i></a>';
      vbody += '<details class="ch-chap" id="' + esc(chId) + '"><summary><span class="ch-sum-t">' + esc(C.title) + '</span><span class="ch-cnt">' + C.sections.length + ' 节 · ' + ccnt + ' 条</span></summary><div class="ch-chap-body">' +
        (C.intro ? '<p class="ch-intro">' + esc(C.intro) + '</p>' : '');
      for (var si = 0; si < C.sections.length; si++) {
        var Sec = C.sections[si]; nSec++; vsec++;
        var sid = Sec.id || (chId + 's' + (si + 1));
        vToc += '<div class="ctoc-sec"><a href="#' + esc(sid) + '" data-ch="' + esc(chId) + '">' + esc(Sec.title) + '</a></div>';
        vbody += '<details class="ch-sec" id="' + esc(sid) + '"><summary>' + esc(Sec.title) + ' <span class="ch-cnt">' + Sec.entries.length + ' 条</span></summary><div class="ch-sec-body">' +
          (Sec.summary ? '<p class="ch-sec-intro">' + esc(Sec.summary) + '</p>' : '');
        for (var ei = 0; ei < Sec.entries.length; ei++) {
          var E = Sec.entries[ei];
          var refs = '';
          if (E.refs && E.refs.length) {
            var rr = [];
            for (var k = 0; k < E.refs.length; k++) rr.push('<a href="' + esc(E.refs[k][1]) + '" target="_blank" rel="noopener">' + esc(E.refs[k][0]) + ' ↗</a>');
            refs = '<p class="ce-ref">资料：' + rr.join(' · ') + '</p>';
          }
          vbody += '<article class="chronentry" id="e_' + esc(sid) + '_' + ei + '"><div class="ce-year">' + esc(E.y) + '</div><div class="ce-main"><h3>' + esc(E.t) + '</h3>' +
            (E.img ? '<img src="' + esc(E.img) + '" loading="lazy" alt="">' : '') +
            '<p class="ce-long">' + esc(E.long || E.d) + '</p>' + refs + '</div></article>';
        }
        vbody += '</div></details>';
      }
      vbody += '</div></details>';
      vToc += '</div>';
    }
    vToc += '</details>';
    toc += vToc;
    body += vbody + '</section>';
  }
  grid.innerHTML = body;
  var tb = $('chron-toc-body'); if (tb) tb.innerHTML = toc;
  var meta = $('chron-meta'); if (meta) meta.textContent = VOLS.length + ' 编 · ' + nCh + ' 章 · ' + nSec + ' 节 · ' + nEnt + ' 条 · 史前—2024';
  var foot = $('chronfoot'); if (foot) foot.textContent = '《天文学发展全史》共 ' + VOLS.length + ' 编 · ' + nCh + ' 章 · ' + nSec + ' 节 · ' + nEnt + ' 条。点章节标题展开 / 收起；左侧目录可跳转（卷 → 章 → 节）；按 Esc 关闭。';

  var expand = $('chron-expand'), collapse = $('chron-collapse');
  if (expand) expand.addEventListener('click', function () { var ds = grid.querySelectorAll('details'); for (var i = 0; i < ds.length; i++) ds[i].open = true; });
  if (collapse) collapse.addEventListener('click', function () { var ds = grid.querySelectorAll('details.ch-chap, details.ch-sec'); for (var i = 0; i < ds.length; i++) ds[i].open = false; page.scrollTop = 0; });

  // 目录点击：先展开祖先 <details>，再滚动定位
  if (tb) tb.addEventListener('click', function (ev) {
    var a = ev.target.closest ? ev.target.closest('a[href^="#"]') : null; if (!a) return;
    ev.preventDefault();
    var el = document.getElementById(a.getAttribute('href').slice(1)); if (!el) return;
    if (el.tagName === 'DETAILS') el.open = true;
    var p = el.parentElement;
    while (p && p !== grid) { if (p.tagName === 'DETAILS') p.open = true; p = p.parentElement; }
    el.scrollIntoView({ block: 'start' });
  });

  $('btn-chron').addEventListener('click', function () { page.hidden = false; page.scrollTop = 0; });
  $('chron-close').addEventListener('click', function () { page.hidden = true; });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !page.hidden) page.hidden = true; });
}


/* ================= C 方案：全量编号小行星（895,910 颗，外置数据包） ================= */
var ALLAST = { n: 0, ref: 2461200.5, ready: false, loading: false, err: null };
function loadAllAst() {
  if (ALLAST.loading || ALLAST.ready || !R) return;
  ALLAST.loading = true;
  fetch('cdata/meta.json').then(function (r) { if (!r.ok) throw new Error('meta ' + r.status); return r.json(); }).then(function (m) {
    ALLAST.n = m.n; ALLAST.ref = m.refJD;
    return Promise.all([
      fetch('cdata/asteroids.bin').then(function (r) { if (!r.ok) throw new Error('bin ' + r.status); return r.arrayBuffer(); }),
      fetch('cdata/names.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
    ]);
  }).then(function (arr) {
    var n = ALLAST.n, el = new Float32Array(arr[0], 0, n * 8);
    R.setBigAst(el, n);
    ALLAST.el = el;
    ALLAST.names = arr[1] || {};
    ALLAST.namelist = Object.keys(ALLAST.names);
    ALLAST.ready = true; ALLAST.loading = false;
    var c = $('allast-cnt'); if (c) c.textContent = '· ' + n.toLocaleString('en-US') + ' 颗已载入';
    drawFrame();
  }).catch(function (e) { ALLAST.err = e; ALLAST.loading = false; if (window.console) console.error('allast', e); $('allast-cnt') && ($('allast-cnt').textContent = '· 数据加载失败'); });
}

/* ================= 相机 ================= */
function setProjection(fov, aspect, near, far) {
  var f = 1 / Math.tan(fov / 2), nf = 1 / (near - far), P = cam.proj;
  P.fill(0);
  P[0] = f / aspect; P[5] = f; P[10] = (far + near) * nf; P[11] = -1; P[14] = 2 * far * near * nf;
  cam.tanY = 1 / f; cam.tanX = cam.tanY * aspect; cam.fov = fov;
}
function updateCamera(dt) {
  var k = 1 - Math.exp(-dt * 5), b, fov, upRef = [0, 0, 1], i, yaw, o;
  if (S.view === 'sky') {
    obs = observer();
    o = obs;
    if (S.skyLock && S.pos[S.skyLock]) {          // 锁定目标：视线中心每一帧都跟着它走（时间推进也能跟住）
      var lk = S.pos[S.skyLock];
      var la = altAzOf([lk[0] - o.pos[0], lk[1] - o.pos[1], lk[2] - o.pos[2]], o);
      skyCam.az = la.az; skyCam.alt = clamp(la.alt, -89.5 * DEG, 89.5 * DEG);
      skyCam.azGoal = null; skyCam.altGoal = null;
    } else if (skyCam.azGoal !== null) {
      skyCam.az += angDiff(skyCam.azGoal, skyCam.az) * k;
      skyCam.alt += (skyCam.altGoal - skyCam.alt) * k;
      if (Math.abs(angDiff(skyCam.azGoal, skyCam.az)) < 1e-4 && Math.abs(skyCam.altGoal - skyCam.alt) < 1e-4) skyCam.azGoal = null;
    }
    if (skyCam.fovGoal !== null) {           // 视场总是朝 fovGoal 平滑过渡（不管是否锁定 / 正在转向）——放大按钮才一直有反应
      skyCam.fov = Math.exp(Math.log(skyCam.fov) + (Math.log(skyCam.fovGoal) - Math.log(skyCam.fov)) * k);
      if (Math.abs(skyCam.fovGoal - skyCam.fov) < 1e-4) { skyCam.fov = skyCam.fovGoal; skyCam.fovGoal = null; }
    }
    var ca = Math.cos(skyCam.alt), sa = Math.sin(skyCam.alt), cz = Math.cos(skyCam.az), sz = Math.sin(skyCam.az);
    b = [-(ca * (cz * o.north[0] + sz * o.east[0]) + sa * o.up[0]), -(ca * (cz * o.north[1] + sz * o.east[1]) + sa * o.up[1]), -(ca * (cz * o.north[2] + sz * o.east[2]) + sa * o.up[2])];
    cam.pos = o.pos; fov = skyCam.fov * DEG; upRef = o.up; yaw = skyCam.az;
  } else if (S.view === 'earth') {
    if (S.earthLock && S.pos[S.earthLock] && S.pos.earth) {     // 从地球看：锁定目标，视线每一帧跟着它（时间推进也跟住）
      var ep = S.pos.earth, lt = S.pos[S.earthLock];
      var ex = lt[0] - ep[0], ey = lt[1] - ep[1], ez = lt[2] - ep[2], elen = Math.hypot(ex, ey, ez) || 1;
      earthCam.az = Math.atan2(ey, ex); earthCam.el = Math.asin(clamp(ez / elen, -1, 1));
      earthCam.azGoal = null; earthCam.elGoal = null;
    } else if (earthCam.azGoal !== null) {
      earthCam.az += angDiff(earthCam.azGoal, earthCam.az) * k;
      earthCam.el += (earthCam.elGoal - earthCam.el) * k;
      if (Math.abs(angDiff(earthCam.azGoal, earthCam.az)) < 1e-4 && Math.abs(earthCam.elGoal - earthCam.el) < 1e-4) { earthCam.az = earthCam.azGoal; earthCam.el = earthCam.elGoal; earthCam.azGoal = null; }
    }
    if (earthCam.fovGoal !== null) {         // 视场总是朝 fovGoal 平滑过渡
      earthCam.fov = Math.exp(Math.log(earthCam.fov) + (Math.log(earthCam.fovGoal) - Math.log(earthCam.fov)) * k);
      if (Math.abs(earthCam.fovGoal - earthCam.fov) < 1e-4) { earthCam.fov = earthCam.fovGoal; earthCam.fovGoal = null; }
    }
    b = dirFrom(earthCam.az + Math.PI, -earthCam.el);          // 相机在地球，b 是视线方向的反方向
    cam.pos = [S.pos.earth[0], S.pos.earth[1], S.pos.earth[2]];
    fov = earthCam.fov * DEG;
    yaw = earthCam.az;
  } else {
    var fp = S.minorFollow ? minorWorldPos(S.minorFollow.kind, S.minorFollow.i) : S.pos[S.focus], d = Math.exp(-dt * 4.5);
    if (!orbit.free) for (i = 0; i < 3; i++) orbit.offset[i] *= d;      // 指针缩放后枢轴先固定住，重新聚焦时才回到天体
    orbit.dist = Math.exp(Math.log(orbit.dist) + (Math.log(orbit.goalDist) - Math.log(orbit.dist)) * k);
    orbit.yaw += angDiff(orbit.yawGoal, orbit.yaw) * k;
    orbit.pitch += (orbit.pitchGoal - orbit.pitch) * k;
    b = dirFrom(orbit.yaw, orbit.pitch);                       // 从目标指向相机
    for (i = 0; i < 3; i++) cam.pos[i] = fp[i] + orbit.offset[i] + b[i] * orbit.dist;
    fov = 40 * DEG;
    yaw = orbit.yaw;
  }
  var f = [-b[0], -b[1], -b[2]];                               // 视线方向
  cam.back = b;
  var right = cross(f, upRef);
  if (Math.hypot(right[0], right[1], right[2]) < 1e-4) right = cross(f, dirFrom(yaw, 0));
  cam.right = norm(right);
  cam.up = cross(cam.right, f);
  // 近、远裁剪面：按场景里最近、最远的天体动态确定
  var nearest = Infinity, farthest = 0, id, b, p, dd, rad;
  for (id in S.pos) {
    b = B[id];
    if (!b || ((S.view === 'earth' || S.view === 'sky') && id === 'earth') || (b.comet && !S.show.comets)) continue;
    p = S.pos[id]; dd = Math.hypot(p[0] - cam.pos[0], p[1] - cam.pos[1], p[2] - cam.pos[2]); rad = b.radius / AU * magOf(id);
    if (dd - rad < nearest) nearest = dd - rad;
    if (dd + rad > farthest) farthest = dd + rad;
  }
  if (S.minorFollow) { var mfw = minorWorldPos(S.minorFollow.kind, S.minorFollow.i), mfd = Math.hypot(mfw[0] - cam.pos[0], mfw[1] - cam.pos[1], mfw[2] - cam.pos[2]); if (mfd * 0.5 < nearest) nearest = mfd * 0.5; }   // 近裁剪面跟着编号小天体走
  var far = Math.max(farthest * 1.5, Math.hypot(cam.pos[0], cam.pos[1], cam.pos[2]) + 80);
  if (S.show.oort && S.view !== 'sky' && S.view !== 'earth') far = Math.max(far, 240000);
  var near = Math.max(nearest * 0.5, 1e-10);
  if (near > far * 0.05) near = far * 0.05;
  setProjection(fov, S.W / S.H, near, far);
}
/* ================= 星图投影方式 =================
 * 透视（gnomonic）/ 球极（stereographic）/ 等距方位（azimuthal equidistant）/ 等积方位（Lambert）
 * 屏幕半径 ρ 以“竖边中点 = 1”为单位：ρ(θ) 随投影方式不同；θ 是离视线中心的角距。
 * 透视沿用原来的矩阵管线；其余三种在顶点 / 片元着色器里按 skyNdc / skyDirFromNdc 投影。
 */
function skyProjOn() { return S.view === 'sky' && S.proj !== 'persp' && !!R; }
function skyProjMode() { return S.proj === 'stereo' ? 1 : S.proj === 'equid' ? 2 : S.proj === 'equalarea' ? 3 : 0; }
function skyProjRho(th, fovRad) {
  var f = fovRad / 2;
  if (S.proj === 'stereo') return Math.tan(th / 2) / Math.tan(f / 2);
  if (S.proj === 'equid') return th / f;
  if (S.proj === 'equalarea') return Math.sin(th / 2) / Math.sin(f / 2);
  return Math.tan(th) / Math.tan(f);
}
function skyProjDRho(th, fovRad) {
  var f = fovRad / 2;
  if (S.proj === 'stereo') { var c = Math.cos(th / 2); return 0.5 / (c * c * Math.tan(f / 2)); }
  if (S.proj === 'equid') return 1 / f;
  if (S.proj === 'equalarea') return Math.cos(th / 2) / (2 * Math.sin(f / 2));
  var c2 = Math.cos(th); return 1 / (c2 * c2 * Math.tan(f));
}
/* 相对相机的向量 (dx,dy,dz)（长度 dist）→ 屏幕设备像素 */
function skyProjVec(dx, dy, dz, dist) {
  var vx = dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2];
  var vy = dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2];
  var vz = -(dx * cam.back[0] + dy * cam.back[1] + dz * cam.back[2]);
  var ct = clamp(vz / dist, -1, 1), th = Math.acos(ct), st2 = Math.sqrt(Math.max(0, 1 - ct * ct));
  if (th > Math.PI - 1e-4) return null;
  var asp = cam.tanX / cam.tanY, rho = skyProjRho(th, skyCam.fov * DEG);
  var q = st2 > 1e-9 ? rho / st2 : 1;
  var u = q * (vx / dist) / asp, v = q * (vy / dist);
  return { x: (u * 0.5 + 0.5) * S.W, y: (0.5 - v * 0.5) * S.H, z: vz, k: 0.5 * S.H * skyProjDRho(th, skyCam.fov * DEG) / dist };
}
function project(p) {       // 世界坐标 → 屏幕（设备像素）；k 为该深度处每 AU 对应的像素数
  if (skyProjOn()) {
    var qx = p[0] - cam.pos[0], qy = p[1] - cam.pos[1], qz = p[2] - cam.pos[2], qd = Math.hypot(qx, qy, qz);
    return qd > 1e-12 ? skyProjVec(qx, qy, qz, qd) : null;
  }
  var dx = p[0] - cam.pos[0], dy = p[1] - cam.pos[1], dz = p[2] - cam.pos[2];
  var vz = -(dx * cam.back[0] + dy * cam.back[1] + dz * cam.back[2]);
  if (vz <= 0) return null;
  var vx = dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2], vy = dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2];
  return { x: (vx / (vz * cam.tanX) * 0.5 + 0.5) * S.W, y: (0.5 - vy / (vz * cam.tanY) * 0.5) * S.H, z: vz, k: 0.5 * S.H / (vz * cam.tanY) };
}
function projectDir(d) {
  if (skyProjOn()) {
    var dl = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
    return dl > 1e-12 ? skyProjVec(d[0], d[1], d[2], dl) : null;
  }
  var vz = -(d[0] * cam.back[0] + d[1] * cam.back[1] + d[2] * cam.back[2]);
  if (vz <= 1e-6) return null;
  var vx = dot(d, cam.right), vy = dot(d, cam.up);
  return { x: (vx / (vz * cam.tanX) * 0.5 + 0.5) * S.W, y: (0.5 - vy / (vz * cam.tanY) * 0.5) * S.H };
}

/* ================= 轨道 ================= */
var orbWorld = new Float64Array(421 * 3), orbRel = new Float32Array(421 * 3);
function ensureOrbRel(n) { if (orbRel.length < n * 3) orbRel = new Float32Array(Math.max(n * 3, orbRel.length * 2)); }
/* 自适应轨道采样：按屏幕上的弦高误差细分（近景放大时轨道也贴着天体走，不会“切弦”偏出去）
   返回世界坐标平铺数组 [x,y,z,...]（闭合：最后一点回到起点）。o: 轨道项 { el, origin, basis, shift, n } */
var ORB_TOL_PX = 0.35;
function buildOrbitAdaptive(o) {
  var el = o.el, a = el.a, e = el.e, s = Math.sqrt(1 - e * e), ci = Math.cos(el.i), si = Math.sin(el.i), cO = Math.cos(el.node), sO = Math.sin(el.node);
  var ox = o.origin ? o.origin[0] : 0, oy = o.origin ? o.origin[1] : 0, oz = o.origin ? o.origin[2] : 0;
  var sx = o.shift ? o.shift[0] : 0, sy = o.shift ? o.shift[1] : 0, sz = o.shift ? o.shift[2] : 0;
  var basis = o.basis;
  function pt(E) {
    var xv = a * (Math.cos(E) - e), yv = a * s * Math.sin(E), u = el.argp + Math.atan2(yv, xv), rr = Math.hypot(xv, yv);
    var cu = Math.cos(u), su = Math.sin(u), x = rr * (cO * cu - sO * su * ci), y = rr * (sO * cu + cO * su * ci), z = rr * su * si;
    if (basis) { var X = basis[0] * x + basis[3] * y + basis[6] * z, Y = basis[1] * x + basis[4] * y + basis[7] * z, Z = basis[2] * x + basis[5] * y + basis[8] * z; x = X; y = Y; z = Z; }
    return [ox + x + sx, oy + y + sy, oz + z + sz];
  }
  var out = [], MAXD = 16, BUDGET = 72000, maxErr = 0;      // 顶点数上限（90 万坐标，安全阀）
  function nearScreen(s1, s2) {                  // 线段屏幕包围盒是否碰到视口（含边距）
    var m = 60 * S.dpr;
    return Math.max(s1.x, s2.x) > -m && Math.min(s1.x, s2.x) < S.W + m && Math.max(s1.y, s2.y) > -m && Math.min(s1.y, s2.y) < S.H + m;
  }
  function refine(E1, P1, S1, E2, P2, S2, d) {
    if (d >= MAXD || out.length > BUDGET) return;
    var Em = (E1 + E2) / 2, Pm = pt(Em), Sm = project(Pm), sub = false;
    // 这段弦是否“值得看”：端点/中点在屏幕内，或整条弦的屏幕包围盒穿过视口（投影为 null 的背面点不算）
    var seen = (S1 && nearScreen(S1, S1)) || (S2 && nearScreen(S2, S2)) || (Sm && nearScreen(Sm, Sm)) ||
               (S1 && S2 && nearScreen(S1, S2));
    if (seen) {
      if (!S1 || !S2 || !Sm) sub = true;            // 跨视平面（有端点被裁掉）→ 继续拆
      else {
        var ex = S2.x - S1.x, ey = S2.y - S1.y, l2 = ex * ex + ey * ey;
        var err = l2 > 1e-9 ? Math.abs((Sm.x - S1.x) * ey - (Sm.y - S1.y) * ex) / Math.sqrt(l2) : Math.hypot(Sm.x - S1.x, Sm.y - S1.y);
        if (err > ORB_TOL_PX) sub = true;           // 弦高误差太大 → 拆
        else if (l2 > 3600 * 3600) sub = true;      // 弦太长 → 也拆
        else if (err > maxErr) maxErr = err;       // 叶子弦在屏幕内的最大弦高误差（诊断 / 测试）
      }
    }
    if (!sub) return;
    refine(E1, P1, S1, Em, Pm, Sm, d + 1);
    out.push(Pm[0], Pm[1], Pm[2]);
    refine(Em, Pm, Sm, E2, P2, S2, d + 1);
  }
  var N0 = o.n || 128, k, Es = [], En = null;
  if (typeof el.M === 'number' && isFinite(el.M)) { try { En = A.solveKepler(el.M, el.e); } catch (e2) { En = null; } }
  for (k = 0; k < N0; k++) Es.push(k / N0 * TAU);
  if (En !== null) { En = ((En % TAU) + TAU) % TAU; Es.push(En); }      // 把天体当前所在那一点也放进采样点 → 近景时从这里往两边细分
  Es.sort(function (x, y) { return x - y; });
  Es.push(Es[0] + TAU);
  var PE = pt(Es[0]), SE = project(PE);
  out.push(PE[0], PE[1], PE[2]);
  for (k = 1; k < Es.length; k++) {
    var E2 = Es[k], P2 = pt(E2), S2 = project(P2);
    refine(Es[k - 1], PE, SE, E2, P2, S2, 0);
    out.push(P2[0], P2[1], P2[2]);
    PE = P2; SE = S2;
  }
  buildOrbitAdaptive.maxErr = maxErr;
  return out;
}
function orbitGapPx(id) {      // 测试用：天体中心到它自己轨道折线的屏幕距离（设备像素）
  var info = orbitGapInfo(id);
  return info ? info.gap : null;
}
function orbitGapInfo(id) {    // 同上，并带轨道顶点数（诊断用）
  var list = orbitList(), o = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === id) o = list[i];
  if (!o) return null;
  var pts = buildOrbitAdaptive(o), n = pts.length / 3, pr = project(S.pos[id]);
  var me = buildOrbitAdaptive.maxErr;
  if (!pr) return null;
  var md = 1e9, prev = null, p, k;
  for (k = 0; k < n; k++) {
    p = project([pts[k * 3], pts[k * 3 + 1], pts[k * 3 + 2]]);
    if (p && prev) {
      var ex = p.x - prev.x, ey = p.y - prev.y, l2 = ex * ex + ey * ey;
      var t = l2 > 1e-9 ? clamp(((pr.x - prev.x) * ex + (pr.y - prev.y) * ey) / l2, 0, 1) : 0;
      var dd = Math.hypot(prev.x + ex * t - pr.x, prev.y + ey * t - pr.y);
      if (dd < md) md = dd;
    }
    prev = p;
  }
  return { gap: md, pts: n, maxErr: me };
}
function buildOrbit(el, origin, basis, n) {      // 按偏近点角均匀取点，写入 orbWorld（世界坐标）
  var a = el.a, e = el.e, s = Math.sqrt(1 - e * e), ci = Math.cos(el.i), si = Math.sin(el.i), cO = Math.cos(el.node), sO = Math.sin(el.node), o = 0;
  var ox = origin ? origin[0] : 0, oy = origin ? origin[1] : 0, oz = origin ? origin[2] : 0;
  for (var k = 0; k <= n; k++) {
    var E = k / n * TAU, xv = a * (Math.cos(E) - e), yv = a * s * Math.sin(E), u = el.argp + Math.atan2(yv, xv), rr = Math.hypot(xv, yv);
    var cu = Math.cos(u), su = Math.sin(u), x = rr * (cO * cu - sO * su * ci), y = rr * (sO * cu + cO * su * ci), z = rr * su * si;
    if (basis) { var X = basis[0] * x + basis[3] * y + basis[6] * z, Y = basis[1] * x + basis[4] * y + basis[7] * z, Z = basis[2] * x + basis[5] * y + basis[8] * z; x = X; y = Y; z = Z; }
    orbWorld[o++] = ox + x; orbWorld[o++] = oy + y; orbWorld[o++] = oz + z;
  }
  return n + 1;
}
function orbitList() {       // 当前要画的轨道：[{ el, origin, basis, n, rgba }]
  var list = [], id, b, T = (S.jd - A.J2000) / 36525, base = A.planetElements('earth', T);
  function push(id, el, origin, basis, n) {
    var b = B[id], c = hexRGB(b.color), alpha = id === S.focus ? 0.85 : id === S.selected ? 0.65 : b.parent ? 0.3 : 0.38;
    if (origin && basis !== undefined) {      // 卫星轨道太小就不画
      if (S.view === 'earth' && earthCam.fov < 2) return null;      // 从地球用长焦看时，卫星轨道线太密
      var pr = project(origin);
      if (pr && el.a * pr.k < 7 * S.dpr && B[id].parent !== S.focus && id !== S.selected) return null;
    }
    if (S.view === 'earth' && earthCam.fov < 2 && id === S.focus) return null;      // 长焦下不画目标自身的轨道线
    var item = { id: id, el: el, origin: origin, basis: basis, n: n, rgba: [c[0], c[1], c[2], alpha] };
    list.push(item);
    return item;
  }
  for (id in B) {
    b = B[id];
    if (id === 'sun') continue;
    if (b.comet) { if (S.show.comets) push(id, A.cometHelio(id, S.jd)[5], null, null, 420); }
    else if (A.PLANET_EL[id]) {
      var po = push(id, A.planetElements(id, T), null, null, 256);
      if (po && id === 'earth') {        // 地球位置带“地月质心修正”（positions 里 earth = 质心 − 月/地比例），轨道线也要同样平移才能穿过地球
        var eb = A.planetHelio('earth', S.jd);
        po.shift = [S.pos.earth[0] - eb[0], S.pos.earth[1] - eb[1], S.pos.earth[2] - eb[2]];
      }
    }
    else if (A.MINOR_EL[id]) push(id, A.minorHelio(id, S.jd)[5], null, null, 200);
    else if (id === 'moon') {
      var h = 0.02, p1 = A.moonGeocentric(S.jd - h), p2 = A.moonGeocentric(S.jd + h);
      var r = A.moonGeocentric(S.jd), v = [(p2[0] - p1[0]) / (2 * h), (p2[1] - p1[1]) / (2 * h), (p2[2] - p1[2]) / (2 * h)];
      push(id, osculating(r, v, 8.88769e-10), S.pos.earth, null, 160);
    } else if (A.MOON_EL[id]) {
      var par = b.parent;
      if (b.minorMoon && id !== S.focus && id !== S.selected) continue;   // 418 颗小卫星：只在选中/聚焦时画轨道，避免糊成一片
      push(id, A.moonElements(id, S.jd), S.pos[par], A.equatorBasis(rotOf(par)), 128);
    }
  }
  return list;
}
function osculating(r, v, mu) {     // 由位置、速度求吻切轨道根数
  var rn = Math.hypot(r[0], r[1], r[2]), h = cross(r, v), hn = Math.hypot(h[0], h[1], h[2]);
  var nx = -h[1], ny = h[0], nn = Math.hypot(nx, ny);
  var ev = [(v[1] * h[2] - v[2] * h[1]) / mu - r[0] / rn, (v[2] * h[0] - v[0] * h[2]) / mu - r[1] / rn, (v[0] * h[1] - v[1] * h[0]) / mu - r[2] / rn];
  var e = Math.hypot(ev[0], ev[1], ev[2]), node = nn > 1e-12 ? Math.atan2(ny, nx) : 0, argp = 0;
  if (nn > 1e-12 && e > 1e-9) { argp = Math.acos(clamp((nx * ev[0] + ny * ev[1]) / (nn * e), -1, 1)); if (ev[2] < 0) argp = TAU - argp; }
  var a = 1 / (2 / rn - dot(v, v) / mu), M = 0;
  if (e > 1e-9) {                    // 顺手算出当前偏近点角对应的平近点角 M（自适应轨道采样要用它定位“天体当前所在点”）
    var rdot = dot(r, v) / rn;
    var cosE = clamp((1 - rn / a) / e, -1, 1);
    var sinE = rdot * Math.sqrt(Math.max(0, a * (1 - e * e)) / mu) / e;
    var Eo = Math.atan2(sinE, cosE);
    M = Eo - e * Math.sin(Eo);
  }
  return { a: a, e: e, i: Math.acos(clamp(h[2] / hn, -1, 1)), node: node, argp: argp, M: M };
}

/* ================= 绘制 ================= */
function bodyRadius(id) { return B[id].radius / AU * magOf(id); }
/* 当前视角下天体的显示半径（AU）。星图模式用真实大小；太阳和月球在广角下略微放大，窄视场时恢复真实视直径 */
function displayRadius(id) {
  if (S.view !== 'sky') return bodyRadius(id);
  return B[id].radius / AU * (id === 'moon' || id === 'sun' ? Math.max(1, skyCam.fov / 55) : 1);
}
function drawFrame() {
  var d = S.dpr, id, b, p, pr, list = [];
  var isSky = S.view === 'sky', isEarth = S.view === 'earth' || isSky;
  var orbits = S.show.orbits && !isSky ? orbitList() : [];
  if (orbits.length && S.minorFocus && S.minorOrbitOn !== false) { var moI = minorOrbitItem(); if (moI) orbits.push(moI); }
  for (id in B) {
    b = B[id]; p = S.pos[id];
    if (!p || (b.comet && !S.show.comets) || (isEarth && id === 'earth')) continue;
    if ((isSky || S.view === 'earth') && b.minorMoon) continue;   // 星图 / 从地球看：不显示 418 颗小卫星（只留 21 颗主要卫星 + 行星等）
    pr = project(p);
    if (!pr) continue;
    var rad = displayRadius(id), rpx = rad * pr.k;
    if (isSky && S.show.horizon && altAzOf([p[0] - cam.pos[0], p[1] - cam.pos[1], p[2] - cam.pos[2]]).alt < -0.012) continue;      // 地平线以下不画
    if (rpx < 0.15 && id !== S.focus && !isEarth) continue;
    list.push({ id: id, b: b, p: p, pr: pr, rad: rad, rpx: rpx, z: pr.z });
  }
  list.sort(function (x, y) { return y.z - x.z; });
  if (R) {
    var sky = isSky ? skyState() : null, dark = isSky ? sky.dark : 1;
    R.skyProj = isSky ? skyProjMode() : 0;
    R.begin(cam);
    R.sky({ cam: cam, starmap: S.show.starmap ? (isSky ? dark : 0.55) : 0, milkyway: (S.show.milkyway ? 0.55 : 0) * dark, stars: dark,
            constellations: S.show.constellations ? (S.view === 'earth' ? 0.5 : isSky ? 0.38 : 0.09) * dark : 0,
            ecliptic: S.show.ecliptic ? (S.view === 'earth' ? (earthCam.fov > 1 ? 0.45 : 0) : isSky ? 0.4 * dark : 0.12) : 0, px: d });
    if (isSky) {
      if (S.grid === 'horiz') { buildGrid(obs); R.dirLines(gridBuf, gridCount, [0.45, 0.62, 0.9, 0.07 + 0.13 * dark]); }
      else if (S.grid === 'equat') { buildEquGrid(); R.dirLines(gridBuf, gridCount, [0.40, 0.72, 0.92, 0.07 + 0.13 * dark]); }
      else gridCount = 0;
    }
    R.linesBegin();
    var i, o, n;
    for (i = 0; i < orbits.length; i++) {
      o = orbits[i];
      var opt = buildOrbitAdaptive(o); n = opt.length / 3;
      ensureOrbRel(n);
      for (var j = 0; j < n * 3; j++) orbRel[j] = opt[j] - cam.pos[j % 3];
      R.line(orbRel, n, o.rgba);
    }
    if (S.show.belt && !isSky) { updateBelt(BELTS[0]); R.points(BELTS[0].pos, BELTS[0].colBuf, BELTS[0].n, 1.7 * d); updateBelt(BELTS[1]); R.points(BELTS[1].pos, BELTS[1].colBuf, BELTS[1].n, 1.7 * d); }
    if (S.show.kuiper && !isSky) { updateBelt(BELTS[2]); R.points(BELTS[2].pos, BELTS[2].colBuf, BELTS[2].n, 1.6 * d); }
    if (!isSky) {
      updateMinors();
      if (S.show.minor && MNS.colA) R.points(MNS.posA, MNS.colA, MNS.nA, 1.9 * d);
      if (S.show.minorc && MNS.colC) R.points(MNS.posC, MNS.colC, MNS.nC, 2.0 * d);
      if (S.show.oort && MNS.oortCol) R.points(MNS.oortRel, MNS.oortCol, MNS.nOort, 1.6 * d);
      if (S.show.allast && R.bigAstReady && R.bigAstReady() && ALLAST.ready) {
        var fade = clamp(Math.pow(5 / Math.max(orbit.dist, 1.5), 0.9), 0.04, 1.0);   // 小视图（缩得远）时大幅减淡，避免连成一个实心圈
        R.bigAst(cam.pos, S.jd - ALLAST.ref, 1.7 * d * clamp(0.55 + 0.45 * fade, 0.55, 1.0), fade);
      }
    }
    R.linesEnd();
    // 天体（由远及近）
    var ringBody = null;
    for (i = 0; i < list.length; i++) {
      var it = list[i], rot = rotOf(it.id);
      if (it.id === 'sun') { R.sun({ pos: it.p, rot: rot, radius: it.rad }, S.time); continue; }
      var flat = it.b.flat || 0, eqR = it.rad * 3 / (3 - flat);     // 平均半径 → 赤道半径：扁球平均半径 = a(3−f)/3
      var body = { pos: it.p, rot: rot, radius: eqR, flat: flat, tex: it.b.tex, atmo: it.b.atmo, haze: it.b.haze, ls: it.b.ls || 0,
                   ambient: it.b.earth ? 0.012 : it.b.atmo ? 0.02 : 0.006, bright: 1.0, earth: !!it.b.earth, cloudShift: (S.jd * 0.004) % 1 };
      if (it.b.ring) {
        body.ring = { inner: it.b.ring[0] / AU / eqR, outer: it.b.ring[1] / AU / eqR };   // 环影半径：赤道半径的倍数
        ringBody = { pos: it.p, rot: rot, radius: eqR, ring: body.ring };
      }
      R.body(body);
    }
    if (ringBody) { R.linesBegin(); R.ring(ringBody); R.linesEnd(); }
    if (!isSky) drawMinorSpheres();
    pr = project(S.pos.sun);
    if (pr && !(isSky && S.show.horizon && sky.sunAlt < -0.012) && !(isSky && S.proj !== 'persp')) {
      var pxAU = 1 / pr.k;                                  // 该深度处每像素对应的 AU
      R.glow(S.pos.sun, Math.max(B.sun.radius / AU * 16, (isSky ? 26 : 10) * d * pxAU), isSky ? 0.6 + 0.9 * sky.day : 1);
    }
    if (isSky) R.horizon({ cam: cam, up: obs.up, sunDir: sky.sunDir, day: sky.day, twilight: sky.tw,
      line: S.show.horizon ? 1 : 0, ground: S.show.horizon ? 1 : 0, gAlpha: S.show.groundTrans ? 0.42 : 1 });
  }
  drawOverlay(list, orbits, isSky ? skyState().dark : 1);
}

var CARD = [['北', 0, 1], ['东北', 45 * DEG, 0], ['东', 90 * DEG, 1], ['东南', 135 * DEG, 0], ['南', 180 * DEG, 1], ['西南', 225 * DEG, 0], ['西', 270 * DEG, 1], ['西北', 315 * DEG, 0]];
function drawOverlay(list, orbits, dark) {
  var c = octx, d = S.dpr, i, id, b, pr, q, bx, i2, htxt = [];
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, S.W, S.H);
  if (!R) drawFallback(c, orbits);
  if (S.minorFocus && S.view !== 'sky' && S.view !== 'earth') {
    var mf2 = S.minorFocus, mw = minorWorldPos(mf2.kind, mf2.i), mpr = project(mw);
    if (mpr) {
      c.save();
      c.strokeStyle = 'rgba(120, 205, 255, 0.9)'; c.lineWidth = 1.6 * d;
      c.beginPath(); c.arc(mpr.x, mpr.y, 16 * d, 0, TAU); c.stroke();
      c.beginPath(); c.moveTo(mpr.x - 24 * d, mpr.y); c.lineTo(mpr.x - 16 * d, mpr.y); c.moveTo(mpr.x + 16 * d, mpr.y); c.lineTo(mpr.x + 24 * d, mpr.y); c.stroke();
      c.font = '600 ' + (13 * d) + 'px ' + FONT;
      c.fillStyle = 'rgba(180, 225, 255, 0.95)'; c.textAlign = 'center';
      c.fillText(minorLabel(mf2.kind, mf2.i), mpr.x, mpr.y + 36 * d);
      c.restore();
    }
  }

  if (S.show.lagrange && S.view !== 'sky' && S.view !== 'earth' && S.pos.earth) {
    var le = S.pos.earth, lR = Math.hypot(le[0], le[1], le[2]) || 1;
    var lu = [le[0] / lR, le[1] / lR, le[2] / lR];
    var lv = norm([-lu[1], lu[0], 0]);
    var lr = lR * Math.pow(3.003e-6 / 3, 1 / 3);
    var lp = [
      ['L1', [le[0] - lu[0] * lr, le[1] - lu[1] * lr, le[2] - lu[2] * lr]],
      ['L2', [le[0] + lu[0] * lr, le[1] + lu[1] * lr, le[2] + lu[2] * lr]],
      ['L3', [-lu[0] * (lR + lr), -lu[1] * (lR + lr), -lu[2] * (lR + lr)]],
      ['L4', [(lu[0] * 0.5 + lv[0] * 0.8660254) * lR, (lu[1] * 0.5 + lv[1] * 0.8660254) * lR, (lu[2] * 0.5 + lv[2] * 0.8660254) * lR]],
      ['L5', [(lu[0] * 0.5 - lv[0] * 0.8660254) * lR, (lu[1] * 0.5 - lv[1] * 0.8660254) * lR, (lu[2] * 0.5 - lv[2] * 0.8660254) * lR]]
    ];
    c.save();
    for (var li = 0; li < lp.length; li++) {
      var lpr = project(lp[li][1]);
      if (!lpr || lpr.x < 0 || lpr.x > S.W || lpr.y < 0 || lpr.y > S.H) continue;
      c.strokeStyle = 'rgba(255, 215, 130, 0.9)'; c.fillStyle = 'rgba(255, 225, 160, 0.95)';
      c.lineWidth = 1.4 * d;
      c.beginPath(); c.arc(lpr.x, lpr.y, 4.5 * d, 0, TAU); c.stroke();
      c.beginPath(); c.moveTo(lpr.x - 7 * d, lpr.y); c.lineTo(lpr.x + 7 * d, lpr.y); c.moveTo(lpr.x, lpr.y - 7 * d); c.lineTo(lpr.x, lpr.y + 7 * d); c.stroke();
      c.font = '600 ' + (11 * d) + 'px ' + FONT;
      c.textAlign = 'center';
      c.fillText('日地 ' + lp[li][0], lpr.x, lpr.y - 12 * d);
    }
    c.restore();
  }

  /* ===== C：引力场（太阳引力势阱示意：网格 z = −K/r） ===== */
  if (S.show.gravity && S.view !== 'sky' && S.view !== 'earth') {
    var GR = [0.4, 0.55, 0.8, 1.15, 1.65, 2.35, 3.3, 4.7, 6.8, 10, 15, 22, 32, 48, 70];
    var GK = 0.28, gri, gai, gan, gpt;
    c.save(); c.lineWidth = 1 * d;
    for (gri = 0; gri < GR.length; gri++) {
      c.strokeStyle = 'rgba(135, 165, 255, ' + (0.32 - 0.014 * gri) + ')';
      c.beginPath();
      for (gai = 0; gai <= 72; gai++) {
        gan = gai / 72 * Math.PI * 2;
        gpt = project([GR[gri] * Math.cos(gan), GR[gri] * Math.sin(gan), -GK / GR[gri]]);
        if (!gpt) continue;
        if (gai === 0) c.moveTo(gpt.x, gpt.y); else c.lineTo(gpt.x, gpt.y);
      }
      c.stroke();
    }
    for (gai = 0; gai < 12; gai++) {
      gan = gai / 12 * Math.PI * 2;
      c.strokeStyle = 'rgba(135, 165, 255, 0.17)';
      c.beginPath();
      for (gri = 0; gri < GR.length; gri++) {
        gpt = project([GR[gri] * Math.cos(gan), GR[gri] * Math.sin(gan), -GK / GR[gri]]);
        if (!gpt) continue;
        if (gri === 0) c.moveTo(gpt.x, gpt.y); else c.lineTo(gpt.x, gpt.y);
      }
      c.stroke();
    }
    c.fillStyle = 'rgba(150, 180, 255, 0.9)';
    c.font = '600 ' + (11 * d) + 'px ' + FONT; c.textAlign = 'center';
    htxt.push('引力场：太阳引力势阱示意（竖直下沉 ∝ 1/r，非真实比例）');
    c.restore();
  }

  /* ===== C：磁场（地球偶极场线，r = L·cos²λ） ===== */
  if (S.show.magfield && S.view !== 'sky' && S.view !== 'earth' && S.pos.earth) {
    var mrot = A.rotationMatrix('earth', S.jd), mbs = A.equatorBasis(mrot), me = S.pos.earth;
    var MRE = 6371 / A.AU_KM, mprE = project(me), merpx = mprE ? MRE * mprE.k : 0;
    c.save();
    if (merpx < 0.9) {
      c.fillStyle = 'rgba(130, 220, 255, 0.9)'; c.font = '600 ' + (11 * d) + 'px ' + FONT; c.textAlign = 'center';
      htxt.push('磁场：放大到地球附近可见（地球偶极场线）');
    } else {
      var ML = [1.6, 2.2, 3.2, 4.6, 6.6, 9.5], mli, mph, mlam, mr, mx, my, mz, mwx, mwy, mwz, mpp, mfirst, mt;
      c.lineWidth = 1.05 * d;
      for (mli = 0; mli < ML.length; mli++) {
        for (mph = 0; mph < 6; mph++) {
          var mphi = mph / 6 * Math.PI * 2;
          c.strokeStyle = 'rgba(110, 225, 255, ' + (0.42 - 0.03 * mli) + ')';
          c.beginPath(); mfirst = true;
          for (mt = 0; mt <= 40; mt++) {
            mlam = (-78 + 156 * mt / 40) * Math.PI / 180;
            mr = ML[mli] * Math.cos(mlam) * Math.cos(mlam);
            mx = mr * Math.cos(mlam) * Math.cos(mphi); my = mr * Math.cos(mlam) * Math.sin(mphi); mz = mr * Math.sin(mlam);
            mwx = me[0] + MRE * (mx * mbs[0] + my * mbs[3] + mz * mbs[6]);
            mwy = me[1] + MRE * (mx * mbs[1] + my * mbs[4] + mz * mbs[7]);
            mwz = me[2] + MRE * (mx * mbs[2] + my * mbs[5] + mz * mbs[8]);
            mpp = project([mwx, mwy, mwz]);
            if (!mpp) continue;
            if (mfirst) { c.moveTo(mpp.x, mpp.y); mfirst = false; } else c.lineTo(mpp.x, mpp.y);
          }
          c.stroke();
        }
      }
      /* 磁轴（自转轴）+ 南北磁极标记 */
      c.strokeStyle = 'rgba(120, 240, 255, 0.85)'; c.lineWidth = 1.5 * d; c.setLineDash([5 * d, 4 * d]);
      var mpA = project([me[0] + 1.5 * MRE * mbs[6], me[1] + 1.5 * MRE * mbs[7], me[2] + 1.5 * MRE * mbs[8]]);
      var mpB = project([me[0] - 1.5 * MRE * mbs[6], me[1] - 1.5 * MRE * mbs[7], me[2] - 1.5 * MRE * mbs[8]]);
      if (mpA && mpB) { c.beginPath(); c.moveTo(mpA.x, mpA.y); c.lineTo(mpB.x, mpB.y); c.stroke(); }
      c.setLineDash([]);
      c.fillStyle = 'rgba(130, 220, 255, 0.9)'; c.font = '600 ' + (11 * d) + 'px ' + FONT; c.textAlign = 'center';
      htxt.push('磁场：地球偶极场线（L = 1.6 / 2.2 / 3.2 / 4.6 / 6.6 / 9.5 R⊕，示意图）');
    }
    c.restore();
  }

  /* ===== C：常见地球轨道类型（LEO / MEO / GEO / GTO / Molniya / Tundra / SSO） ===== */
  if (S.show.eorbits && S.view !== 'sky' && S.view !== 'earth' && S.pos.earth) {
    var orot = A.rotationMatrix('earth', S.jd), obsb = A.equatorBasis(orot), oe = S.pos.earth;
    var ORE = 6371 / A.AU_KM, oprE = project(oe), oerpx = oprE ? ORE * oprE.k : 0;
    c.save();
    if (oerpx < 0.9) {
      c.fillStyle = 'rgba(180, 215, 255, 0.9)'; c.font = '600 ' + (11 * d) + 'px ' + FONT; c.textAlign = 'center';
      htxt.push('常见轨道：放大到地球附近可见（LEO / MEO / GEO / GTO / Molniya / Tundra / SSO）');
    } else {
      var ORB = [
        ['LEO 400 km', 6771, 0, 0, 'rgba(120, 220, 255, 0.9)'],
        ['MEO · GPS 20200 km', 26571, 0, 55, 'rgba(150, 255, 170, 0.85)'],
        ['GEO 35786 km', 42164, 0, 0, 'rgba(255, 225, 120, 0.95)'],
        ['GTO', 24367.5, 0.7239, 28.5, 'rgba(255, 170, 90, 0.85)'],
        ['Molniya 莫尔尼亚', 23285, 0.74, 63.4, 'rgba(255, 120, 220, 0.85)'],
        ['Tundra 冻土', 42164, 0.27, 63.4, 'rgba(190, 150, 255, 0.9)'],
        ['SSO 太阳同步 700 km', 7071, 0, 98, 'rgba(140, 200, 255, 0.7)']
      ];
      for (var oi = 0; oi < ORB.length; oi++) {
        var oo = ORB[oi], oa = oo[1] / A.AU_KM, oecc = oo[2], oi2 = oo[3] * Math.PI / 180;
        var oci = Math.cos(oi2), osi = Math.sin(oi2);
        c.strokeStyle = oo[4]; c.lineWidth = 1.5 * d;
        c.beginPath();
        var oN = 96, ofirst = true, olx = 0, oly = 0, olz = 0;
        for (var ot = 0; ot <= oN; ot++) {
          var onu = ot / oN * Math.PI * 2, orr = oa * (1 - oecc * oecc) / (1 + oecc * Math.cos(onu));
          var ox = orr * Math.cos(onu), oy = orr * Math.sin(onu) * oci, oz = orr * Math.sin(onu) * osi;
          var owx = oe[0] + ox * obsb[0] + oy * obsb[3] + oz * obsb[6];
          var owy = oe[1] + ox * obsb[1] + oy * obsb[4] + oz * obsb[7];
          var owz = oe[2] + ox * obsb[2] + oy * obsb[5] + oz * obsb[8];
          var opl = project([owx, owy, owz]);
          if (!opl) continue;
          if (ofirst) { c.moveTo(opl.x, opl.y); ofirst = false; } else c.lineTo(opl.x, opl.y);
          if (ot === Math.round(oN * (0.04 + 0.135 * oi))) { olx = opl.x; oly = opl.y; }
        }
        c.stroke();
        if (olx || oly) {
          c.fillStyle = oo[4]; c.font = '600 ' + (10.5 * d) + 'px ' + FONT; c.textAlign = 'left';
          c.fillText(oo[0], olx + 4 * d, oly - 3 * d);
        }
      }
      c.fillStyle = 'rgba(180, 215, 255, 0.9)'; c.font = '600 ' + (11 * d) + 'px ' + FONT; c.textAlign = 'center';
      htxt.push('常见轨道类型（绕地球，示意；倾角/形状按典型值）');
    }
    c.restore();
  }

  /* 顶部提示统一按行排（多个开关同时开不重叠） */
  if (htxt.length) {
    c.save();
    c.font = '600 ' + (11 * d) + 'px ' + FONT; c.textAlign = 'center'; c.fillStyle = 'rgba(175, 200, 255, 0.92)';
    for (var hi = 0; hi < htxt.length; hi++) c.fillText(htxt[hi], S.W * 0.5, (64 + hi * 17) * d);
    c.restore();
  }

  // 星图非透视投影：太阳辉光用 2D 径向渐变（GL 的辉光方片是按透视矩阵摆的，位置会偏）
  if (S.view === 'sky' && S.proj !== 'persp' && R) {
    var skg = skyState();
    if (!(S.show.horizon && skg.sunAlt < -0.012)) {
      pr = project(S.pos.sun);
      if (pr && pr.x > -S.W * 0.5 && pr.x < S.W * 1.5 && pr.y > -S.H * 0.5 && pr.y < S.H * 1.5) {
        var gr = Math.max(B.sun.radius / AU * 16 * pr.k, 26 * d), gstr = 0.6 + 0.9 * skg.day;
        var grad = c.createRadialGradient(pr.x, pr.y, 0, pr.x, pr.y, gr);
        for (var gi = 0; gi <= 8; gi++) {
          var gf = gi / 8, gt = clamp((1 - gf) / 0.4, 0, 1), gsm = gt * gt * (3 - 2 * gt);
          var gv = (Math.exp(-gf * 4.5) * 0.5 + Math.exp(-gf * 14) * 0.6) * gsm * gstr;
          grad.addColorStop(gf, 'rgba(255,204,128,' + Math.min(1, gv * 0.85).toFixed(3) + ')');
        }
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = grad; c.beginPath(); c.arc(pr.x, pr.y, gr, 0, TAU); c.fill();
        c.globalCompositeOperation = 'source-over';
      }
    }
  }
  // 彗发与彗尾（背向太阳）
  if (S.show.comets) {
    c.globalCompositeOperation = 'lighter';
    for (id in B) {
      b = B[id];
      if (!b.comet) continue;
      var p = S.pos[id], r = Math.hypot(p[0], p[1], p[2]);
      if (r > 9) continue;
      pr = project(p);
      if (!pr) continue;
      var act = Math.min(1, Math.pow(3.5 / r, 2)), cr = Math.max(3 * d, 0.004 * pr.k);
      var rg = c.createRadialGradient(pr.x, pr.y, 0, pr.x, pr.y, cr);
      rg.addColorStop(0, 'rgba(235,245,255,' + (0.9 * act).toFixed(3) + ')'); rg.addColorStop(1, 'rgba(150,200,255,0)');
      c.fillStyle = rg; c.beginPath(); c.arc(pr.x, pr.y, cr, 0, TAU); c.fill();
      var tip = project([p[0] * 1.2, p[1] * 1.2, p[2] * 1.2]);
      if (tip) {
        var dx = tip.x - pr.x, dy = tip.y - pr.y, len = Math.hypot(dx, dy);
        if (len > 1e-6) {
          dx /= len; dy /= len;
          var tl = Math.min(0.7, 0.16 * Math.pow(1.5 / r, 1.3)) * pr.k, w = Math.max(2 * d, 0.012 * pr.k);
          if (tl > 3 * d) {
            var g = c.createLinearGradient(pr.x, pr.y, pr.x + dx * tl, pr.y + dy * tl);
            g.addColorStop(0, 'rgba(190,225,255,' + (0.5 * act).toFixed(3) + ')'); g.addColorStop(1, 'rgba(120,170,255,0)');
            c.fillStyle = g; c.beginPath();
            c.moveTo(pr.x - dy * w, pr.y + dx * w); c.lineTo(pr.x + dy * w, pr.y - dx * w);
            c.lineTo(pr.x + dx * tl + dy * w * 2.5, pr.y + dy * tl - dx * w * 2.5); c.lineTo(pr.x + dx * tl - dy * w * 2.5, pr.y + dy * tl + dx * w * 2.5);
            c.closePath(); c.fill();
          }
        }
      }
    }
    c.globalCompositeOperation = 'source-over';
  }
  // 星图：行星在广角下只是一个小光点，按视星等决定大小
  if (S.view === 'sky') {
    for (id in B) {
      b = B[id];
      if (b.minorMoon) continue;   // 星图小圆点也不画 418 颗小卫星
      if (!S.pos[id] || id === 'sun' || id === 'moon' || (b.comet && !S.show.comets)) continue;
      if (S.show.horizon && altAzOf([S.pos[id][0] - cam.pos[0], S.pos[id][1] - cam.pos[1], S.pos[id][2] - cam.pos[2]]).alt < 0) continue;
      pr = project(S.pos[id]);
      if (!pr || displayRadius(id) * pr.k > 3 * d) continue;
      var mg = apparentMag(id), rr = (mg === null ? 2.2 : clamp(3.6 - 0.75 * mg, 1.5, 4.4)) * d;
      c.globalAlpha = 0.22 * dark; c.fillStyle = b.color; c.beginPath(); c.arc(pr.x, pr.y, rr * 2.4, 0, TAU); c.fill();
      c.globalAlpha = 0.3 + 0.7 * dark; c.beginPath(); c.arc(pr.x, pr.y, rr, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
  }
  // 标签
  if (S.show.labels) {
    var items = [], placed = [], it;
    for (id in B) {
      b = B[id];
      if (!S.pos[id] || (b.comet && !S.show.comets) || ((S.view === 'earth' || S.view === 'sky') && id === 'earth')) continue;
      if (S.view === 'sky' && ((S.show.horizon && altAzOf([S.pos[id][0] - cam.pos[0], S.pos[id][1] - cam.pos[1], S.pos[id][2] - cam.pos[2]]).alt < 0) || (b.parent && id !== S.selected))) continue;
      if (b.minorMoon && id !== S.selected && id !== S.focus) continue;   // 小卫星平时不显示标签
      pr = project(S.pos[id]);
      if (!pr || pr.x < -60 || pr.x > S.W + 60 || pr.y < -60 || pr.y > S.H + 60) continue;
      var pri = id === S.selected ? 100 : id === S.focus ? 90 : id === 'sun' ? 80 : b.parent ? (b.parent === S.focus ? 36 : 30) : b.type === '行星' ? 70 : b.comet ? 40 : 50;
      var hidden = false;                                     // 被更近的天体圆面挡住的不标
      for (var o2 = 0; o2 < list.length && !hidden; o2++) { var ob = list[o2]; if (ob.z < pr.z - ob.rad * 1.2 && Math.hypot(ob.pr.x - pr.x, ob.pr.y - pr.y) < ob.rpx * 0.98) hidden = true; }
      if (hidden && id !== S.selected && id !== S.focus) continue;
      items.push({ it: { id: id, b: b, pr: pr, rpx: displayRadius(id) * pr.k }, pri: pri });
    }
    items.sort(function (x, y) { return y.pri - x.pri; });
    c.textBaseline = 'middle'; c.textAlign = 'left';
    for (i = 0; i < items.length; i++) {
      it = items[i].it; b = it.b;
      if (b.parent && it.id !== S.selected) {
        var pp = project(S.pos[b.parent]);
        if (pp && Math.hypot(it.pr.x - pp.x, it.pr.y - pp.y) < 30 * d) continue;
      }
      var moon = !!b.parent, fs = (moon ? 11.5 : 13) * d, m = Math.max(it.rpx, 3 * d);
      c.font = (it.id === S.selected ? '600 ' : '400 ') + fs + 'px ' + FONT;
      var tw = c.measureText(b.zh).width, lx = it.pr.x + m + 5 * d, ly = it.pr.y - m - 2 * d;
      if (lx + tw > S.W) lx = it.pr.x - m - 5 * d - tw;
      if (ly - fs * 0.6 < 0) ly = it.pr.y + m + fs * 0.7;
      var box = [lx - 2 * d, ly - fs * 0.62, lx + tw + 2 * d, ly + fs * 0.62], hit = false;
      for (var q = 0; q < placed.length; q++) if (box[0] < placed[q][2] && box[2] > placed[q][0] && box[1] < placed[q][3] && box[3] > placed[q][1]) { hit = true; break; }
      if (hit) continue;
      placed.push(box);
      if (it.rpx < 2.5 * d && it.id !== 'sun' && S.view !== 'sky') {
        c.globalAlpha = 0.9; c.strokeStyle = b.color; c.lineWidth = 1.2 * d;
        c.beginPath(); c.arc(it.pr.x, it.pr.y, 3 * d, 0, TAU); c.stroke();
      }
      c.globalAlpha = moon ? 0.72 : 0.95; c.fillStyle = '#eaf1ff'; c.shadowColor = 'rgba(0,0,0,.95)'; c.shadowBlur = 3 * d;
      c.fillText(b.zh, lx, ly);
      c.shadowBlur = 0; c.globalAlpha = 1;
    }
  }
  // 选中框
  if (S.selected && S.pos[S.selected]) {
    pr = project(S.pos[S.selected]);
    if (pr && !(S.view === 'sky' && S.show.horizon && altAzOf([S.pos[S.selected][0] - cam.pos[0], S.pos[S.selected][1] - cam.pos[1], S.pos[S.selected][2] - cam.pos[2]]).alt < 0)) {
      var rr = Math.max(displayRadius(S.selected) * pr.k + 8 * d, 12 * d);
      c.strokeStyle = 'rgba(111,211,255,.9)'; c.lineWidth = 1.5 * d;
      for (var a = 0; a < 4; a++) { c.beginPath(); c.arc(pr.x, pr.y, rr, a * Math.PI / 2 + 0.3, a * Math.PI / 2 + Math.PI / 2 - 0.3); c.stroke(); }
    }
  }
  // 从地球看 / 星图：方位、星座名与亮星名
  if ((S.view === 'earth' || S.view === 'sky') && S.show.labels) {
    var ground = S.view === 'sky', dk = ground ? dark : 1, fovNow = ground ? skyCam.fov : earthCam.fov;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (ground && S.show.horizon) {
      c.font = '600 ' + (14 * d) + 'px ' + FONT;
      for (i = 0; i < CARD.length; i++) {
        var cc = Math.cos(CARD[i][1]), sc = Math.sin(CARD[i][1]);
        pr = projectDir([cc * obs.north[0] + sc * obs.east[0] - 0.02 * obs.up[0], cc * obs.north[1] + sc * obs.east[1] - 0.02 * obs.up[1], cc * obs.north[2] + sc * obs.east[2] - 0.02 * obs.up[2]]);
        if (!pr || pr.x < 0 || pr.x > S.W || pr.y < 0 || pr.y > S.H) continue;
        c.fillStyle = CARD[i][2] ? 'rgba(255,214,120,.95)' : 'rgba(205,215,235,.6)';
        c.fillText(CARD[i][0], pr.x, pr.y + 10 * d);
      }
      if (fovNow < 70) {
        pr = projectDir(obs.up);
        if (pr && pr.x > 0 && pr.x < S.W && pr.y > 0 && pr.y < S.H) {
          c.strokeStyle = 'rgba(160,200,255,.7)'; c.lineWidth = d; c.beginPath();
          c.moveTo(pr.x - 6 * d, pr.y); c.lineTo(pr.x + 6 * d, pr.y); c.moveTo(pr.x, pr.y - 6 * d); c.lineTo(pr.x, pr.y + 6 * d); c.stroke();
          c.fillStyle = 'rgba(160,200,255,.8)'; c.fillText('天顶', pr.x, pr.y - 14 * d);
        }
      }
    }
    if (fovNow >= (ground ? 8 : 3)) {
      c.font = (12 * d) + 'px ' + FONT; c.fillStyle = 'rgba(130,170,255,' + (0.5 * dk).toFixed(2) + ')';
      for (i = 0; i < CONS.length; i++) {
        if (ground && S.show.horizon && dot(CONS[i].dir, obs.up) < 0.03) continue;
        pr = projectDir(CONS[i].dir); if (pr && pr.x > 0 && pr.x < S.W && pr.y > 0 && pr.y < S.H) c.fillText(CONS[i].zh, pr.x, pr.y);
      }
    }
    var lim = ground ? (fovNow >= 6 ? 1.7 : 99) : (fovNow >= 0.3 ? 1.7 : -1);
    if (lim > 0) {
      c.font = (11 * d) + 'px ' + FONT; c.fillStyle = 'rgba(255,236,190,' + (0.7 * dk).toFixed(2) + ')'; c.textAlign = 'left';
      for (i = 0; i < SNAMES.length; i++) {
        if (SNAMES[i].mag > lim || (ground && S.show.horizon && dot(SNAMES[i].dir, obs.up) < 0.02)) continue;
        pr = projectDir(SNAMES[i].dir);
        if (!pr || pr.x < 0 || pr.x > S.W || pr.y < 0 || pr.y > S.H) continue;
        if (ground) {                                   // 与已放好的标签重叠就跳过
          bx = [pr.x + 5 * d, pr.y - 12 * d, pr.x + 7 * d + c.measureText(SNAMES[i].zh).width, pr.y + 2 * d];
          for (q = 0, i2 = false; q < placed.length; q++) if (bx[0] < placed[q][2] && bx[2] > placed[q][0] && bx[1] < placed[q][3] && bx[3] > placed[q][1]) { i2 = true; break; }
          if (i2) continue;
          placed.push(bx);
        }
        c.fillText(SNAMES[i].zh, pr.x + 6 * d, pr.y - 5 * d);
      }
    }
    c.textAlign = 'left';
  }

  // 星图 / 从地球看：较亮的深空天体（位置 + 标识；左侧“深空天体”开关可关）
  if ((S.view === 'earth' || S.view === 'sky') && S.show.dsos) {
    var gd = S.view === 'sky', ddark = gd ? dark : 1, dfov = gd ? skyCam.fov : earthCam.fov;
    if (!placed) placed = [];
    if (dfov >= (gd ? 5 : 2)) {
      var dlim = dfov >= 70 ? 6.0 : dfov >= 40 ? 7.5 : dfov >= 18 ? 9.0 : 99;
      c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = (10.5 * d) + 'px ' + FONT;
      for (i = 0; i < DSOS.length; i++) {
        var ds = DSOS[i];
        if (ds.mag > dlim) continue;
        if (gd && S.show.horizon && dot(ds.dir, obs.up) < 0.02) continue;
        pr = projectDir(ds.dir);
        if (!pr || pr.x < 10 * d || pr.x > S.W - 10 * d || pr.y < 18 * d || pr.y > S.H - 10 * d) continue;
        var da = gd ? (0.22 + 0.78 * dark) : 0.82;
        if (da < 0.08) continue;
        drawDsoSymbol(c, pr.x, pr.y, ds.k, 4.6 * d, da);          // 符号按类别区分
        var dl = ds.n + (ds.z ? ' ' + ds.z : ''), dw = c.measureText(dl).width;
        var dx0 = pr.x + 8 * d, dy0 = pr.y - 8 * d;
        if (dx0 + dw > S.W - 8 * d) dx0 = pr.x - 8 * d - dw;
        var dbox = [dx0 - 2 * d, dy0 - 6.5 * d, dx0 + dw + 2 * d, dy0 + 6.5 * d], ov = false;
        for (q = 0; q < placed.length; q++) if (dbox[0] < placed[q][2] && dbox[2] > placed[q][0] && dbox[1] < placed[q][3] && dbox[3] > placed[q][1]) { ov = true; break; }
        if (ov) continue;                                          // 标签被占就只留符号
        placed.push(dbox);
        c.globalAlpha = 0.86 * da; c.fillStyle = 'rgb(150,226,196)';
        c.fillText(dl, dx0, dy0);
        c.globalAlpha = 1;
      }
      c.textAlign = 'left';
    }
  }

  // 星图：当前活跃流星雨的辐射点（十字圈 + 名称；左侧“流星雨”开关可关）
  if (S.view === 'sky' && S.show.meteors) {
    var mnow = tzNowString(), mMon = +mnow.slice(5, 7), mDay = +mnow.slice(8, 10);
    for (i = 0; i < METEORS.length; i++) {
      var mt = METEORS[i];
      if (!meteorActive(mt, mMon, mDay)) continue;
      var mdir = radecToEcl(mt.ra, mt.dec);
      if (S.show.horizon && dot(mdir, obs.up) < 0.02) continue;
      pr = projectDir(mdir);
      if (!pr || pr.x < 14 * d || pr.x > S.W - 14 * d || pr.y < 18 * d || pr.y > S.H - 14 * d) continue;
      var ma = 0.35 + 0.65 * dark;
      c.save();
      c.globalAlpha = ma; c.strokeStyle = '#ffd27a'; c.fillStyle = '#ffd27a'; c.lineWidth = 1.4 * d;
      c.beginPath(); c.arc(pr.x, pr.y, 8 * d, 0, TAU); c.stroke();
      for (var mj = 0; mj < 8; mj++) {
        var mang = mj * Math.PI / 4;
        c.beginPath(); c.moveTo(pr.x + Math.cos(mang) * 11 * d, pr.y + Math.sin(mang) * 11 * d); c.lineTo(pr.x + Math.cos(mang) * 17 * d, pr.y + Math.sin(mang) * 17 * d); c.stroke();
      }
      c.restore();
      var ml = mt.zh + ' 辐射点', mw = c.measureText(ml).width, mx = pr.x + 21 * d, my = pr.y - 14 * d;
      if (mx + mw > S.W - 8 * d) mx = pr.x - 21 * d - mw;
      if (my < 16 * d) my = pr.y + 18 * d;
      c.globalAlpha = 0.9 * ma; c.fillStyle = '#ffd98a'; c.font = (11 * d) + 'px ' + FONT; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(ml, mx, my);
      c.globalAlpha = 1;
    }
    c.textAlign = 'left';
  }
}

/* 深空天体符号：椭圆=星系，虚线圆=疏散星团，带十字圆=球状星团，菱形=行星状星云，方框=星云 */
function drawDsoSymbol(c, x, y, k, r, alpha) {
  c.save();
  c.globalAlpha = alpha;
  c.strokeStyle = 'rgb(150,226,196)'; c.fillStyle = 'rgb(150,226,196)';
  c.lineWidth = 1.1 * S.dpr;
  c.beginPath();
  if (k === 'gal') { c.ellipse(x, y, r * 1.5, r * 0.62, -0.6, 0, TAU); c.stroke(); }
  else if (k === 'oc') { c.setLineDash([2.2 * S.dpr, 2.2 * S.dpr]); c.arc(x, y, r, 0, TAU); c.stroke(); }
  else if (k === 'gc') {
    c.arc(x, y, r, 0, TAU); c.stroke();
    c.beginPath(); c.moveTo(x - r * 0.62, y); c.lineTo(x + r * 0.62, y); c.moveTo(x, y - r * 0.62); c.lineTo(x, y + r * 0.62); c.stroke();
  } else if (k === 'pn') {
    c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); c.stroke();
  } else if (k === 'neb') {
    c.rect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6); c.stroke();
  } else { c.arc(x, y, 1.7 * S.dpr, 0, TAU); c.fill(); }
  c.restore();
}

/* 没有 WebGL 时的简化绘制：星点、轨道线、带明暗的圆盘 */
function drawFallback(c, orbits) {
  var d = S.dpr, i, j, n, pr, id, b;
  c.fillStyle = '#fff';
  for (i = 0; i < STARS.length; i++) {
    pr = projectDir(STARS[i].dir);
    if (!pr) continue;
    c.globalAlpha = STARS[i].b; c.fillRect(pr.x, pr.y, STARS[i].size * d, STARS[i].size * d);
  }
  c.globalAlpha = 1; c.lineWidth = d;
  for (i = 0; i < orbits.length; i++) {
    var o = orbits[i];
    var ap = buildOrbitAdaptive(o); n = ap.length / 3;
    c.strokeStyle = 'rgba(' + Math.round(o.rgba[0] * 255) + ',' + Math.round(o.rgba[1] * 255) + ',' + Math.round(o.rgba[2] * 255) + ',' + o.rgba[3] + ')';
    c.beginPath();
    for (j = 0; j < n; j++) { pr = project([ap[j * 3], ap[j * 3 + 1], ap[j * 3 + 2]]); if (!pr) continue; if (j) c.lineTo(pr.x, pr.y); else c.moveTo(pr.x, pr.y); }
    c.stroke();
  }
  var items = [];
  for (id in B) {
    b = B[id];
    if (!S.pos[id] || (b.comet && !S.show.comets) || ((S.view === 'earth' || S.view === 'sky') && id === 'earth')) continue;
    pr = project(S.pos[id]);
    if (pr) items.push({ id: id, b: b, pr: pr, r: Math.max(displayRadius(id) * pr.k, 1.3 * d), z: pr.z });
  }
  items.sort(function (x, y) { return y.z - x.z; });
  for (i = 0; i < items.length; i++) {
    var it = items[i], p = S.pos[it.id], L = norm([-p[0], -p[1], -p[2]]);
    var lit = project([p[0] + L[0] * 1e-3, p[1] + L[1] * 1e-3, p[2] + L[2] * 1e-3]), dx = 1, dy = 0;
    if (lit) { dx = lit.x - it.pr.x; dy = lit.y - it.pr.y; var l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; }
    var col = hexRGB(it.b.color), g = c.createLinearGradient(it.pr.x + dx * it.r, it.pr.y + dy * it.r, it.pr.x - dx * it.r, it.pr.y - dy * it.r);
    var s = function (v) { return Math.round(v * 255); };
    g.addColorStop(0, 'rgb(' + s(col[0]) + ',' + s(col[1]) + ',' + s(col[2]) + ')');
    g.addColorStop(1, 'rgb(' + s(col[0] * 0.12) + ',' + s(col[1] * 0.12) + ',' + s(col[2] * 0.12) + ')');
    c.fillStyle = it.id === 'sun' ? '#fff3c4' : g;
    c.beginPath(); c.arc(it.pr.x, it.pr.y, it.r, 0, TAU); c.fill();
  }
  if (S.view === 'sky' && S.show.horizon) {       // 简化显示下的地面：沿地平线铺一块深色多边形
    c.fillStyle = S.show.groundTrans ? 'rgba(6,8,12,0.42)' : '#06080c'; c.beginPath();
    var started = false;
    for (i = 0; i <= 60; i++) {
      var az = skyCam.az - 1.3 + i / 60 * 2.6, ca = Math.cos(az), sa = Math.sin(az);
      pr = projectDir([ca * obs.north[0] + sa * obs.east[0], ca * obs.north[1] + sa * obs.east[1], ca * obs.north[2] + sa * obs.east[2]]);
      if (!pr) continue;
      if (started) c.lineTo(pr.x, pr.y); else { c.moveTo(0, pr.y); c.lineTo(pr.x, pr.y); started = true; }
    }
    if (started) { c.lineTo(S.W, S.H); c.lineTo(0, S.H); c.closePath(); c.fill(); }
  }
}

/* ================= 主循环 ================= */
var lastTs = 0, infoTimer = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  var dt = Math.min((ts - lastTs) / 1000, 0.1);
  lastTs = ts;
  if (!(dt > 0)) dt = 0;
  S.time += dt;
  if (S.playing) S.jd += S.dir * S.speed * dt / 86400;
  S.pos = computePositions(S.jd);
  S.rot = {};
  updateCamera(dt);
  drawFrame();
  updateClock();
  infoTimer -= dt;
  if (infoTimer <= 0) { infoTimer = 0.25; updateLive(); }
}
function tzNowString() {       // 当前“时间标准”的日期 / 时刻字符串（四舍五入到分钟，避免浮点误差把 06:37 显示成 06:36）
  var ms = A.jdToDate(A.jdToUTC(S.jd)).getTime();
  return new Date(Math.round((ms + tzOffset() * 60000) / 60000) * 60000).toISOString();
}
function updateClock() {
  var s = tzNowString();       // 按当前“时间标准”显示
  $('clock-date').textContent = s.slice(0, 10);
  $('clock-time').textContent = s.slice(11, 16);
  refreshTZUI();
  syncTimeInputs(false);       // 时间在走 → 输入框也跟着走（正在编辑时不覆盖）
}
function resize() {
  var wasNarrow = isNarrow();
  S.dpr = Math.min(window.devicePixelRatio || 1, 2);
  S.W = Math.max(1, Math.round(window.innerWidth * S.dpr)); S.H = Math.max(1, Math.round(window.innerHeight * S.dpr));
  glCanvas.width = S.W; glCanvas.height = S.H; ov.width = S.W; ov.height = S.H;
  if (isNarrow() && !wasNarrow && !panels.left && !panels.right) setPanel('right', true);    // 窗口变窄：两个面板不能同时展开
}

/* ================= 交互：视角、聚焦、选中 ================= */
function defaultDist(id) {
  var b = B[id];
  if (id === 'sun') return 5;
  if (b.comet) return 0.3;
  var rad = bodyRadius(id) * (b.ring ? 2.6 : 1);
  return rad * 7.5;
}
function minDist(id) { return id === 'sun' ? 0.0048 : B[id].comet ? 1e-7 : bodyRadius(id) * 1.01; }
function focusOn(id, fit) {
  if (!B[id]) return;
  if (S.minorFollow) releaseMinorCam();
  S.focusNo = false;
  var old = S.pos[S.focus], np = S.pos[id];
  orbit.free = false;
  if (S.view === 'sky') { S.focus = id; if (centerSky(id, fit)) { S.skyLock = id; refreshFocusUI(); } refreshList(); return; }
  if (S.view === 'earth') { S.focus = id; centerEarth(id, fit); S.earthLock = id; refreshFocusUI(); return; }   // 聚焦后视线跟着目标走（时间推进也跟住）
  for (var i = 0; i < 3; i++) orbit.offset[i] = old[i] + orbit.offset[i] - np[i];
  S.focus = id;
  if (fit) orbit.goalDist = defaultDist(id);   // fit=true 才自动取景（聚焦本身不改变缩放）
  if (id !== 'sun' && !B[id].comet) {            // 把相机转到向阳一侧，看到约八成被照亮的圆面
    var l = Math.hypot(np[0], np[1], np[2]);
    orbit.yawGoal = Math.atan2(-np[1], -np[0]) + 0.75;
    orbit.pitchGoal = clamp(Math.asin(clamp(-np[2] / l, -1, 1)) + 0.35, -1.3, 1.3);
    markView('free');
  }
  refreshList(); refreshFocusUI();
}
function markView(v) {
  S.view = v;
  if (S.skyLock || S.earthLock) { S.skyLock = null; S.earthLock = null; refreshFocusUI(); }
  document.body.classList.toggle('v-sky', v === 'sky');
  var btns = $('viewmode').querySelectorAll('button');
  for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('on', btns[i].getAttribute('data-view') === v);
}
/* 星图：把视线对准某个天体（地平线下则只提示） */
function centerSky(id, fit) {
  if (S.skyLock) { S.skyLock = null; refreshFocusUI(); }      // 重新对准别的目标 → 解除锁定
  var P = computePositions(S.jd), o = observer(P.earth), t = P[id];   // 调用前时间或地点可能刚被改动，所以现算
  if (!t || id === 'earth') return false;
  var v = [t[0] - o.pos[0], t[1] - o.pos[1], t[2] - o.pos[2]], aa = altAzOf(v, o), dist = Math.hypot(v[0], v[1], v[2]);
  if (aa.alt < -0.01) { locMsg(B[id].zh + '此刻在地平线下（高度 ' + (aa.alt / DEG).toFixed(1) + '°）', false); return false; }
  skyCam.azGoal = aa.az; skyCam.altGoal = clamp(aa.alt, -89.5 * DEG, 89.5 * DEG);
  if (fit) {                                    // 只有显式“取景”才改视场：聚焦本身不放大
    var ang = 2 * Math.asin(Math.min(1, B[id].radius / AU / dist)) / DEG;           // 真实视直径
    skyCam.fovGoal = clamp(ang * 6, 0.05, skyCam.fov);
  }
  return true;
}
function centerEarth(id, fit) {
  if (id === 'earth') return;
  var e = S.pos.earth, t = S.pos[id], dx = t[0] - e[0], dy = t[1] - e[1], dz = t[2] - e[2], l = Math.hypot(dx, dy, dz);
  earthCam.azGoal = Math.atan2(dy, dx); earthCam.elGoal = Math.asin(clamp(dz / l, -1, 1));
  if (fit) {
    var ang = 2 * Math.asin(Math.min(1, bodyRadius(id) / l)) / DEG;          // 视直径
    earthCam.fovGoal = clamp(ang * 5, 0.05, 50);
    if (id === 'sun') earthCam.fovGoal = 30;
  }
}
function setView(v) {
  S.view = v; S.minorFocus = null; S.minorOrbitOn = true;
  S.minorFollow = null;
  if (v === 'free' || v === 'top' || v === 'side') { orbit.offset = [0, 0, 0]; orbit.free = false; if (orbit.goalDist < 0.05) { orbit.goalDist = 5; orbit.dist = 5; } }
  S.focusNo = false;
  if (S.skyLock || S.earthLock) { S.skyLock = null; S.earthLock = null; refreshFocusUI(); }
  document.body.classList.toggle('v-sky', v === 'sky');
  var lb = $('locbox'); if (lb) lb.open = v === 'sky';      // 观测地点只在星图里自动展开
  var btns = $('viewmode').querySelectorAll('button');
  for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('on', btns[i].getAttribute('data-view') === v);
  if (v === 'top') orbit.pitchGoal = 89.99 * DEG;
  else if (v === 'side') orbit.pitchGoal = 0;
  else if (v === 'free') orbit.pitchGoal = 0.5;
  else if (v === 'earth') { S.focus = S.selected && S.selected !== 'earth' ? S.selected : 'sun'; centerEarth(S.focus); S.show.ecliptic = true; refreshToggles(); refreshList(); refreshFocusUI(); }
  else if (v === 'sky') {
    S.skyLock = null;
    // 进入星图：默认实时（1×），并把时间同步到当前时刻
    S.jd = A.dateToJD(Date.now()) + A.DT;
    S.dir = 1; S.speed = 1; S.playing = true;
    $('speed').value = '1'; $('btn-play').textContent = '❚❚'; $('btn-rev').classList.remove('on');
    syncTimeInputs(true);
    obs = observer();
    if (S.selected && S.selected !== 'earth' && S.pos[S.selected]) centerSky(S.selected);
    else { skyCam.azGoal = Math.PI; skyCam.altGoal = 0.6; skyCam.fovGoal = 90; }
    S.show.ecliptic = true; refreshToggles(); refreshList(); refreshFocusUI();
    // 手机上进入星图：左右面板先收成小标签，把星图让出来（点“展开”可随时再打开）
    if (isNarrow() || window.innerHeight <= 500) { panels.left = true; panels.right = true; applyPanels(); }
  }
  if (v === 'top' || v === 'side' || v === 'free') {     // 除从地球看 / 星图以外：默认聚焦太阳
    if (S.focus !== 'sun') { S.focus = 'sun'; orbit.goalDist = defaultDist('sun'); }
    orbit.offset = [0, 0, 0]; orbit.free = false;
    refreshList(); refreshFocusUI();
  }
}
/* ================= 时间标准（时区） ================= */
var TZ_NAMES = { '-480': '洛杉矶', '-300': '纽约', '0': 'UTC', '60': '巴黎', '480': '北京时间', '540': '东京', '600': '悉尼' };
var TZ_OFFS = [-720, -660, -600, -540, -480, -420, -360, -300, -240, -210, -180, -120, -60, 0, 60, 120, 180, 210, 240, 270, 300, 330, 345, 360, 420, 480, 540, 570, 600, 660, 720, 765, 780, 840];
var TZ_ZONE_ALIAS = { 'Asia/Urumqi': 'Asia/Shanghai' };    // 新疆用北京时间（中国官方标准时间），不用 +6 的“乌鲁木齐时间”
var tzZoneCache = { key: '', zone: '' }, tzInfoCache = { key: '', info: null };
function tzUtcMs() { return A.jdToDate(A.jdToUTC(S.jd)).getTime(); }
function tzAutoZone(lat, lon) {        // 坐标 → IANA 时区（tzlookup 查时区边界数据）
  var key = lat + ',' + lon;
  if (tzZoneCache.key !== key) {
    var z = '';
    try { z = String(tzlookup(lat, lon) || ''); } catch (e) { z = ''; }
    if (TZ_ZONE_ALIAS[z]) z = TZ_ZONE_ALIAS[z];
    tzZoneCache.key = key; tzZoneCache.zone = z;
  }
  return tzZoneCache.zone;
}
function tzOffFromZone(zone, ms) {     // 用 Intl 算该 IANA 时区在 ms 这一刻的 UTC 偏移（分钟，自动含夏令时）
  try {
    var f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    var p = {}, a = f.formatToParts(new Date(ms));
    for (var i = 0; i < a.length; i++) p[a[i].type] = a[i].value;
    var asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, (+p.hour) % 24, +p.minute, +p.second);
    var o = Math.round((asUTC - ms) / 60000);
    return isFinite(o) ? o : null;
  } catch (e) { return null; }
}
function tzZoneName(zone, ms) {        // 中文时区名，如“北美东部标准时间”“日本标准时间”
  if (zone === 'Asia/Shanghai') return '北京时间';
  try {
    var a = new Intl.DateTimeFormat('zh-CN', { timeZone: zone, timeZoneName: 'long' }).formatToParts(new Date(ms));
    for (var i = 0; i < a.length; i++) if (a[i].type === 'timeZoneName') return a[i].value;
  } catch (e) { /* 忽略 */ }
  return zone.split('/').pop().replace(/_/g, ' ');
}
function tzAutoInfo() {                // 自动：按观测地点所在时区（对应国家 / 地区的官方时区，随日期带夏令时）
  var lat = S.loc.lat, lon = S.loc.lon, ms = tzUtcMs();
  var key = lat + ',' + lon + '|' + Math.floor(ms / 86400000);
  if (tzInfoCache.key === key) return tzInfoCache.info;
  var info = null, zone = tzAutoZone(lat, lon);
  if (zone) {
    var off = tzOffFromZone(zone, ms);
    if (off !== null) info = { zone: zone, off: off, name: tzZoneName(zone, ms) };
  }
  if (!info) {                         // 查不到（海上 / 数据缺失）：退回按经度粗算
    info = { zone: '', off: tzAutoOffset(lat, lon), name: '' };
  }
  tzInfoCache.key = key; tzInfoCache.info = info;
  return info;
}
function tzAutoOffset(lat, lon) {      // 兜底粗算：中国境内 → 北京时间；其它按经度取最近整点
  if (lat >= 18 && lat <= 54 && lon >= 73 && lon <= 136) return 480;
  return Math.round(lon / 15) * 60;
}
function tzOffset() {                  // 当前时间标准相对 UTC 的分钟数（自动时随日期变：夏令时）
  if (S.tzMode === 'manual') return S.tzOff;
  return tzAutoInfo().off;
}
function tzOffText(off) { var a = Math.abs(off); return a ? 'UTC' + (off < 0 ? '−' : '+') + Math.floor(a / 60) + (a % 60 ? ':' + pad2(a % 60) : '') : 'UTC'; }
function tzFull(off) { var n = TZ_NAMES[String(off)]; return (n && n !== 'UTC' ? n + ' ' : '') + tzOffText(off); }
function tzCurFull() {                 // 当前标准的名称：如“北京时间 UTC+8”“北美东部夏令时间 UTC−4”
  if (S.tzMode === 'manual') return tzFull(S.tzOff);
  var a = tzAutoInfo();
  return a.name ? a.name + ' ' + tzOffText(a.off) : tzFull(a.off);
}
function refreshTZUI() {
  var sel = $('tzsel'); if (!sel) return;
  var v = S.tzMode === 'auto' ? 'auto' : String(S.tzOff);
  if (sel.value !== v) sel.value = v;
  var off = tzOffset(), full = tzCurFull(), auto = S.tzMode === 'auto';
  var cz = $('clock-tz');
  if (cz) cz.textContent = window.innerWidth <= 900 ? tzOffText(off) : (auto ? '自动·' : '') + full;
  var de = $('date'), te = $('time');
  if (de) de.title = '跳转到的日期（' + full + (auto ? '，自动' : '') + '）';
  if (te) te.title = '跳转到的时刻，精确到分（' + full + (auto ? '，自动' : '') + '）';
  sel.title = '时间标准：自动＝按观测地点所在时区（国家 / 地区的官方时区，含夏令时）；也可手动选固定 UTC 偏移。当前：' + (auto ? '自动 → ' : '手动 → ') + full;
}
function buildTZSelect() {
  var html = '<option value="auto">自动（按观测地点）</option>';
  TZ_OFFS.forEach(function (o) { html += '<option value="' + o + '">' + tzFull(o) + '</option>'; });
  $('tzsel').innerHTML = html;
  $('tzsel').addEventListener('change', function () {
    if (this.value === 'auto') S.tzMode = 'auto';
    else { S.tzMode = 'manual'; S.tzOff = parseInt(this.value, 10) || 0; }
    refreshTZUI(); syncTimeInputs(true); updateLocStatus();
  });
}
/* 把当前时间标准的日期 / 时刻（精确到分）写回时间输入框；正在编辑时不动 */
function syncTimeInputs(force) {
  var de = $('date'), te = $('time');
  if (!de || !te) return;
  var s = tzNowString();
  if (force || document.activeElement !== de) de.value = s.slice(0, 10);
  if (force || document.activeElement !== te) te.value = s.slice(11, 16);
}
/* 锁定目标（星图 / 从地球看）：视线一直跟着它（时间推进也跟住）；拖动画面 / 重新对准会解除 */
function lockId() { return S.view === 'sky' ? S.skyLock : S.view === 'earth' ? S.earthLock : null; }
function setLock(id) {
  if (S.view === 'sky') S.skyLock = id || null;
  else if (S.view === 'earth') S.earthLock = id || null;
  else return;
  refreshFocusUI();
}
/* 当前“被聚焦”的目标：星图 / 从地球看 = 锁定的目标；其他视角 = S.focus（默认太阳） */
function isFocusTarget(id) {
  if (S.view === 'sky') return S.skyLock === id;
  if (S.view === 'earth') return S.earthLock === id;
  return !S.focusNo && S.focus === id;
}
function refreshFocusUI() {
  var f = $('i-focus'); if (!f) return;
  var on = !!S.selected && isFocusTarget(S.selected);
  f.textContent = on ? '取消聚焦' : '聚焦';
  f.classList.toggle('primary', on);
  f.title = on ? '取消聚焦：解除聚焦，镜头不动（想回默认视角请按“回位”）' : '聚焦：以它为中心（也可以双击天体）';
  var uf = $('btn-unfocus'); if (uf) uf.classList.toggle('on', on);
}
/* 取消聚焦：只解除聚焦 / 锁定，进入“无聚焦”状态 —— 镜头保持不动，不再移回太阳。
   想回到默认视角（太阳居中 / 星图默认 / 从地球看默认）用“回位”按钮 goHome()。 */
function cancelFocus() {
  if (S.minorFocus || S.minorFollow) { closeMinor(); return; }
  S.focusNo = true;
  if (S.view === 'sky') S.skyLock = null;
  else if (S.view === 'earth') S.earthLock = null;
  refreshFocusUI(); refreshList();
  renderInfo();
}
/* 回位：回到默认视角 —— 环绕：太阳居中 + 默认距离 / 角度；星图：默认朝向 + 90° 视场；从地球看：对回太阳 */
function goHome() {
  S.focusNo = false; S.skyLock = null; S.earthLock = null; S.minorFocus = null; S.minorFollow = null; S.minorOrbitOn = true;
  if (S.view === 'sky') {
    S.focus = 'sun';
    skyCam.azGoal = Math.PI; skyCam.altGoal = 0.6; skyCam.fovGoal = 90;
  } else if (S.view === 'earth') {
    S.focus = 'sun'; centerEarth('sun'); earthCam.fovGoal = 40;
  } else {
    S.focus = 'sun';
    if (S.view !== 'free') setView('free');
    orbit.yawGoal = 0.75; orbit.pitchGoal = 0.55;
    orbit.goalDist = 5; orbit.offset = [0, 0, 0]; orbit.free = false;
  }
  refreshFocusUI(); refreshList();
  if (S.selected) renderInfo();
}
function select(id) {
  if (S.minorFocus) { S.minorFocus = null; S.minorOrbitOn = true; S.focusNo = false; }
  S.selected = id;
  $('right-title').textContent = id && B[id] ? B[id].zh : '天体信息';
  if (id && isNarrow()) setPanel('right', false);          // 手机上点选天体时弹出详情
  renderInfo();
  refreshList();
}
function pick(x, y) {
  var best = null, bd = Infinity, id, b, pr, rpx, dist, cand = {};
  for (id in B) {
    b = B[id];
    if (!S.pos[id] || (b.comet && !S.show.comets) || (S.view === 'earth' && id === 'earth')) continue;
    pr = project(S.pos[id]);
    if (!pr) continue;
    if (S.view === 'sky' && S.show.horizon && altAzOf([S.pos[id][0] - cam.pos[0], S.pos[id][1] - cam.pos[1], S.pos[id][2] - cam.pos[2]]).alt < 0) continue;
    rpx = displayRadius(id) * pr.k; dist = Math.hypot(pr.x - x, pr.y - y) - rpx;
    if (dist < Math.max(12 * S.dpr, rpx + 4 * S.dpr)) { cand[id] = 1; if (dist < bd) { bd = dist; best = id; } }
  }
  // 行星还只是个小点时，卫星的投影几乎和它重合：优先选母行星，点卫星请从列表里选
  if (best && B[best].parent && cand[B[best].parent]) {
    var pp = project(S.pos[B[best].parent]);
    if (pp && displayRadius(B[best].parent) * pp.k < 6 * S.dpr) best = B[best].parent;
  }
  return best;
}


function pickMinor(x, y) {          // x,y 设备像素（同 pick）。没有主列表天体被点中时才调用
  if (!MNS.colA || S.view === 'earth' || S.view === 'sky') return null;
  var best = null, bd = 1e9, i, k, kind, n, pos, wx, wy, wz, pj, d, rpx, rad, lim;
  var cx = cam.pos[0], cy = cam.pos[1], cz = cam.pos[2];
  if (S.minorFocus && S.minorFocus.kind === 'x') {
    var wqx = minorWorldPos('x', S.minorFocus.i), pjx = project(wqx);
    if (pjx) { var dqx = Math.hypot(pjx.x - x, pjx.y - y), rqx = minorDispRad(S.minorFocus) * pjx.k;
      if (dqx < Math.max(11 * S.dpr, rqx + 4 * S.dpr)) return S.minorFocus; }
  }
  for (k = 0; k < 2; k++) {
    kind = k === 0 ? 'a' : 'c';
    if (k === 0 ? !S.show.minor : !S.show.minorc) continue;
    n = k === 0 ? MNS.nA : MNS.nC; pos = k === 0 ? MNS.posA : MNS.posC;
    for (i = 0; i < n; i++) {
      wx = cx + pos[i * 3]; wy = cy + pos[i * 3 + 1]; wz = cz + pos[i * 3 + 2];
      pj = project([wx, wy, wz]);
      if (!pj) continue;
      d = Math.hypot(pj.x - x, pj.y - y);
      rad = (k === 0 ? MNS.radA[i] : MNS.radC[i]) / AU * S.mag * MINOR_BOOST;
      rpx = rad * pj.k;
      lim = Math.max(11 * S.dpr, rpx + 4 * S.dpr);
      if (d < lim && d < bd) { bd = d; best = { kind: kind, i: i }; }
    }
  }
  return best;
}
/* ================= 面板收起 / 展开 ================= */
var panels = { left: false, right: false, bottom: false }, lastNarrow = 'left';
var PANEL_LABEL = { left: ['‹ 收起', '展开 ›'], right: ['收起 ›', '‹ 展开'], bottom: ['收起 ▾', '▴ 展开'] };
function isNarrow() { return window.innerWidth <= 600; }
function setPanel(name, collapsed) {
  if (isNarrow() && !collapsed && name !== 'bottom') {      // 手机上左、右两个面板不能同时展开
    panels[name === 'left' ? 'right' : 'left'] = true;
    lastNarrow = name;
  }
  panels[name] = collapsed;
  applyPanels();
}
function togglePanel(name) { setPanel(name, !panels[name]); }
function toggleAllPanels() {
  var anyOpen = !panels.left || !panels.right || !panels.bottom;
  if (anyOpen) { panels.left = panels.right = panels.bottom = true; }                 // 全部收起
  else {
    panels.bottom = false;
    panels.left = panels.right = isNarrow();                                           // 手机上左右两个面板不能同时展开
    if (isNarrow()) panels[lastNarrow] = false;                                        // 恢复最近用过的那个
  }
  applyPanels();
}
function applyPanels() {
  ['left', 'right', 'bottom'].forEach(function (n) {
    var el = $(n), b = el.querySelector('.ptog');
    el.classList.toggle('collapsed', panels[n]);
    b.textContent = PANEL_LABEL[n][panels[n] ? 1 : 0];
    b.setAttribute('aria-expanded', panels[n] ? 'false' : 'true');
  });
  document.body.classList.toggle('c-left', panels.left);
  document.body.classList.toggle('c-right', panels.right);
  document.body.classList.toggle('c-bottom', panels.bottom);
}

/* ================= 界面 ================= */
function refreshList() {
  var els = $('bodylist').querySelectorAll('.it');
  for (var i = 0; i < els.length; i++) {
    var id = els[i].getAttribute('data-id');
    els[i].classList.toggle('sel', id === S.selected);
    els[i].classList.toggle('focus', id === S.focus && !S.focusNo);
  }
  var zb = $('zoom-body');                       // “缩放”下拉框显示当前聚焦 / 缩放目标
  if (zb && zb.value !== S.focus) zb.value = S.focus;
}
function buildList() {
  var html = '', moons = {};
  for (var id in A.MOON_EL) (moons[B[id].parent] = moons[B[id].parent] || []).push(id);
  moons.earth = ['moon'];
  function item(id, cls) {
    var b = B[id];
    return '<div class="it' + (cls ? ' ' + cls : '') + '" data-id="' + id + '"><i style="background:' + b.color + ';color:' + b.color + '"></i>' + b.zh + '<small>' + b.en + '</small></div>';
  }
  window.BODY_GROUPS.forEach(function (g) {
    html += '<h3>' + g.title + '</h3>';
    g.ids.forEach(function (id) {
      html += item(id);
      (moons[id] || []).filter(function (m) { return !B[m].minorMoon; }).forEach(function (m) { html += item(m, 'moon'); });
    });
  });
  $('bodylist').innerHTML = html;
  $('bodylist').addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('.it') : null;
    if (!el) return;
    select(el.getAttribute('data-id'));                 // 单击列表只选中，不移动镜头
  });
  $('bodylist').addEventListener('dblclick', function (e) {   // 双击列表项 → 聚焦（以它为中心）
    var el = e.target.closest ? e.target.closest('.it') : null;
    if (!el) return;
    var id = el.getAttribute('data-id');
    select(id); focusOn(id);
  });
}
function buildZoomSelect() {
  var html = '', moons = {};
  for (var id in A.MOON_EL) (moons[B[id].parent] = moons[B[id].parent] || []).push(id);
  moons.earth = ['moon'];
  window.BODY_GROUPS.forEach(function (g) {
    html += '<optgroup label="' + g.title + '">';
    g.ids.forEach(function (id) {
      html += '<option value="' + id + '">' + B[id].zh + '</option>';
      (moons[id] || []).filter(function (m) { return !B[m].minorMoon; }).forEach(function (m) { html += '<option value="' + m + '">' + B[m].zh + '</option>'; });
    });
    html += '</optgroup>';
  });
  $('zoom-body').innerHTML = html;
}
var TOGGLES = [['orbits', '轨道'], ['labels', '标签'], ['constellations', '星座'], ['milkyway', '银河'], ['ecliptic', '黄道'], ['belt', '小行星'], ['kuiper', '柯伊伯'], ['comets', '彗星'],
  ['horizon', '地平线'], ['dsos', '深空'], ['meteors', '流星雨', '星图上显示当前活跃流星雨的辐射点'], ['daylight', '白昼'], ['night', '夜间'], ['groundTrans', '半透', '半透明地面：地平线以下的地面变半透明，透出下面的星']];
TOGGLES.push(['starmap', '星图底图', 'NASA Deep Star Maps 2020 · 8K 全天摄影底图（可关）']);
TOGGLES.push(['minor', '编号小行星'], ['minorc', '编号彗星'], ['oort', '奥尔特云', '奥尔特云（太阳系最外围的冰质天体云，约 2,000–100,000 AU）'], ['allast', '全量小行星', '全部 895,910 颗编号小行星（GPU 轨道计算，外置数据包 ~32 MB）'], ['lagrange', '拉格朗日点', '日地 L1–L5 特殊点（示意位置）'], ['gravity', '引力场', '太阳引力势阱示意：网格 z ∝ −1/r（纯示意）'], ['magfield', '磁场', '地球偶极场线（放大到地球看）'], ['eorbits', '常见轨道', 'LEO / MEO / GEO / GTO / Molniya / Tundra / SSO 地球轨道示意（放大到地球看）']);
function buildToggles() {
  var html = '';
  TOGGLES.forEach(function (t) { html += '<button class="chip" data-key="' + t[0] + '"' + (t[2] ? ' title="' + t[2] + '"' : '') + '>' + t[1] + '</button>'; });
  $('toggles').innerHTML = html;
  $('toggles').addEventListener('click', function (e) {
    var key = e.target.getAttribute && e.target.getAttribute('data-key');
    if (!key) return;
    S.show[key] = !S.show[key];
    refreshToggles();
    applyNight();
  });
  refreshToggles();
  refreshGridUI();
  refreshProjUI();
  applyNight();
}
function applyNight() {       // 夜间模式：整个画面 / 界面转成红黑（保护暗适应）
  document.body.classList.toggle('night', !!S.show.night);
}
function refreshToggles() {
  var els = $('toggles').querySelectorAll('.chip');
  for (var i = 0; i < els.length; i++) els[i].classList.toggle('off', !S.show[els[i].getAttribute('data-key')]);
}
function refreshGridUI() {
  var bs = $('gridseg').querySelectorAll('button');
  for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].getAttribute('data-grid') === S.grid);
}
function refreshProjUI() {
  var bs = $('projseg').querySelectorAll('button');
  for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].getAttribute('data-proj') === S.proj);
}

/* ---------- 观测地点 ---------- */
var locNote = '', locNoteUntil = 0, locErr = false;
function fmtLatLon() { return Math.abs(S.loc.lat).toFixed(2) + '°' + (S.loc.lat >= 0 ? 'N' : 'S') + ' ' + Math.abs(S.loc.lon).toFixed(2) + '°' + (S.loc.lon >= 0 ? 'E' : 'W'); }
function fillLocInputs() { $('loc-lat').value = S.loc.lat.toFixed(4); $('loc-lon').value = S.loc.lon.toFixed(4); }
function locMsg(text, isErr) { locNote = text; locNoteUntil = performance.now() + 7000; locErr = !!isErr; updateLocStatus(); }
function setLoc(lat, lon, name, source) {
  S.loc = { lat: +lat, lon: +lon, name: name || '自定义地点', source: source || 'manual' };
  try { localStorage.setItem('solar_loc', JSON.stringify(S.loc)); } catch (e) { /* 忽略 */ }
  fillLocInputs();
  refreshTZUI(); syncTimeInputs(true);        // 自动时间标准跟着观测地点走
  locMsg('已设为 ' + S.loc.name + '（' + fmtLatLon() + '）', false);
}
function updateLocStatus() {
  var el = $('loc-status');
  if (!el) return;
  var jdU = S.jd - A.DT, lm = (jdU * 24 + S.loc.lon / 15) % 24;
  if (lm < 0) lm += 24;
  var lst = A.norm360(280.46061837 + 360.98564736629 * (jdU - A.J2000) + S.loc.lon);       // 地方恒星时（度）
  var o = observer(), sa = Math.asin(clamp(dot(norm([-o.pos[0], -o.pos[1], -o.pos[2]]), o.up), -1, 1)) / DEG;
  var phase = sa > -0.83 ? '白昼' : sa > -6 ? '民用晨昏' : sa > -12 ? '航海晨昏' : sa > -18 ? '天文晨昏' : '夜晚';
  var s = S.loc.name + ' ' + fmtLatLon() + ' · 当地平时 ' + pad2(Math.floor(lm)) + ':' + pad2(Math.floor(lm % 1 * 60)) +
    ' · 恒星时 ' + pad2(Math.floor(lst / 15)) + 'h' + pad2(Math.floor(lst % 15 * 4)) + 'm · 太阳高度 ' + (sa >= 0 ? '+' : '−') + Math.abs(sa).toFixed(1) + '°（' + phase + '）';
  var hot = performance.now() < locNoteUntil;
  if (hot) s = locNote + ' · ' + s;
  el.textContent = s;
  el.classList.toggle('err', hot && locErr);
  var brief = $('loc-brief');
  if (brief) brief.textContent = S.loc.name + ' ' + fmtLatLon();
}
function locateGPS() {
  if (!navigator.geolocation) { locMsg('这个环境不支持定位，请手动输入或用 IP 定位', true); return; }
  locMsg('正在获取定位…', false);
  navigator.geolocation.getCurrentPosition(function (p) {
    setLoc(p.coords.latitude, p.coords.longitude, '定位', 'gps');
    locMsg('定位成功，精度约 ' + Math.round(p.coords.accuracy || 0) + ' 米', false);
  }, function (e) {
    locMsg('定位失败：' + ({ 1: '权限被拒绝', 2: '位置不可用', 3: '超时' }[e.code] || e.message) + '。可改用 IP 定位或手动输入', true);
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
}
var IP_APIS = [{ url: 'https://get.geojs.io/v1/ip/geo.json' }, { url: 'https://ipwho.is/' }, { url: 'https://api.ip.sb/geoip' }];
function locateIP() {       // 备用方案：按 IP 粗略定位（城市级），会向第三方服务发一次请求
  locMsg('正在通过 IP 查询位置…', false);
  var i = 0;
  function next(why) {
    if (i >= IP_APIS.length) { locMsg('IP 定位失败（' + why + '），请手动输入', true); return; }
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, timer = setTimeout(function () { if (ctl) ctl.abort(); }, 7000);
    fetch(IP_APIS[i++].url, ctl ? { signal: ctl.signal } : undefined).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (j) {
      clearTimeout(timer);
      var lat = parseFloat(j.latitude), lon = parseFloat(j.longitude);
      if (!isFinite(lat) || !isFinite(lon)) throw new Error('返回的数据里没有经纬度');
      setLoc(lat, lon, j.city ? j.city + '（IP 定位）' : 'IP 定位', 'ip');
      locMsg('IP 定位成功（城市级精度）', false);
    }).catch(function (e) { clearTimeout(timer); next(e.message); });
  }
  next('');
}
function initLocUI() {
  var html = '<option value="">选择城市…</option>';
  CITIES.forEach(function (c, i) { html += '<option value="' + i + '">' + c[0] + '</option>'; });
  $('loc-preset').innerHTML = html;
  $('loc-preset').addEventListener('change', function () { var c = CITIES[this.value]; if (c) { setLoc(c[1], c[2], c[0], 'preset'); this.value = ''; } });
  $('loc-apply').addEventListener('click', function () {
    var lat = parseFloat($('loc-lat').value), lon = parseFloat($('loc-lon').value);
    if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) { locMsg('请输入有效的纬度和经度（纬度 ±90，经度 ±180）', true); return; }
    setLoc(lat, lon, '自定义地点', 'manual');
  });
  $('loc-gps').addEventListener('click', locateGPS);
  $('loc-ip').addEventListener('click', locateIP);
  ['loc-lat', 'loc-lon'].forEach(function (id) { $(id).addEventListener('keydown', function (e) { if (e.key === 'Enter') $('loc-apply').click(); }); });
  fillLocInputs();
  updateLocStatus();
}
function elementsOf(id) {
  if (A.PLANET_EL[id]) return A.planetElements(id, (S.jd - A.J2000) / 36525);
  if (A.MOON_EL[id]) return A.moonElements(id, S.jd);
  if (A.MINOR_EL[id]) return A.minorHelio(id, S.jd)[5];
  if (A.COMET_EL[id]) return A.cometHelio(id, S.jd)[5];
  return null;
}
function periodDays(id, el) {
  if (A.MOON_EL[id]) return A.MOON_EL[id][6];
  if (!el) return 0;
  if (A.COMET_EL[id]) return TAU / Math.sqrt(K_GAUSS * K_GAUSS / (el.a * el.a * el.a));
  if (A.MINOR_EL[id]) return 360 / A.MINOR_EL[id][6];
  return TAU / Math.sqrt(K_GAUSS * K_GAUSS / (el.a * el.a * el.a));
}
function renderInfo() {
  var box = $('info'), id = S.selected;
  if (!id) {
    box.innerHTML = '<div class="empty">点击任意天体查看它的数据。<br><br>· 单击：选中<br>· 双击：把镜头移过去<br>· 拖动：旋转视角<br>· 滚轮 / 双指：以指针（双指中点）为锚点缩放，指到哪放大哪<br>· 左侧“缩放”：选一个天体，按 − / ＋ 朝它手动放大或缩小<br>· 空格：暂停；← →：调速<br>· “星图”：按观测地点显示地平、方位和真实星空；网格可切 赤道 / 地平 / 无，地平线（红圈）、深空天体可开关<br>· 每个面板标题栏的按钮可单独收起或展开；H：全部收起 / 展开</div>';
    return;
  }
  var b = B[id], el = elementsOf(id), rows = [];
  var re = b.radius / 6371, me = b.mass / 5.9724e24;
  rows.push(['平均半径', b.radius.toLocaleString('en-US') + ' km' + (id !== 'earth' ? '（地球的 ' + (re >= 0.1 ? re.toFixed(2) : re.toFixed(3)) + ' 倍）' : '')]);
  rows.push(['质量', b.mass ? sci(b.mass) + ' kg' + (id !== 'earth' ? '（地球的 ' + (me >= 0.1 ? me.toFixed(2) : me.toFixed(4)) + ' 倍）' : '') : '—']);
  if (el) {
    rows.push(['轨道半长轴', id === 'moon' || A.MOON_EL[id] ? Math.round(el.a * AU).toLocaleString('en-US') + ' km' : el.a.toFixed(4) + ' AU']);
    rows.push(['偏心率 / 倾角', el.e.toFixed(4) + ' / ' + (el.i / DEG).toFixed(2) + '°']);
    rows.push(['公转周期', fmtDays(periodDays(id, el))]);
  }
  rows.push(['自转周期', fmtHours(b.rot)]);
  rows.push(['自转轴倾角', b.tilt + '°']);
  if (b.T) rows.push(['平均温度', b.T + ' K（' + Math.round(b.T - 273.15) + ' ℃）']);
  if (b.moons !== undefined) rows.push(['已知卫星', b.moons + ' 颗']);
  if (S.mag > 1 && magOf(id) < S.mag * 0.999) rows.push(['显示放大', '×' + magOf(id).toFixed(magOf(id) < 10 ? 1 : 0) + '（已限幅）']);
  if (b.src) rows.push(['影像', b.src]);
  var bim = BODY_IMG[id];
  var html = '<div class="ihead"><h2>' + b.zh + '</h2><span class="en">' + b.en + '</span><span class="tag">' + b.type + '</span></div>' +
    (bim ? '<div class="mimg"><img src="' + bim.u + '" alt="' + b.zh + '"><div class="cr">影像：' + bim.c + '</div></div>' : '') +
    '<p class="desc">' + b.desc + '</p>' +
    '<div class="live"><div><label>距太阳</label><b id="i-rsun">—</b><small id="i-rsun2"></small></div><div><label>距地球</label><b id="i-rearth">—</b><small id="i-rearth2"></small></div>' +
    '<div><label>光从地球到它</label><b id="i-light">—</b></div><div><label>轨道速度</label><b id="i-vel">—</b></div>' +
    '<div><label>视星等（约）</label><b id="i-mag">—</b></div><div><label>日心黄经</label><b id="i-lon">—</b></div></div>' +
    '<table>';
  rows.forEach(function (r) { html += '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; });
  var focOn = isFocusTarget(id);
  html += '</table>' + bodyMore(b) + '<div class="act"><button class="tb' + (focOn ? ' primary' : '') + '" id="i-focus">' + (focOn ? '取消聚焦' : '聚焦') + '</button><button class="tb" id="i-zout" title="朝选中天体缩小">− 缩小</button><button class="tb" id="i-zin" title="朝选中天体放大">＋ 放大</button><button class="tb" id="i-close">关闭</button></div>';
  box.innerHTML = html;
  $('i-focus').addEventListener('click', function () { if (isFocusTarget(id)) cancelFocus(); else focusOn(id); });   // 已聚焦 → 取消聚焦；否则聚焦
  refreshFocusUI();
  bindZoomButton($('i-zin'), function (f) { zoomToBody(id, f); }, 1);
  bindZoomButton($('i-zout'), function (f) { zoomToBody(id, f); }, -1);
  $('i-close').addEventListener('click', function () { select(null); if (isNarrow()) setPanel('left', false); });   // 手机上回到列表
  updateLive();
}
function apparentMag(id) {
  var b = B[id], p = S.pos[id], e = S.pos.earth;
  if (!p || !e) return null;
  if (id === 'earth') return null;
  var r = Math.hypot(p[0], p[1], p[2]), dx = p[0] - e[0], dy = p[1] - e[1], dz = p[2] - e[2], dist = Math.hypot(dx, dy, dz);
  if (id === 'sun') return -26.74 + 5 * Math.log10(dist);
  // 相位角：太阳—天体—地球的夹角
  var cs = (p[0] * dx + p[1] * dy + p[2] * dz) / (r * dist), alpha = Math.acos(clamp(cs, -1, 1)) / DEG;   // cos α = (r² − p·e) / (r·Δ)
  if (id === 'moon') return -12.73 + 0.026 * alpha + 4e-9 * Math.pow(alpha, 4);
  if (b.H === undefined || !r) return null;
  var c = b.phase || [0.04, 0, 0];
  return b.H + 5 * Math.log10(r * dist) + alpha * (c[0] + alpha * (c[1] + alpha * c[2]));
}
function updateLive() {
  updateLocStatus();
  var id = S.selected;
  if (!id || !S.pos[id] || !$('i-rsun')) return;
  var p = S.pos[id], e = S.pos.earth, r = Math.hypot(p[0], p[1], p[2]), dist = Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]);
  function setDist(el, au) {
    $('i-' + el).textContent = au === null ? '—' : au < 0.002 ? Math.round(au * AU).toLocaleString('en-US') + ' km' : au.toFixed(4) + ' AU';
    $('i-' + el + '2').textContent = au === null || au < 0.002 ? '' : (au * AU / 1e8).toFixed(2) + ' 亿公里';
  }
  setDist('rsun', id === 'sun' ? null : r);
  setDist('rearth', id === 'earth' ? null : dist);
  $('i-light').textContent = id === 'earth' ? '—' : fmtLight(dist);
  // 轨道速度：相对母星（卫星）或相对太阳，用 ±1 分钟的差分
  var h = 1 / 1440, par = B[id].parent, v;
  if (par) {
    var a1 = computePositions(S.jd - h), a2 = computePositions(S.jd + h);
    v = Math.hypot(a2[id][0] - a2[par][0] - a1[id][0] + a1[par][0], a2[id][1] - a2[par][1] - a1[id][1] + a1[par][1], a2[id][2] - a2[par][2] - a1[id][2] + a1[par][2]) / (2 * h);
  } else if (id !== 'sun') {
    var f = function (J) { return id === 'moon' ? A.moonGeocentric(J) : A.PLANET_EL[id] ? A.planetHelio(id, J) : A.MINOR_EL[id] ? A.minorHelio(id, J) : A.cometHelio(id, J); };
    var b1 = f(S.jd - h), b2 = f(S.jd + h);
    v = Math.hypot(b2[0] - b1[0], b2[1] - b1[1], b2[2] - b1[2]) / (2 * h);
  }
  $('i-vel').textContent = v === undefined ? '—' : (v * AU / 86400).toFixed(2) + ' km/s';
  var m = apparentMag(id);
  $('i-mag').textContent = m === null ? '—' : (m >= 0 ? '+' : '−') + Math.abs(m).toFixed(1);
  $('i-lon').textContent = id === 'sun' ? '—' : A.norm360(Math.atan2(p[1], p[0]) / DEG).toFixed(2) + '°';
}

function bindUI() {
  $('viewmode').addEventListener('click', function (e) { var v = e.target.getAttribute && e.target.getAttribute('data-view'); if (v) setView(v); });
  $('zoom-body').addEventListener('change', function () { var id = this.value; if (B[id]) { select(id); focusOn(id); } });
  bindZoomButton($('zoom-in'), zoomBy, 1);
  bindZoomButton($('zoom-out'), zoomBy, -1);
  $('gridseg').addEventListener('click', function (e) {
    var g = e.target.getAttribute && e.target.getAttribute('data-grid');
    if (g) { S.grid = g; refreshGridUI(); }
  });
  $('projseg').addEventListener('click', function (e) {
    var v = e.target.getAttribute && e.target.getAttribute('data-proj');
    if (v) { S.proj = v; refreshProjUI(); }
  });
  ['left', 'right', 'bottom'].forEach(function (n) {
    var el = $(n), b = el.querySelector('.ptog'), head = el.querySelector('.phead');
    b.addEventListener('click', function (e) { e.stopPropagation(); togglePanel(n); });
    if (head) head.addEventListener('click', function () { if (panels[n]) togglePanel(n); });   // 收起后整条标题栏都能点开
  });
  $('btn-unfocus').addEventListener('click', cancelFocus);
  $('btn-home').addEventListener('click', goHome);
  document.addEventListener('click', function (e) {         // 鼠标点过的按钮不保留焦点，免得之后按空格又触发一次
    var b = e.target.closest ? e.target.closest('button') : null;
    if (b && e.detail > 0) b.blur();
  });
  $('btn-play').addEventListener('click', togglePlay);
  $('btn-rev').addEventListener('click', function () { S.dir = -S.dir; this.classList.toggle('on', S.dir < 0); });
  $('speed').addEventListener('change', function () { S.speed = parseFloat(this.value); });
  $('btn-now').addEventListener('click', function () { S.jd = A.dateToJD(Date.now()) + A.DT; syncTimeInputs(true); });
  function jump() {
    var v = $('date').value, t = ($('time') && $('time').value) || '00:00';
    if (!v) return;
    var ms = Date.parse(v + 'T' + t + ':00Z') - tzOffset() * 60000;   // 输入的是“当前时间标准”的日期 / 时刻
    if (isNaN(ms)) return;                       // 输入还没填完整（例如时刻只填了一半）就不动
    S.jd = A.dateToJD(ms) + A.DT; syncTimeInputs(true);
  }
  $('btn-go').addEventListener('click', jump);
  $('date').addEventListener('change', jump);
  $('date').addEventListener('keydown', function (e) { if (e.key === 'Enter') jump(); });
  $('time').addEventListener('change', jump);     // 只改时分也要马上生效
  $('time').addEventListener('keydown', function (e) { if (e.key === 'Enter') jump(); });
  // 日期 / 时间输入框：点数字（文字）区域也直接弹出系统选择器（以前只有点右侧小图标才会弹）
  ['date', 'time'].forEach(function (id) {
    var el = $(id);
    el.addEventListener('click', function (e) {
      if (e.offsetX > el.clientWidth - 26) return;      // 点在右侧图标上：让浏览器自己弹
      if (el.showPicker) { try { el.showPicker(); } catch (_) { /* 浏览器不允许时忽略 */ } }
    });
  });
  $('mag').addEventListener('input', function () { S.mag = Math.pow(10, parseFloat(this.value)); magCache = {}; $('mag-val').textContent = '×' + (S.mag < 10 ? S.mag.toFixed(1) : Math.round(S.mag)); });
  var zs = $('zspd');
  if (zs) zs.addEventListener('input', function () { S.zoomSpeed = parseFloat(this.value) || 1; $('zspd-val').textContent = '×' + S.zoomSpeed.toFixed(1); });
  window.addEventListener('resize', resize);
  window.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
      var sel = $('speed'), i = sel.selectedIndex + (e.code === 'ArrowRight' ? 1 : -1);
      if (i >= 0 && i < sel.options.length) { sel.selectedIndex = i; S.speed = parseFloat(sel.value); }
    } else if (e.code === 'Home') { S.jd = A.dateToJD(Date.now()) + A.DT; syncTimeInputs(true); }
    else if (e.code === 'Escape') select(null);
    else if (e.code === 'KeyF' && S.selected) focusOn(S.selected);
    else if (e.code === 'KeyH') toggleAllPanels();
  });

  // 指针：拖动旋转、滚轮 / 双指缩放、单击选中、双击聚焦
  var ptrs = {}, nPtr = 0, moved = 0, pinch = 0, downAt = 0, lastTap = { id: null, t: 0, x: 0, y: 0 };
  ov.addEventListener('pointerdown', function (e) {
    ov.setPointerCapture(e.pointerId);
    ptrs[e.pointerId] = [e.clientX, e.clientY]; nPtr++;
    if (nPtr === 1) { moved = 0; downAt = performance.now(); ov.classList.add('drag'); }
    if (nPtr === 2) { var ids = Object.keys(ptrs); pinch = Math.hypot(ptrs[ids[0]][0] - ptrs[ids[1]][0], ptrs[ids[0]][1] - ptrs[ids[1]][1]); }
  });
  ov.addEventListener('pointermove', function (e) {
    var p = ptrs[e.pointerId];
    if (!p) return;
    var dx = e.clientX - p[0], dy = e.clientY - p[1];
    ptrs[e.pointerId] = [e.clientX, e.clientY];
    if (nPtr === 1) {
      moved += Math.abs(dx) + Math.abs(dy);
      if (S.view === 'earth') {
        if (!S.earthLock) {                        // 聚焦锁定中：怎么拖都以被聚焦的天体为中心（视线不动）
          var k = earthCam.fov * DEG / window.innerHeight;
          earthCam.az -= dx * k; earthCam.el = clamp(earthCam.el + dy * k, -89.9 * DEG, 89.9 * DEG); earthCam.azGoal = null;
        }
      } else if (S.view === 'sky') {
        if (!S.skyLock) {                          // 聚焦锁定中：怎么拖都以被聚焦的天体为中心（视线不动）
          var ks = skyCam.fov * DEG / window.innerHeight;
          skyCam.az -= dx * ks; skyCam.alt = clamp(skyCam.alt + dy * ks, -89.5 * DEG, 89.5 * DEG); skyCam.azGoal = null;
        }
      } else {
        if (orbit.free || orbit.offset[0] || orbit.offset[1] || orbit.offset[2]) {   // 拖动时先回到“以聚焦天体为中心”
          orbit.offset[0] = orbit.offset[1] = orbit.offset[2] = 0; orbit.free = false;
        }
        orbit.yaw -= dx * 0.005; orbit.pitch = clamp(orbit.pitch + dy * 0.005, -89.99 * DEG, 89.99 * DEG);
        orbit.yawGoal = orbit.yaw; orbit.pitchGoal = orbit.pitch;
        if (S.view !== 'free') markView('free');    // 只把视角标签切到“环绕”，不重置聚焦目标
      }
    } else if (nPtr === 2) {
      var ids = Object.keys(ptrs), d = Math.hypot(ptrs[ids[0]][0] - ptrs[ids[1]][0], ptrs[ids[0]][1] - ptrs[ids[1]][1]);
      if (pinch > 0 && d > 0) zoomAt((ptrs[ids[0]][0] + ptrs[ids[1]][0]) / 2, (ptrs[ids[0]][1] + ptrs[ids[1]][1]) / 2, pinch / d);
      pinch = d; moved += 10;
    }
  });
  function up(e) {
    if (!ptrs[e.pointerId]) return;
    delete ptrs[e.pointerId]; nPtr--;
    if (nPtr === 0) {
      ov.classList.remove('drag');
      if (moved < 6 && performance.now() - downAt < 500 && e.type === 'pointerup') {
        var px = e.clientX * S.dpr, py = e.clientY * S.dpr;
        var id = pick(px, py), mi = null;
        if (!id) {          // 编号小天体不能直接点选：只有查询（搜索）选中的那颗，才可以在场景里再点/双击
          var mc = pickMinor(px, py);
          if (mc && S.minorFocus && S.minorFocus.kind === mc.kind && S.minorFocus.i === mc.i) mi = mc;
        }
        var now = performance.now();
        var tkey = id || (mi ? ('m:' + mi.kind + ':' + mi.i) : null);
        if (tkey && lastTap.id === tkey && now - lastTap.t < 400 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 12) {
          if (mi) { gotoMinor(mi.kind, mi.i); focusMinor(); }     // 双击编号小天体：聚焦（只居中，不放大）
          else { select(id); focusOn(id); }                       // 连点两次：聚焦（鼠标双击、触屏双击都适用）
          lastTap.id = null;
        } else {
          if (mi) gotoMinor(mi.kind, mi.i);                        // 单击编号小天体：只选中（不聚焦、不动相机）
          else if (id) select(id);                                 // 单击：选中
          lastTap = { id: tkey, t: now, x: e.clientX, y: e.clientY };
        }
      }
    }
  }
  ov.addEventListener('pointerup', up);
  ov.addEventListener('pointercancel', up);
  ov.addEventListener('wheel', function (e) {
    e.preventDefault();
    var dy = clamp(e.deltaY, -300, 300);
    if (e.deltaMode === 1) dy *= 33;                // 行模式 → 约等于像素
    var sp = clamp((S.zoomSpeed || 1) * zoomAdapt(), 0.05, 12);
    zoomAt(e.clientX, e.clientY, Math.exp(dy * 0.0015 * sp));
  }, { passive: false });
  ov.addEventListener('contextmenu', function (e) { e.preventDefault(); });
}
/* ---------- 缩放 ---------- */
function skyScreenRay(cx, cy) {     // 星图非透视投影：屏幕点 → 世界方向
  var u = cx * S.dpr / S.W * 2 - 1, v = 1 - cy * S.dpr / S.H * 2;
  var F = [-cam.back[0], -cam.back[1], -cam.back[2]];
  var asp = cam.tanX / cam.tanY, q = Math.hypot(u * asp, v), f = skyCam.fov * DEG / 2;
  var th;
  if (S.proj === 'stereo') th = 2 * Math.atan(q * Math.tan(f / 2));
  else if (S.proj === 'equid') th = q * f;
  else th = 2 * Math.asin(clamp(q * Math.sin(f / 2), -1, 1));
  var st = Math.sin(th), ct = Math.cos(th), cph = q > 1e-9 ? u * asp / q : 0, sph = q > 1e-9 ? v / q : 0;
  var r = [cam.right[0] * (st * cph) + cam.up[0] * (st * sph) + F[0] * ct,
           cam.right[1] * (st * cph) + cam.up[1] * (st * sph) + F[1] * ct,
           cam.right[2] * (st * cph) + cam.up[2] * (st * sph) + F[2] * ct];
  var l = Math.hypot(r[0], r[1], r[2]) || 1;
  r[0] /= l; r[1] /= l; r[2] /= l;
  return { F: F, r: r, cos: dot(r, F) };
}
function skyBasis(az, alt) {        // 由方位 / 高度构造相机基（与 updateCamera 里星图分支一致）
  var o = obs, ca = Math.cos(alt), sa = Math.sin(alt), cz = Math.cos(az), sz = Math.sin(az);
  var F = [ca * (cz * o.north[0] + sz * o.east[0]) + sa * o.up[0],
           ca * (cz * o.north[1] + sz * o.east[1]) + sa * o.up[1],
           ca * (cz * o.north[2] + sz * o.east[2]) + sa * o.up[2]];
  var r = cross(F, o.up), l = Math.hypot(r[0], r[1], r[2]);
  if (l < 1e-4) { r = cross(F, dirFrom(az, 0)); l = Math.hypot(r[0], r[1], r[2]) || 1; }
  r = [r[0] / l, r[1] / l, r[2] / l];
  return { F: F, right: r, up: cross(r, F) };
}
function skyDirPx(d, B, fovDeg) {    // 方向在给定相机基 / 视场下的屏幕位置（设备像素）
  var vx = dot(d, B.right), vy = dot(d, B.up), vz = dot(d, B.F);
  var th = Math.acos(clamp(vz, -1, 1)), st = Math.sin(th), rho = skyProjRho(th, fovDeg * DEG);
  var asp = cam.tanX / cam.tanY, q = st > 1e-9 ? rho / st : 1;
  return [(q * vx / asp * 0.5 + 0.5) * S.W, (0.5 - q * vy * 0.5) * S.H];
}
function skySolveAzAlt(r, px, py, az0, alt0) {   // 找新的 az/alt，使方向 r 仍落在 (px,py)
  var az = az0, alt = alt0, i, fovDeg = skyCam.fov;
  for (i = 0; i < 14; i++) {
    var B = skyBasis(az, alt), p = skyDirPx(r, B, fovDeg);
    var ex = p[0] - px, ey = p[1] - py;
    if (Math.hypot(ex, ey) < 0.05) break;
    var h = 1e-4;
    var pa = skyDirPx(r, skyBasis(az + h, alt), fovDeg), pb = skyDirPx(r, skyBasis(az, alt + h), fovDeg);
    var j00 = (pa[0] - p[0]) / h, j01 = (pb[0] - p[0]) / h, j10 = (pa[1] - p[1]) / h, j11 = (pb[1] - p[1]) / h;
    var det = j00 * j11 - j01 * j10;
    if (!(Math.abs(det) > 1e-9)) break;
    var daz = (-ex * j11 + ey * j01) / det, dalt = (-ey * j00 + ex * j10) / det;
    var step = Math.hypot(daz, dalt);
    if (step > 0.35) { daz *= 0.35 / step; dalt *= 0.35 / step; }
    az += daz; alt = clamp(alt + dalt, -89.5 * DEG, 89.5 * DEG);
  }
  return [az, alt];
}
function screenRay(cx, cy) {        // 屏幕点 → 世界方向（指向屏幕深处），以及它与视线中心的夹角余弦
  if (skyProjOn()) return skyScreenRay(cx, cy);
  var u = cx * S.dpr / S.W * 2 - 1, v = 1 - cy * S.dpr / S.H * 2;
  var F = [-cam.back[0], -cam.back[1], -cam.back[2]];
  var r = [F[0] + u * cam.tanX * cam.right[0] + v * cam.tanY * cam.up[0],
           F[1] + u * cam.tanX * cam.right[1] + v * cam.tanY * cam.up[1],
           F[2] + u * cam.tanX * cam.right[2] + v * cam.tanY * cam.up[2]];
  var l = Math.hypot(r[0], r[1], r[2]) || 1;
  r[0] /= l; r[1] /= l; r[2] /= l;
  return { F: F, r: r, cos: dot(r, F) };
}

function zoomAdapt() {               // 自适应滚轮速度：越远每格跨度越大（远处快、贴近天体时更精细）
  if (S.view === 'earth' || S.view === 'sky') return 1;
  var d = orbit.goalDist || orbit.dist || 1;
  return clamp(1 + 0.35 * Math.log10(Math.max(d, 1e-7) / 0.05), 0.6, 6);
}
function zoomAt(cx, cy, f) {        // 以指针（双指中点）为锚点缩放：指针下的点保持不动
  updateCamera(0);                  // 同一帧里连续滚轮 / 双指移动时，先用最新相机状态
  if (S.view === 'earth' || S.view === 'sky') { zoomFovAt(cx, cy, f); return; }
  if (S.minorFollow) { orbit.offset[0] = orbit.offset[1] = orbit.offset[2] = 0; orbit.free = false; orbit.goalDist = clamp(orbit.goalDist * f, curMinDist(), 1000000000000); return; }
  if (S.selected && isFocusTarget(S.selected)) {     // 聚焦状态：滚轮 / 双指也以被聚焦的天体为中心缩放（不挪走中心）
    orbit.offset[0] = orbit.offset[1] = orbit.offset[2] = 0; orbit.free = false;
    orbit.goalDist = clamp(orbit.goalDist * f, curMinDist(), 1000000000000);
    return;
  }
  var g = screenRay(cx, cy), r = g.r;
  var hit = pick(cx * S.dpr, cy * S.dpr);
  var Q;
  if (hit) Q = S.pos[hit];            // 指到天体：以它的中心为锚，缩放时天体停在原像素、不会越滚越偏
  else {                              // 空白天区：锚定指针射线在当前枢轴深度处的世界点
    var t = orbit.dist / Math.max(g.cos, 0.25);
    Q = [cam.pos[0] + r[0] * t, cam.pos[1] + r[1] * t, cam.pos[2] + r[2] * t];
  }
  var foc = hit || S.focus, nd = clamp(orbit.dist * f, minDist(foc), 1000000000000);
  if (Math.abs(nd - orbit.dist) < 1e-12) return;
  var k = 1 - nd / orbit.dist, C = cam.pos;
  var np = [C[0] + (Q[0] - C[0]) * k - cam.back[0] * nd,
            C[1] + (Q[1] - C[1]) * k - cam.back[1] * nd,
            C[2] + (Q[2] - C[2]) * k - cam.back[2] * nd];
  if (hit && hit !== S.focus) { S.focus = hit; refreshList(); }     // 指到天体上：把它设为新的聚焦 / 缩放目标
  var fp = S.pos[S.focus];
  orbit.offset[0] = np[0] - fp[0]; orbit.offset[1] = np[1] - fp[1]; orbit.offset[2] = np[2] - fp[2];
  orbit.dist = orbit.goalDist = nd;
  orbit.free = true;
}
function zoomFovAt(cx, cy, f) {     // 从地球看 / 星图：视场缩放时把指针所指的方向留在原像素上
  updateCamera(0);
  var isSky = S.view === 'sky', st = isSky ? skyCam : earthCam, g = screenRay(cx, cy), r = g.r, c0 = g.cos;
  var fov0 = st.fov;
  var nf = clamp(st.fov * f, isSky ? 0.005 : 0.0002, isSky ? 120 : 110);
  var kt = Math.tan(nf * DEG / 2) / Math.tan(st.fov * DEG / 2);     // 屏幕坐标的缩放比 = tan(半视场) 之比
  var hit = pick(cx * S.dpr, cy * S.dpr);     // 必须在改 fov 之前取：project() 用的是当前 fov / 相机
  st.fov = nf; st.fovGoal = null;
  if (isSky) { skyCam.azGoal = null; skyCam.altGoal = null; } else { earthCam.azGoal = null; earthCam.elGoal = null; }
  if (hit && hit !== S.focus) { S.focus = hit; refreshList(); }
  if (hit) {       // 指到天体：锚它的中心方向（天体留在原像素，不会越滚越偏）
    var hx = S.pos[hit][0] - cam.pos[0], hy = S.pos[hit][1] - cam.pos[1], hz = S.pos[hit][2] - cam.pos[2], hl = Math.hypot(hx, hy, hz) || 1;
    r = [hx / hl, hy / hl, hz / hl]; c0 = dot(r, g.F);
  }
  if ((isSky && S.skyLock) || (!isSky && S.earthLock)) return;   // 锁定时滚轮只改视场，视线继续跟住目标
  if (isSky && S.proj !== 'persp' && R) {     // 球极 / 等距 / 等积：数值解出新的视线中心（az,alt）
    if (nf === fov0) return;
    var sol = skySolveAzAlt(r, cx * S.dpr, cy * S.dpr, skyCam.az, skyCam.alt);
    skyCam.az = sol[0]; skyCam.alt = clamp(sol[1], -89.5 * DEG, 89.5 * DEG);
    return;
  }
  if (Math.abs(kt - 1) < 1e-9 || c0 < 0.05) return;
  // 锚方向的“正切坐标”（以视场正切为 1）缩放 kt 倍后仍落在同一像素。
  // 相机朝向只有 az/alt 两个自由度（不滚转），用不动点迭代求新的视线中心方向。
  var a = dot(r, cam.right) / c0, b = dot(r, cam.up) / c0;
  var want = [kt * a, kt * b], sp = Math.sqrt(1 + want[0] * want[0] + want[1] * want[1]);
  var upRef = isSky ? obs.up : [0, 0, 1], Fn = g.F.slice(), it, right, up, cand, d2, vz;
  for (it = 0; it < 80; it++) {
    right = norm(cross(Fn, upRef)); up = cross(right, Fn);
    cand = [sp * r[0] - want[0] * right[0] - want[1] * up[0],
            sp * r[1] - want[0] * right[1] - want[1] * up[1],
            sp * r[2] - want[0] * right[2] - want[1] * up[2]];
    var cl = Math.hypot(cand[0], cand[1], cand[2]) || 1;
    cand[0] /= cl; cand[1] /= cl; cand[2] /= cl;
    d2 = Math.hypot(cand[0] - Fn[0], cand[1] - Fn[1], cand[2] - Fn[2]);
    Fn = cand;
    if (d2 < 1e-9) break;
  }
  right = norm(cross(Fn, upRef)); up = cross(right, Fn); vz = dot(r, Fn);
  // 相机不滚转，某些大角度缩小无解；解不出来就退回“按视场中心缩放”（只改 fov）
  if (!(vz > 0.05) || Math.abs(dot(r, right) / vz - want[0]) + Math.abs(dot(r, up) / vz - want[1]) > 0.02) return;
  if (isSky) {
    var aa = altAzOf(Fn, obs);
    skyCam.az = aa.az; skyCam.alt = clamp(aa.alt, -89.5 * DEG, 89.5 * DEG);
  } else {
    earthCam.az = Math.atan2(Fn[1], Fn[0]); earthCam.el = Math.asin(clamp(Fn[2], -1, 1));
  }
}
/* 缩放按钮：短按一步（×0.78）；按住不放 → 强度随时间连续缩放（每秒 e-fold 0.8，约 1 秒 ×0.45，不要太快） */
var ZOOM_STEP = 0.78, ZOOM_HOLD_DELAY = 280, ZOOM_HOLD_RATE = 0.8;
var zoomHold = { active: false, timer: 0, raf: 0, owner: null, apply: null, sign: 1, last: 0 };
function zoomHoldStop(owner) {
  if (owner && zoomHold.owner !== owner) return;
  zoomHold.active = false;
  if (zoomHold.timer) { clearTimeout(zoomHold.timer); zoomHold.timer = 0; }
  if (zoomHold.raf) { cancelAnimationFrame(zoomHold.raf); zoomHold.raf = 0; }
  zoomHold.owner = null;
}
function bindZoomButton(el, apply, sign) {   // sign：+1 放大（倍率 <1）、−1 缩小；apply(f) 把倍率乘到视场 / 距离上
  if (!el) return;
  var handled = false;
  function one() { apply(sign > 0 ? ZOOM_STEP : 1 / ZOOM_STEP); }
  el.addEventListener('pointerdown', function (e) {
    if (e.button !== undefined && e.button !== 0) return;
    zoomHoldStop();
    handled = true;
    try { el.setPointerCapture(e.pointerId); } catch (_) { /* 忽略 */ }
    zoomHold.owner = el; zoomHold.apply = apply; zoomHold.sign = sign;
    one();                                 // 短按 / 刚按下：先走一小步
    zoomHold.active = true;
    zoomHold.timer = setTimeout(function () {      // 按住超过 0.28 秒 → 开始随时间连续缩放
      zoomHold.timer = 0;
      if (!zoomHold.active) return;
      zoomHold.last = performance.now();
      function loop(now) {
        if (!zoomHold.active) return;
        var dt = Math.min(0.08, Math.max(0, (now - zoomHold.last) / 1000));
        zoomHold.last = now;
        if (dt > 0) zoomHold.apply(Math.exp(-zoomHold.sign * ZOOM_HOLD_RATE * dt));
        zoomHold.raf = requestAnimationFrame(loop);
      }
      zoomHold.raf = requestAnimationFrame(loop);
    }, ZOOM_HOLD_DELAY);
  });
  function end() { zoomHoldStop(el); }
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end);
  el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  el.addEventListener('click', function () {       // 键盘 / 脚本触发的 click：也走一步（指针按下已走过的不重复）
    if (handled) { handled = false; return; }
    one();
  });
}
function zoomBy(f) {                // “− / ＋”按钮：以当前视角中心（环绕视角里就是聚焦天体）缩放一步
  if (S.view === 'earth') {
    earthCam.fovGoal = clamp((earthCam.fovGoal !== null ? earthCam.fovGoal : earthCam.fov) * f, 0.005, 110);
  } else if (S.view === 'sky') {
    skyCam.fovGoal = clamp((skyCam.fovGoal !== null ? skyCam.fovGoal : skyCam.fov) * f, 0.05, 120);
  } else {
    orbit.free = false;             // 指针缩放留下的偏移平滑归零，回到聚焦天体
    orbit.goalDist = clamp(orbit.goalDist * f, curMinDist(), 1000000000000);
  }
}
function zoomToBody(id, f) {        // 指定天体手动放大：先把镜头对到它，再放大 / 缩小一步
  if (!B[id]) return;
  if (S.focus !== id) focusOn(id, true);   // “放大”是主动取景：未聚焦时先对到它并自动取景；聚焦本身不会放大
  zoomBy(f);
}
function togglePlay() {
  S.playing = !S.playing;
  $('btn-play').textContent = S.playing ? '❚❚' : '▶';
}

/* ================= 启动 ================= */
function start() {
  panels.right = isNarrow();
  applyPanels();
  resize();
  syncTimeInputs(true);
  buildList(); buildZoomSelect(); buildToggles(); buildTZSelect(); initLocUI(); initEventUI(); bindUI(); renderInfo(); refreshList(); refreshTZUI();
  initMinorBuffers(); initOort(); initMinorUI(); initCraftUI(); initChronUI(); initChronPage(); loadAllAst();
  $('loading').classList.add('done');
  S.ready = true;
  requestAnimationFrame(function (ts) { lastTs = ts; requestAnimationFrame(frame); });
}
function loadTextures(cb) {
  var names = Object.keys(window.ASSETS), done = 0;
  names.forEach(function (name) {
    var img = new Image();
    img.onload = img.onerror = function () {
      if (R && img.width) { try { R.addTexture(name, img, (name === 'milkyway' || name === 'minor_grey' || name === 'starmap') ? { noMip: true } : null); } catch (e) { if (window.console) console.error(name, e); } }
      done++;
      $('loading-bar').style.width = (done / names.length * 100) + '%';
      if (done === names.length) cb();
    };
    img.src = window.ASSETS[name];
  });
}
if (R) {
  R.setStars(starDirs, starCols, starSizes, SKY.starCount);
  R.setLines(lineDirs, lineDirs.length / 3);
  R.setEcliptic(eclDirs, 181);
}
window.__sim = { S: S, orbit: orbit, earthCam: earthCam, skyCam: skyCam, cam: cam, focusOn: focusOn, select: select, setView: setView, project: project, pick: pick, panels: panels, setPanel: setPanel, toggleAllPanels: toggleAllPanels,
  zoomAt: zoomAt, zoomBy: zoomBy, zoomToBody: zoomToBody, displayRadius: displayRadius, minDist: minDist, orbitGapPx: orbitGapPx, orbitGapInfo: orbitGapInfo,
  tzOffset: tzOffset, tzAutoOffset: tzAutoOffset, refreshTZUI: refreshTZUI,
  updateCamera: updateCamera, projectDir: projectDir, screenRay: screenRay,
  DSOS: DSOS, gridInfo: function () { return { mode: S.grid, count: gridCount, dirs: Array.prototype.slice.call(gridBuf.subarray(0, Math.min(gridCount, 8) * 3)) }; },
  skyProjMode: skyProjMode, skyProjRho: skyProjRho, lineVerts: function () { return lineDirs.length / 3; },
  setLock: setLock, lockId: lockId, syncTimeInputs: syncTimeInputs,
  METEORS: METEORS, activeMeteorList: activeMeteorList, monthEvents: monthEvents, evSetMonth: evSetMonth, evGo: evGo,
  evState: function () { return { month: evMonth, count: evItems ? evItems.length : 0, brief: $('ev-brief') ? $('ev-brief').textContent : '' }; },
  get obs() { return obs; }, skyState: function () { obs = observer(); return skyState(); }, skyAltAz: function (ra, dec) { return altAzOf(radecToEcl(ra, dec), observer()); }, setLoc: setLoc, locateGPS: locateGPS, locateIP: locateIP,
  hasGL: !!R, ready: function () { return S.ready; }, minor: MNS, MINOR: MINOR, gotoMinor: gotoMinor, minorWorldPos: minorWorldPos, initOort: initOort, minorOrbitItem: minorOrbitItem, renderer: R, buildOrbitAdaptive: buildOrbitAdaptive, renderMinorInfo: renderMinorInfo, zoomToMinor: zoomToMinor, curMinDist: curMinDist, minorDispRad: minorDispRad, closeMinor: closeMinor, pickMinor: pickMinor, zoomAdapt: zoomAdapt, focusMinor: focusMinor, ALLAST: ALLAST, loadAllAst: loadAllAst, CRAFT: CRAFT, CHRON: CHRON, showCraft: showCraft };
if (R) loadTextures(start);
else { $('loading-text').textContent = '当前浏览器无法使用 WebGL，已切换为简化显示'; setTimeout(start, 600); }
})();
