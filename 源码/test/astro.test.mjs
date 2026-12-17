// 天文历算模块的验证：把计算结果和众所周知的天象（分至、冲日、大距、月相、日月食、天平动等）对比。
// 用法：node test/astro.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';

vm.runInThisContext(fs.readFileSync(new URL('../src/astro.js', import.meta.url), 'utf8'));
const A = globalThis.Astro;
const DEG = A.DEG;
const jd = iso => A.dateToJD(Date.parse(iso)) + A.DT;          // 观测时刻 → JD(TT)
const iso = ms => new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
const lon = v => A.norm360(Math.atan2(v[1], v[0]) / DEG);
const angdiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

let failed = 0, passed = 0;
function check(name, value, lo, hi) {
  const ok = value >= lo && value <= hi;
  ok ? passed++ : failed++;
  console.log(`${ok ? '  ok ' : 'FAIL '} ${name}: ${typeof value === 'number' ? value.toFixed(4) : value}  (期望 ${lo} ~ ${hi})`);
}
function pos(t) { return A.positions(jd(t)); }
function sunLon(p) { return lon([-p.earth[0], -p.earth[1], -p.earth[2]]); }
function elongation(p, name) {     // 天体与太阳的地心黄经差（0~180）
  const e = p.earth, v = [p[name][0] - e[0], p[name][1] - e[1], p[name][2] - e[2]];
  return angdiff(lon(v), sunLon(p));
}
function maxElong(name, t0, t1) {  // 区间内与太阳黄经差的最大值及其时刻
  let best = 0, at = 0;
  for (let t = Date.parse(t0); t <= Date.parse(t1); t += 1800000) {
    const v = elongation(pos(new Date(t).toISOString()), name);
    if (v > best) { best = v; at = t; }
  }
  return { value: best, time: iso(at) };
}
function section(t) { console.log('\n== ' + t); }

/* ---------- 1. 二分二至：太阳的地心黄经（按 J2000 春分点计）应为 0/90/180/270 减去岁差 ---------- */
section('二分二至（太阳地心黄经，已换算岁差）');
for (const [t, want] of [
  ['2025-03-20T09:01:00Z', 0], ['2025-06-21T02:42:00Z', 90], ['2025-09-22T18:19:00Z', 180], ['2025-12-21T15:03:00Z', 270],
  ['2026-03-20T14:46:00Z', 0], ['2026-06-21T08:24:00Z', 90], ['2026-09-23T00:05:00Z', 180], ['2026-12-21T20:50:00Z', 270],
  ['2000-03-20T07:35:00Z', 0], ['1980-06-21T05:47:00Z', 90],
]) {
  const J = jd(t), T = (J - A.J2000) / 36525;
  check(t, angdiff(sunLon(pos(t)), want - 1.396971 * T), 0, 0.03);
}

/* ---------- 2. 冲日：与太阳的黄经差应为 180° ---------- */
section('行星冲日（与太阳黄经差）');
for (const [name, t, tol] of [
  ['mars', '2025-01-16T02:32:00Z', 1.2], ['jupiter', '2024-12-07T21:58:00Z', 1.0], ['saturn', '2025-09-21T05:37:00Z', 1.0],
  ['jupiter', '2026-01-10T08:42:00Z', 1.0], ['saturn', '2026-10-04T12:56:00Z', 1.0], ['mars', '2027-02-19T15:45:00Z', 1.2],
  ['uranus', '2025-11-21T12:25:00Z', 1.0], ['neptune', '2025-09-23T12:52:00Z', 1.0], ['pluto', '2025-07-25T05:00:00Z', 1.5],
]) check(`${name} ${t}`, elongation(pos(t), name), 180 - tol, 180);

/* ---------- 3. 金星：下合、上合、大距 ---------- */
section('金星');
check('下合 2025-03-23', elongation(pos('2025-03-23T01:00:00Z'), 'venus'), 0, 1.2);
check('上合 2026-01-06', elongation(pos('2026-01-06T00:00:00Z'), 'venus'), 0, 1.2);
const ve = maxElong('venus', '2025-01-08', '2025-01-12'), vw = maxElong('venus', '2025-05-01', '2025-07-15');
console.log('  东大距', ve.time, ve.value.toFixed(2), ' 西大距', vw.time, vw.value.toFixed(2));
check('东大距 2025-01-10（预期 47.2°）', ve.value, 46.9, 47.5);
check('西大距 2025 年中（预期约 45.9°）', vw.value, 45.5, 46.3);

/* ---------- 4. 水星大距 ---------- */
section('水星大距');
for (const [t0, t1, lo, hi] of [['2025-02-20', '2025-03-10', 17.0, 19.0], ['2025-04-15', '2025-04-28', 27.0, 27.8], ['2025-06-15', '2025-08-31', 24.5, 27.0], ['2025-10-22', '2025-11-05', 23.5, 24.3]]) {
  const m = maxElong('mercury', t0, t1);
  console.log('  ', m.time, m.value.toFixed(2));
  check(`${t0} ~ ${t1} 内的最大距角`, m.value, lo, hi);
}

/* ---------- 5. 月相：朔望时日月黄经差应为 0/180° ---------- */
section('月相');
function moonSunDiff(ms) {          // 月球与太阳的地心黄经差，范围 (−180, 180]
  const p = pos(new Date(ms).toISOString()), m = A.moonGeo(jd(new Date(ms).toISOString()));
  let d = m.lon - sunLon(p);
  d = ((d + 180) % 360 + 360) % 360 - 180;
  return d;
}
function nearestPhase(ms, want) {   // 在 ±8 小时内找最接近的朔/望时刻（二分法）
  let lo = ms - 8 * 3600000, hi = ms + 8 * 3600000;
  const f = t => { let d = moonSunDiff(t) - want; return ((d + 180) % 360 + 360) % 360 - 180; };
  let flo = f(lo);
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2, fm = f(mid); if ((fm > 0) === (flo > 0)) { lo = mid; flo = fm; } else hi = mid; }
  return (lo + hi) / 2;
}
for (const [t, want] of [
  ['2025-01-29T12:36:00Z', 0], ['2025-03-29T10:58:00Z', 0], ['2025-08-23T06:06:00Z', 0],
  ['2025-12-20T01:43:00Z', 0], ['2026-01-18T19:52:00Z', 0], ['2026-02-17T12:01:00Z', 0], ['2026-08-12T17:46:00Z', 0],
  ['2025-01-13T22:27:00Z', 180], ['2025-03-14T06:55:00Z', 180], ['2025-06-11T07:44:00Z', 180], ['2025-12-04T23:15:00Z', 180],
  ['2026-01-03T10:03:00Z', 180], ['2026-03-03T11:34:00Z', 180], ['2026-08-28T04:12:00Z', 180],
]) {
  const ms = Date.parse(t), found = nearestPhase(ms, want);
  const hours = (found - ms) / 3600000;
  check(`${want ? '望' : '朔'} ${t} → 计算时刻相差 ${hours.toFixed(2)} 小时`, Math.abs(hours), 0, 1.5);
}

/* ---------- 6. 日月食：食甚时月球黄纬应在食限之内 ---------- */
section('日月食（月球黄纬）');
for (const [t, kind, tol] of [
  ['2025-03-14T06:59:00Z', '月全食', 0.5], ['2025-09-07T18:12:00Z', '月全食', 0.5], ['2026-03-03T11:34:00Z', '月全食', 0.5],
  ['2026-08-28T04:12:00Z', '月偏食', 0.8],
  ['2025-03-29T10:47:00Z', '日偏食', 1.5], ['2025-09-21T19:42:00Z', '日偏食', 1.5], ['2026-02-17T12:01:00Z', '日环食', 1.5], ['2026-08-12T17:46:00Z', '日全食', 1.5],
]) check(`${kind} ${t}`, Math.abs(A.moonGeo(jd(t)).lat), 0, tol);

/* ---------- 7. 月球距离与天平动 ---------- */
section('月球距离与天平动');
let dmin = 1e9, dmax = 0, libLonMax = 0, libLatMax = 0, libLonSum = 0, libLatSum = 0, n = 0;
for (let t = Date.parse('2025-01-01T00:00:00Z'); t < Date.parse('2026-01-01T00:00:00Z'); t += 6 * 3600000) {
  const J = jd(new Date(t).toISOString());
  const g = A.moonGeocentric(J);
  dmin = Math.min(dmin, g[3] * A.AU_KM); dmax = Math.max(dmax, g[3] * A.AU_KM);
  // 地球方向在月球固连系里的经纬度 = 天平动
  const R = A.rotationMatrix('moon', J), d = [-g[0] / g[3], -g[1] / g[3], -g[2] / g[3]];
  const bx = d[0] * R[0][0] + d[1] * R[0][1] + d[2] * R[0][2], by = d[0] * R[1][0] + d[1] * R[1][1] + d[2] * R[1][2], bz = d[0] * R[2][0] + d[1] * R[2][1] + d[2] * R[2][2];
  const ll = Math.atan2(by, bx) / DEG, lb = Math.asin(bz) / DEG;
  libLonMax = Math.max(libLonMax, Math.abs(ll)); libLatMax = Math.max(libLatMax, Math.abs(lb));
  libLonSum += ll; libLatSum += lb; n++;
}
check('2025 年近地点距离（公里）', dmin, 356000, 357600);
check('2025 年远地点距离（公里）', dmax, 405500, 407000);
check('经度天平动最大幅度（±7.9°）', libLonMax, 6.5, 9.0);
check('纬度天平动最大幅度（±6.9°）', libLatMax, 5.5, 7.5);
check('经度天平动年均值', Math.abs(libLonSum / n), 0, 1.0);
check('纬度天平动年均值', Math.abs(libLatSum / n), 0, 1.0);

/* ---------- 8. 地球自转：太阳直射点 ---------- */
section('地球自转（太阳直射点）');
function subSolar(t) {
  const J = jd(t), p = A.positions(J), e = p.earth, R = A.rotationMatrix('earth', J);
  const d = [-e[0] / e[3], -e[1] / e[3], -e[2] / e[3]];
  const bx = d[0] * R[0][0] + d[1] * R[0][1] + d[2] * R[0][2], by = d[0] * R[1][0] + d[1] * R[1][1] + d[2] * R[1][2], bz = d[0] * R[2][0] + d[1] * R[2][1] + d[2] * R[2][2];
  return { lon: Math.atan2(by, bx) / DEG, lat: Math.asin(bz) / DEG };
}
check('2025-03-20 12:00 UTC 直射点经度（应在 0° 附近，时差 ±4°）', Math.abs(subSolar('2025-03-20T12:00:00Z').lon), 0, 5);
check('2025-03-20 00:00 UTC 直射点经度（应在 180° 附近）', angdiff(subSolar('2025-03-20T00:00:00Z').lon, 180), 0, 5);
check('2025-11-03 11:50 UTC 直射点经度（时差约 +16.4 分 → 约 −1.6°）', subSolar('2025-11-03T11:50:00Z').lon, -2.2, -1.0);
check('2025-06-21 直射点纬度（+23.44°）', subSolar('2025-06-21T02:42:00Z').lat, 23.40, 23.48);
check('2025-12-21 直射点纬度（−23.44°）', subSolar('2025-12-21T15:03:00Z').lat, -23.48, -23.40);
check('2025-09-22 直射点纬度（0°）', Math.abs(subSolar('2025-09-22T18:19:00Z').lat), 0, 0.03);

/* ---------- 9. 轨道距离范围：应落在 a(1∓e) 附近 ---------- */
section('日心距离范围（AU，1990–2050）');
for (const name of ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto']) {
  let lo = 1e9, hi = 0;
  for (let t = Date.parse('1990-01-01'); t < Date.parse('2050-01-01'); t += 2 * 86400000) { const r = A.planetHelio(name, jd(new Date(t).toISOString()))[3]; lo = Math.min(lo, r); hi = Math.max(hi, r); }
  const el = A.planetElements(name, 0.25), q = el.a * (1 - el.e), Q = el.a * (1 + el.e);
  console.log(`  ${name}: ${lo.toFixed(4)} ~ ${hi.toFixed(4)}  (a(1∓e) = ${q.toFixed(4)} / ${Q.toFixed(4)})`);
  check(`${name} 距离在 a(1∓e) 之内`, (lo >= q - 0.004 && hi <= Q + 0.004) ? 1 : 0, 1, 1);
  if (['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn'].includes(name)) {   // 这几颗在 1990–2050 内都会经过近点和远点
    check(`${name} 近日距`, lo, q - 0.004, q + 0.004);
    check(`${name} 远日距`, hi, Q - 0.004, Q + 0.004);
  }
}

/* ---------- 10. 开普勒方程、卫星、彗星、土星环倾角 ---------- */
section('其他');
let worst = 0;
for (const e of [0, 0.0167, 0.25, 0.44, 0.85, 0.967143, 0.995086]) for (let M = -3.1; M <= 3.1; M += 0.37) {
  const E = A.solveKepler(M, e);
  worst = Math.max(worst, Math.abs(((E - e * Math.sin(E) - M + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI));
}
check('开普勒方程残差（弧度）', worst, 0, 1e-11);
{
  const J = jd('2025-06-01T00:00:00Z'), a = A.moonLocal('io', J), b = A.moonLocal('io', J + 1.769138);
  check('木卫一一个周期后回到原位（AU）', Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), 0, 1e-4);
  check('木卫一轨道半径（AU）', a[3], 0.00280, 0.00284);
}
check('哈雷彗星近日点距离（AU）', A.cometHelio('halley', 2446470.9589 + A.DT)[3], 0.585, 0.587);
check('哈雷彗星远日点距离（2023-12，AU）', A.cometHelio('halley', jd('2023-12-09T00:00:00Z'))[3], 34.9, 35.3);
check('海尔-波普彗星 1997 年近日距（AU）', A.cometHelio('halebopp', jd('1997-04-01T03:00:00Z'))[3], 0.910, 0.915);
// 土星环对地球的倾角 B：环面法线取土星自转轴
function ringTilt(t) {
  const p = pos(t), s = p.saturn, e = p.earth, R = A.rotationMatrix('saturn', jd(t));
  const d = [e[0] - s[0], e[1] - s[1], e[2] - s[2]], l = Math.hypot(d[0], d[1], d[2]);
  return Math.asin((d[0] * R[2][0] + d[1] * R[2][1] + d[2] * R[2][2]) / l) / DEG;
}
console.log('  参考：土星环对地球倾角 B  2017-06-15 =', ringTilt('2017-06-15T00:00:00Z').toFixed(2), ' 2023-06-01 =', ringTilt('2023-06-01T00:00:00Z').toFixed(2), ' 2025-03-23 =', ringTilt('2025-03-23T00:00:00Z').toFixed(2), ' 2032-06-01 =', ringTilt('2032-06-01T00:00:00Z').toFixed(2));
check('2017 年土星环最大张角（26.7°）', Math.abs(ringTilt('2017-06-15T00:00:00Z')), 25.8, 28.2);
check('2025-03-23 土星环侧向地球（0°）', Math.abs(ringTilt('2025-03-23T12:00:00Z')), 0, 0.3);

console.log(`\n通过 ${passed} 项，失败 ${failed} 项`);
process.exit(failed ? 1 : 0);
