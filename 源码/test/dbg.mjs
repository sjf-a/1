// 调试用：打开成品，执行一段 JS 表达式并打印结果。
// 用法：node test/dbg.mjs "<表达式>" [等待毫秒]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const readArg = v => (v && v[0] === '@' ? fs.readFileSync(v.slice(1), 'utf8') : v);
const expr = readArg(process.argv[2]) || '1';
const wait = parseInt(process.argv[3] || '1500', 10);
const port = process.argv[4] || '9352';
const pre = readArg(process.argv[5]) || '';
const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile = path.join(os.tmpdir(), 'solar-dbg-' + process.pid);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--window-size=1400,860', '--no-first-run',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' });
async function getWsUrl() {
  for (let i = 0; i < 75; i++) {
    try { const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const page = list.find(t => t.type === 'page'); if (page) return page.webSocketDebuggerUrl; } catch (e) { /* 等 */ }
    await sleep(200);
  }
  throw new Error('Chrome 调试端口没有响应');
}
let ws, nextId = 0;
const pending = new Map();
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++nextId; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async expression => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 600)); return r.result.value; };
try {
  ws = new WebSocket(await getWsUrl());
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('WebSocket 连接失败')); });
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id) { const p = pending.get(m.id); pending.delete(m.id); if (m.error) p.rej(new Error(m.error.message)); else p.res(m.result); } else if (m.method === 'Runtime.exceptionThrown') console.error('页面异常：', m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 860, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: pathToFileURL(path.join(root, 'dist', '太阳系模拟器.html')).href });
  for (let i = 0; i < 300; i++) { if (await evaluate('!!(window.__sim && __sim.ready())')) break; await sleep(200); }
  if (pre) await evaluate(pre);
  await sleep(wait);
  console.log(JSON.stringify(await evaluate(expr), null, 1));
} catch (e) { console.error('出错：', e.message); } finally {
  try { ws && ws.close(); } catch (e) { /* 忽略 */ }
  try { spawn('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch (e) { proc.kill(); }
  await sleep(600);
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* 忽略 */ }
}
process.exit(0);
