// 把源码和资源打包成一个可以直接双击打开的 HTML 文件。
// 用法：node build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
let html = read('src/index.html');

const sky = JSON.parse(read('assets/sky.json'));
const dso = JSON.parse(read('assets/dso.json'));
const mime = { '.jpg': 'image/jpeg', '.png': 'image/png' };
const texDir = path.join(root, 'assets', 'tex');
const assets = {};
for (const f of fs.readdirSync(texDir).sort()) {
  const ext = path.extname(f);
  if (!mime[ext]) continue;
  assets[path.basename(f, ext)] = `data:${mime[ext]};base64,` + fs.readFileSync(path.join(texDir, f)).toString('base64');
}

const put = (tag, code) => {
  if (!html.includes(`/*__${tag}__*/`)) throw new Error('模板里找不到占位符 ' + tag);
  if (code.includes('</script')) throw new Error(tag + ' 里含有 </script>，不能内联');
  html = html.replace(`/*__${tag}__*/`, () => code);
};
put('SKY', 'window.SKY=' + JSON.stringify(sky) + ';');
put('DSO', 'window.DSO=' + JSON.stringify(dso) + ';');
put('ASSETS', 'window.ASSETS=' + JSON.stringify(assets) + ';');
put('ASTRO', read('src/astro.js'));
put('BODIES', read('src/bodies.js'));
put('GL', read('src/gl.js'));
put('TZ', read('src/tzdata.js'));
put('APP', read('src/app.js'));

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist', '太阳系模拟器.html');
fs.writeFileSync(out, html);
console.log(`已生成 ${out}  ${(fs.statSync(out).size / 1048576).toFixed(2)} MB（纹理 ${Object.keys(assets).length} 张）`);
