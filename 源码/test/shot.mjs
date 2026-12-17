// 在无头 Chrome（软件 WebGL）里打开成品，切换到若干典型视角并截图，同时收集脚本错误。
// 用法：node test/shot.mjs [截图输出目录] [调试端口]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = process.argv[2] || path.join(root, 'shots');
const port = process.argv[3] || '9351';
const htmlPath = path.join(root, 'dist', '太阳系模拟器.html');
const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile = path.join(os.tmpdir(), 'solar-chrome-' + process.pid);
fs.mkdirSync(outDir, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

const proc = spawn(chrome, [
  '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--window-size=1400,860', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl',
  'about:blank',
], { stdio: 'ignore' });

async function getWsUrl() {
  for (let i = 0; i < 75; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find(t => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch (e) { /* 还没起来 */ }
    await sleep(200);
  }
  throw new Error('Chrome 调试端口没有响应');
}

const problems = [];
const seen = new Map();
function problem(msg) { const key = msg.split('\n')[0]; seen.set(key, (seen.get(key) || 0) + 1); if (!problems.includes(key)) problems.push(key); }
let ws, nextId = 0;
const pending = new Map();
function send(method, params = {}) {
  const id = ++nextId;
  return new Promise((res, rej) => { pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
}
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('evaluate 失败：' + JSON.stringify(r.exceptionDetails).slice(0, 400));
  return r.result.value;
}
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  const file = path.join(outDir, name + '.png');
  fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
  console.log('截图', file);
}
async function waitFor(expression, timeoutMs = 60000, label = expression) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) { if (await evaluate(expression)) return; await sleep(150); }
  throw new Error('等待超时：' + label);
}
const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...extra });
async function tapKey(code, key, vk, text) {
  await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', code, key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, text });
  await sleep(60);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
}
function expect(cond, msg) { if (!cond) { problem('交互检查失败：' + msg); console.log('     事件记录：' + (events.join(' ') || '（空）')); } else console.log('  ok  ' + msg); }
let events = [];

let exitCode = 0;
try {
  ws = new WebSocket(await getWsUrl());
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('WebSocket 连接失败')); });
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id) { const p = pending.get(m.id); pending.delete(m.id); if (m.error) p.rej(new Error(m.error.message)); else p.res(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') problem('异常：' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) problem('console.' + m.params.type + '：' + m.params.args.map(a => a.value ?? a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') problem('日志错误：' + m.params.entry.text);
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 860, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: pathToFileURL(htmlPath).href });
  await waitFor('!!(window.__sim && __sim.ready())', 90000, '模拟器就绪');
  const gl = await evaluate('__sim.hasGL');
  console.log('WebGL 可用：', gl);
  if (!gl) problems.push('WebGL 不可用');
  const info = await evaluate('(() => { const g = document.getElementById("gl").getContext("webgl"); const e = g && g.getExtension("WEBGL_debug_renderer_info"); return g ? (e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "webgl") : "none"; })()');
  console.log('渲染器：', info);

  const steps = [
    ['01-内太阳系', '__sim.S.playing = false; 0', 1500],
    ['02-地球', '__sim.select("earth"); __sim.focusOn("earth", true); 0', 3200],
    ['03-土星', '__sim.select("saturn"); __sim.focusOn("saturn", true); 0', 3200],
    ['04-木星与卫星', '__sim.select("jupiter"); __sim.focusOn("jupiter", true); __sim.orbit.goalDist = __sim.orbit.dist * 9; 0', 3500],
    ['05-月球', '__sim.select("moon"); __sim.focusOn("moon", true); 0', 3200],
    ['06-太阳', '__sim.select("sun"); __sim.focusOn("sun", true); __sim.orbit.goalDist = 0.06; 0', 3200],
    ['07-全景俯视', '__sim.select(null); __sim.focusOn("sun"); __sim.setView("top"); __sim.orbit.goalDist = 70; __sim.orbit.dist = 70; 0', 3000],
    ['08-从地球看木星', '__sim.select("jupiter"); __sim.setView("earth"); __sim.focusOn("jupiter", true); 0', 3500],
    ['09-从地球看月球', '__sim.select("moon"); __sim.setView("earth"); __sim.focusOn("moon", true); 0', 3500],
    ['10-火星', '__sim.setView("free"); __sim.select("mars"); __sim.focusOn("mars", true); 0', 3500],
    ['11-冥王星与冥卫一', '__sim.select("pluto"); __sim.focusOn("pluto", true); __sim.orbit.goalDist = __sim.orbit.dist * 14; 0', 3500],
    ['12-木卫一', '__sim.select("io"); __sim.focusOn("io", true); 0', 3500],
  ];
  for (const [name, code, wait] of steps) {
    await evaluate(code);
    await sleep(wait);
    await shot(name);
  }
  const st = await evaluate('({ jd: __sim.S.jd, focus: __sim.S.focus, selected: __sim.S.selected, view: __sim.S.view })');
  console.log('最终状态：', JSON.stringify(st));

  /* ---------- 轨道线要贴着天体（近景放大也不能偏） ---------- */
  console.log('轨道对齐：');
  for (const [id, wait] of [['saturn', 3000], ['earth', 3000], ['mars', 3000], ['moon', 3000], ['pluto', 3000]]) {
    await evaluate(`__sim.select("${id}"); __sim.focusOn("${id}", true); 0`);
    await sleep(wait);
    const oi = await evaluate(`__sim.orbitGapInfo("${id}")`);
    expect(oi !== null && oi.gap < 1.2 && oi.maxErr < 1.2, `${id}：近景下轨道贴着天体且平滑（偏心 ${oi ? oi.gap.toFixed(2) : '—'} px，弦高 ≤ ${oi ? oi.maxErr.toFixed(2) : '—'} px，${oi ? oi.pts : '—'} 点）`);
  }
  await evaluate('__sim.select(null); __sim.setView("free"); __sim.focusOn("sun"); __sim.orbit.goalDist = 5; __sim.orbit.dist = 5; 0');
  await sleep(1200);
  const ogaps = await evaluate('["mercury","venus","earth","mars","jupiter","saturn"].map(function (id) { return [id, __sim.orbitGapInfo(id)]; })');
  expect(ogaps.every(g => g[1] && g[1].gap < 1.2 && g[1].maxErr < 1.2), '全景下各行星也在自己的轨道线上：' + JSON.stringify(ogaps.map(g => g[0] + ':' + (g[1] ? g[1].gap.toFixed(2) : '—'))));

  /* ---------- 天象：流星雨辐射点 / 月相 / 节气 查询 ---------- */
  console.log('天象：');
  const evClick = sel => evaluate(`document.querySelector(${JSON.stringify(sel)}).click(); 0`);
  const evDec = await evaluate('__sim.monthEvents(2026, 12).map(function (e) { return e.kind === "meteor" ? __sim.METEORS[e.idx].zh : e.name; })');
  expect(evDec.indexOf('双子座流星雨') >= 0 && evDec.indexOf('小熊座流星雨') >= 0 && evDec.indexOf('大雪') >= 0 && evDec.indexOf('冬至') >= 0 && evDec.indexOf('满月') >= 0 && evDec.length >= 8, '天象查询（2026-12）：' + evDec.join('、'));
  const am1 = await evaluate('__sim.activeMeteorList("2026-08-12").map(function (m) { return m.zh; })');
  expect(am1.indexOf('英仙座流星雨') >= 0, '8-12 活跃流星雨含英仙座：' + am1.join('、'));
  const am2 = await evaluate('__sim.activeMeteorList("2026-12-15").map(function (m) { return m.zh; })');
  expect(am2.length === 1 && am2[0] === '双子座流星雨', '12-15 活跃流星雨：双子座');
  await evaluate('__sim.setView("sky"); __sim.S.playing = false; 0');
  await sleep(300);
  await evClick('#evbox > summary');
  await sleep(250);
  expect(await evaluate('document.getElementById("evbox").open'), '左侧“天象”板块可展开');
  await evaluate('__sim.S.jd = Astro.dateToJD(Date.parse("2027-01-02T12:00:00Z")) + Astro.DT; 0');
  await sleep(200);
  await evClick('#ev-now');
  await sleep(200);
  expect((await evaluate('document.getElementById("ev-month").textContent')) === '2027年1月', '天象查询：本月 → 2027年1月');
  expect((await evaluate('document.getElementById("evlist").textContent')).indexOf('象限仪座流星雨') >= 0, '2027年1月列表含象限仪座流星雨');
  await evClick('#ev-next');
  expect((await evaluate('document.getElementById("ev-month").textContent')) === '2027年2月', '天象查询：下个月 → 2027年2月');
  await evClick('#ev-prev');
  await evClick('#ev-prev');
  expect((await evaluate('document.getElementById("ev-month").textContent')) === '2026年12月', '天象查询：上个月 → 2026年12月');
  await evaluate('__sim.S.jd = Astro.dateToJD(Date.parse("2026-12-14T02:00:00Z")) + Astro.DT; 0');
  await sleep(200);
  await evClick('#ev-now');
  await sleep(200);
  const evRowClick = await evaluate('(() => { const rs = document.querySelectorAll("#evlist .evrow"); for (let i = 0; i < rs.length; i++) if (rs[i].textContent.indexOf("双子座流星雨") >= 0) { rs[i].click(); return true; } return false; })()');
  expect(evRowClick, '天象列表：点“双子座流星雨”条目');
  await sleep(300);
  const evAfter = await evaluate('({ view: __sim.S.view, iso: Astro.jdToDate(Astro.jdToUTC(__sim.S.jd)).toISOString().slice(0, 16), alt: __sim.skyCam.alt, az: __sim.skyCam.az, aa: __sim.skyAltAz(112, 33) })');
  expect(evAfter.view === 'sky' && evAfter.iso.slice(0, 10) === '2026-12-14', '点流星雨条目：跳到极大日并切到星图（' + evAfter.iso + ' UTC）');
  const daz = Math.atan2(Math.sin(evAfter.az - evAfter.aa.az), Math.cos(evAfter.az - evAfter.aa.az));
  expect(Math.abs(evAfter.alt - evAfter.aa.alt) < 1e-6 && Math.abs(daz) < 0.01, '点流星雨条目：星图视线指向辐射点');
  expect((await evaluate('__sim.activeMeteorList().map(function (m) { return m.zh; }).join(",")')).indexOf('双子座流星雨') >= 0, '星图当前日期：双子座流星雨活跃（显示辐射点）');
  expect(await evaluate('!!document.querySelector("#toggles .chip[data-key=meteors]") && __sim.S.show.meteors === true'), '“流星雨”开关存在且默认开');
  await sleep(400);
  await shot('42-星图-双子座流星雨辐射点');
  await evClick('#toggles .chip[data-key=meteors]');
  expect((await evaluate('__sim.S.show.meteors')) === false, '“流星雨”开关可关闭辐射点');
  await evClick('#toggles .chip[data-key=meteors]');
  expect((await evaluate('__sim.S.show.meteors')) === true, '“流星雨”开关可再打开');
  const termClick = await evaluate('(() => { const rs = document.querySelectorAll("#evlist .evrow"); for (let i = 0; i < rs.length; i++) if (rs[i].textContent.indexOf("冬至") >= 0) { rs[i].click(); return true; } return false; })()');
  expect(termClick, '天象列表：点“冬至”条目');
  await sleep(200);
  expect((await evaluate('Astro.jdToDate(Astro.jdToUTC(__sim.S.jd)).toISOString().slice(0, 10)')) === '2026-12-22', '点节气条目：跳到冬至（2026-12-22）');
  await evaluate('document.getElementById("evbox").open = false; __sim.S.speed = 86400; __sim.S.playing = false; document.getElementById("speed").value = "86400"; 0');   // 恢复默认流速 / 暂停，后面的键盘调速检查要用

  /* ---------- 交互检查：拖动、滚轮、点选、双击、键盘、控件 ---------- */
  console.log('交互检查：');
  await evaluate(`window.__ev = []; (function () { const ov = document.getElementById('ov');
    ['pointerdown', 'pointerup', 'dblclick', 'click'].forEach(t => ov.addEventListener(t, e => __ev.push(t + '@' + Math.round(e.clientX) + ',' + Math.round(e.clientY))));
    window.addEventListener('keydown', e => __ev.push('keydown:' + e.code + ' target=' + e.target.tagName + ' repeat=' + e.repeat), true); })(); 0`);
  const log = async () => { events = (await evaluate('__ev.splice(0).join(" ")')).split(' ').filter(Boolean); return events; };
  await evaluate('__sim.select(null); __sim.focusOn("sun"); __sim.setView("free"); __sim.orbit.goalDist = 5; 0');
  await sleep(1500);
  let a = await evaluate('[__sim.orbit.yaw, __sim.orbit.pitch, __sim.orbit.goalDist]');
  await mouse('mousePressed', 700, 430);
  for (let i = 1; i <= 6; i++) { await mouse('mouseMoved', 700 + i * 20, 430 + i * 10); await sleep(20); }
  await mouse('mouseReleased', 820, 490);
  await sleep(400);
  let b = await evaluate('[__sim.orbit.yaw, __sim.orbit.pitch, __sim.orbit.goalDist]');
  expect(Math.abs(b[0] - a[0]) > 0.3 && Math.abs(b[1] - a[1]) > 0.15, `拖动旋转视角（偏航 ${a[0].toFixed(2)}→${b[0].toFixed(2)}，俯仰 ${a[1].toFixed(2)}→${b[1].toFixed(2)}）`);
  await mouse('mouseWheel', 700, 430, { deltaX: 0, deltaY: -300 });
  await sleep(200);
  let c = await evaluate('__sim.orbit.goalDist');
  expect(c < b[2] * 0.8, `滚轮缩放（距离 ${b[2].toFixed(2)}→${c.toFixed(2)}）`);
  await evaluate('__sim.orbit.goalDist = 5; 0');
  await sleep(1500);
  await evaluate('(() => { const m = __sim.S.pos.mars; __sim.orbit.yaw = __sim.orbit.yawGoal = Math.atan2(m[1], m[0]) + 0.45; __sim.orbit.pitch = __sim.orbit.pitchGoal = 0.5; __sim.orbit.goalDist = 4; })()');   // 把火星转到画面中央，避开两侧面板
  await sleep(1600);
  let p = await evaluate('(() => { const q = __sim.project(__sim.S.pos.mars); return [q.x, q.y]; })()');
  await mouse('mousePressed', p[0], p[1]); await mouse('mouseReleased', p[0], p[1]);
  await mouse('mousePressed', p[0], p[1], { clickCount: 1 }); await mouse('mouseReleased', p[0], p[1], { clickCount: 1 });      // 紧接着再点一次（双击）
  await mouse('mousePressed', p[0], p[1], { clickCount: 2 }); await mouse('mouseReleased', p[0], p[1], { clickCount: 2 });
  await sleep(300);
  await log();
  expect((await evaluate('__sim.S.focus + "/" + __sim.S.selected')) === 'mars/mars', '双击聚焦火星');
  expect(Math.abs((await evaluate('__sim.orbit.goalDist')) - 4) < 1e-9, '聚焦不直接放大：双击聚焦后镜头距离仍为 4 AU（不自动拉近）');
  await sleep(1100);
  let mc = await evaluate('(() => { const q = __sim.project(__sim.S.pos.mars); return [q.x, q.y, innerWidth / 2, innerHeight / 2]; })()');
  expect(Math.hypot(mc[0] - mc[2], mc[1] - mc[3]) < 12, `聚焦后以火星为中心（偏差 ${Math.hypot(mc[0] - mc[2], mc[1] - mc[3]).toFixed(1)} px）`);
  await mouse('mousePressed', 500, 300);
  for (let i = 1; i <= 5; i++) { await mouse('mouseMoved', 500 + i * 16, 300 + i * 8); await sleep(20); }
  await mouse('mouseReleased', 580, 340);
  await sleep(300);
  mc = await evaluate('(() => { const q = __sim.project(__sim.S.pos.mars); return [q.x, q.y, innerWidth / 2, innerHeight / 2]; })()');
  expect(Math.hypot(mc[0] - mc[2], mc[1] - mc[3]) < 12, `聚焦下拖动：仍以火星为中心（偏差 ${Math.hypot(mc[0] - mc[2], mc[1] - mc[3]).toFixed(1)} px）`);
  const gdW0 = await evaluate('__sim.orbit.goalDist');
  await mouse('mouseWheel', 500, 300, { deltaX: 0, deltaY: -300 });   // 在离火星很远的空白处滚轮
  await sleep(300);
  mc = await evaluate('(() => { const q = __sim.project(__sim.S.pos.mars); return [q.x, q.y, innerWidth / 2, innerHeight / 2]; })()');
  expect(Math.hypot(mc[0] - mc[2], mc[1] - mc[3]) < 12 && (await evaluate('__sim.orbit.goalDist')) < gdW0 * 0.9, `聚焦下滚轮（指针在别处）：仍以火星为中心缩放（偏差 ${Math.hypot(mc[0] - mc[2], mc[1] - mc[3]).toFixed(1)} px）`);
  await evaluate('__sim.select(null); __sim.focusOn("sun"); 0');
  await sleep(1200);
  await evaluate('(() => { const m = __sim.S.pos.mars; __sim.orbit.yaw = __sim.orbit.yawGoal = Math.atan2(m[1], m[0]) + 0.45; __sim.orbit.pitch = __sim.orbit.pitchGoal = 0.5; __sim.orbit.goalDist = 4; })()');
  await sleep(1600);
  p = await evaluate('(() => { const q = __sim.project(__sim.S.pos.mars); return [q.x, q.y]; })()');
  await mouse('mousePressed', p[0], p[1]); await mouse('mouseReleased', p[0], p[1]);
  await sleep(600);                                    // 隔开半秒以上，确保不算双击
  await log();
  expect((await evaluate('__sim.S.selected + "/" + __sim.S.focus')) === 'mars/sun', '单击只选中、不移动镜头');
  await evaluate('__sim.S.playing = true; 0');          // 截图阶段一直是暂停状态，这里先恢复播放
  await tapKey('Space', ' ', 32, ' ');
  await sleep(100);
  await log();
  expect((await evaluate('__sim.S.playing')) === false, '空格暂停');
  await tapKey('Space', ' ', 32, ' ');
  const jd0 = await evaluate('__sim.S.jd');
  await tapKey('ArrowRight', 'ArrowRight', 39);
  await sleep(1200);
  await log();
  const jd1 = await evaluate('__sim.S.jd');
  expect((jd1 - jd0) * 86400 > 86400 * 0.5 && (await evaluate('__sim.S.speed')) === 604800, `方向键调速（1.2 秒内时间流逝 ${((jd1 - jd0) * 86400 / 3600).toFixed(0)} 小时）`);
  await evaluate('document.querySelector("#bodylist .it[data-id=saturn]").click(); 0');
  await sleep(300);
  expect((await evaluate('__sim.S.selected + "/" + __sim.S.focus')) === 'saturn/sun', '左侧列表单击：只选中，不移动镜头（聚焦仍是默认太阳）');
  await evaluate('document.querySelector("#bodylist .it[data-id=saturn]").dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); 0');
  await sleep(400);
  expect((await evaluate('__sim.S.selected + "/" + __sim.S.focus')) === 'saturn/saturn', '左侧列表双击：聚焦土星（以它为中心）');
  expect(await evaluate('(document.getElementById("i-focus") || {}).textContent') === '取消聚焦', '聚焦后详情里按钮变为“取消聚焦”');
  const preCancel = await evaluate('({ focus: __sim.S.focus, gd: __sim.orbit.goalDist, yg: __sim.orbit.yawGoal, pg: __sim.orbit.pitchGoal })');
  await evaluate('document.getElementById("btn-unfocus").click(); 0');
  await sleep(500);
  const nc = await evaluate('({ focusNo: __sim.S.focusNo, focus: __sim.S.focus, gd: __sim.orbit.goalDist, yg: __sim.orbit.yawGoal, pg: __sim.orbit.pitchGoal, btn: (document.getElementById("i-focus") || {}).textContent })');
  expect(nc.focusNo === true && nc.focus === 'saturn', '顶部“取消聚焦”：进入无聚焦状态（不再移回太阳）');
  expect(Math.abs(nc.gd - preCancel.gd) < 1e-9 && Math.abs(nc.yg - preCancel.yg) < 1e-9 && Math.abs(nc.pg - preCancel.pg) < 1e-9 && nc.btn === '聚焦', '无聚焦：镜头不动（视角参数不变），详情按钮回到“聚焦”');
  expect(await evaluate('!!document.getElementById("btn-home") && document.getElementById("btn-home").textContent.indexOf("回位") >= 0'), '新增“回位”按钮');
  await evaluate('document.getElementById("btn-home").click(); 0');
  await sleep(600);
  const hm = await evaluate('({ focus: __sim.S.focus, focusNo: __sim.S.focusNo, gd: __sim.orbit.goalDist, yg: __sim.orbit.yawGoal, pg: __sim.orbit.pitchGoal, view: __sim.S.view })');
  expect(hm.focus === 'sun' && hm.focusNo === false && Math.abs(hm.gd - 5) < 1e-9 && Math.abs(hm.yg - 0.75) < 1e-9 && Math.abs(hm.pg - 0.55) < 1e-9 && hm.view === 'free', '“回位”：回到默认视角（太阳居中、距离 5、默认角度）');
  await evaluate('document.querySelector("#bodylist .it[data-id=saturn]").click(); 0');
  await sleep(200);
  await evaluate('document.querySelector("#toggles .chip[data-key=orbits]").click(); 0');
  expect((await evaluate('__sim.S.show.orbits')) === false, '关闭轨道显示');
  await evaluate('document.querySelector("#toggles .chip[data-key=orbits]").click(); 0');
  await evaluate('(() => { const s = document.getElementById("speed"); s.value = "31557600"; s.dispatchEvent(new Event("change")); })()');
  expect((await evaluate('__sim.S.speed')) === 31557600, '下拉框选择 1 年/秒');
  await evaluate('__sim.S.playing = false; 0');          // 暂停后再跳转，日期才不会在检查前跑掉
  await evaluate('(() => { document.getElementById("time").value = "08:00"; const d = document.getElementById("date"); d.value = "2000-01-01"; d.dispatchEvent(new Event("change")); })()');   // 北京时间 08:00 = UTC 00:00
  const jdJump = await evaluate('__sim.S.jd');
  expect(Math.abs(jdJump - 2451544.5 - 69.184 / 86400) < 1e-6, '日期跳转（2000-01-01 08:00 北京时间 → UTC 00:00）');
  await sleep(300);
  await shot('13-2000年1月1日');
  await evaluate('document.getElementById("btn-now").click(); 0');
  expect(await evaluate('Math.abs(__sim.S.jd - (Astro.dateToJD(Date.now()) + Astro.DT)) < 0.01'), '“现在”按钮回到当前时刻');
  await evaluate('__sim.S.playing = true; 0');
  await evaluate('(() => { const m = document.getElementById("mag"); m.value = "1.5"; m.dispatchEvent(new Event("input")); })()');
  expect((await evaluate('__sim.S.mag')) > 30, '天体放大滑块');
  await evaluate('(() => { const m = document.getElementById("mag"); m.value = "0"; m.dispatchEvent(new Event("input")); })()');
  await evaluate('document.querySelector("#viewmode button[data-view=side]").click(); 0');
  expect((await evaluate('__sim.S.view + "/" + __sim.orbit.pitchGoal')) === 'side/0', '侧视按钮');
  await evaluate('document.querySelector("#viewmode button[data-view=free]").click(); 0');

  /* ---------- 面板收起 / 展开 ---------- */
  console.log('面板收起 / 展开：');
  const ORDER = ['left', 'right', 'bottom'];
  const pstate = async () => (await evaluate('["left","right","bottom"].map(n => document.getElementById(n).classList.contains("collapsed")).join(",")')).split(',').map(v => v === 'true');
  const rectOf = async sel => evaluate(`(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; })()`);
  const clickSel = async sel => { const r = await rectOf(sel); await mouse('mousePressed', r[0] + r[2] / 2, r[1] + r[3] / 2); await mouse('mouseReleased', r[0] + r[2] / 2, r[1] + r[3] / 2); await sleep(200); };
  const tapSel = async sel => { const r = await rectOf(sel); await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r[0] + r[2] / 2, y: r[1] + r[3] / 2 }] }); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(250); };
  const labelOf = sel => evaluate(`document.querySelector(${JSON.stringify(sel)}).textContent.trim()`);
  const ZH = { left: '左', right: '右', bottom: '下' };
  expect((await pstate()).every(v => !v), '桌面默认三个面板都展开');
  for (const n of ORDER) {
    const sel = '#' + n + ' .ptog', i = ORDER.indexOf(n), a = await rectOf('#' + n), lab0 = await labelOf(sel);
    await clickSel(sel);
    const b = await rectOf('#' + n), lab1 = await labelOf(sel), st = await pstate();
    const inside = b[0] >= 0 && b[1] >= 0 && b[0] + b[2] <= 1400 && b[1] + b[3] <= 860;
    expect(st[i] && b[2] * b[3] < a[2] * a[3] * 0.4 && b[3] < 60 && inside && lab0.includes('收起') && lab1.includes('展开'),
      `${ZH[n]}面板：点“${lab0}”后收起成 ${Math.round(b[2])}×${Math.round(b[3])} 的小标签，按钮变为“${lab1}”`);
    await clickSel(sel);
    const c = await rectOf('#' + n);
    expect(!(await pstate())[i] && c[2] * c[3] > a[2] * a[3] * 0.8 && (await labelOf(sel)).includes('收起'), `${ZH[n]}面板：点“${lab1}”后重新展开`);
  }
  await clickSel('#left .ptog');
  await clickSel('#left .ptitle');
  expect(!(await pstate())[0], '收起后点标题文字也能展开');
  await tapKey('KeyH', 'h', 72, 'h');
  expect((await pstate()).every(v => v), 'H 键：全部收起');
  await sleep(300);
  await shot('16-全部收起');
  await tapKey('KeyH', 'h', 72, 'h');
  expect(!(await pstate()).some(v => v), 'H 键：全部展开');
  expect(await evaluate('!document.getElementById("btn-panel")'), '顶部“展开全部面板”按钮已去掉');
  await clickSel('#right .ptog');
  await evaluate('__sim.select("venus"); 0');
  expect((await pstate())[1] && (await labelOf('#right-title')) === '金星', '桌面收起详情后选中金星：面板保持收起，标签上显示天体名');
  await clickSel('#right .ptog');
  expect(await evaluate('getComputedStyle(document.getElementById("info")).display !== "none" && document.querySelector("#info h2").textContent === "金星"'), '展开后显示金星的数据');
  const playing0 = await evaluate('__sim.S.playing');
  await clickSel('#bottom .ptog');
  await tapKey('Space', ' ', 32, ' ');
  await sleep(120);
  expect((await pstate())[2] && (await evaluate('__sim.S.playing')) === !playing0, '点过按钮后按空格：只切换暂停，不会误触按钮');
  await tapKey('Space', ' ', 32, ' ');
  await clickSel('#bottom .ptog');
  await evaluate('__sim.select(null); 0');

  /* ---------- 视星等抽查：与星历表的大致数值对比（只抓符号、粗差，容差 0.6 等） ---------- */
  await evaluate('__sim.S.playing = false; 0');
  for (const [date, body, want, tol] of [
    ['2026-01-10', 'jupiter', -2.7, 0.6], ['2025-09-21', 'saturn', 0.7, 0.6], ['2027-02-19', 'mars', -1.2, 0.6], ['2025-02-16', 'venus', -4.6, 0.6],
    ['2025-11-21', 'uranus', 5.6, 0.6], ['2025-09-23', 'neptune', 7.8, 0.6], ['2025-07-25', 'pluto', 14.4, 0.6], ['2025-04-21', 'mercury', -0.3, 0.8],
    ['2026-01-03', 'moon', -12.7, 0.6], ['2026-01-18', 'moon', -3.9, 1.5],
  ]) {
    await evaluate(`(() => { const d = document.getElementById("date"); d.value = "${date}"; d.dispatchEvent(new Event("change")); __sim.select("${body}"); })()`);
    await sleep(500);       // 等一帧把 S.pos 更新到新日期，并等 updateLive（每 0.25 s）刷新视星等
    const txt = await evaluate('document.getElementById("i-mag").textContent');
    const got = txt === '—' ? NaN : parseFloat(txt.replace('−', '-'));
    expect(Math.abs(got - want) <= tol, `${date} ${body} 视星等 ${txt}（预期约 ${want}）`);
  }
  await evaluate('document.getElementById("btn-now").click(); __sim.select(null); 0');

  /* ---------- 时间输入精确到分 / 进入星图实时同步 / 星图锁定 ---------- */
  console.log('时间输入 / 星图实时 / 锁定：');
  expect(await evaluate('document.getElementById("time").type === "time" && !!document.getElementById("time").value'), '时间控制新增时:分输入框（type=time）');
  await evaluate('__sim.S.playing = false; 0');
  await evaluate('(() => { document.getElementById("date").value = "2026-01-15"; document.getElementById("time").value = "14:37"; document.getElementById("btn-go").click(); })()');
  await sleep(250);
  const tt1 = await evaluate('(() => { const ms = Astro.jdToDate(Astro.jdToUTC(__sim.S.jd)).getTime(); const bj = new Date(Math.round((ms + 8 * 3600000) / 60000) * 60000).toISOString(); const utc = new Date(Math.round(ms / 60000) * 60000).toISOString(); return [bj.slice(0, 16), utc.slice(11, 16), document.getElementById("clock-date").textContent + " " + document.getElementById("clock-time").textContent, document.getElementById("time").value]; })()');
  expect(tt1[0] === '2026-01-15T14:37' && tt1[1] === '06:37' && tt1[2] === '2026-01-15 14:37' && tt1[3] === '14:37', '时间跳转精确到分（北京时间 14:37 = UTC 06:37）：' + tt1[0] + ' / UTC ' + tt1[1]);
  // 只改时:分（不点“跳转”）也要马上生效
  await evaluate('(() => { const t = document.getElementById("time"); t.value = "21:45"; t.dispatchEvent(new Event("change")); })()');
  await sleep(250);
  const tt2 = await evaluate('new Date(Math.round((Astro.jdToDate(Astro.jdToUTC(__sim.S.jd)).getTime() + 8 * 3600000) / 60000) * 60000).toISOString().slice(0, 16)');
  expect(tt2 === '2026-01-15T21:45', '只改时:分就生效（不用再点跳转）：' + tt2 + ' 北京时间');
  /* —— 时间标准：默认自动（按观测地点）；中国境内 → 北京时间 UTC+8 —— */
  const tz0 = await evaluate('(() => ({ mode: __sim.S.tzMode, off: __sim.tzOffset(), label: document.getElementById("clock-tz").textContent, sel: document.getElementById("tzsel").value }))()');
  expect(tz0.mode === 'auto' && tz0.off === 480 && tz0.label.indexOf('北京时间') >= 0 && tz0.sel === 'auto', '时间标准默认自动：北京 → 北京时间 UTC+8（' + tz0.label + '）');
  // 手动切到 UTC：同一时刻不变，输入框改显示 UTC（−8 小时）
  const jdZ = await evaluate('__sim.S.jd');
  await evaluate('(() => { const s = document.getElementById("tzsel"); s.value = "0"; s.dispatchEvent(new Event("change")); })()');
  await sleep(200);
  const tzU = await evaluate('(() => ({ mode: __sim.S.tzMode, off: __sim.tzOffset(), label: document.getElementById("clock-tz").textContent, d: document.getElementById("date").value, t: document.getElementById("time").value, jd: __sim.S.jd }))()');
  expect(tzU.mode === 'manual' && tzU.off === 0 && tzU.label === 'UTC' && tzU.t === '13:45' && Math.abs(tzU.jd - jdZ) < 1e-9, '手动切时间标准到 UTC：同一时刻、输入框显示 UTC（' + tzU.d + ' ' + tzU.t + '）');
  // 手动 UTC 下改时:分按 UTC 解释
  await evaluate('(() => { const t = document.getElementById("time"); t.value = "06:00"; t.dispatchEvent(new Event("change")); })()');
  await sleep(200);
  expect((await evaluate('Astro.jdToDate(Astro.jdToUTC(__sim.S.jd)).toISOString().slice(11, 16)')) === '06:00', '手动 UTC 下改时:分：按 UTC 解释');
  // 自动 + 换观测地点：按 IANA 时区（所在国家 / 地区的官方时区，含夏令时）
  await evaluate('(() => { const s = document.getElementById("tzsel"); s.value = "auto"; s.dispatchEvent(new Event("change")); })()');
  await evaluate('__sim.setLoc(35.6762, 139.6503, "东京", "preset"); 0');
  await sleep(150);
  expect((await evaluate('__sim.tzOffset()')) === 540, '自动时间标准：东京 → UTC+9');
  await evaluate('__sim.setLoc(43.8256, 87.6168, "乌鲁木齐", "preset"); 0');
  await sleep(150);
  expect((await evaluate('__sim.tzOffset()')) === 480, '自动时间标准：中国境内（乌鲁木齐）→ 仍北京时间 UTC+8');
  await evaluate('__sim.setLoc(37.5665, 126.9780, "首尔", "manual"); 0');
  await sleep(150);
  expect((await evaluate('__sim.tzOffset()')) === 540, '官方时区：首尔 → UTC+9（不再被误算成 +8）');
  await evaluate('__sim.setLoc(28.6139, 77.2090, "新德里", "manual"); 0');
  await sleep(150);
  expect((await evaluate('__sim.tzOffset()')) === 330, '官方时区：新德里 → UTC+5:30（半小时时区）');
  await evaluate('__sim.setLoc(48.8566, 2.3522, "巴黎", "manual"); 0');
  await sleep(150);
  expect((await evaluate('__sim.tzOffset()')) === 60, '官方时区：巴黎（冬令时）→ UTC+1');
  await evaluate('__sim.setLoc(51.5074, -0.1278, "伦敦", "manual"); 0');
  await sleep(150);
  expect((await evaluate('__sim.tzOffset()')) === 0, '官方时区：伦敦（冬令时）→ UTC+0');
  await evaluate('__sim.setLoc(40.7128, -74.0060, "纽约", "preset"); 0');
  await sleep(150);
  expect((await evaluate('__sim.tzOffset()')) === -300, '官方时区：纽约（冬令时）→ UTC−5');
  await evaluate('__sim.setLoc(-33.8688, 151.2093, "悉尼", "preset"); 0');
  await sleep(150);
  expect((await evaluate('__sim.tzOffset()')) === 660, '官方时区：悉尼（1 月夏令时）→ UTC+11');
  // 夏令时：日期挪到 7 月，同一地点偏移自动跟着变
  await evaluate('__sim.S.jd = Astro.dateToJD(Date.parse("2026-07-15T12:00:00Z")) + Astro.DT; 0');
  await sleep(150);
  expect((await evaluate('__sim.tzOffset()')) === 600, '夏令时：悉尼 7 月 → UTC+10');
  await evaluate('__sim.setLoc(40.7128, -74.0060, "纽约", "preset"); 0'); await sleep(120);
  expect((await evaluate('__sim.tzOffset()')) === -240, '夏令时：纽约 7 月 → UTC−4');
  await evaluate('__sim.setLoc(51.5074, -0.1278, "伦敦", "manual"); 0'); await sleep(120);
  expect((await evaluate('__sim.tzOffset()')) === 60, '夏令时：伦敦 7 月 → UTC+1');
  await evaluate('__sim.setLoc(48.8566, 2.3522, "巴黎", "manual"); 0'); await sleep(120);
  expect((await evaluate('__sim.tzOffset()')) === 120, '夏令时：巴黎 7 月 → UTC+2');
  // 把时间 / 地点调回：2026-01-15 06:00 UTC、北京
  await evaluate('__sim.S.jd = Astro.dateToJD(Date.parse("2026-01-15T06:00:00Z")) + Astro.DT; 0');
  await evaluate('__sim.setLoc(39.9042, 116.4074, "北京", "preset"); 0');
  await sleep(150);
  const tzB = await evaluate('(() => ({ off: __sim.tzOffset(), t: document.getElementById("time").value, jd: new Date(Math.round(Astro.jdToDate(Astro.jdToUTC(__sim.S.jd)).getTime() / 60000) * 60000).toISOString().slice(11, 16) }))()');
  expect(tzB.off === 480 && tzB.t === '14:00' && tzB.jd === '06:00', '换回北京：自动恢复北京时间，输入框显示 14:00（UTC 06:00）：' + tzB.t);
  // 点日期 / 时间输入框的文字区域：也要弹出选择器（以前只有点右侧小图标才会弹）
  await evaluate('(() => { window.__sp = 0; window.__spOrig = HTMLInputElement.prototype.showPicker; HTMLInputElement.prototype.showPicker = function () { window.__sp++; return Promise.resolve(); }; })()');
  const dr = await rectOf('#date');
  await mouse('mousePressed', dr[0] + 20, dr[1] + dr[3] / 2); await mouse('mouseReleased', dr[0] + 20, dr[1] + dr[3] / 2);
  await sleep(200);
  const sp1 = await evaluate('window.__sp');
  await evaluate('document.getElementById("date").blur(); HTMLInputElement.prototype.showPicker = window.__spOrig; 0');
  expect(sp1 >= 1, '点日期文字区域也会弹出日期选择器（' + sp1 + ' 次）');
  // 进入星图：默认实时（1×）并同步到当前时间
  await evaluate('__sim.setView("sky"); 0');
  await sleep(400);
  const rt = await evaluate('(() => ({ playing: __sim.S.playing, speed: __sim.S.speed, dir: __sim.S.dir, sel: document.getElementById("speed").value, off: Math.abs(__sim.S.jd - (Astro.dateToJD(Date.now()) + Astro.DT)) * 86400, isoMs: Astro.jdToDate(Astro.jdToUTC(__sim.S.jd)).getTime(), nowMs: Date.now(), bjJd: new Date(Math.round((Astro.jdToDate(Astro.jdToUTC(__sim.S.jd)).getTime() + 8 * 3600000) / 60000) * 60000).toISOString().slice(0, 16), date: document.getElementById("date").value, time: document.getElementById("time").value }))()');
  expect(rt.playing === true && rt.speed === 1 && rt.dir === 1 && rt.sel === '1' && rt.off < 5 && Math.abs(rt.isoMs - rt.nowMs) < 90000 && (rt.date + 'T' + rt.time) === rt.bjJd, '进入星图：默认实时 1×、时间同步到现在（偏差 ' + rt.off.toFixed(2) + ' 秒；输入框按北京时间 ' + rt.bjJd + '）');
  // 星图锁定目标
  await evaluate('__sim.setView("sky"); __sim.S.playing = false; __sim.S.jd = Astro.dateToJD(Date.parse("2026-01-15T14:00:00Z")) + Astro.DT; __sim.setLoc(39.9042, 116.4074, "北京", "preset"); 0');
  await sleep(2600);
  await evaluate('__sim.select("jupiter"); 0');
  await sleep(300);
  expect((await evaluate('document.getElementById("i-focus").textContent')) === '聚焦', '星图：未聚焦时详情按钮为“聚焦”');
  const fovPre = await evaluate('__sim.skyCam.fov');
  await clickSel('#i-focus');
  await sleep(300);
  expect((await evaluate('__sim.S.skyLock')) === 'jupiter', '点“聚焦”：锁定目标 木星（以它为中心）');
  expect((await evaluate('document.getElementById("i-focus").textContent')) === '取消聚焦', '聚焦后按钮变为“取消聚焦”');
  expect(Math.abs((await evaluate('__sim.skyCam.fov')) - fovPre) < 1e-6, `聚焦不直接放大：星图视场保持 ${fovPre.toFixed(1)}°（不自动拉近）`);
  let lk = await evaluate('(() => { const p = __sim.project(__sim.S.pos.jupiter); return [p.x, p.y, innerWidth / 2, innerHeight / 2]; })()');
  expect(Math.hypot(lk[0] - lk[2], lk[1] - lk[3]) < 6, `锁定后视线对准木星（偏差 ${Math.hypot(lk[0] - lk[2], lk[1] - lk[3]).toFixed(1)} px）`);
  await evaluate('__sim.S.jd += 0.5; 0');
  await sleep(400);
  lk = await evaluate('(() => { const p = __sim.project(__sim.S.pos.jupiter); return [p.x, p.y, innerWidth / 2, innerHeight / 2]; })()');
  expect(Math.hypot(lk[0] - lk[2], lk[1] - lk[3]) < 6, `时间推进半天后仍锁着木星（偏差 ${Math.hypot(lk[0] - lk[2], lk[1] - lk[3]).toFixed(1)} px）`);
  await shot('35-星图-锁定木星');
  const skyPre = await evaluate('[__sim.skyCam.az, __sim.skyCam.alt, __sim.skyCam.fov]');
  await clickSel('#btn-unfocus');
  await sleep(500);
  expect((await evaluate('__sim.S.skyLock')) === null, '顶部常驻“取消聚焦”：解除星图锁定');
  const skyNC = await evaluate('({ a: [__sim.skyCam.az, __sim.skyCam.alt, __sim.skyCam.fov], n: __sim.S.focusNo })');
  expect(skyNC.n === true && Math.abs(skyNC.a[0] - skyPre[0]) < 1e-6 && Math.abs(skyNC.a[1] - skyPre[1]) < 1e-6 && Math.abs(skyNC.a[2] - skyPre[2]) < 1e-6, '星图“取消聚焦”：解除锁定但镜头不动（不跳回默认朝向）');
  await sleep(2300);
  const fv0 = await evaluate('__sim.skyCam.fov');
  await clickSel('#zoom-in');
  await sleep(650);
  const fv1 = await evaluate('__sim.skyCam.fov');
  expect(fv1 < fv0 * 0.92, `取消聚焦后 “＋ 放大” 仍有效：视场 ${fv0.toFixed(1)}° → ${fv1.toFixed(1)}°`);
  await clickSel('#btn-home');
  await sleep(1500);
  const skHome = await evaluate('({ az: __sim.skyCam.az, alt: __sim.skyCam.alt, fov: __sim.skyCam.fov, focus: __sim.S.focus, n: __sim.S.focusNo })');
  expect(Math.abs(Math.atan2(Math.sin(skHome.az - Math.PI), Math.cos(skHome.az - Math.PI))) < 0.03 && Math.abs(skHome.alt - 0.6) < 0.03 && Math.abs(skHome.fov - 90) < 1 && skHome.focus === 'sun' && skHome.n === false, '星图“回位”：回到默认视角（南 34°、90° 视场）');
  await evaluate('__sim.S.jd -= 0.5; 0');     // 回到木星在地平线以上的时刻
  await sleep(200);
  await clickSel('#i-focus');
  await sleep(400);
  expect((await evaluate('__sim.S.skyLock')) === 'jupiter', '再点“聚焦”可重新锁定木星');
  await mouse('mousePressed', 700, 400);
  for (let i = 1; i <= 5; i++) { await mouse('mouseMoved', 700 + i * 12, 400 + i * 4); await sleep(20); }
  await mouse('mouseReleased', 760, 420);
  await sleep(250);
  expect((await evaluate('__sim.S.skyLock')) === 'jupiter', '聚焦锁定后拖动星图：仍锁着木星（不解除）');
  lk = await evaluate('(() => { const p = __sim.project(__sim.S.pos.jupiter); return [p.x, p.y, innerWidth / 2, innerHeight / 2]; })()');
  expect(Math.hypot(lk[0] - lk[2], lk[1] - lk[3]) < 6, `聚焦下拖动：仍以木星为中心（偏差 ${Math.hypot(lk[0] - lk[2], lk[1] - lk[3]).toFixed(1)} px）`);
  await clickSel('#btn-unfocus');
  await sleep(200);
  expect((await evaluate('__sim.S.skyLock')) === null, '“取消聚焦”解除星图锁定');
  await evaluate('__sim.select(null); 0');

  // 从地球看：聚焦后也会锁定目标，时间推进时视线跟着它走
  await evaluate('__sim.setView("earth"); 0');
  await sleep(800);
  await evaluate('__sim.select("moon"); 0');
  await sleep(250);
  const eFov0 = await evaluate('__sim.earthCam.fov');
  await clickSel('#i-focus');
  await sleep(700);
  expect((await evaluate('__sim.S.earthLock')) === 'moon', '从地球看：点“聚焦”后锁定目标（不再只是对准一次）');
  expect(Math.abs((await evaluate('__sim.earthCam.fov')) - eFov0) < 1e-6, `从地球看：聚焦不直接放大（视场保持 ${eFov0.toFixed(1)}°）`);
  let epos = await evaluate('(() => { const q = __sim.project(__sim.S.pos.moon); return [q.x, q.y, innerWidth / 2, innerHeight / 2]; })()');
  expect(Math.hypot(epos[0] - epos[2], epos[1] - epos[3]) < 30, `从地球看：锁定后月球落在画面中心（偏差 ${Math.hypot(epos[0] - epos[2], epos[1] - epos[3]).toFixed(1)} px）`);
  await evaluate('__sim.S.jd += 0.25; 0');
  await sleep(500);
  epos = await evaluate('(() => { const q = __sim.project(__sim.S.pos.moon); return [q.x, q.y, innerWidth / 2, innerHeight / 2]; })()');
  expect(Math.hypot(epos[0] - epos[2], epos[1] - epos[3]) < 30, `从地球看：时间推进 6 小时后视线仍跟着月球（偏差 ${Math.hypot(epos[0] - epos[2], epos[1] - epos[3]).toFixed(1)} px）`);
  await shot('36-从地球看-锁定月球');
  await mouse('mousePressed', 700, 400);
  for (let i = 1; i <= 5; i++) { await mouse('mouseMoved', 700 + i * 12, 400 + i * 4); await sleep(20); }
  await mouse('mouseReleased', 760, 420);
  await sleep(250);
  expect((await evaluate('__sim.S.earthLock')) === 'moon', '从地球看：聚焦锁定后拖动画面，仍锁定月球（不解除）');
  epos = await evaluate('(() => { const q = __sim.project(__sim.S.pos.moon); return [q.x, q.y, innerWidth / 2, innerHeight / 2]; })()');
  expect(Math.hypot(epos[0] - epos[2], epos[1] - epos[3]) < 30, '从地球看：聚焦下拖动仍以月球为中心');
  await clickSel('#btn-unfocus');
  await sleep(200);
  expect((await evaluate('__sim.S.earthLock')) === null, '从地球看：“取消聚焦”解除锁定');
  expect((await evaluate('__sim.S.focusNo')) === true, '从地球看：“取消聚焦”进入无聚焦状态（镜头不动）');
  await clickSel('#btn-home');
  await sleep(1500);
  const ez = await evaluate('(() => { const e = __sim.S.pos.earth, t = __sim.S.pos.sun; const dx = t[0] - e[0], dy = t[1] - e[1], dz = t[2] - e[2]; return { az: __sim.earthCam.az, want: Math.atan2(dy, dx), alt: __sim.earthCam.el, wantEl: Math.asin(dz / Math.hypot(dx, dy, dz)), fov: __sim.earthCam.fov, focus: __sim.S.focus }; })()');
  expect(Math.abs(Math.atan2(Math.sin(ez.az - ez.want), Math.cos(ez.az - ez.want))) < 0.05 && Math.abs(ez.alt - ez.wantEl) < 0.05 && Math.abs(ez.fov - 40) < 2 && ez.focus === 'sun', '从地球看“回位”：视线对回太阳、视场回到 40°');
  await evaluate('__sim.select(null); __sim.setView("free"); 0');
  await sleep(200);
  expect((await evaluate('__sim.S.focus')) === 'sun', '切回环绕视角：默认聚焦回到太阳');

  /* ---------- 矮行星贴图：2K 升级 + 灶神星真图 ---------- */
  console.log('矮行星贴图：');
  expect(await evaluate('window.BODIES.vesta.tex === "vesta" && window.BODIES.vesta.src.indexOf("Dawn") >= 0'), '灶神星已换成 Dawn HAMO 真实贴图（不再借火卫一）');
  expect(await evaluate('window.BODIES.pluto.tex === "pluto" && window.BODIES.ceres.tex === "ceres" && window.BODIES.charon.tex === "charon"'), '冥王星 / 谷神星 / 冥卫一仍用真实贴图');
  const texSize = await evaluate(`(async () => { const out = {}; for (const k of ['pluto', 'ceres', 'charon', 'vesta']) { const im = new Image(); im.src = window.ASSETS[k]; await im.decode(); out[k] = [im.naturalWidth, im.naturalHeight]; } return out; })()`);
  expect(Object.values(texSize).every(v => v[0] === 2048 && v[1] === 1024), '矮行星贴图已升到 2048×1024：' + JSON.stringify(texSize));
  await evaluate('__sim.select("vesta"); 0');
  await sleep(400);
  const vsrc = await evaluate('document.getElementById("info").textContent');
  expect(vsrc.indexOf('Dawn') >= 0 && vsrc.indexOf('暂无真实全图') < 0, '灶神星信息面板的来源改为 Dawn 全球拼图');
  await evaluate('__sim.select(null); 0');

  /* ---------- 星图：观测地点、地平、方位、昼夜 ---------- */
  console.log('星图：');
  expect((await evaluate('__sim.lineVerts()')) === 7596, '星座连线：折线拆成成对端点 + 沿大圆细分（7596 个顶点）——之前 893 个顶点直接当 GL_LINES 画，折线首尾乱连成"立体乱线"；细分后非透视投影里弧线也不会抄近路');
  const setJD = iso => evaluate(`__sim.S.jd = Astro.dateToJD(Date.parse("${iso}")) + Astro.DT; 0`);
  const dg = v => v * 180 / Math.PI;
  const skyRead = () => evaluate('(() => { const s = __sim.skyState(), b = __sim.skyAltAz(88.79, 7.41), r = __sim.skyAltAz(101.29, -16.72); return [s.sunAlt, s.dark, s.day, s.tw, b.alt, b.az, r.alt, r.az]; })()');
  await evaluate('__sim.setView("sky"); __sim.S.playing = false; 0');
  await setJD('2026-01-15T14:00:00Z');
  await sleep(2600);
  let sk = await skyRead();
  expect(dg(sk[0]) < -18 && sk[1] === 1 && sk[2] === 0, `北京 2026-01-15 22:00 当地：太阳高度 ${dg(sk[0]).toFixed(1)}°，夜晚，星空全亮`);
  expect(Math.abs(dg(sk[4]) - 56.6) < 2 && Math.abs(dg(sk[5]) - 164.8) < 2.5, `参宿四：高度 ${dg(sk[4]).toFixed(1)}°（预期 56.6°），方位 ${dg(sk[5]).toFixed(1)}°（预期 164.8°）`);
  expect(Math.abs(dg(sk[6]) - 30.2) < 2 && Math.abs(dg(sk[7]) - 156.8) < 2.5, `天狼星：高度 ${dg(sk[6]).toFixed(1)}°（预期 30.2°），方位 ${dg(sk[7]).toFixed(1)}°（预期 156.8°）`);
  const st0 = await evaluate('[__sim.skyCam.az, __sim.skyCam.alt, __sim.skyCam.fov]');
  await mouse('mousePressed', 700, 400);
  for (let i = 1; i <= 6; i++) { await mouse('mouseMoved', 700 + i * 20, 400 + i * 10); await sleep(20); }
  await mouse('mouseReleased', 820, 460);
  await mouse('mouseWheel', 700, 400, { deltaX: 0, deltaY: -300 });
  await sleep(300);
  const st1 = await evaluate('[__sim.skyCam.az, __sim.skyCam.alt, __sim.skyCam.fov]');
  expect(Math.abs(st1[0] - st0[0]) > 0.15 && st1[1] > st0[1] + 0.05 && st1[2] < st0[2] * 0.8, `星图拖动与滚轮：方位 ${dg(st0[0]).toFixed(0)}°→${dg(st1[0]).toFixed(0)}°，高度 ${dg(st0[1]).toFixed(0)}°→${dg(st1[1]).toFixed(0)}°，视场 ${st0[2].toFixed(0)}°→${st1[2].toFixed(0)}°`);
  await evaluate('__sim.skyCam.azGoal = Math.PI; __sim.skyCam.altGoal = 0.6; __sim.skyCam.fovGoal = 90; 0');
  await sleep(2600);
  await shot('18-星图-北京夜晚');
  /* ---------- 星图：赤道 / 地平 / 无网格，地平线开关，深空天体 ---------- */
  console.log('星图网格 / 地平线 / 深空天体：');
  const gridInfo = () => evaluate('__sim.gridInfo()');
  let gi = await gridInfo();
  expect((await evaluate('__sim.S.grid')) === 'horiz' && gi.count === 936, `默认星图网格：地平坐标（${gi.count} 个顶点）`);
  expect((await evaluate('document.querySelector("#gridseg button.on").getAttribute("data-grid")')) === 'horiz', '网格按钮默认高亮“地平”');
  await clickSel('#gridseg button[data-grid=equat]');
  await sleep(400);
  gi = await gridInfo();
  const eqDec = await evaluate('(() => { const d = __sim.gridInfo().dirs, se = Math.sin(Astro.OBLIQ), ce = Math.cos(Astro.OBLIQ), out = []; for (let i = 0; i < 8; i++) out.push(Math.asin(d[i * 3 + 1] * se + d[i * 3 + 2] * ce) * 180 / Math.PI); return out; })()');
  expect((await evaluate('__sim.S.grid')) === 'equat' && gi.count === 2016 && eqDec.every(v => Math.abs(v + 75) < 0.01), `切到赤道网格：${gi.count} 个顶点，最外圈赤纬 ${eqDec[0].toFixed(2)}°（= -75°）`);
  await shot('24-星图-赤道网格');
  await clickSel('#gridseg button[data-grid=none]');
  await sleep(400);
  expect((await evaluate('__sim.S.grid') + '/' + (await gridInfo()).count) === 'none/0', '切到“无”：不画网格线');
  await shot('25-星图-无网格');
  await clickSel('#gridseg button[data-grid=horiz]');
  await sleep(300);
  expect((await evaluate('__sim.S.grid')) === 'horiz', '切回地平网格');
  await clickSel('#toggles .chip[data-key=horizon]');
  expect((await evaluate('__sim.S.show.horizon')) === false, '“地平线”可关（红圈和地面都不画，地平线以下也能看到）');
  await sleep(300);
  await shot('26-星图-无地平线');
  await clickSel('#toggles .chip[data-key=horizon]');
  expect((await evaluate('__sim.S.show.horizon')) === true, '“地平线”可以再打开');
  // 半透地面：地平线以下的地面半透明，能透出下面的星
  await clickSel('#toggles .chip[data-key=groundTrans]');
  expect((await evaluate('__sim.S.show.groundTrans')) === true, '“半透”开关：地面变半透明');
  await sleep(350);
  await shot('37-星图-半透地面');
  await clickSel('#toggles .chip[data-key=groundTrans]');
  expect((await evaluate('__sim.S.show.groundTrans')) === false, '“半透”可以关回实心地面');
  await sleep(200);
  const dn = await evaluate('__sim.DSOS.length');
  expect(dn >= 150, `深空天体表：${dn} 个（Messier 110 + 明亮 NGC/IC）`);
  expect(await evaluate('__sim.DSOS.some(o => o.n === "M42" && o.z === "猎户座大星云") && __sim.DSOS.some(o => o.n === "M31" && o.z === "仙女座星系") && __sim.DSOS.some(o => o.k === "gal" && o.n === "NGC 5128")'), '深空天体含 M42 猎户座大星云、M31 仙女座星系、NGC 5128 等');
  const m42az = await evaluate('__sim.skyAltAz(83.85, -5.45)');
  expect(m42az.alt > 0.2, `M42 此刻在天空中（高度 ${dg(m42az.alt).toFixed(0)}°）`);
  await clickSel('#toggles .chip[data-key=dsos]');
  expect((await evaluate('__sim.S.show.dsos')) === false, '“深空”可关');
  await sleep(300);
  await shot('27-星图-无深空天体');
  await clickSel('#toggles .chip[data-key=dsos]');
  expect((await evaluate('__sim.S.show.dsos')) === true, '“深空”可以再打开');
  /* ---------- 星图投影：透视 / 球极 / 等距 / 等积，以及夜间模式 ---------- */
  console.log('星图投影 / 夜间模式：');
  expect((await evaluate('__sim.S.proj')) === 'stereo' && (await evaluate('document.querySelector("#projseg button.on").getAttribute("data-proj")')) === 'stereo', '默认星图投影：球极（stereographic）');
  const projProbe = () => evaluate(`(() => { const s = __sim, d = s.DSOS.find(o => o.n === 'M42').dir;
    const F = [-s.cam.back[0], -s.cam.back[1], -s.cam.back[2]];
    const th = Math.acos(Math.max(-1, Math.min(1, d[0]*F[0] + d[1]*F[1] + d[2]*F[2])));
    const p = s.projectDir(d);
    return { proj: s.S.proj, th: th, q: Math.hypot(p.x - s.S.W/2, p.y - s.S.H/2) / (s.S.H/2), rho: s.skyProjRho(th, s.skyCam.fov * Math.PI / 180) }; })()`);
  let pp = await projProbe();
  expect(Math.abs(pp.q - pp.rho) < 0.01 && Math.abs(pp.rho - Math.tan(pp.th / 2) / Math.tan(Math.PI / 8)) < 0.01, `球极投影：θ=${(pp.th * 180 / Math.PI).toFixed(1)}° → q=${pp.q.toFixed(3)} = tan(θ/2)/tan(22.5°)`);
  const qs = { stereo: pp.q };
  for (const [key, name] of [['persp', '透视'], ['equid', '等距'], ['equalarea', '等积']]) {
    await clickSel(`#projseg button[data-proj=${key}]`);
    await sleep(500);
    pp = await projProbe();
    qs[key] = pp.q;
    expect(pp.proj === key && Math.abs(pp.q - pp.rho) < 0.01, `${name}投影：q=${pp.q.toFixed(3)}（与 ρ(θ) 公式一致）`);
    await shot('28-星图-' + name + '投影');
  }
  expect(new Set(Object.values(qs).map(v => v.toFixed(3))).size === 4, `四种投影下 M42 的屏幕位置都不同：${JSON.stringify(qs)}`);
  // —— 星点（WebGL）与 DSO / 行星 / 标签（2D 叠加层）必须用同一套投影：截图抽样核对（等积投影下） ——
  const zlib = await import('node:zlib');
  const decodePng = (b64) => {
    const buf = Buffer.from(b64, 'base64'); let p = 8, w = 0, h = 0, ct = 0; const idat = [];
    while (p < buf.length) {
      const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), data = buf.subarray(p + 8, p + 8 + len);
      if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); ct = data[9]; }
      else if (type === 'IDAT') idat.push(data);
      p += 12 + len;
    }
    const ch = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * ch + 1, out = new Float32Array(w * h);
    let prev = Buffer.alloc(w * ch);
    for (let y = 0; y < h; y++) {
      const f = raw[y * stride], line = Buffer.from(raw.subarray(y * stride + 1, (y + 1) * stride));
      for (let i = 0; i < line.length; i++) {
        const a = i >= ch ? line[i - ch] : 0, b = prev[i], c = i >= ch ? prev[i - ch] : 0;
        if (f === 1) line[i] = (line[i] + a) & 255;
        else if (f === 2) line[i] = (line[i] + b) & 255;
        else if (f === 3) line[i] = (line[i] + ((a + b) >> 1)) & 255;
        else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); line[i] = (line[i] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255; }
      }
      for (let x = 0; x < w; x++) out[y * w + x] = Math.max(line[x * ch], line[x * ch + 1], line[x * ch + 2]);
      prev = line;
    }
    return { w: w, h: h, out: out };
  };
  const sampleMax = (img, x, y, r) => { let m = 0; for (let yy = Math.round(y) - r; yy <= Math.round(y) + r; yy++) { if (yy < 0 || yy >= img.h) continue; for (let xx = Math.round(x) - r; xx <= Math.round(x) + r; xx++) { if (xx < 0 || xx >= img.w) continue; const v = img.out[yy * img.w + xx]; if (v > m) m = v; } } return m; };
  await evaluate('(() => { window.__showBak = Object.assign({}, __sim.S.show); __sim.S.show.labels = false; __sim.S.show.constellations = false; __sim.S.show.dsos = false; __sim.S.show.milkyway = false; __sim.S.show.ecliptic = false; __sim.S.grid = "none"; return 0; })()');
  await sleep(600);
  const expStars = await evaluate(`(() => { const n = SKY.starCount, b = atob(SKY.stars), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); const dv = new DataView(u.buffer), e = Astro.OBLIQ, ce = Math.cos(e), se = Math.sin(e), out = []; for (let i = 0; i < n; i++) { const o = i * 7, ra = dv.getUint16(o, true) / 65535 * 360 * Math.PI / 180, dec = dv.getInt16(o + 2, true) / 32767 * 90 * Math.PI / 180, mag = dv.getInt16(o + 4, true) / 100; if (mag > 2.5) continue; const x = Math.cos(dec) * Math.cos(ra), y = Math.cos(dec) * Math.sin(ra), z = Math.sin(dec); const d = [x, y * ce + z * se, -y * se + z * ce]; if (d[0] * __sim.obs.up[0] + d[1] * __sim.obs.up[1] + d[2] * __sim.obs.up[2] < 0.15) continue; const p = __sim.projectDir(d); if (!p || p.x < 245 || p.x > 1050 || p.y < 60 || p.y > 770) continue; out.push([+p.x.toFixed(2), +p.y.toFixed(2)]); } return out; })()`);
  const shotRaw = await send('Page.captureScreenshot', { format: 'png' });
  const simg = decodePng(shotRaw.data);
  let hitN = 0, ctrlSum = 0;
  for (const [sx, sy] of expStars) { if (sampleMax(simg, sx, sy, 2) > 45) hitN++; ctrlSum += sampleMax(simg, sx + 14, sy + 12, 2); }
  expect(expStars.length >= 8 && hitN >= Math.ceil(expStars.length * 0.75) && hitN >= 6, `等距/等积投影：星点与 DSO / 行星 / 标签用同一套投影（${hitN}/${expStars.length} 颗亮星落在 JS 投影位置 ±2px；错位对照平均亮度 ${(ctrlSum / expStars.length).toFixed(0)}）`);
  await evaluate('(() => { __sim.S.show = window.__showBak; __sim.S.grid = "horiz"; return 0; })()');
  await sleep(250);
  // 等积投影下滚轮锚点缩放仍然成立
  const apt = await evaluate('(() => { for (const id in window.BODIES) { if (id === "earth") continue; const p = __sim.project(__sim.S.pos[id]); if (!p) continue; if (p.x < 260 || p.x > 1040 || p.y < 80 || p.y > 760) continue; if (__sim.pick(p.x, p.y) === id) return [id, p.x, p.y]; } return null; })()');
  expect(!!apt, '等积投影里找到可锚定的天体：' + JSON.stringify(apt));
  await mouse('mouseWheel', apt[1], apt[2], { deltaX: 0, deltaY: -300 });
  await sleep(350);
  const apt2 = await evaluate(`(() => { const p = __sim.project(__sim.S.pos["${apt[0]}"]); return [p.x, p.y, __sim.skyCam.fov]; })()`);
  expect(Math.hypot(apt2[0] - apt[1], apt2[1] - apt[2]) < 3 && apt2[2] < 70, `等积投影下滚轮仍以指针为锚（漂移 ${Math.hypot(apt2[0] - apt[1], apt2[1] - apt[2]).toFixed(2)} px，视场 ${apt2[2].toFixed(0)}°）`);
  await clickSel('#projseg button[data-proj=stereo]');
  await evaluate('__sim.skyCam.azGoal = Math.PI; __sim.skyCam.altGoal = 0.6; __sim.skyCam.fovGoal = 90; 0');
  await sleep(2600);
  // 夜间模式（红黑）
  await clickSel('#toggles .chip[data-key=night]');
  await sleep(500);
  expect(await evaluate('document.body.classList.contains("night") && __sim.S.show.night'), '夜间模式：整屏转红黑');
  await shot('31-星图-夜间模式');
  await clickSel('#toggles .chip[data-key=night]');
  await sleep(200);
  expect(await evaluate('!document.body.classList.contains("night") && !__sim.S.show.night'), '夜间模式可关闭');
  await sleep(200);
  await setJD('2026-01-15T09:40:00Z');
  await sleep(600);
  sk = await skyRead();
  expect(dg(sk[0]) < -2 && dg(sk[0]) > -8 && sk[3] > 0.9 && sk[1] > 0.1 && sk[1] < 0.6, `北京 17:40 当地：太阳高度 ${dg(sk[0]).toFixed(1)}°，民用晨昏，亮星开始显现`);
  await shot('19-星图-北京黄昏');
  await evaluate('(() => { const s = document.getElementById("loc-preset"); s.value = "13"; s.dispatchEvent(new Event("change")); })()');
  await setJD('2026-01-15T04:00:00Z');
  await sleep(2600);
  sk = await skyRead();
  expect(await evaluate('__sim.S.loc.name + "/" + __sim.S.loc.source') === '悉尼/preset' && dg(sk[0]) > 60 && sk[2] === 1 && sk[1] === 0, `悉尼 2026-01-15 14:00 当地：太阳高度 ${dg(sk[0]).toFixed(1)}°，白昼，看不到星星`);
  await shot('20-星图-悉尼白昼');
  await clickSel('#toggles .chip[data-key=daylight]');
  sk = await skyRead();
  expect(sk[1] === 1 && sk[2] === 0, '关闭“白昼天空”：白天也显示星空');
  await clickSel('#toggles .chip[data-key=daylight]');
  // 自动定位（用 DevTools 模拟上海的位置，并授予定位权限）
  await send('Emulation.setGeolocationOverride', { latitude: 31.2304, longitude: 121.4737, accuracy: 35 });
  let granted = false;
  for (const origin of ['file://', 'file:///']) { try { await send('Browser.grantPermissions', { permissions: ['geolocation'], origin }); granted = true; break; } catch (e) { /* 试下一个 */ } }
  if (!granted) { try { await send('Browser.setPermission', { permission: { name: 'geolocation' }, setting: 'granted', origin: 'file://' }); granted = true; } catch (e) { console.log('  未能预先授权定位：' + e.message); } }
  await clickSel('#loc-gps');
  let located = false;
  for (let i = 0; i < 40 && !located; i++) { located = await evaluate('__sim.S.loc.source === "gps"'); if (!located) await sleep(250); }
  const loc1 = await evaluate('JSON.stringify(__sim.S.loc) + " | " + document.getElementById("loc-status").textContent');
  expect(located && Math.abs(JSON.parse(loc1.split(' | ')[0]).lat - 31.2304) < 1e-3 && Math.abs(JSON.parse(loc1.split(' | ')[0]).lon - 121.4737) < 1e-3, `自动定位（授权=${granted}）：${loc1.slice(0, 90)}`);
  expect(await evaluate('document.getElementById("loc-lat").value + "/" + document.getElementById("loc-lon").value') === '31.2304/121.4737', '定位后经纬度输入框同步更新');
  // 手动输入
  const typeInto = async (sel, text) => { const r = await rectOf(sel); await mouse('mousePressed', r[0] + r[2] / 2, r[1] + r[3] / 2, { clickCount: 3 }); await mouse('mouseReleased', r[0] + r[2] / 2, r[1] + r[3] / 2, { clickCount: 3 }); await send('Input.insertText', { text }); await sleep(100); };
  await typeInto('#loc-lat', '45.8');
  await typeInto('#loc-lon', '-126.5');
  await tapKey('Enter', 'Enter', 13, '\r');
  await sleep(200);
  expect(await evaluate('__sim.S.loc.lat + "/" + __sim.S.loc.lon + "/" + __sim.S.loc.source') === '45.8/-126.5/manual', '手动输入经纬度后按回车生效');
  await typeInto('#loc-lat', '99');
  await clickSel('#loc-apply');
  expect(await evaluate('__sim.S.loc.lat') === 45.8 && (await labelOf('#loc-status')).includes('请输入有效'), '纬度超出范围时拒绝并提示');
  // IP 定位（依赖外网，只记录结果，不作为通过条件）
  await clickSel('#loc-ip');
  let ipDone = false;
  for (let i = 0; i < 100 && !ipDone; i++) { ipDone = await evaluate('__sim.S.loc.source === "ip" || document.getElementById("loc-status").textContent.includes("IP 定位失败")'); if (!ipDone) await sleep(250); }
  console.log('  IP 定位结果：' + (await evaluate('__sim.S.loc.source + " " + JSON.stringify(__sim.S.loc) + " | " + document.getElementById("loc-status").textContent')).slice(0, 160));
  await evaluate('__sim.setLoc(39.9042, 116.4074, "北京", "preset"); __sim.setView("sky"); __sim.S.playing = false; 0');
  await setJD('2026-01-15T14:00:00Z');
  await evaluate('__sim.focusOn("moon"); 0');
  await sleep(400);
  expect((await labelOf('#loc-status')).includes('在地平线下'), '月球在地平线下时只提示、不转动视线');
  await setJD('2026-01-26T12:00:00Z');
  await sleep(300);
  const fovMoon0 = await evaluate('__sim.skyCam.fov');
  await evaluate('__sim.focusOn("moon"); 0');
  await sleep(3200);
  const moonC = await evaluate('(() => { const q = __sim.project(__sim.S.pos.moon); return q ? [q.x, q.y, innerWidth / 2, innerHeight / 2, __sim.skyCam.fov] : null; })()');
  expect(!!moonC && Math.hypot(moonC[0] - moonC[2], moonC[1] - moonC[3]) < 25 && Math.abs(moonC[4] - fovMoon0) < 0.01, `星图聚焦月球：落在画面中心附近（偏差 ${moonC ? Math.hypot(moonC[0] - moonC[2], moonC[1] - moonC[3]).toFixed(0) : '—'} 像素），不自动放大（视场仍 ${moonC ? moonC[4].toFixed(1) : '—'}°）`);
  await shot('21-星图-月球-聚焦不放大');
  await evaluate('__sim.focusOn("moon", true); 0');     // 手动取景（想放大时按“＋ 放大”）
  await sleep(2500);
  await shot('21-星图-月球');
  await evaluate('__sim.select(null); __sim.setView("free"); document.getElementById("btn-now").click(); 0');
  await sleep(800);      // 等一帧把 S.pos 更新到“现在”，下面取火星坐标才对得上

  /* ---------- 缩放：指针锚点、指定天体手动放大、双指 ---------- */
  console.log('缩放：');
  await evaluate('__sim.S.playing = false; __sim.select(null); __sim.setView("free"); __sim.focusOn("sun"); __sim.orbit.goalDist = 5; __sim.orbit.dist = 5; __sim.orbit.offset = [0,0,0]; __sim.orbit.free = false; (() => { const m = __sim.S.pos.mars; __sim.orbit.yaw = __sim.orbit.yawGoal = Math.atan2(m[1], m[0]) + 0.45; __sim.orbit.pitch = __sim.orbit.pitchGoal = 0.5; })(); 0');
  await sleep(1500);
  // 列表滚动：观测地点折叠后，天体列表有独立滚动区
  const sc0 = await evaluate('(() => { const b = document.getElementById("bodylist"); return [b.clientHeight, b.scrollHeight]; })()');
  expect(sc0[1] > sc0[0] + 300, `天体列表有独立滚动区（可见 ${sc0[0]} / 共 ${sc0[1]} px）`);
  await evaluate('document.getElementById("bodylist").scrollTop = 300; 0');
  expect(await evaluate('document.getElementById("bodylist").scrollTop') > 200, '天体列表可以滚动');
  await evaluate('document.getElementById("bodylist").scrollTop = 0; 0');
  // 指向火星滚轮：火星留在原像素并变大，同时成为聚焦 / 缩放目标
  let zq = await evaluate('(() => { const q = __sim.project(__sim.S.pos.mars); return [q.x, q.y, __sim.displayRadius("mars") * q.k]; })()');
  expect(await evaluate(`__sim.pick(${zq[0]}, ${zq[1]})`) === 'mars', '指针落在火星上（缩放前）');
  await mouse('mouseWheel', zq[0], zq[1], { deltaX: 0, deltaY: -300 });
  await sleep(350);
  let zq2 = await evaluate('(() => { const q = __sim.project(__sim.S.pos.mars); return [q.x, q.y, __sim.displayRadius("mars") * q.k, __sim.S.focus, __sim.orbit.goalDist, __sim.orbit.free]; })()');
  expect(Math.hypot(zq2[0] - zq[0], zq2[1] - zq[1]) < 3, `滚轮以指针为锚点：火星停在原像素（漂移 ${Math.hypot(zq2[0] - zq[0], zq2[1] - zq[1]).toFixed(2)} px）`);
  expect(zq2[2] > zq[2] * 1.3, `指向火星滚轮：屏幕上的火星变大 ${(zq2[2] / zq[2]).toFixed(2)} 倍`);
  expect(zq2[3] === 'mars' && zq2[4] < 4 && zq2[5] === true, `指向火星滚轮后，它成为聚焦 / 缩放目标（镜头距离 ${zq2[4].toFixed(2)} AU）`);
  for (let i = 0; i < 16; i++) {
    const q = await evaluate('(() => { const q = __sim.project(__sim.S.pos.mars); return [q.x, q.y]; })()');
    await mouse('mouseWheel', q[0], q[1], { deltaX: 0, deltaY: -300 });
    await sleep(90);
  }
  await sleep(300);
  const zq3 = await evaluate('(() => { const q = __sim.project(__sim.S.pos.mars); return [q.x, q.y, __sim.displayRadius("mars") * q.k]; })()');
  expect(zq3[2] > 8 && Math.hypot(zq3[0] - zq[0], zq3[1] - zq[1]) < 3, `连滚 17 次：火星圆面半径 ${zq3[2].toFixed(0)} px，仍钉在指针处（累计漂移 ${Math.hypot(zq3[0] - zq[0], zq3[1] - zq[1]).toFixed(2)} px）`);
  await shot('23-指向火星滚轮放大');
  // 空白天区：指针下的世界点同样保持不动
  await evaluate('__sim.select(null); __sim.focusOn("sun"); __sim.orbit.goalDist = 5; __sim.orbit.dist = 5; __sim.orbit.offset = [0,0,0]; __sim.orbit.free = false; __sim.orbit.yaw = __sim.orbit.yawGoal = 0.75; __sim.orbit.pitch = __sim.orbit.pitchGoal = 0.55; 0');
  await sleep(1200);
  const ept = await evaluate('(() => { for (let y = 260; y < 700; y += 30) for (let x = 260; x < 1100; x += 30) if (__sim.pick(x, y) === null) return [x, y]; return null; })()');
  expect(!!ept, '找到一处空白天区：' + JSON.stringify(ept));
  const q0 = await evaluate(`(() => { const g = __sim.screenRay(${ept[0]}, ${ept[1]}); const c = __sim.cam; const t = __sim.orbit.dist / g.cos; const q = [c.pos[0] + g.r[0] * t, c.pos[1] + g.r[1] * t, c.pos[2] + g.r[2] * t]; const p = __sim.project(q); return [q, p.x, p.y, p.z]; })()`);
  await mouse('mouseWheel', ept[0], ept[1], { deltaX: 0, deltaY: -300 });
  await sleep(350);
  const q1 = await evaluate(`(() => { const q = ${JSON.stringify(q0[0])}; const p = __sim.project(q); return [p.x, p.y, p.z, __sim.S.focus, __sim.orbit.dist]; })()`);
  expect(Math.hypot(q1[0] - q0[1], q1[1] - q0[2]) < 2, `空白天区滚轮：指针下的世界点仍停在原像素（漂移 ${Math.hypot(q1[0] - q0[1], q1[1] - q0[2]).toFixed(2)} px）`);
  expect(Math.abs(q1[2] / q0[3] - 0.638) < 0.02, `该点深度按滚轮倍率变化（${q0[3].toFixed(2)} → ${q1[2].toFixed(2)} AU）`);
  expect(q1[3] === 'sun', '空白处缩放不改变聚焦天体');
  // 星图：指针所指的天体留在原像素
  await evaluate('__sim.setView("sky"); __sim.S.playing = false; __sim.S.jd = Astro.dateToJD(Date.parse("2026-01-15T14:00:00Z")) + Astro.DT; __sim.setLoc(39.9042, 116.4074, "北京", "preset"); 0');
  await sleep(2600);
  const skt = await evaluate('(() => { for (const id in window.BODIES) { if (id === "earth") continue; const p = __sim.project(__sim.S.pos[id]); if (!p) continue; if (p.x < 250 || p.x > 1050 || p.y < 70 || p.y > 780) continue; if (__sim.pick(p.x, p.y) === id) return [id, p.x, p.y]; } return null; })()');
  expect(!!skt, '星图里找到可锚定的天体：' + JSON.stringify(skt));
  const sf0 = await evaluate('__sim.skyCam.fov');
  await mouse('mouseWheel', skt[1], skt[2], { deltaX: 0, deltaY: -300 });
  await sleep(350);
  const skt2 = await evaluate(`(() => { const p = __sim.project(__sim.S.pos["${skt[0]}"]); return [p.x, p.y, __sim.skyCam.fov]; })()`);
  expect(Math.hypot(skt2[0] - skt[1], skt2[1] - skt[2]) < 3, `星图：指针所指的 ${skt[0]} 留在原像素（漂移 ${Math.hypot(skt2[0] - skt[1], skt2[1] - skt[2]).toFixed(2)} px）`);
  expect(skt2[2] < sf0 * 0.8, `星图视场随滚轮缩小（${sf0.toFixed(0)}° → ${skt2[2].toFixed(1)}°）`);
  // “指定天体手动放大”：下拉选土星 → − / ＋ 朝它缩放；信息面板里也有 − / ＋
  await evaluate('__sim.select(null); __sim.setView("free"); 0');
  await sleep(200);
  await evaluate('(() => { const s = document.getElementById("zoom-body"); s.value = "saturn"; s.dispatchEvent(new Event("change")); })()');
  await sleep(1400);
  const zs = await evaluate('({focus: __sim.S.focus, sel: __sim.S.selected, goal: __sim.orbit.goalDist, d: __sim.orbit.dist})');
  expect(zs.focus === 'saturn' && zs.sel === 'saturn', '“缩放”下拉选土星：选中并聚焦，镜头对到土星');
  await clickSel('#zoom-in');
  const zin = await evaluate('__sim.orbit.goalDist');
  expect(zin < zs.goal * 0.8 && zin > zs.goal * 0.6, `点 “＋”：向土星放大一步（镜头距离 ${zs.goal.toFixed(4)} → ${zin.toFixed(4)} AU）`);
  await clickSel('#zoom-out');
  const zout = await evaluate('__sim.orbit.goalDist');
  expect(Math.abs(zout - zs.goal) < zs.goal * 0.02, `点 “−”：缩小回原距离（${zout.toFixed(4)} AU）`);
  // 按住 “＋” 不放：强度随时间连续放大（不是一次跳到位），松手就停
  const hb = await rectOf('#zoom-in');
  const hx = hb[0] + hb[2] / 2, hy = hb[1] + hb[3] / 2;
  const hz0 = await evaluate('__sim.orbit.goalDist');
  await mouse('mousePressed', hx, hy);
  await sleep(900);
  await mouse('mouseReleased', hx, hy);
  await sleep(250);
  const hz1 = await evaluate('__sim.orbit.goalDist');
  expect(hz1 < hz0 * 0.75 && hz1 > hz0 * 0.3, `按住 “＋” 0.9 秒：随时间连续放大（${hz0.toFixed(4)} → ${hz1.toFixed(4)} AU）`);
  await sleep(450);
  expect(Math.abs((await evaluate('__sim.orbit.goalDist')) - hz1) < hz1 * 0.01, '松开 “＋”：停止缩放');
  await evaluate('__sim.select("earth"); 0');
  await sleep(150);
  await clickSel('#i-zin');
  await sleep(150);
  const ie = await evaluate('({focus: __sim.S.focus, sel: __sim.S.selected, goal: __sim.orbit.goalDist})');
  expect(ie.focus === 'earth' && ie.sel === 'earth' && ie.goal > 0 && ie.goal < 0.001, `信息面板 “＋ 放大”：对到选中的地球并拉近（距离 ${ie.goal.toExponential(2)} AU）`);
  // 双指张开：以双指中点（这里取屏幕中心）为锚点放大
  await evaluate('__sim.select(null); __sim.focusOn("sun"); __sim.orbit.goalDist = 5; __sim.orbit.dist = 5; __sim.orbit.offset = [0,0,0]; __sim.orbit.free = false; __sim.orbit.yaw = __sim.orbit.yawGoal = 0.75; __sim.orbit.pitch = __sim.orbit.pitchGoal = 0.55; 0');
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await sleep(600);
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 600, y: 430, id: 1 }, { x: 800, y: 430, id: 2 }] });
  await sleep(60);
  await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 550, y: 430, id: 1 }, { x: 850, y: 430, id: 2 }] });
  await sleep(60);
  await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 500, y: 430, id: 1 }, { x: 900, y: 430, id: 2 }] });
  await sleep(120);
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(300);
  const pd = await evaluate('__sim.orbit.dist');
  expect(pd < 3.6 && pd > 1.5, `双指张开：以双指中点（屏幕中心）为锚点放大（距离 5 → ${pd.toFixed(2)} AU）`);
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  // 大图（全景）里点行星：不能因为卫星投影和行星几乎重合就选到卫星
  await evaluate('__sim.select(null); __sim.focusOn("sun"); __sim.orbit.goalDist = 5; __sim.orbit.dist = 5; __sim.orbit.offset = [0,0,0]; __sim.orbit.free = false; __sim.orbit.yaw = __sim.orbit.yawGoal = 0.75; __sim.orbit.pitch = __sim.orbit.pitchGoal = 0.55; 0');
  await sleep(1200);
  const picks = await evaluate('(() => { const out = {}; for (const id of ["mercury", "venus", "earth", "mars", "jupiter", "pluto"]) { const p = __sim.project(__sim.S.pos[id]); out[id] = [__sim.pick(p.x, p.y), __sim.pick(p.x + 1.3, p.y - 0.9), __sim.pick(p.x - 2.6, p.y + 1.5)]; } return out; })()');
  expect(Object.keys(picks).every(k => picks[k].every(x => x === k)), '全景大图里点行星（中心 ±3 px）选中的是行星，不是卫星：' + JSON.stringify(picks));
  const mp = await evaluate('(() => { const p = __sim.project(__sim.S.pos.mars); return [p.x, p.y]; })()');
  await mouse('mousePressed', mp[0] + 1.3, mp[1] - 0.9); await mouse('mouseReleased', mp[0] + 1.3, mp[1] - 0.9);
  await sleep(200);
  expect((await evaluate('__sim.S.selected')) === 'mars', '全景里单击火星（略偏中心）：选中的是火星，不是火卫一 / 火卫二');
  await evaluate('__sim.select(null); 0');

  /* ---------- 手机竖屏 ---------- */
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Page.navigate', { url: pathToFileURL(htmlPath).href });
  await waitFor('!!(window.__sim && __sim.ready())', 90000, '手机端就绪');
  await sleep(1200);
  await shot('14-手机-列表');
  expect((await pstate()).join() === 'false,true,false', '手机默认：列表展开、详情收起、时间控制展开');
  const topFit = await evaluate('(() => { const r = document.getElementById("viewmode").getBoundingClientRect(); return r.right <= innerWidth && r.left >= 0; })()');
  expect(topFit, '手机顶部按钮不超出屏幕');
  const vmFit = await evaluate('(() => { const v = document.getElementById("viewmode").getBoundingClientRect(), l = document.getElementById("left").getBoundingClientRect(); return { vb: Math.round(v.bottom), lt: Math.round(l.top), btns: Array.from(document.querySelectorAll("#viewmode button")).map(b => b.textContent + ":" + (b.scrollWidth <= b.clientWidth + 1)) }; })()');
  expect(vmFit.vb <= vmFit.lt + 1 && vmFit.btns.length === 5 && vmFit.btns.every(s => s.endsWith(':true')), '手机“星图”等五个视角按钮完整可见、不被面板压住：' + JSON.stringify(vmFit));
  await evaluate('document.querySelector("#bodylist .it[data-id=jupiter]").scrollIntoView({ block: "nearest" }); 0');   // 列表自己滚动
  await tapSel('#bodylist .it[data-id=jupiter]');
  await sleep(2500);
  await shot('15-手机-木星');
  expect((await pstate()).join() === 'true,false,false' && (await evaluate('__sim.S.selected')) === 'jupiter', '手机点选木星：详情展开、列表自动收起');
  const ov = await evaluate('(() => { const r = document.getElementById("ov").getBoundingClientRect(); const l = document.getElementById("left").getBoundingClientRect(); const i = document.getElementById("info").getBoundingClientRect(); return { w: innerWidth, h: innerHeight, ov: [r.width, r.height], left: [l.left, l.top, l.width, l.height], info: [i.left, i.top, i.width, i.height], scrollW: document.documentElement.scrollWidth }; })()');
  expect(ov.scrollW <= ov.w && ov.left[0] >= 0 && ov.left[0] + ov.left[2] <= ov.w + 1 && ov.info[0] >= 0 && ov.info[0] + ov.info[2] <= ov.w + 1, '手机布局不超出屏幕：' + JSON.stringify(ov));
  const bar = await evaluate('(() => { const b = document.getElementById("bottom").getBoundingClientRect(), r = document.getElementById("right").getBoundingClientRect(), i = document.getElementById("info").getBoundingClientRect(), rr = document.getElementById("right"); return { bar: [b.left, b.top, b.right, b.bottom].map(Math.round), panel: [r.left, r.top, r.right, r.bottom].map(Math.round), info: [i.left, i.top, i.right, i.bottom].map(Math.round), clientH: rr.clientHeight, scrollH: rr.scrollHeight, scrollTop: rr.scrollTop, w: innerWidth, h: innerHeight }; })()');
  expect(bar.bar[1] >= bar.panel[3] - 1 && bar.bar[3] <= bar.h && bar.bar[0] >= 0 && bar.bar[2] <= bar.w, '手机底部控制条不遮挡详情面板：' + JSON.stringify(bar));
  const panelH = bar.panel[3] - bar.panel[1];
  expect(panelH <= bar.h * 0.5, `手机上信息框变矮：${panelH}px（占屏高 ${(panelH / bar.h * 100).toFixed(0)}%）`);
  expect(bar.scrollH > bar.clientH + 20, `手机上信息框可滚动：内容 ${bar.scrollH}px / 可视 ${bar.clientH}px`);
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 600, id: 21 }] });
  for (let k = 1; k <= 8; k++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: 600 - k * 30, id: 21 }] }); await sleep(25); }
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(600);
  const sc1 = await evaluate('document.getElementById("right").scrollTop');
  expect(sc1 > 40, `触屏在信息框里上滑：内容跟着滚动（scrollTop 0 → ${sc1}）`);
  await evaluate('(() => { const r = document.getElementById("right"); r.scrollTop = r.scrollHeight; return r.scrollTop; })()');
  await sleep(300);
  await tapSel('#i-close');
  expect((await pstate()).join() === 'false,true,false' && (await evaluate('__sim.S.selected')) === null, '手机点“关闭”：回到列表');
  await tapSel('#right .ptog');
  expect((await pstate()).join() === 'true,false,false', '手机展开详情：列表自动收起');
  await tapSel('#left .ptog');
  expect((await pstate()).join() === 'false,true,false', '手机展开列表：详情自动收起');
  await tapSel('#bottom .ptog');
  expect((await pstate()).join() === 'false,true,true', '手机收起时间控制');
  await tapSel('#left .ptog');
  expect((await pstate()).every(v => v), '手机：点面板标题“收起”后全部收起');
  await sleep(300);
  await shot('17-手机-全部收起');
  const pills = await evaluate('["left","right","bottom"].map(n => { const b = document.getElementById(n).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); })');
  const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  expect(pills.every(b => b[0] >= 0 && b[2] <= 390 && b[1] >= 0 && b[3] <= 844) && !overlap(pills[0], pills[1]) && !overlap(pills[1], pills[2]) && !overlap(pills[0], pills[2]), '手机全部收起：三个小标签都在屏幕内且互不遮挡：' + JSON.stringify(pills));
  await tapSel('#left .ptog');
  await tapSel('#bottom .ptog');
  expect((await pstate()).join() === 'false,true,false', '手机：再展开列表和时间控制');
  await evaluate('document.querySelector("#bodylist .it[data-id=saturn]").scrollIntoView({ block: "nearest" }); 0');
  await tapSel('#bodylist .it[data-id=saturn]');
  await tapSel('#right .ptog');
  expect((await pstate()).join() === 'true,true,false', '手机：列表和详情都收起后，只剩时间控制');
  await evaluate('__sim.select(null); __sim.setView("sky"); __sim.S.playing = false; __sim.S.jd = Astro.dateToJD(Date.parse("2026-01-15T14:00:00Z")) + Astro.DT; 0');
  await sleep(2800);
  await shot('22-手机-星图');

  /* ---------- 手机横屏（app 强制横屏）：不同比例都要放得下；星图不被面板挤掉 ---------- */
  console.log('手机横屏：');
  for (const [w, h] of [[926, 428], [844, 390], [800, 360], [740, 360], [667, 375], [640, 360]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
    await sleep(400);
    const lf = await evaluate('(() => { const top = document.getElementById("top"); const kids = Array.from(top.children).filter(e => e.offsetParent !== null); const cl = document.getElementById("clock").textContent; const vm = Array.from(document.querySelectorAll("#viewmode button")).map(b => b.textContent + ":" + (b.scrollWidth <= b.clientWidth + 1)); return { right: Math.round(Math.max(...kids.map(e => e.getBoundingClientRect().right))), scrollW: document.documentElement.scrollWidth, vm: vm, clock: cl }; })()');
    expect(lf.scrollW <= w && lf.right <= w + 1 && lf.vm.length === 5 && lf.vm.every(s => s.endsWith(':true')) && /\d{4}-\d{2}-\d{2}/.test(lf.clock) && /\d{2}:\d{2}/.test(lf.clock), `横屏 ${w}×${h}：顶栏放得下 5 个视角按钮 + 完整日期时间（${lf.clock}）；右缘 ${lf.right}/${w}`);
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
  await sleep(350);
  await tapSel('#left .ptog');                    // 先展开左面板，看进星图时会不会自动收起
  await sleep(300);
  await evaluate('__sim.setView("sky"); __sim.S.playing = false; 0');
  await sleep(900);
  const hl = await evaluate('(() => { const r = (id) => document.getElementById(id).getBoundingClientRect(); const L = r("left"), R = r("right"), T = r("top"), B = r("bottom"); return { view: __sim.S.view, left: __sim.panels.left, right: __sim.panels.right, bottom: __sim.panels.bottom, lw: Math.round(L.width), lh: Math.round(L.height), rw: Math.round(R.width), rh: Math.round(R.height), topB: Math.round(T.bottom), botT: Math.round(B.top) }; })()');
  expect(hl.view === 'sky' && hl.left === true && hl.right === true && hl.bottom === false, '手机横屏进星图：左右面板自动收成小标签（不再挤住星图）');
  expect(hl.lw < 200 && hl.rw < 200 && hl.topB < hl.botT, `手机横屏星图：星图区域完整露出（左右标签 ${hl.lw}/${hl.rw}px，星图纵向 ${hl.topB}→${hl.botT}）`);
  await shot('43-手机横屏-星图');
  await tapSel('#left .ptog');
  await sleep(350);
  expect((await evaluate('__sim.panels.left')) === false, '手机横屏星图：点小标签仍可展开左面板');
  await shot('44-手机横屏-星图-展开左面板');
  await tapSel('#left .ptog');
  await sleep(200);
  await send('Emulation.setDeviceMetricsOverride', { width: 568, height: 320, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  const tiny = await evaluate('(() => { const r = (id) => document.getElementById(id).getBoundingClientRect(); const L = r("left"), R = r("right"), T = r("top"), B = r("bottom"); const ov = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; return { scrollW: document.documentElement.scrollWidth, top: Math.round(T.bottom), bottomTop: Math.round(B.top), lb: Math.round(L.bottom), rb: Math.round(R.bottom), overlap: ov(L, B) || ov(R, B) || ov(T, B), clock: document.getElementById("clock").textContent }; })()');
  expect(tiny.scrollW <= 568 && !tiny.overlap && tiny.lb <= tiny.bottomTop + 1 && tiny.rb <= tiny.bottomTop + 1 && /\d{2}:\d{2}/.test(tiny.clock), '小屏横屏 568×320：面板 / 时间条不互相压住（左底 ' + tiny.lb + '，右底 ' + tiny.rb + '，时间条顶 ' + tiny.bottomTop + '）');
  await shot('45-手机横屏-小屏568x320');

  /* ---------- 土星扁率：只压一次（flat，不是 flat²）+ 赤道半径 eqR（不是平均半径） ---------- */
  console.log('土星扁率：');
  await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 860, deviceScaleFactor: 1, mobile: false });
  await sleep(400);
  await evaluate('__sim.setView("free"); __sim.S.playing = false; __sim.select("saturn"); __sim.focusOn("saturn", true); 0');
  await sleep(1600);
  await evaluate('(() => { const q = __sim.S.pos.saturn, l = Math.hypot(q[0], q[1], q[2]); __sim.orbit.yawGoal = Math.atan2(-q[1], -q[0]); __sim.orbit.pitchGoal = Math.asin(-q[2] / l); __sim.select(null); return 0; })()');
  await evaluate('(() => { window.__showBak3 = Object.assign({}, __sim.S.show); __sim.S.show.labels = false; __sim.S.show.constellations = false; __sim.S.show.dsos = false; __sim.S.show.milkyway = false; __sim.S.show.ecliptic = false; __sim.S.show.orbits = false; return 0; })()');
  await sleep(2400);
  const sg = await evaluate('(() => { const b = window.BODIES.saturn, p = __sim.project(__sim.S.pos.saturn), pole = __sim.S.rot.saturn[2], cb = __sim.cam.back; const c = Math.abs(pole[0] * cb[0] + pole[1] * cb[1] + pole[2] * cb[2]); const eq = b.radius * 3 / (3 - b.flat); const ratio = Math.sqrt(c * c + (1 - b.flat) * (1 - b.flat) * (1 - c * c)); const aPx = eq / window.Astro.AU_KM * p.k; return { cx: p.x, cy: p.y, aPx: aPx, ratio: ratio, hExp: 2 * aPx * ratio, flat: b.flat, c: c }; })()');
  const sh2 = await send('Page.captureScreenshot', { format: 'png' });
  const simg2 = decodePng(sh2.data);
  const colX2 = Math.round(sg.cx);
  let yt2 = Math.round(sg.cy); while (yt2 > 0 && simg2.out[yt2 * simg2.w + colX2] > 50) yt2--;
  let yb2 = Math.round(sg.cy); while (yb2 < simg2.h - 1 && simg2.out[yb2 * simg2.w + colX2] > 50) yb2++;
  const h2 = yb2 - yt2 - 1;
  const h2Double = 2 * sg.aPx * Math.sqrt(sg.c * sg.c + Math.pow(1 - sg.flat, 4) * (1 - sg.c * sg.c));
  expect(Math.abs(h2 - sg.hExp) < 4 && Math.abs(h2 - h2Double) > 6, `土星正照圆面高 ${h2}px ≈ 理论 ${sg.hExp.toFixed(1)}px（扁率 ${(sg.flat * 100).toFixed(2)}% 只压一次；压两次的话只有 ${h2Double.toFixed(1)}px）`);
  const aMeas = h2 / (2 * sg.ratio);
  expect(Math.abs(aMeas - sg.aPx) < 2, `土星横向用赤道半径 eqR：测得 a=${aMeas.toFixed(1)}px ≈ ${sg.aPx.toFixed(1)}px（平均半径只有 ${(sg.aPx / (3 / (3 - sg.flat))).toFixed(1)}px）`);
  await shot('46-土星-正照-扁率修正后');
} catch (e) {
  problem('脚本错误：' + (e.stack || e.message));
  exitCode = 1;
} finally {
  try { ws && ws.close(); } catch (e) { /* 忽略 */ }
  try { spawn('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch (e) { proc.kill(); }
  await sleep(800);
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* 忽略 */ }
}
if (problems.length) { console.error('发现问题：\n - ' + problems.join('\n - ') + '\n' + [...seen].map(([k, n]) => `   ${n} 次：${k.slice(0, 100)}`).join('\n')); process.exit(1); }
console.log('浏览器验证通过，没有脚本错误');
process.exit(exitCode);
