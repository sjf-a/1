// 无 WebGL 时的回退路径检查：禁用 3D API 打开成品，确认仍能就绪、界面可用、绘制没有报错，并截图。
// 用法：node test/fallback.mjs [截图输出目录] [调试端口]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = process.argv[2] || path.join(root, 'shots');
const port = process.argv[3] || '9361';
const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile = path.join(os.tmpdir(), 'solar-nogl-' + process.pid);
fs.mkdirSync(outDir, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--window-size=1400,860', '--no-first-run',
  '--disable-3d-apis', 'about:blank'], { stdio: 'ignore' });
async function getWsUrl() {
  for (let i = 0; i < 75; i++) {
    try { const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const page = list.find(t => t.type === 'page'); if (page) return page.webSocketDebuggerUrl; } catch (e) { /* 等 */ }
    await sleep(200);
  }
  throw new Error('Chrome 调试端口没有响应');
}
const problems = [];
let ws, nextId = 0;
const pending = new Map();
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++nextId; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async expression => { const r = await send('Runtime.evaluate', { expression, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400)); return r.result.value; };
try {
  ws = new WebSocket(await getWsUrl());
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('WebSocket 连接失败')); });
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id) { const p = pending.get(m.id); pending.delete(m.id); if (m.error) p.rej(new Error(m.error.message)); else p.res(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') problems.push('异常：' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') problems.push('console.error：' + m.params.args.map(a => a.value ?? a.description).join(' '));
  };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 860, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: pathToFileURL(path.join(root, 'dist', '太阳系模拟器.html')).href });
  let ready = false;
  for (let i = 0; i < 300 && !ready; i++) { ready = await evaluate('!!(window.__sim && __sim.ready())'); if (!ready) await sleep(200); }
  if (!ready) problems.push('回退模式下没有就绪');
  console.log('WebGL 可用：', await evaluate('__sim.hasGL'));
  await sleep(1200);
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(outDir, '20-无WebGL回退.png'), Buffer.from(r.data, 'base64'));
  console.log('截图', path.join(outDir, '20-无WebGL回退.png'));
  await evaluate('__sim.select("earth"); __sim.focusOn("earth"); 0');
  await sleep(2500);
  const p = await evaluate('(() => { const q = __sim.project(__sim.S.pos.earth); return [Math.round(q.x), Math.round(q.y)]; })()');
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: p[0], y: p[1], button: 'left', buttons: 1, clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p[0], y: p[1], button: 'left', buttons: 0, clickCount: 1 });
  await sleep(300);
  const sel = await evaluate('__sim.S.selected');
  if (sel !== 'earth') problems.push('回退模式下点选失败：' + sel);
  const r2 = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(outDir, '21-无WebGL回退-地球.png'), Buffer.from(r2.data, 'base64'));
  console.log('截图', path.join(outDir, '21-无WebGL回退-地球.png'), '选中：', sel);
} catch (e) { problems.push('脚本错误：' + (e.stack || e.message)); } finally {
  try { ws && ws.close(); } catch (e) { /* 忽略 */ }
  try { spawn('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch (e) { proc.kill(); }
  await sleep(800);
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* 忽略 */ }
}
if (problems.length) { console.error('发现问题：\n - ' + problems.join('\n - ')); process.exit(1); }
console.log('回退模式验证通过');
process.exit(0);
