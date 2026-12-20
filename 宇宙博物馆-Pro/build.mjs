// 太阳系模拟器 Pro（Windows 桌面版）的打包脚本：
// 把 src + sky/dso/minor 数据打进单文件 HTML；贴图不内嵌，改为指向 exe 同目录的 prodata/tex/。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
let html = read('src/index.html');

const sky = JSON.parse(read('assets/sky.json'));
const dso = JSON.parse(read('assets/dso.json'));

// assets/tex 只是贴图文件名清单（实体在 prodata/tex）。仓库源码不含 assets/tex → 自动回退到 prodata/tex
const texDir = fs.existsSync(path.join(root, 'assets', 'tex')) ? path.join(root, 'assets', 'tex') : path.join(root, 'prodata', 'tex');
if (!fs.existsSync(texDir)) throw new Error('找不到贴图目录：assets/tex 或 prodata/tex');
const assets = {};
for (const f of fs.readdirSync(texDir).sort()) {
  const ext = path.extname(f);
  if (!/^\.(jpg|jpeg|png)$/i.test(ext)) continue;
  assets[path.basename(f, ext)] = 'prodata/tex/' + f;
}

const put = (tag, code) => {
  if (!html.includes(`/*__${tag}__*/`)) throw new Error('模板里找不到占位符：' + tag);
  if (code.includes('</script')) throw new Error(tag + ' 里含 </script>，不能内嵌');
  html = html.replace(`/*__${tag}__*/`, () => code);
};
put('SKY', 'window.SKY=' + JSON.stringify(sky) + ';');
put('DSO', 'window.DSO=' + JSON.stringify(dso) + ';');
put('ASSETS', 'window.ASSETS=' + JSON.stringify(assets) + ';');
put('MINOR', 'window.MINOR=' + read('prodata/minor.json') + ';');
put('BODYIMG', 'window.BODY_IMG=' + read('prodata/bodyimg.json') + ';');
put('CRAFT', 'window.CRAFT=' + read('prodata/craft.json') + ';');
put('CHRON', 'window.CHRON=' + read(fs.existsSync(path.join(root, 'prodata', 'chron2.json')) ? 'prodata/chron2.json' : 'prodata/chron.json') + ';');
put('ASTRO', read('src/astro.js'));
put('BODIES', read('src/bodies.js'));
put('GL', read('src/gl.js'));
put('TZ', read('src/tzdata.js'));
put('APP', read('src/app.js'));
put('LAB', read('src/lab.js'));
put('DSO2', 'window.DSO2=' + read('prodata/dso2.json') + ';');
put('DSOIMG', 'window.DSOIMG=' + read('prodata/dsoimg.json') + ';');
put('STARSN', 'window.STARSN=' + read('prodata/stars_named.json') + ';');
put('STARSPEC', 'window.STARSPEC=' + read('prodata/star_spectra.json') + ';');
put('STARXP', 'window.STARXP=' + read('prodata/star_xp.json') + ';');
put('GALAXY', read('src/galaxy.js'));
put('GALLERY', read('src/gallery.js'));
put('PHENOMENA', read('src/phenomena.js'));

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist', '太阳系模拟器.html');
fs.writeFileSync(out, html);
console.log(`已生成 ${out}  ${(fs.statSync(out).size / 1048576).toFixed(2)} MB（外置贴图 ${Object.keys(assets).length} 张）`);
