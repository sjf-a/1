/* 太阳系模拟器 · WebGL 渲染器
 * 负责：银河与恒星背景、星座连线、轨道线、小行星带点、行星/卫星球体（纹理 + 光照 + 大气 + 环影）、
 * 土星环（按光学厚度计算明暗与行星投影）、太阳与辉光。
 * 所有位置都以“相对相机的偏移”在 CPU 上用双精度算好再上传，避免单精度抖动。
 */
(function (root) {
'use strict';

var SH = {};

/* ---- 星图投影（球极 / 等距 / 等积）的着色器公共片段 ----
 * uSkyProj: 0 普通透视（走原来的矩阵路径） 1 球极 2 等距 3 等积
 * 顶点着色器用 skyNdc（视空间方向 → NDC）；片元着色器用 skyDirFromNdc（NDC → 世界方向）。
 */
var SKY_FWD = [
  'uniform float uSkyProj;',
  'uniform vec2 uSkyTan;',          // (tanX, tanY)
  'vec2 skyNdc(vec3 l) {',          // l: 视空间方向，z 为前向分量
  '  float L = length(l);',
  '  if (L < 1e-9) return vec2(0.0);',
  '  vec3 d = l / L;',
  '  float th = atan(length(d.xy), d.z);',   // 不用 acos(d.z)：极小角（放大后的天体）时 float32 的 d.z≈1 会丢精度，θ 乱跳 → 星爆
  '  float t = uSkyTan.y;',
  '  float a = uSkyTan.x / t;',
  '  float rho;',
  '  if (uSkyProj < 1.5) {',
  '    float tq = t / (sqrt(1.0 + t * t) + 1.0);',
  '    rho = tan(th * 0.5) / tq;',
  '  } else if (uSkyProj < 2.5) {',
  '    rho = th / atan(t);',
  '  } else {',
  '    float sq = sqrt(max(0.0, (1.0 - 1.0 / sqrt(1.0 + t * t)) * 0.5));',
  '    rho = sin(th * 0.5) / sq;',
  '  }',
  '  float s = sin(th);',
  '  float q = s > 1e-6 ? rho / s : 1.0;',
  '  return vec2(d.x * q / a, d.y * q);',
  '}',
  ''
].join('\n');
var SKY_INV = [
  'uniform float uSkyProj;',
  'vec3 skyDirFromNdc(vec2 ndc) {',
  '  float ty = uTan.y, ax = uTan.x / uTan.y;',
  '  float q = length(vec2(ndc.x * ax, ndc.y));',
  '  float th;',
  '  if (uSkyProj < 0.5) th = atan(q * ty);',
  '  else if (uSkyProj < 1.5) { float tq = ty / (sqrt(1.0 + ty * ty) + 1.0); th = 2.0 * atan(q * tq); }',
  '  else if (uSkyProj < 2.5) th = q * atan(ty);',
  '  else { float sq = sqrt(max(0.0, (1.0 - 1.0 / sqrt(1.0 + ty * ty)) * 0.5)); th = 2.0 * asin(clamp(q * sq, 0.0, 1.0)); }',
  '  vec2 u = q > 1e-7 ? vec2(ndc.x * ax, ndc.y) / q : vec2(0.0);',
  '  float st = sin(th);',
  '  return uInvView * vec3(st * u.x, st * u.y, -cos(th));',
  '}',
  ''
].join('\n');

SH.planetVS = [SKY_FWD,
  'attribute vec3 aPos;',
  'uniform mat4 uMVP;',
  'uniform mat4 uVM;',             // 视图 × 模型：星图非透视投影下用它取相对相机的视空间位置
  'uniform mat3 uRot;',
  'uniform float uFlat;',
  'varying vec3 vObj;',
  'varying vec3 vN;',
  'void main() {',
  '  vObj = aPos;',
  '  vN = uRot * normalize(vec3(aPos.x, aPos.y, aPos.z / uFlat));',   // 扁球法线：z 已由模型矩阵乘过 uFlat（只压一次）
  '  if (uSkyProj > 0.5) {',
  '    vec4 rel = uVM * vec4(aPos, 1.0);',
  '    gl_Position = vec4(skyNdc(vec3(rel.x, rel.y, -rel.z)), 0.0, 1.0);',
  '  } else {',
  '    gl_Position = uMVP * vec4(aPos, 1.0);',
  '  }',
  '}'
].join('\n');

SH.planetFS = [
  'uniform sampler2D uTex, uNight, uClouds, uSpec, uRing;',
  'uniform vec3 uL;',            // 指向太阳的单位向量（世界坐标）
  'uniform vec3 uCamRel;',       // 相机相对天体中心的位置
  'uniform float uRadius;',      // 显示半径（AU）
  'uniform vec4 uAtmo;',         // 大气辉光颜色与强度
  'uniform vec4 uHaze;',         // 雾霾颜色与浓度
  'uniform vec4 uParams;',       // x 洛梅尔–塞利格占比, y 环境光, z 亮度, w 是否地球
  'uniform float uCloudShift;',
  'uniform float uHasRing;',
  'uniform vec3 uRingN;',
  'uniform vec2 uRingR;',
  'varying vec3 vObj;',
  'varying vec3 vN;',
  'void main() {',
  '  vec3 N = normalize(vN);',
  '  vec3 V = normalize(uCamRel - N * uRadius);',
  '  float mu0 = dot(N, uL);',
  '  float mu = max(dot(N, V), 0.0);',
  '  vec3 o = normalize(vObj);',
  '  vec2 uv = vec2(atan(o.y, o.x) / 6.2831853 + 0.5, 0.5 - asin(clamp(o.z, -1.0, 1.0)) / 3.14159265);',
  '  #ifdef GL_OES_standard_derivatives',
  '  vec2 uvB = vec2(fract(uv.x + 0.5) - 0.5, uv.y);',
  '  float gUsed = max(abs(dFdx(uv.x)), abs(dFdy(uv.x)));',
  '  float gTrue = min(gUsed, max(abs(dFdx(uvB.x)), abs(dFdy(uvB.x))));',
  '  float bias = log2(max(gTrue, 1e-9) / max(gUsed, 1e-9));',     // 经度接缝处导数突跳会让 mipmap 选到最模糊的层级，这里用偏置纠正
  '  #endif',
  '  #ifndef GL_OES_standard_derivatives',
  '  float bias = 0.0;',
  '  #endif',
  '  vec3 base = pow(texture2D(uTex, uv, bias).rgb, vec3(2.2));',
  '  float lambert = max(mu0, 0.0);',
  '  float ls = mu0 > 0.0 ? min(2.0 * mu0 / (mu0 + mu + 0.0001), 1.3) : 0.0;',
  '  float diff = mix(lambert, ls, uParams.x);',
  '  diff *= mix(1.0, smoothstep(-0.10, 0.22, mu0), uAtmo.w);',          // 有大气的天体晨昏线更柔和
  '  float light = uParams.y + diff;',
  '  vec3 col;',
  '  if (uParams.w > 0.5) {',
  '    float cl = texture2D(uClouds, vec2(uv.x + uCloudShift, uv.y)).r;',
  '    float water = texture2D(uSpec, uv).r;',
  '    col = mix(base, vec3(0.93), cl * 0.95) * light;',
  '    vec3 H = normalize(uL + V);',
  '    col += vec3(1.0, 0.96, 0.88) * pow(max(dot(N, H), 0.0), 60.0) * water * (1.0 - cl) * 0.6 * step(0.0, mu0);',
  '    vec3 night = pow(texture2D(uNight, uv).rgb, vec3(2.2)) * 1.5;',
  '    col += night * (1.0 - smoothstep(-0.15, 0.05, mu0)) * (1.0 - 0.85 * cl);',
  '  } else {',
  '    col = base * light * uParams.z;',
  '    col = mix(col, uHaze.rgb * light, uHaze.a);',
  '  }',
  '  col += uAtmo.rgb * uAtmo.w * pow(1.0 - mu, 3.5) * smoothstep(-0.15, 0.3, mu0) * 0.9;',
  '  if (uHasRing > 0.5) {',                                              // 环在行星表面投下的影子
  '    vec3 p = N * uRadius;',
  '    float dn = dot(uL, uRingN);',
  '    float t = -dot(p, uRingN) / dn;',
  '    if (t > 0.0) {',
  '      float rr = length(p + t * uL) / uRadius;',
  '      if (rr > uRingR.x && rr < uRingR.y) {',
  '        float tau = texture2D(uRing, vec2((rr - uRingR.x) / (uRingR.y - uRingR.x), 0.5)).a * 3.0;',
  '        col *= 1.0 - 0.92 * (1.0 - exp(-tau / max(abs(dn), 0.02)));',
  '      }',
  '    }',
  '  }',
  '  gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);',
  '}'
].join('\n');

SH.sunFS = [
  'uniform vec3 uCamRel;',
  'uniform float uRadius;',
  'uniform float uTime;',
  'varying vec3 vObj;',
  'varying vec3 vN;',
  'float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }',
  'float noise(vec3 x) {',
  '  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);',
  '  return mix(mix(mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),',
  '             mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);',
  '}',
  'void main() {',
  '  vec3 N = normalize(vN);',
  '  vec3 V = normalize(uCamRel - N * uRadius);',
  '  float mu = max(dot(N, V), 0.0);',
  '  float limb = 0.35 + 0.65 * pow(mu, 0.55);',                             // 临边昏暗
  '  vec3 p = normalize(vObj);',
  '  float n = noise(p * 14.0 + vec3(0.0, uTime * 0.15, 0.0)) * 0.6 + noise(p * 31.0 - vec3(uTime * 0.2)) * 0.4;',   // 米粒组织
  '  vec3 col = mix(vec3(1.0, 0.60, 0.20), vec3(1.0, 0.96, 0.82), limb * (0.75 + 0.25 * n)) * (0.9 + 0.2 * n);',
  '  gl_FragColor = vec4(col, 1.0);',
  '}'
].join('\n');

SH.ringVS = [SKY_FWD,
  'attribute vec3 aPos;',
  'uniform mat4 uMVP;',
  'uniform mat4 uVM;',
  'uniform mat3 uRot;',
  'uniform float uRadius;',
  'uniform vec2 uRingR;',
  'varying vec3 vRel;',
  'void main() {',
  '  vRel = uRot * aPos * (uRadius * uRingR.y / 2.4);',      // 相对行星中心的偏移（网格半径 1~2.4，外缘对应环的外半径）
  '  if (uSkyProj > 0.5) {',
  '    vec4 rel = uVM * vec4(aPos, 1.0);',
  '    gl_Position = vec4(skyNdc(vec3(rel.x, rel.y, -rel.z)), 0.0, 1.0);',
  '  } else {',
  '    gl_Position = uMVP * vec4(aPos, 1.0);',
  '  }',
  '}'
].join('\n');

SH.ringFS = [
  'uniform sampler2D uRing;',
  'uniform vec2 uRingR;',
  'uniform vec3 uRingN;',
  'uniform vec3 uL;',
  'uniform vec3 uCamRel;',
  'uniform float uRadius;',
  'uniform mat3 uRot;',
  'uniform float uFlat;',
  'varying vec3 vRel;',
  'void main() {',
  '  vec3 cl = vec3(dot(uRot[0], uCamRel), dot(uRot[1], uCamRel), dot(uRot[2], uCamRel));',   // 相机相对行星中心，转到本体局部坐标
  '  vec3 pl = vec3(dot(uRot[0], vRel), dot(uRot[1], vRel), dot(uRot[2], vRel));',
  '  vec3 sc = vec3(uRadius, uRadius, uRadius * uFlat);',
  '  cl /= sc; pl /= sc;',
  '  vec3 ru = normalize(cl - pl);',                                                           // 从环像素指向相机（单位向量）
  '  float rp = dot(pl, ru);',
  '  float rq = rp * rp - dot(pl, pl) + 1.0;',                                                   // 射线与椭球求交的判别式（量级 O(1)，避免远景 float32 相消）
  '  if (rq > 0.0 && (-rp - sqrt(rq)) > 0.0) discard;',                                          // 环像素到相机之间被行星挡住 → 丢弃（深度在远景已量化，不能靠深度测试）
  '  float rr = length(vRel) / uRadius;',
  '  if (rr < uRingR.x) discard;',   // 网格内缘比环的内半径小一点，uv<0 会绕回外圈采样（画出一圈假的细环）→ 丢掉
  '  vec4 t = texture2D(uRing, vec2((rr - uRingR.x) / (uRingR.y - uRingR.x), 0.5));',
  '  float tau = t.a * 3.0;',                                               // 贴图 alpha 通道存的是 光学厚度/3
  '  if (tau < 0.0015) discard;',
  '  vec3 V = normalize(uCamRel - vRel);',
  '  float mu0 = abs(dot(uL, uRingN)), mu = abs(dot(V, uRingN));',
  '  float same = step(0.0, dot(uL, uRingN) * dot(V, uRingN));',            // 相机与太阳是否在环的同一侧
  '  float a0 = 1.0 / max(mu0, 0.02), a1 = 1.0 / max(mu, 0.02);',
  '  float alpha = 1.0 - exp(-tau * a1);',
  '  float lit = (1.0 - exp(-tau * (a0 + a1))) * (mu0 / (mu0 + mu)) * 1.5;', // 受光面：单次散射近似
  '  float dark = 0.5 * exp(-tau * a0) * (1.0 - exp(-tau * a1)) + 0.1 * alpha;',   // 背光面：厚环发暗、薄环透光
  '  float I = mix(dark, lit, same);',
  '  float b = dot(vRel, uL), c = dot(vRel, vRel) - uRadius * uRadius;',    // 行星在环面上的影子
  '  float shadow = b < 0.0 ? smoothstep(0.0, uRadius * uRadius * 0.03, b * b - c) : 0.0;',
  '  vec3 col = sqrt(clamp(t.rgb * t.rgb * I * (1.0 - shadow), 0.0, 1.0));',
  '  gl_FragColor = vec4(col * alpha, alpha);',
  '}'
].join('\n');

SH.quadVS = [
  'attribute vec2 aQuad;',
  'uniform mat4 uMVP;',
  'varying vec2 vQ;',
  'void main() {',
  '  vQ = aQuad;',
  '  gl_Position = uMVP * vec4(aQuad, 0.0, 1.0);',
  '}'
].join('\n');

SH.glowFS = [
  'uniform float uStrength;',
  'varying vec2 vQ;',
  'void main() {',
  '  float d = length(vQ);',
  '  float g = (exp(-d * 4.5) * 0.5 + exp(-d * 14.0) * 0.6) * smoothstep(1.0, 0.6, d);',
  '  gl_FragColor = vec4(vec3(1.0, 0.80, 0.50) * g * uStrength, 1.0);',
  '}'
].join('\n');

SH.skyVS = [
  'attribute vec2 aQuad;',
  'varying vec2 vNdc;',
  'void main() {',
  '  vNdc = aQuad;',
  '  gl_Position = vec4(aQuad, 0.9999, 1.0);',
  '}'
].join('\n');

SH.skyFS = [
  'uniform mat3 uInvView;',
  'uniform vec2 uTan;',
  'uniform vec2 uObliq;',
  'uniform sampler2D uTex;',
  'uniform float uK;',
  'varying vec2 vNdc;',
  SKY_INV,
  'void main() {',
  '  vec3 d = skyDirFromNdc(vNdc);',
  '  vec3 eq = vec3(d.x, d.y * uObliq.x - d.z * uObliq.y, d.y * uObliq.y + d.z * uObliq.x);',   // 黄道 → 赤道
  '  vec2 uv = vec2(atan(eq.y, eq.x) / 6.2831853 + 0.5, 0.5 - asin(clamp(eq.z, -1.0, 1.0)) / 3.14159265);',
  '  float g = texture2D(uTex, uv).r;',
  '  gl_FragColor = vec4(vec3(0.50, 0.56, 0.74) * g * uK, 1.0);',
  '}'
].join('\n');

SH.starmapFS = [
  'uniform mat3 uInvView;',
  'uniform vec2 uTan;',
  'uniform vec2 uObliq;',
  'uniform sampler2D uTex;',
  'uniform float uK;',
  'varying vec2 vNdc;',
  SKY_INV,
  'void main() {',
  '  vec3 d = skyDirFromNdc(vNdc);',
  '  vec3 eq = vec3(d.x, d.y * uObliq.x - d.z * uObliq.y, d.y * uObliq.y + d.z * uObliq.x);',
  '  vec2 uv = vec2(atan(eq.y, eq.x) / 6.2831853 + 0.5, 0.5 - asin(clamp(eq.z, -1.0, 1.0)) / 3.14159265);',
  '  vec3 c = texture2D(uTex, uv).rgb;',
  '  gl_FragColor = vec4(c * uK, 1.0);',
  '}'
].join('\n');

/* 星图模式的地平与天空：地平线以下画成地面；以上叠加白昼 / 晨昏的天空颜色（加色混合） */
SH.groundFS = [
  'uniform mat3 uInvView;',
  'uniform vec2 uTan;',
  'uniform vec3 uUp;',
  'uniform vec3 uSunDir;',
  'uniform vec4 uParams;',      // x 白昼程度, y 晨昏程度, z 是否画地平线, w 是否画地面
  'uniform float uGAlpha;',     // 地面不透明度（1=实心，<1=半透明，能透出地平线下的星）
  'varying vec2 vNdc;',
  SKY_INV,
  'void main() {',
  '  vec3 d = skyDirFromNdc(vNdc);',
  '  float c = dot(d, uUp);',
  '  float e = asin(clamp(c, -1.0, 1.0));',
  '  float line = exp(-abs(e) * 400.0) * uParams.z;',
  '  vec3 lineCol = vec3(1.0, 0.28, 0.20);',      // 地平圈用红色，方便一眼认出
  '  if (c < 0.0) {',
  '    if (uParams.w < 0.5) discard;',
  '    vec3 g = mix(vec3(0.020, 0.025, 0.032), vec3(0.25, 0.27, 0.22), uParams.x);',
  '    g += vec3(0.34, 0.18, 0.09) * uParams.y * exp(e * 12.0) * 0.6;',
  '    g *= 0.65 + 0.35 * smoothstep(-0.6, 0.0, e);',
  '    gl_FragColor = vec4(g * uGAlpha + lineCol * line, max(uGAlpha, line));',   // 半透地面：颜色乘 alpha（blend 为 ONE, ONE_MINUS_SRC_ALPHA），地平线仍保持不透明
  '  } else {',
  '    float h = e / 1.5707963;',
  '    vec3 day = mix(vec3(0.62, 0.76, 0.93), vec3(0.15, 0.35, 0.75), pow(h, 0.5)) * uParams.x;',
  '    vec3 sH = normalize(uSunDir - uUp * dot(uSunDir, uUp) + vec3(1e-6));',
  '    vec3 dH = normalize(d - uUp * c + vec3(1e-6));',
  '    float toSun = max(dot(dH, sH), 0.0);',
  '    vec3 tw = (vec3(1.0, 0.48, 0.20) * (0.15 + 0.85 * toSun * toSun * toSun) + vec3(0.22, 0.18, 0.34)) * uParams.y * exp(-h * 7.0);',
  '    gl_FragColor = vec4(day + tw + lineCol * line, 0.0);',
  '  }',
  '}'
].join('\n');

SH.starVS = [SKY_FWD,
  'attribute vec3 aDir;',
  'attribute vec3 aCol;',
  'attribute float aSize;',
  'uniform mat4 uVP;',
  'uniform mat3 uInvView;',
  'uniform float uPx;',
  'varying vec3 vCol;',
  'void main() {',
  '  vCol = aCol;',
  '  if (uSkyProj > 0.5) {',
  '    vec3 l = vec3(dot(aDir, uInvView[0]), dot(aDir, uInvView[1]), dot(aDir, uInvView[2]));',   // 世界方向 → 视空间分量（右、上、后）
  '    gl_Position = vec4(skyNdc(vec3(l.x, l.y, -l.z)), 0.0, 1.0);',
  '  } else {',
  '    gl_Position = (uVP * vec4(aDir, 0.0)).xyww;',
  '  }',
  '  gl_PointSize = aSize * uPx;',
  '}'
].join('\n');

SH.starFS = [
  'varying vec3 vCol;',
  'void main() {',
  '  float d = length(gl_PointCoord - 0.5) * 2.0;',
  '  gl_FragColor = vec4(vCol * smoothstep(1.0, 0.2, d), 1.0);',
  '}'
].join('\n');

SH.lineVS = [SKY_FWD,
  'attribute vec3 aPos;',
  'uniform mat4 uVP;',
  'uniform mat3 uInvView;',
  'uniform float uDir;',       // 1：aPos 是方向（无穷远），0：aPos 是相对相机的位置
  'void main() {',
  '  if (uDir > 0.5) {',
  '    if (uSkyProj > 0.5) {',
  '      vec3 l = vec3(dot(aPos, uInvView[0]), dot(aPos, uInvView[1]), dot(aPos, uInvView[2]));',
  '      gl_Position = vec4(skyNdc(vec3(l.x, l.y, -l.z)), 0.0, 1.0);',
  '    } else gl_Position = (uVP * vec4(aPos, 0.0)).xyww;',
  '  } else {',
  '    gl_Position = uVP * vec4(aPos, 1.0);',
  '  }',
  '}'
].join('\n');

SH.lineFS = [
  'uniform vec4 uColor;',
  'void main() { gl_FragColor = vec4(uColor.rgb * uColor.a, uColor.a); }'
].join('\n');

SH.pointVS = [
  'attribute vec3 aPos;',
  'attribute vec4 aCol;',
  'uniform mat4 uVP;',
  'uniform float uSize;',
  'varying vec4 vCol;',
  'void main() {',
  '  vCol = aCol;',
  '  gl_Position = uVP * vec4(aPos, 1.0);',
  '  gl_PointSize = uSize;',
  '}'
].join('\n');

SH.pointFS = [
  'varying vec4 vCol;',
  'void main() {',
  '  float d = length(gl_PointCoord - 0.5) * 2.0;',
  '  float a = vCol.a * smoothstep(1.0, 0.3, d);',
  '  gl_FragColor = vec4(vCol.rgb * a, a);',
  '}'
].join('\n');


/* ===== C 方案：全量编号小行星 GPU 轨道计算（顶点着色器解开普勒方程） ===== */
SH.bigAstVS = [
  'attribute vec4 aEl0;',   // a, e, i, om
  'attribute vec4 aEl1;',   // w, Mref, n, H
  'uniform mat4 uVP;',
  'uniform vec3 uCam;',
  'uniform float uT;',
  'uniform float uSize;',
  'uniform float uFade;',
  'varying vec4 vCol;',
  'void main() {',
  '  float a = aEl0.x, e = aEl0.y, inc = aEl0.z, om = aEl0.w;',
  '  float w = aEl1.x, M = mod(aEl1.y + aEl1.z * uT, 6.2831853);',
  '  if (M > 3.14159265) M -= 6.2831853;',
  '  float E = e < 0.8 ? M + e * sin(M) : (M < 0.0 ? -3.14159265 : 3.14159265);',
  '  for (int k = 0; k < 8; k++) { E -= (E - e * sin(E) - M) / (1.0 - e * cos(E)); }',
  '  float cE = cos(E), sE = sin(E);',
  '  float xv = a * (cE - e); float yv = a * sqrt(1.0 - e * e) * sE;',
  '  float r = length(vec2(xv, yv)); float v = atan(yv, xv); float u = w + v;',
  '  float cu = cos(u), su = sin(u), cO = cos(om), sO = sin(om), ci = cos(inc), si = sin(inc);',
  '  vec3 p = vec3(r * (cO * cu - sO * su * ci), r * (sO * cu + cO * su * ci), r * su * si);',
  '  gl_Position = uVP * vec4(p - uCam, 1.0);',
  '  gl_PointSize = uSize;',
  '  float H = aEl1.w;',
  '  float kk = clamp((13.0 - H) / 12.0, 0.0, 1.0);',
  '  vec3 col = a < 1.5 ? vec3(1.0, 0.62, 0.35) : (a < 3.3 ? vec3(0.80, 0.74, 0.62) : (a < 5.5 ? vec3(0.62, 0.82, 0.72) : (a < 30.0 ? vec3(0.62, 0.74, 0.96) : vec3(0.52, 0.72, 1.0))));',
  '  vCol = vec4(col, (0.10 + 0.34 * kk) * uFade);',
  '}'
].join('\n');

function compile(gl, type, src) {
  var s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('着色器编译失败：' + gl.getShaderInfoLog(s));
  return s;
}
function program(gl, vs, fs, attribs) {
  var p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  for (var i = 0; i < attribs.length; i++) gl.bindAttribLocation(p, i, attribs[i]);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('着色器链接失败：' + gl.getProgramInfoLog(p));
  var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (i = 0; i < n; i++) { var info = gl.getActiveUniform(p, i); u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name); }
  return { p: p, u: u };
}
function hexRGB(hex) {
  var n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function Renderer(canvas) {
  var opts = { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance' };
  var gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
  if (!gl) return null;
  var R = { gl: gl, canvas: canvas, textures: {}, texCount: 0 };
  var highp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision > 0;
  var deriv = gl.getExtension('OES_standard_derivatives');
  var head = (deriv ? '#extension GL_OES_standard_derivatives : enable\n' : '') + (highp ? 'precision highp float;\n' : 'precision mediump float;\n');
  var aniso = gl.getExtension('EXT_texture_filter_anisotropic');

  var prog = {
    planet: program(gl, SH.planetVS, head + SH.planetFS, ['aPos']),
    sun: program(gl, SH.planetVS, head + SH.sunFS, ['aPos']),
    ring: program(gl, SH.ringVS, head + SH.ringFS, ['aPos']),
    glow: program(gl, SH.quadVS, head + SH.glowFS, ['aQuad']),
    sky: program(gl, SH.skyVS, head + SH.skyFS, ['aQuad']),
    starmap: program(gl, SH.skyVS, head + SH.starmapFS, ['aQuad']),
    ground: program(gl, SH.skyVS, head + SH.groundFS, ['aQuad']),
    star: program(gl, SH.starVS, head + SH.starFS, ['aDir', 'aCol', 'aSize']),
    line: program(gl, SH.lineVS, head + SH.lineFS, ['aPos']),
    point: program(gl, SH.pointVS, head + SH.pointFS, ['aPos', 'aCol']),
    bigast: program(gl, SH.bigAstVS, head + SH.pointFS, ['aEl0', 'aEl1'])
  };

  // 球体网格
  var segW = 384, segH = 192, pos = [], idx = [], x, y;
  if ((segW + 1) * (segH + 1) > 65535 && !gl.getExtension('OES_element_index_uint')) { segW = 320; segH = 160; }   // Pro：球面细分 96×48 → 192×96（配合 8K 贴图）
  for (y = 0; y <= segH; y++) for (x = 0; x <= segW; x++) {
    var th = y / segH * Math.PI, ph = x / segW * Math.PI * 2;
    pos.push(Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th));
  }
  for (y = 0; y < segH; y++) for (x = 0; x < segW; x++) {
    var a = y * (segW + 1) + x, b = a + segW + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  var sphereVB = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, sphereVB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
  var sphereIB = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sphereIB); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ((segW + 1) * (segH + 1) > 65535) ? new Uint32Array(idx) : new Uint16Array(idx), gl.STATIC_DRAW);
  var sphereCount = idx.length;
  var sphereIdxType = ((segW + 1) * (segH + 1) > 65535) ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;   // 索引缓冲是 Uint32 时必须用 UNSIGNED_INT

  // 环网格（本体 x–y 平面内的圆环，内、外半径为 1 和 2.4，之后按比例缩放）
  var rp = [], rs = 160, k;
  for (k = 0; k <= rs; k++) { var an = k / rs * Math.PI * 2; rp.push(Math.cos(an), Math.sin(an), 0, 2.4 * Math.cos(an), 2.4 * Math.sin(an), 0); }
  var ringVB = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, ringVB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rp), gl.STATIC_DRAW);

  var quadVB = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadVB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  var dynVB = gl.createBuffer();
  var bigVB = gl.createBuffer(); var bigCount = 0;
  var starVB = gl.createBuffer(), starCount = 0;
  var consVB = gl.createBuffer(), consCount = 0;
  var eclVB = gl.createBuffer(), eclCount = 0;
  var dummy = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, dummy);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 0]));

  var VP = new Float64Array(16), M = new Float64Array(16), MVP = new Float32Array(16), rot3 = new Float32Array(9), VM = new Float32Array(16);
  var ce = Math.cos(root.Astro.OBLIQ), se = Math.sin(root.Astro.OBLIQ);

  function matMul(out, a, b) {       // out = a × b（列主序）
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++)
      out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return out;
  }
  function setMVP(mvpBase, rot, sx, sy, sz, tx, ty, tz) {   // 在 mvpBase 右侧乘上模型矩阵 [R·S | t]
    M[0] = rot[0][0] * sx; M[1] = rot[0][1] * sx; M[2] = rot[0][2] * sx; M[3] = 0;
    M[4] = rot[1][0] * sy; M[5] = rot[1][1] * sy; M[6] = rot[1][2] * sy; M[7] = 0;
    M[8] = rot[2][0] * sz; M[9] = rot[2][1] * sz; M[10] = rot[2][2] * sz; M[11] = 0;
    M[12] = tx; M[13] = ty; M[14] = tz; M[15] = 1;
    matMul(MVP, mvpBase, M);
  }
  function bindRot(loc, rot) {
    rot3[0] = rot[0][0]; rot3[1] = rot[0][1]; rot3[2] = rot[0][2];
    rot3[3] = rot[1][0]; rot3[4] = rot[1][1]; rot3[5] = rot[1][2];
    rot3[6] = rot[2][0]; rot3[7] = rot[2][1]; rot3[8] = rot[2][2];
    gl.uniformMatrix3fv(loc, false, rot3);
  }
  function bindTex(unit, tex) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex || dummy);
  }
  function attr(loc, size, stride, offset) {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
  }

  R.setSize = function (w, h) { gl.viewport(0, 0, w, h); };

  R.addTexture = function (name, img, opts) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, opts && opts.clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (opts && opts.noMip) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    else {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    }
    R.textures[name] = t;
    R.texCount++;
  };

  /* 星空数据：星表、星座连线 */
  R.setStars = function (dirs, cols, sizes, count) {
    var data = new Float32Array(count * 7);
    for (var i = 0; i < count; i++) {
      data[i * 7] = dirs[i * 3]; data[i * 7 + 1] = dirs[i * 3 + 1]; data[i * 7 + 2] = dirs[i * 3 + 2];
      data[i * 7 + 3] = cols[i * 3]; data[i * 7 + 4] = cols[i * 3 + 1]; data[i * 7 + 5] = cols[i * 3 + 2];
      data[i * 7 + 6] = sizes[i];
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, starVB); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    starCount = count;
  };
  R.setLines = function (dirs, count) {
    gl.bindBuffer(gl.ARRAY_BUFFER, consVB); gl.bufferData(gl.ARRAY_BUFFER, dirs, gl.STATIC_DRAW);
    consCount = count;
  };
  R.setEcliptic = function (dirs, count) {
    gl.bindBuffer(gl.ARRAY_BUFFER, eclVB); gl.bufferData(gl.ARRAY_BUFFER, dirs, gl.STATIC_DRAW);
    eclCount = count;
  };

  /* 一帧开始：清屏并算好 投影 × 视图旋转 */
  R.begin = function (cam) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.008, 0.010, 0.022, 1);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    var V = new Float64Array(16), r = cam.right, u = cam.up, b = cam.back;
    V[0] = r[0]; V[1] = u[0]; V[2] = b[0]; V[3] = 0;
    V[4] = r[1]; V[5] = u[1]; V[6] = b[1]; V[7] = 0;
    V[8] = r[2]; V[9] = u[2]; V[10] = b[2]; V[11] = 0;
    V[15] = 1;
    matMul(VP, cam.proj, V);
    R.P = cam.proj;
    R.cam = cam;
    R.view = V;
    R.skyInv = new Float32Array([r[0], r[1], r[2], u[0], u[1], u[2], b[0], b[1], b[2]]);
  };

  R.sky = function (o) {
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND);
    if (o.starmap > 0 && R.textures.starmap) {
      var p0 = prog.starmap;
      gl.useProgram(p0.p);
      var r0 = o.cam.right, u0 = o.cam.up, b0 = o.cam.back;
      gl.uniformMatrix3fv(p0.u.uInvView, false, new Float32Array([r0[0], r0[1], r0[2], u0[0], u0[1], u0[2], b0[0], b0[1], b0[2]]));
      gl.uniform2f(p0.u.uTan, o.cam.tanX, o.cam.tanY);
      gl.uniform2f(p0.u.uObliq, ce, se);
      gl.uniform1f(p0.u.uK, o.starmap);
      gl.uniform1f(p0.u.uSkyProj, R.skyProj);
      bindTex(0, R.textures.starmap);
      gl.uniform1i(p0.u.uTex, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadVB); attr(0, 2, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disableVertexAttribArray(0);
    } else if (o.milkyway > 0 && R.textures.milkyway) {
      var p = prog.sky;
      gl.useProgram(p.p);
      var r = o.cam.right, u = o.cam.up, b = o.cam.back;
      gl.uniformMatrix3fv(p.u.uInvView, false, new Float32Array([r[0], r[1], r[2], u[0], u[1], u[2], b[0], b[1], b[2]]));
      gl.uniform2f(p.u.uTan, o.cam.tanX, o.cam.tanY);
      gl.uniform2f(p.u.uObliq, ce, se);
      gl.uniform1f(p.u.uK, o.milkyway);
      gl.uniform1f(p.u.uSkyProj, R.skyProj);
      bindTex(0, R.textures.milkyway);
      gl.uniform1i(p.u.uTex, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadVB); attr(0, 2, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disableVertexAttribArray(0);
    }
    gl.enable(gl.BLEND);
    if (o.stars > 0 && starCount) {
      gl.blendFunc(gl.ONE, gl.ONE);
      var s = prog.star;
      gl.useProgram(s.p);
      gl.uniformMatrix4fv(s.u.uVP, false, new Float32Array(VP));
      gl.uniform1f(s.u.uSkyProj, R.skyProj);
      gl.uniform2f(s.u.uSkyTan, o.cam.tanX, o.cam.tanY);
      gl.uniformMatrix3fv(s.u.uInvView, false, R.skyInv);
      gl.uniform1f(s.u.uPx, o.px);
      gl.bindBuffer(gl.ARRAY_BUFFER, starVB);
      attr(0, 3, 28, 0); attr(1, 3, 28, 12); attr(2, 1, 28, 24);
      gl.drawArrays(gl.POINTS, 0, starCount);
      gl.disableVertexAttribArray(0); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
    }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (o.constellations > 0 && consCount) {
      var l = prog.line;
      gl.useProgram(l.p);
      gl.uniformMatrix4fv(l.u.uVP, false, new Float32Array(VP));
      gl.uniform1f(l.u.uSkyProj, R.skyProj);
      gl.uniform2f(l.u.uSkyTan, o.cam.tanX, o.cam.tanY);
      gl.uniformMatrix3fv(l.u.uInvView, false, R.skyInv);
      gl.uniform1f(l.u.uDir, 1);
      gl.uniform4f(l.u.uColor, 0.45, 0.62, 1.0, o.constellations);
      gl.bindBuffer(gl.ARRAY_BUFFER, consVB); attr(0, 3, 0, 0);
      gl.drawArrays(gl.LINES, 0, consCount);
      gl.disableVertexAttribArray(0);
    }
    if (o.ecliptic > 0 && eclCount) {
      var e = prog.line;
      gl.useProgram(e.p);
      gl.uniformMatrix4fv(e.u.uVP, false, new Float32Array(VP));
      gl.uniform1f(e.u.uSkyProj, R.skyProj);
      gl.uniform2f(e.u.uSkyTan, o.cam.tanX, o.cam.tanY);
      gl.uniformMatrix3fv(e.u.uInvView, false, R.skyInv);
      gl.uniform1f(e.u.uDir, 1);
      gl.uniform4f(e.u.uColor, 0.95, 0.80, 0.35, o.ecliptic);
      gl.bindBuffer(gl.ARRAY_BUFFER, eclVB); attr(0, 3, 0, 0);
      gl.drawArrays(gl.LINE_STRIP, 0, eclCount);
      gl.disableVertexAttribArray(0);
    }
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
  };

  /* 星图：地平网格线（方向向量，无穷远） */
  R.dirLines = function (dirs, count, rgba) {
    var l = prog.line;
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(l.p);
    gl.uniformMatrix4fv(l.u.uVP, false, new Float32Array(VP));
    gl.uniform1f(l.u.uSkyProj, R.skyProj);
    gl.uniform2f(l.u.uSkyTan, R.cam.tanX, R.cam.tanY);
    gl.uniformMatrix3fv(l.u.uInvView, false, R.skyInv);
    gl.uniform1f(l.u.uDir, 1);
    gl.uniform4f(l.u.uColor, rgba[0], rgba[1], rgba[2], rgba[3]);
    gl.bindBuffer(gl.ARRAY_BUFFER, dynVB);
    gl.bufferData(gl.ARRAY_BUFFER, dirs.subarray(0, count * 3), gl.DYNAMIC_DRAW);
    attr(0, 3, 0, 0);
    gl.drawArrays(gl.LINES, 0, count);
    gl.disableVertexAttribArray(0);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  };

  /* 星图：地面、地平线和白昼 / 晨昏天空。o: { cam, up, sunDir, day, twilight } */
  R.horizon = function (o) {
    var p = prog.ground, r = o.cam.right, u = o.cam.up, b = o.cam.back;
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(p.p);
    gl.uniformMatrix3fv(p.u.uInvView, false, new Float32Array([r[0], r[1], r[2], u[0], u[1], u[2], b[0], b[1], b[2]]));
    gl.uniform2f(p.u.uTan, o.cam.tanX, o.cam.tanY);
    gl.uniform1f(p.u.uSkyProj, R.skyProj);
    gl.uniform3f(p.u.uUp, o.up[0], o.up[1], o.up[2]);
    gl.uniform3f(p.u.uSunDir, o.sunDir[0], o.sunDir[1], o.sunDir[2]);
    gl.uniform4f(p.u.uParams, o.day, o.twilight, o.line === undefined ? 1 : o.line, o.ground === undefined ? 1 : o.ground);
    gl.uniform1f(p.u.uGAlpha, o.gAlpha === undefined ? 1 : o.gAlpha);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVB); attr(0, 2, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(0);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  };

  /* 轨道折线：points 为相对相机的位置（Float32Array，3n） */
  R.line = function (points, n, rgba) {
    var l = prog.line;
    gl.useProgram(l.p);
    gl.uniformMatrix4fv(l.u.uVP, false, new Float32Array(VP));
    gl.uniform1f(l.u.uDir, 0);
    gl.uniform4f(l.u.uColor, rgba[0], rgba[1], rgba[2], rgba[3]);
    gl.bindBuffer(gl.ARRAY_BUFFER, dynVB);
    gl.bufferData(gl.ARRAY_BUFFER, points.subarray(0, n * 3), gl.DYNAMIC_DRAW);
    attr(0, 3, 0, 0);
    gl.drawArrays(gl.LINE_STRIP, 0, n);
    gl.disableVertexAttribArray(0);
  };
  R.linesBegin = function () { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); };
  R.linesEnd = function () { gl.disable(gl.BLEND); gl.depthMask(true); };

  /* 点云（小行星带等）：pos 相对相机；col 静态颜色缓冲 */
  R.points = function (pos, colBuf, n, size) {
    var p = prog.point;
    gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u.uVP, false, new Float32Array(VP));
    gl.uniform1f(p.u.uSize, size);
    gl.bindBuffer(gl.ARRAY_BUFFER, dynVB);
    gl.bufferData(gl.ARRAY_BUFFER, pos.subarray(0, n * 3), gl.DYNAMIC_DRAW);
    attr(0, 3, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
    attr(1, 4, 0, 0);
    gl.drawArrays(gl.POINTS, 0, n);
    gl.disableVertexAttribArray(0); gl.disableVertexAttribArray(1);
  };

  /* ===== C 方案：全量编号小行星（数据只放 GPU 缓冲；位置在顶点着色器里按时间算） ===== */
  R.setBigAst = function (el, n) {
    gl.bindBuffer(gl.ARRAY_BUFFER, bigVB);
    gl.bufferData(gl.ARRAY_BUFFER, el, gl.STATIC_DRAW);
    bigCount = n;
  };
  R.bigAstReady = function () { return bigCount > 0; };
  R.bigAst = function (camPos, t, size, fade) {
    if (!bigCount) return;
    var p = prog.bigast;
    gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u.uVP, false, new Float32Array(VP));
    gl.uniform3f(p.u.uCam, camPos[0], camPos[1], camPos[2]);
    gl.uniform1f(p.u.uT, t);
    gl.uniform1f(p.u.uSize, size);
    gl.uniform1f(p.u.uFade, fade === undefined ? 1 : fade);
    gl.bindBuffer(gl.ARRAY_BUFFER, bigVB);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
    gl.drawArrays(gl.POINTS, 0, bigCount);
    gl.disableVertexAttribArray(0); gl.disableVertexAttribArray(1);
  };

  R.makeColorBuffer = function (cols) {
    var b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, cols, gl.STATIC_DRAW);
    return b;
  };

  /* 天体球体。b: { pos, rot, radius, flat, tex, sun, atmo, haze, ls, ambient, bright, earth, cloudShift, ring } */
  R.body = function (b) {
    var cam = R.cam, p = prog.planet;
    var tx = b.pos[0] - cam.pos[0], ty = b.pos[1] - cam.pos[1], tz = b.pos[2] - cam.pos[2];
    var flat = 1 - (b.flat || 0);
    setMVP(VP, b.rot, b.radius, b.radius, b.radius * flat, tx, ty, tz);
    matMul(VM, R.view, M);
    gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u.uMVP, false, MVP);
    gl.uniformMatrix4fv(p.u.uVM, false, VM);
    gl.uniform1f(p.u.uSkyProj, R.skyProj);
    gl.uniform2f(p.u.uSkyTan, cam.tanX, cam.tanY);
    bindRot(p.u.uRot, b.rot);
    gl.uniform1f(p.u.uFlat, flat);
    var d = Math.hypot(tx, ty, tz) || 1;
    var sx = -(cam.pos[0] + tx), sy = -(cam.pos[1] + ty), sz = -(cam.pos[2] + tz);
    d = Math.hypot(sx, sy, sz) || 1;                               // 太阳在原点：指向太阳的方向
    gl.uniform3f(p.u.uL, sx / d, sy / d, sz / d);
    gl.uniform3f(p.u.uCamRel, -tx, -ty, -tz);
    gl.uniform1f(p.u.uRadius, b.radius);
    bindTex(0, R.textures[b.tex]); gl.uniform1i(p.u.uTex, 0);
    if (b.earth) {
      bindTex(1, R.textures.earth_night); gl.uniform1i(p.u.uNight, 1);
      bindTex(2, R.textures.earth_clouds); gl.uniform1i(p.u.uClouds, 2);
      bindTex(3, R.textures.earth_spec); gl.uniform1i(p.u.uSpec, 3);
      gl.uniform1f(p.u.uCloudShift, b.cloudShift || 0);
    } else {
      bindTex(1); bindTex(2); bindTex(3);
      gl.uniform1i(p.u.uNight, 1); gl.uniform1i(p.u.uClouds, 2); gl.uniform1i(p.u.uSpec, 3);
    }
    var a = b.atmo || [0, 0, 0, 0], h = b.haze || [0, 0, 0, 0];
    gl.uniform4f(p.u.uAtmo, a[0], a[1], a[2], a[3]);
    gl.uniform4f(p.u.uHaze, h[0], h[1], h[2], h[3]);
    gl.uniform4f(p.u.uParams, b.ls || 0, b.ambient, b.bright, b.earth ? 1 : 0);
    if (b.ring) {
      gl.uniform1f(p.u.uHasRing, 1);
      gl.uniform3f(p.u.uRingN, b.rot[2][0], b.rot[2][1], b.rot[2][2]);
      gl.uniform2f(p.u.uRingR, b.ring.inner, b.ring.outer);
      bindTex(4, R.textures.saturn_ring); gl.uniform1i(p.u.uRing, 4);
    } else {
      gl.uniform1f(p.u.uHasRing, 0);
      bindTex(4); gl.uniform1i(p.u.uRing, 4);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, sphereVB); attr(0, 3, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sphereIB);
    // 只画正面：从地球看 / 星图 时 near 很小，远处天体的深度已经量化成同一档，深度测试无法区分前后；
    // 背面三角形按绘制顺序会盖到正面上（黑斑/暗楔）。凸球体剔掉背面后每个像素只剩一个面，顺序无关。
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    gl.drawElements(gl.TRIANGLES, sphereCount, sphereIdxType, 0);
    gl.disable(gl.CULL_FACE);
    gl.disableVertexAttribArray(0);
  };

  R.sun = function (b, time) {
    var cam = R.cam, p = prog.sun;
    var tx = b.pos[0] - cam.pos[0], ty = b.pos[1] - cam.pos[1], tz = b.pos[2] - cam.pos[2];
    setMVP(VP, b.rot, b.radius, b.radius, b.radius, tx, ty, tz);
    matMul(VM, R.view, M);
    gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u.uMVP, false, MVP);
    gl.uniformMatrix4fv(p.u.uVM, false, VM);
    gl.uniform1f(p.u.uSkyProj, R.skyProj);
    gl.uniform2f(p.u.uSkyTan, cam.tanX, cam.tanY);
    bindRot(p.u.uRot, b.rot);
    gl.uniform1f(p.u.uFlat, 1);
    gl.uniform3f(p.u.uCamRel, -tx, -ty, -tz);
    gl.uniform1f(p.u.uRadius, b.radius);
    gl.uniform1f(p.u.uTime, time);
    gl.bindBuffer(gl.ARRAY_BUFFER, sphereVB); attr(0, 3, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sphereIB);
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    gl.drawElements(gl.TRIANGLES, sphereCount, sphereIdxType, 0);
    gl.disable(gl.CULL_FACE);
    gl.disableVertexAttribArray(0);
  };

  /* 行星环：inner/outer 为本体赤道半径的倍数；radius 为显示的赤道半径 */
  R.ring = function (b) {
    var cam = R.cam, p = prog.ring;
    var tx = b.pos[0] - cam.pos[0], ty = b.pos[1] - cam.pos[1], tz = b.pos[2] - cam.pos[2];
    var s = b.radius * b.ring.outer / 2.4;  // 网格外缘在 2.4，对应环的外半径
    setMVP(VP, b.rot, s, s, s, tx, ty, tz);
    matMul(VM, R.view, M);
    gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u.uMVP, false, MVP);
    gl.uniformMatrix4fv(p.u.uVM, false, VM);
    gl.uniform1f(p.u.uSkyProj, R.skyProj);
    gl.uniform2f(p.u.uSkyTan, cam.tanX, cam.tanY);
    bindRot(p.u.uRot, b.rot);
    gl.uniform1f(p.u.uRadius, b.radius);
    gl.uniform1f(p.u.uFlat, 1 - (b.flat || 0));
    gl.uniform2f(p.u.uRingR, b.ring.inner, b.ring.outer);
    gl.uniform3f(p.u.uRingN, b.rot[2][0], b.rot[2][1], b.rot[2][2]);
    var sx = -(cam.pos[0] + tx), sy = -(cam.pos[1] + ty), sz = -(cam.pos[2] + tz), d = Math.hypot(sx, sy, sz) || 1;
    gl.uniform3f(p.u.uL, sx / d, sy / d, sz / d);
    gl.uniform3f(p.u.uCamRel, -tx, -ty, -tz);
    bindTex(0, R.textures.saturn_ring); gl.uniform1i(p.u.uRing, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, ringVB); attr(0, 3, 0, 0);
    gl.disable(gl.DEPTH_TEST);   // 环的遮挡已在片段着色器里解析判定；远景深度已量化，再开深度测试会被深度桶随机拒绝
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, (rs + 1) * 2);
    gl.enable(gl.DEPTH_TEST);
    gl.disableVertexAttribArray(0);
  };

  /* 太阳辉光：朝向相机的方片，size 为半边长（AU），深度取太阳中心 */
  R.glow = function (pos, size, strength) {
    var cam = R.cam, p = prog.glow;
    var tx = pos[0] - cam.pos[0], ty = pos[1] - cam.pos[1], tz = pos[2] - cam.pos[2];
    var V = R.view;
    var vx = V[0] * tx + V[4] * ty + V[8] * tz, vy = V[1] * tx + V[5] * ty + V[9] * tz, vz = V[2] * tx + V[6] * ty + V[10] * tz;
    M.fill(0);
    M[0] = size; M[5] = size; M[10] = 1; M[12] = vx; M[13] = vy; M[14] = vz; M[15] = 1;
    matMul(MVP, R.P, M);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u.uMVP, false, MVP);
    gl.uniform1f(p.u.uStrength, strength);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVB); attr(0, 2, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(0);
    gl.disable(gl.BLEND); gl.depthMask(true);
  };

  R.hexRGB = hexRGB;
  return R;
}

root.SolarGL = { Renderer: Renderer, hexRGB: hexRGB };
})(window);
