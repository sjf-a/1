/* ===== 宇宙博物馆 · 银河系 — Gaia DR3 全天（银道坐标）+ 星云星团 + 太阳系绕银心动态轨迹 ===== */
(function () {
  'use strict';
  var DEG = Math.PI / 180;
  var RG = 192.85948 * DEG, DG = 27.12825 * DEG, LG = 122.93192;
  var SIN_DG = Math.sin(DG), COS_DG = Math.cos(DG);
  var DSO2 = window.DSO2 || [];
  var STARSN = window.STARSN || [];
  var TYPE_DESC = {
    OCl: '疏散星团：由同一片分子云中诞生的年轻恒星群（通常几百到几千颗），彼此引力束缚较弱，主要分布在银盘上。',
    GCl: '球状星团：由数万到数百万颗老年恒星组成的球状集团，围绕银河系银晕分布，年龄多在 100 亿年以上。',
    'Cl+N': '星团+星云：疏散星团与电离气体星云共存的复合体，是正在形成恒星的区域（如猎户座大星云）。',
    '*Ass': '星协：比疏散星团更松散、更年轻的恒星组合，通常只有几百万年历史。',
    HII: '电离氢区：被大质量年轻恒星的紫外辐射电离的氢云，是恒星形成区。',
    Neb: '星云：星际气体和尘埃组成的云状物。',
    RfN: '反射星云：反射附近恒星光的尘埃云，通常呈蓝色。',
    EmN: '发射星云：被激发而发光的气体云。',
    SNR: '超新星遗迹：超新星爆发后留下的膨胀气体壳层。',
    PN: '行星状星云：中小质量恒星晚期抛出的气体壳层，中心通常有一颗白矮星。'
  };
  var DESCS = {
    'M42': { zh: '猎户座大星云', d: '距离约 1,344 光年，是离我们最近的大质量恒星形成区之一；肉眼可见（约 4 等），中心是「四合星」Trapezium。视直径约 1.1°。' },
    'M45': { zh: '昴星团（七姊妹星团）', d: '金牛座疏散星团，距离约 444 光年，年龄约 1 亿年，由蓝白色亮星组成；肉眼能看到 6–7 颗。' },
    'M44': { zh: '鬼星团（蜂巢星团）', d: '巨蟹座疏散星团，距离约 577 光年，肉眼可见，包含约 1,000 颗恒星。' },
    'M13': { zh: '武仙座球状星团', d: '距离约 22,200 光年，约 30 万颗恒星，北半球最亮的球状星团之一。' },
    'M57': { zh: '环状星云', d: '天琴座行星状星云，距离约 2,300 光年，中心是一颗白矮星。' },
    'M27': { zh: '哑铃星云', d: '狐狸座行星状星云，距离约 1,360 光年，是梅西耶星表里第一个被发现的行星状星云。' },
    'M1': { zh: '蟹状星云', d: '金牛座超新星遗迹，源自 1054 年超新星（中国宋代记录），距离约 6,500 光年。' },
    'M8': { zh: '礁湖星云', d: '人马座电离氢区，距离约 4,100 光年，肉眼可见的发射星云。' },
    'M20': { zh: '三叶星云', d: '人马座星云，距离约 5,000 光年，兼有发射、反射和暗星云（三裂结构）。' },
    'M16': { zh: '鹰状星云', d: '巨蛇座电离氢区，距离约 7,000 光年，哈勃著名的「创生之柱」就在这里。' },
    'M17': { zh: '欧米伽星云（天鹅星云）', d: '人马座电离氢区，距离约 5,500 光年，是银河系最亮、质量最大的恒星形成区之一。' },
    'M4': { zh: '天蝎座球状星团', d: '距离约 7,200 光年，包含大量白矮星，是离地球最近的球状星团之一。' },
    'M22': { zh: '人马座球状星团', d: '距离约 10,600 光年，银河系中已知最亮的球状星团之一。' },
    'M15': { zh: '飞马座球状星团', d: '距离约 33,600 光年，核心极度致密，包含可能的黑洞。' },
    'M3': { zh: '猎犬座球状星团', d: '距离约 33,900 光年，包含约 50 万颗恒星。' },
    'M5': { zh: '巨蛇座球状星团', d: '距离约 24,500 光年，已知最古老的球状星团之一（约 130 亿年）。' },
    'M2': { zh: '宝瓶座球状星团', d: '距离约 55,000 光年，银河系晕中的大球状星团。' },
    'M11': { zh: '野鸭星团', d: '盾牌座疏散星团，距离约 6,200 光年，包含约 2,900 颗恒星。' },
    'M6': { zh: '蝴蝶星团', d: '天蝎座疏散星团，距离约 1,600 光年，年轻（约 1 亿年）。' },
    'M7': { zh: '托勒密星团', d: '天蝎座疏散星团，距离约 980 光年，肉眼可见。' },
    'M41': { zh: '大犬座疏散星团', d: '距离约 2,300 光年，位于天狼星以南。' },
    'M35': { zh: '双子座疏散星团', d: '距离约 2,800 光年，约 1.5 亿年历史。' },
    'M36': { zh: '御夫座疏散星团', d: '距离约 4,340 光年，较年轻（约 2,500 万年）。' },
    'M37': { zh: '御夫座疏散星团', d: '距离约 4,500 光年，包含约 500 颗恒星，是御夫座三个星团中最亮的。' },
    'M38': { zh: '御夫座疏散星团', d: '距离约 4,200 光年，形状像字母「π」。' },
    'M46': { zh: '船尾座疏散星团', d: '距离约 5,400 光年，与行星状星云 NGC 2438 重叠。' },
    'M47': { zh: '船尾座疏散星团', d: '距离约 1,600 光年，较大而明亮的疏散星团。' },
    'M48': { zh: '长蛇座疏散星团', d: '距离约 1,500 光年，约 3 亿年历史。' },
    'M67': { zh: '巨蟹座疏散星团', d: '距离约 2,900 光年，已知最古老的疏散星团之一（约 40 亿年）。' },
    'M78': { zh: '猎户座反射星云', d: '距离约 1,350 光年，是夜空最亮的反射星云。' },
    'M43': { zh: '德梅兰星云', d: '猎户座大星云的一部分，被暗带与 M42 隔开。' },
    'M97': { zh: '猫头鹰星云', d: '大熊座行星状星云，距离约 2,600 光年。' },
    'M76': { zh: '小哑铃星云', d: '英仙座行星状星云，距离约 2,500 光年。' },
    'M56': { zh: '天琴座球状星团', d: '距离约 32,900 光年。' },
    'M71': { zh: '天箭座球状星团', d: '距离约 13,000 光年，结构较松散。' },
    'M29': { zh: '天鹅座疏散星团', d: '距离约 4,000 光年，年轻（约 1,000 万年）。' },
    'M39': { zh: '天鹅座疏散星团', d: '距离约 800 光年，肉眼可见。' },
    'M52': { zh: '仙后座疏散星团', d: '距离约 4,600 光年，包含约 200 颗恒星。' },
    'M34': { zh: '英仙座疏散星团', d: '距离约 1,500 光年。' },
    'M103': { zh: '仙后座疏散星团', d: '距离约 8,000 光年。' }
  };
  var CON_ZH = { Ori:'猎户座', Tau:'金牛座', CMa:'大犬座', Sco:'天蝎座', Sgr:'人马座', Cyg:'天鹅座', Lyr:'天琴座', Her:'武仙座', Peg:'飞马座', And:'仙女座', Per:'英仙座', Aur:'御夫座', Gem:'双子座', Cnc:'巨蟹座', Leo:'狮子座', Vir:'室女座', Boo:'牧夫座', Oph:'蛇夫座', Ser:'巨蛇座', Aql:'天鹰座', Cas:'仙后座', Cep:'仙王座', Dra:'天龙座', UMa:'大熊座', UMi:'小熊座', CVn:'猎犬座', Com:'后发座', CrB:'北冕座', Del:'海豚座', Sge:'天箭座', Vul:'狐狸座', Lac:'蝎虎座', Mon:'麒麟座', CMi:'小犬座', Lep:'天兔座', Col:'天鸽座', Pup:'船尾座', Vel:'船帆座', Car:'船底座', Cen:'半人马座', Cru:'南十字座', Mus:'苍蝇座', TrA:'南三角座', Ara:'天坛座', Nor:'矩尺座', Cir:'圆规座', Tel:'望远镜座', Mic:'显微镜座', Ind:'印第安座', Pav:'孔雀座', Gru:'天鹤座', Phe:'凤凰座', Tuc:'杜鹃座', Hyi:'水蛇座', Eri:'波江座', For:'天炉座', Cae:'雕具座', Hor:'时钟座', Ret:'网罟座', Dor:'剑鱼座', Vol:'飞鱼座', Men:'山案座', Cha:'蝘蜓座', Oct:'南极座', Aps:'天燕座', Cam:'鹿豹座', Lyn:'天猫座', LMi:'小狮座', Sex:'六分仪座', Crt:'巨爵座', Crv:'乌鸦座', Hya:'长蛇座', Ant:'唧筒座', Pyx:'罗盘座', Lib:'天秤座', Cap:'摩羯座', Aqr:'宝瓶座', PsA:'南鱼座', Cet:'鲸鱼座' };
  var TYPES = { OCl: '疏散星团', GCl: '球状星团', 'Cl+N': '星团+星云', '*Ass': '星协', Neb: '星云', HII: '电离氢区', RfN: '反射星云', EmN: '发射星云', SNR: '超新星遗迹', PN: '行星状星云', G: '星系', GPair: '双重星系', GTrpl: '三重星系', GGroup: '星系群', '*': '恒星', '**': '双星', DrkN: '暗星云' };

  function toGal(raDeg, decDeg) {
    var r = raDeg * DEG, d = decDeg * DEG;
    var b = Math.asin(Math.sin(d) * SIN_DG + Math.cos(d) * COS_DG * Math.cos(r - RG));
    var l = LG - Math.atan2(Math.cos(d) * Math.sin(r - RG), Math.sin(d) * COS_DG - Math.cos(d) * SIN_DG * Math.cos(r - RG));
    return [(l / DEG + 360) % 360, b / DEG];
  }

  var GAL = { open: false, t: 0, playing: false, speed: 10, loaded: false, loading: false, n: 0, raf: 0, tip: null, sel: -1, selGaia: -1, yaw: 0.6, pitch: 0.55, zoom: 1, syaw: -0.6, spitch: 0.35, szoom: 1, sx0: 0, sy0: 0, sz0: 0, dragging: false, suppressClick: false, dso3: null };
  window.__gal = GAL;

  var cv1, cx1, cv2, cx2, W1 = 0, H1 = 0, W2 = 0, H2 = 0, dpr = 1;
  var skyCache = null;      // offscreen density image (1024x512)
  var markers = [];         // 星云星团屏幕位置（hover 用）
  var starMk = [];          // 有名恒星屏幕位置
  var labels = [];
  var bg2 = null;           // 银河背景 offscreen

  // ---------- galaxy orbit constants ----------
  var R0 = 8.2;             // kpc，太阳到银心
  var V0 = 220;             // km/s
  var TORB = 229;           // Myr (2πR0/V0 ≈ 229 Myr)
  var KPC_KM = 3.0857e16;   // km per kpc
  var A0 = -0.6;            // 初始相位

  function size(cv) {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    var r = cv.getBoundingClientRect();
    var w = Math.max(2, r.width), h = Math.max(2, r.height);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [c, w, h];
  }

  function setStatus(txt) { var el = document.getElementById('gal-status'); if (el) el.textContent = txt; }

  // ---------- Gaia 3D 星图（视差 → 距离）+ 星云星团 3D ----------
  var SX3 = null, skyBuf = null, skyImg = null, skyCanvas = null;

  function buildSky3D() {
    if (!GAL.buf) return;
    var arr = new Float32Array(GAL.buf);
    var n = Math.floor(arr.length / 4);
    SX3 = { arr: arr, n: n }; window.__sky3 = SX3;
    GAL.dso3 = [];
    for (var i = 0; i < DSO2.length; i++) {
      var o = DSO2[i], g = toGal(o.ra, o.dec), ll = g[0], bb = g[1];
      var dd = (typeof o.d === 'number' && o.d > 0) ? o.d : 1.2;
      var cb = Math.cos(bb * DEG);
      GAL.dso3.push({ x: dd * cb * Math.cos(ll * DEG), y: dd * cb * Math.sin(ll * DEG), z: dd * Math.sin(bb * DEG), d: dd, o: o });
    }
    drawSky3D();
    if (window.__skyViewInfo) window.__skyViewInfo();
  }

  // 亮度权重：越亮 → 显示越大越不透明；点击时「距离 ÷ 权重」优先命中亮星
  function starW(m) { return m <= 6 ? 4 : m <= 9 ? 3 : m <= 12 ? 2.2 : m <= 15 ? 1.5 : m <= 18 ? 1.0 : 0.7; }
  function drawSky3D() {
    if (!cx1) return;
    cx1.fillStyle = '#04070f'; cx1.fillRect(0, 0, W1, H1);
    if (!SX3) {
      cx1.fillStyle = '#7f95b8'; cx1.font = '14px "Microsoft YaHei",sans-serif';
      cx1.fillText(GAL.loading ? '加载 Gaia 数据中…' : '…', 20, 42);
      return;
    }
    var yw = GAL.syaw, pt = GAL.spitch, zm = GAL.szoom;
    var cyw = Math.cos(yw), syw = Math.sin(yw), cp = Math.cos(pt), sp = Math.sin(pt);
    var scale = Math.min(W1, H1) * 0.42 / 3.2 * zm;   // 视野半径 3.2 kpc
    var bw = Math.max(2, Math.round(W1)), bh = Math.max(2, Math.round(H1));
    if (!skyBuf || skyBuf.length !== bw * bh) { skyBuf = new Float32Array(bw * bh); skyImg = null; }
    skyBuf.fill(0);
    var n = SX3.n, arr = SX3.arr;
    var cx = bw / 2, cy = bh / 2, i, maxv = 0;
    var stp = GAL.dragging ? 4 : 1;
    for (i = 0; i < n; i += stp) {
      var j4 = i * 4;
      var wxst = arr[j4] - GAL.sx0, wyst = arr[j4 + 1] - GAL.sy0, wzst = arr[j4 + 2] - GAL.sz0;
      var x1 = wxst * cyw - wyst * syw, y1 = wxst * syw + wyst * cyw;
      var y2 = y1 * cp - wzst * sp;
      var px = cx + x1 * scale, py = cy - y2 * scale;
      if (px < 0 || px >= bw || py < 0 || py >= bh) continue;
      var idx = (py | 0) * bw + (px | 0);
      skyBuf[idx] += (arr[j4 + 3] < 12 ? 3 : 1);
      if (skyBuf[idx] > maxv) maxv = skyBuf[idx];
    }
    if (!skyImg || skyImg.width !== bw || skyImg.height !== bh) skyImg = new ImageData(bw, bh);
    var d = skyImg.data;
    var inv = 1 / Math.log(1 + Math.max(1, maxv));
    for (i = 0; i < bw * bh; i++) {
      var c = skyBuf[i];
      if (!c) { d[i * 4] = 4; d[i * 4 + 1] = 7; d[i * 4 + 2] = 14; d[i * 4 + 3] = 255; continue; }
      var sv = Math.pow(Math.log(1 + c) * inv, 0.62);
      d[i * 4] = Math.round(18 + 150 * sv + 80 * sv * sv);
      d[i * 4 + 1] = Math.round(24 + 160 * sv + 70 * sv * sv);
      d[i * 4 + 2] = Math.round(40 + 190 * sv + 40 * sv * sv);
      d[i * 4 + 3] = 255;
    }
    if (!skyCanvas) skyCanvas = document.createElement('canvas');
    if (skyCanvas.width !== bw || skyCanvas.height !== bh) { skyCanvas.width = bw; skyCanvas.height = bh; }
    skyCanvas.getContext('2d').putImageData(skyImg, 0, 0);
    cx1.imageSmoothingEnabled = true;
    cx1.drawImage(skyCanvas, 0, 0, W1, H1);

    // 高倍率：逐颗恒星画出亮点（可分辨单颗恒星）
    if (GAL.szoom >= 20) {
      cx1.fillStyle = 'rgba(225,238,255,.95)';
      for (i = 0; i < n; i += stp) {
        var j5 = i * 4;
        var wxh = arr[j5] - GAL.sx0, wyh = arr[j5 + 1] - GAL.sy0, wzh = arr[j5 + 2] - GAL.sz0;
        var xh1 = wxh * cyw - wyh * syw, yh1 = wxh * syw + wyh * cyw;
        var yh2 = yh1 * cp - wzh * sp;
        var pxh = cx + xh1 * scale, pyh = cy - yh2 * scale;
        if (pxh < -3 || pxh > bw + 3 || pyh < -3 || pyh > bh + 3) continue;
        var mgv = arr[j5 + 3], wv = starW(mgv);
        var radh = 0.8 + 0.72 * wv;
        cx1.globalAlpha = Math.min(1, 0.28 + 0.19 * wv);
        cx1.beginPath(); cx1.arc(pxh, pyh, radh, 0, 6.2832); cx1.fill();
      }
      cx1.globalAlpha = 1;
    }

    // 太阳 / 太阳系（原点）与 1 kpc 比例尺
    (function () {
      var oxx = -GAL.sx0, oyy = -GAL.sy0, ozz = -GAL.sz0;
      var ox1 = oxx * cyw - oyy * syw, oy1 = oxx * syw + oyy * cyw;
      var oy2 = oy1 * cp - ozz * sp;
      var sxp = cx + ox1 * scale, syp = cy - oy2 * scale;
      if (sxp < -30 || sxp > W1 + 30 || syp < -30 || syp > H1 + 30) return;
      var sg = cx1.createRadialGradient(sxp, syp, 0, sxp, syp, 14);
      sg.addColorStop(0, 'rgba(255,225,140,.95)'); sg.addColorStop(0.4, 'rgba(255,200,90,.5)'); sg.addColorStop(1, 'rgba(255,200,90,0)');
      cx1.fillStyle = sg; cx1.beginPath(); cx1.arc(sxp, syp, 14, 0, 6.2832); cx1.fill();
      cx1.fillStyle = '#fff2c0'; cx1.beginPath(); cx1.arc(sxp, syp, 2.6, 0, 6.2832); cx1.fill();
      cx1.font = '600 11px "Microsoft YaHei",sans-serif'; cx1.textAlign = 'left'; cx1.textBaseline = 'middle';
      cx1.fillStyle = '#ffd27a'; cx1.fillText('太阳系（原点）', sxp + 8, syp - 12);
      // 比例尺
      var bar = scale * 1.0;
      cx1.strokeStyle = 'rgba(160,190,230,.8)'; cx1.lineWidth = 1.5;
      cx1.beginPath(); cx1.moveTo(16, bh - 62); cx1.lineTo(16 + bar, bh - 62); cx1.stroke();
      cx1.beginPath(); cx1.moveTo(16, bh - 66); cx1.lineTo(16, bh - 58); cx1.moveTo(16 + bar, bh - 66); cx1.lineTo(16 + bar, bh - 58); cx1.stroke();
      cx1.fillStyle = 'rgba(160,190,230,.85)'; cx1.font = '11px "Microsoft YaHei",sans-serif'; cx1.textAlign = 'left';
      cx1.fillText('1 kpc', 16 + bar / 2 - 15, bh - 68);
    })();
    // 星云 / 星团标记（3D 投影）
    markers = []; labels = [];
    var ds = GAL.dso3 || [];
    for (i = 0; i < ds.length; i++) {
      var q = ds[i], o = q.o;
      var qx = q.x - GAL.sx0, qy = q.y - GAL.sy0, qz = q.z - GAL.sz0;
      var a1 = qx * cyw - qy * syw, b1 = qx * syw + qy * cyw;
      var b2 = b1 * cp - qz * sp;
      var mx = cx + a1 * scale, my = cy - b2 * scale;
      if (mx < 0 || mx > W1 || my < 0 || my > H1) continue;
      var grp;
      if (o.t === 'OCl' || o.t === 'GCl' || o.t === 'Cl+N' || o.t === '*Ass') grp = 0;
      else if (o.t === 'Neb' || o.t === 'HII' || o.t === 'RfN' || o.t === 'EmN' || o.t === 'SNR' || o.t === 'DrkN') grp = 1;
      else if (o.t === 'PN') grp = 2;
      else grp = 3;
      var col = grp === 0 ? 'rgba(110,215,255,.95)' : grp === 1 ? 'rgba(255,150,95,.95)' : grp === 2 ? 'rgba(205,160,255,.95)' : 'rgba(150,165,190,.5)';
      var rr = grp === 3 ? 1.0 : 1.6 + Math.min(3.2, Math.sqrt(parseFloat(o.s) || 8) * 0.16);
      cx1.beginPath(); cx1.arc(mx, my, rr, 0, 6.2832); cx1.fillStyle = col; cx1.fill();
      if (grp === 0) { cx1.strokeStyle = col; cx1.lineWidth = 1; cx1.beginPath(); cx1.arc(mx, my, rr, 0, 6.2832); cx1.stroke(); }
      markers.push({ x: mx, y: my, o: o, r: Math.max(rr, 5), idx: i, d: q.d });
    }
    if (GAL.sel >= 0 && markers.length) {
      for (i = 0; i < markers.length; i++) if (markers[i].idx === GAL.sel) {
        cx1.strokeStyle = '#ffd27a'; cx1.lineWidth = 1.5; cx1.beginPath(); cx1.arc(markers[i].x, markers[i].y, 9, 0, 6.2832); cx1.stroke(); break;
      }
    }
    // 有名恒星（HYG 25 pc 内有专名）3D 标记
    starMk = [];
    for (i = 0; i < STARSN.length; i++) {
      var so = STARSN[i];
      var sx1 = so.x - GAL.sx0, sy1 = so.y - GAL.sy0, sz1 = so.z - GAL.sz0;
      var sxa = sx1 * cyw - sy1 * syw, sya = sx1 * syw + sy1 * cyw;
      var syb = sya * cp - sz1 * sp;
      var smx = cx + sxa * scale, smy = cy - syb * scale;
      if (smx < -20 || smx > W1 + 20 || smy < -20 || smy > H1 + 20) continue;
      starMk.push({ x: smx, y: smy, si: i, o: so });
      cx1.beginPath(); cx1.arc(smx, smy, 2.2, 0, 6.2832);
      cx1.fillStyle = 'rgba(255,220,130,.95)'; cx1.fill();
      if (GAL.sel === -(i + 1)) { cx1.strokeStyle = '#ffd27a'; cx1.lineWidth = 1.5; cx1.beginPath(); cx1.arc(smx, smy, 8, 0, 6.2832); cx1.stroke(); }
    }
    for (i = 0; i < starMk.length; i++) {
      var so2 = starMk[i].o;
      if (GAL.szoom >= 20 && GAL.sel !== -(starMk[i].si + 1)) continue;
      if (!so2.desc) continue;
      cx1.fillStyle = 'rgba(255,230,170,.88)'; cx1.font = '11px "Microsoft YaHei",sans-serif';
      cx1.fillText(so2.zh ? (so2.zh + ' ' + so2.n) : so2.n, starMk[i].x + 5, starMk[i].y - 5);
    }
    GAL.starMk = starMk;
    // 选中的 Gaia 抽样星（白/灰星点）：画「选中框」并跟着它（居中 / 旋转 / 缩放后仍圈着它）
    if (GAL.selGaia >= 0 && GAL.selGaia < SX3.n) {
      var j4g = GAL.selGaia * 4;
      var wxg = arr[j4g] - GAL.sx0, wyg = arr[j4g + 1] - GAL.sy0, wzg = arr[j4g + 2] - GAL.sz0;
      var x1g = wxg * cyw - wyg * syw, y1g = wxg * syw + wyg * cyw;
      var y2g = y1g * cp - wzg * sp;
      var pxg = cx + x1g * scale, pyg = cy - y2g * scale;
      cx1.strokeStyle = '#ffd27a'; cx1.lineWidth = 1.5;
      cx1.beginPath(); cx1.arc(pxg, pyg, 10, 0, 6.2832); cx1.stroke();
      cx1.globalAlpha = 0.35; cx1.beginPath(); cx1.arc(pxg, pyg, 16, 0, 6.2832); cx1.stroke(); cx1.globalAlpha = 1;
    }
    // 标签（M 天体 + 亮）
    var cand = DSO2.filter(function (o2) { return /^M\d+/.test(o2.n); });
    cand.sort(function (a, b) { return (parseFloat(a.v) || 99) - (parseFloat(b.v) || 99); });
    var boxes = [];
    cx1.font = '600 11px "Microsoft YaHei",sans-serif'; cx1.textAlign = 'left'; cx1.textBaseline = 'middle';
    for (i = 0; i < cand.length && labels.length < 24; i++) {
      var oo = cand[i], gi = -1;
      for (var k = 0; k < ds.length; k++) if (ds[k].o === oo) { gi = k; break; }
      if (gi < 0) continue;
      var ms = null;
      for (k = 0; k < markers.length; k++) if (markers[k].idx === gi) { ms = markers[k]; break; }
      if (!ms) continue;
      var px2 = ms.x, py2 = ms.y;
      if (px2 < 6 || px2 > W1 - 70 || py2 < 8 || py2 > H1 - 8) continue;
      var nm = oo.n.split(' ')[0];
      if (oo.c) nm += ' ' + oo.c.split(',')[0].slice(0, 14);
      var wd = cx1.measureText(nm).width, clash = false;
      for (k = 0; k < boxes.length; k++) if (px2 < boxes[k][2] + 4 && px2 + wd > boxes[k][0] && py2 - 6 < boxes[k][3] && py2 + 6 > boxes[k][1]) { clash = true; break; }
      if (clash) continue;
      boxes.push([px2, py2 - 6, px2 + wd, py2 + 6]);
      cx1.fillStyle = 'rgba(225,235,250,.88)'; cx1.fillText(nm, px2 + 5, py2 - 5);
      labels.push(nm);
    }
    // 图例
    cx1.font = '11px "Microsoft YaHei",sans-serif'; cx1.textAlign = 'left'; cx1.textBaseline = 'alphabetic';
    var ly = H1 - 14;
    cx1.fillStyle = 'rgba(110,215,255,.95)'; cx1.beginPath(); cx1.arc(12, ly - 4, 3, 0, 6.2832); cx1.fill();
    cx1.fillStyle = 'rgba(200,220,240,.85)'; cx1.fillText('星团', 20, ly);
    cx1.fillStyle = 'rgba(255,150,95,.95)'; cx1.beginPath(); cx1.arc(60, ly - 4, 3, 0, 6.2832); cx1.fill();
    cx1.fillStyle = 'rgba(200,220,240,.85)'; cx1.fillText('星云', 68, ly);
    cx1.fillStyle = 'rgba(205,160,255,.95)'; cx1.beginPath(); cx1.arc(106, ly - 4, 3, 0, 6.2832); cx1.fill();
    cx1.fillStyle = 'rgba(200,220,240,.85)'; cx1.fillText('行星状星云', 114, ly);
    cx1.fillStyle = 'rgba(120,150,190,.8)';
    cx1.fillText('3D Gaia 星图：' + SX3.n.toLocaleString('en-US') + ' 颗（float32 全精度 3D 坐标）· 编号天体 ' + DSO2.length.toLocaleString('en-US') + ' 个（OpenNGC 全表）', 196, ly);
    cx1.fillStyle = 'rgba(150,180,215,.8)';
    cx1.fillText('3D · 拖拽 = 旋转 · 滚轮 = 缩放 · 悬停/点击星云星团 = 词条（距离按同一 5° 天区平均视差估计）', 12, H1 - 30);
    GAL.markers = markers;
  }

  // ---------- 银河系 3D（拖拽旋转）+ 太阳公转 ----------
  var galPts = null;
  function rnd(seed) { var x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function buildGalaxyPts() {
    if (galPts) return;
    var pts = [], a, i;
    // 4 条主旋臂（对数螺线，6000 点/臂）
    for (a = 0; a < 4; a++) {
      for (i = 0; i < 6000; i++) {
        var u = rnd(a * 100000 + i * 3.1);
        var th = u * 5.8 + 0.35;
        var rr = 2.2 * Math.exp(0.245 * th) * (0.86 + 0.28 * rnd(a * 999 + i * 7.7));
        if (rr > 15.6) continue;
        var ang = th + a * Math.PI / 2 + 0.33 * (rnd(i * 13.7 + a) - 0.5);
        pts.push({ x: rr * Math.cos(ang), y: rr * Math.sin(ang) * 0.92, z: (rnd(i * 5.1 + a * 3.3) - 0.5) * (0.18 + rr * 0.035), b: rnd(i * 1.3 + a * 17.7), c: a % 2 });
      }
    }
    for (a = 0; a < 2; a++) {   // 2 条副臂
      for (i = 0; i < 2500; i++) {
        var u2 = rnd(a * 70000 + i * 4.7 + 55);
        var th2 = u2 * 5.2 + 0.9;
        var r2 = 3.0 * Math.exp(0.23 * th2) * (0.9 + 0.25 * rnd(i * 8.3 + a * 5));
        if (r2 > 14.5) continue;
        var an2 = th2 + a * Math.PI + 2.0 + 0.3 * (rnd(i * 3.9 + 7) - 0.5);
        pts.push({ x: r2 * Math.cos(an2), y: r2 * Math.sin(an2) * 0.92, z: (rnd(i * 2.7 + a) - 0.5) * 0.4, b: rnd(i * 2.3 + 9), c: 2 });
      }
    }
    for (i = 0; i < 2200; i++) {   // 核球
      var rad = Math.pow(rnd(i * 7.7 + 5), 2.2) * 2.6, an = rnd(i * 3.3 + 1) * 6.2832;
      pts.push({ x: rad * Math.cos(an), y: rad * Math.sin(an), z: (rnd(i * 2.1) - 0.5) * rad * 0.55, b: rnd(i * 9.1), c: 2 });
    }
    for (i = 0; i < 2500; i++) {   // 盘面星场
      var rad2 = Math.pow(rnd(i * 4.3 + 77), 0.75) * 15.5, an3 = rnd(i * 5.1 + 13) * 6.2832;
      pts.push({ x: rad2 * Math.cos(an3), y: rad2 * Math.sin(an3) * 0.92, z: (rnd(i * 1.9) - 0.5) * 0.32, b: rnd(i * 6.7) * 0.7, c: (i % 3 === 0) ? 1 : 0 });
    }
    galPts = pts;
  }

  function drawOrbit() {
    if (!cx2) return;
    buildGalaxyPts();
    cx2.fillStyle = '#04070f'; cx2.fillRect(0, 0, W2, H2);
    var yw = GAL.yaw, pt = GAL.pitch, zm = GAL.zoom;
    var cyw = Math.cos(yw), syw = Math.sin(yw), cp = Math.cos(pt), sp = Math.sin(pt);
    var cx = W2 / 2, cy = H2 / 2 + 6, k = Math.min(W2, H2) / 2 / 17 * zm;
    function proj(x, y, z) {
      var x1 = x * cyw - y * syw, y1 = x * syw + y * cyw;
      var y2 = y1 * cp - z * sp;
      return [cx + x1 * k, cy - y2 * k];
    }
    // 银河点（细化 ~2.4 万点）
    for (var i = 0; i < galPts.length; i++) {
      var p0 = galPts[i], q = proj(p0.x, p0.y, p0.z);
      if (q[0] < -4 || q[0] > W2 + 4 || q[1] < -4 || q[1] > H2 + 4) continue;
      var al = 0.14 + 0.42 * p0.b;
      cx2.fillStyle = p0.c === 1 ? 'rgba(180,160,220,' + al + ')' : (p0.c === 2 ? 'rgba(255,225,180,' + (al + 0.08) + ')' : 'rgba(150,180,235,' + al + ')');
      var ss = 1 + p0.b * 1.4;
      cx2.fillRect(q[0], q[1], ss, ss);
    }
    // 银心
    var c0 = proj(0, 0, 0);
    var gc = cx2.createRadialGradient(c0[0], c0[1], 0, c0[0], c0[1], 26);
    gc.addColorStop(0, 'rgba(255,235,190,.95)'); gc.addColorStop(0.4, 'rgba(255,200,120,.5)'); gc.addColorStop(1, 'rgba(255,180,90,0)');
    cx2.fillStyle = gc; cx2.beginPath(); cx2.arc(c0[0], c0[1], 26, 0, 6.2832); cx2.fill();
    // 太阳轨道虚线圆
    cx2.strokeStyle = 'rgba(127,192,255,.3)'; cx2.lineWidth = 1; cx2.setLineDash([4, 5]); cx2.beginPath();
    for (i = 0; i <= 160; i++) { var a1 = i / 160 * 6.2832, q1 = proj(R0 * Math.cos(a1), R0 * Math.sin(a1), 0); if (i) cx2.lineTo(q1[0], q1[1]); else cx2.moveTo(q1[0], q1[1]); }
    cx2.stroke(); cx2.setLineDash([]);
    // 动态轨迹（最近 0.22 圈）
    var N = 150, ang0 = A0 + 2 * Math.PI * (GAL.t / TORB);
    for (i = 0; i < N; i++) {
      var t1 = GAL.t - (i / N) * 0.22 * TORB, t2 = GAL.t - ((i + 1) / N) * 0.22 * TORB;
      if (t2 < 0) break;
      var aa1 = A0 + 2 * Math.PI * t1 / TORB, aa2 = A0 + 2 * Math.PI * t2 / TORB;
      var e1 = proj(R0 * Math.cos(aa1), R0 * Math.sin(aa1), 0), e2 = proj(R0 * Math.cos(aa2), R0 * Math.sin(aa2), 0);
      cx2.strokeStyle = 'rgba(255,210,122,' + (0.8 * (1 - i / N)) + ')';
      cx2.lineWidth = 2.2 * (1 - i / N) + 0.6;
      cx2.beginPath(); cx2.moveTo(e1[0], e1[1]); cx2.lineTo(e2[0], e2[1]); cx2.stroke();
    }
    var spp = proj(R0 * Math.cos(ang0), R0 * Math.sin(ang0), 0);
    var gg = cx2.createRadialGradient(spp[0], spp[1], 0, spp[0], spp[1], 22);
    gg.addColorStop(0, 'rgba(255,225,140,.95)'); gg.addColorStop(0.3, 'rgba(255,200,90,.45)'); gg.addColorStop(1, 'rgba(255,200,90,0)');
    cx2.fillStyle = gg; cx2.beginPath(); cx2.arc(spp[0], spp[1], 22, 0, 6.2832); cx2.fill();
    cx2.fillStyle = '#fff2c0'; cx2.beginPath(); cx2.arc(spp[0], spp[1], 3.2, 0, 6.2832); cx2.fill();
    cx2.strokeStyle = 'rgba(127,192,255,.35)'; cx2.lineWidth = 1; cx2.setLineDash([2, 4]);
    cx2.beginPath(); cx2.moveTo(c0[0], c0[1]); cx2.lineTo(spp[0], spp[1]); cx2.stroke(); cx2.setLineDash([]);
    cx2.font = '600 12px "Microsoft YaHei",sans-serif'; cx2.textAlign = 'left'; cx2.textBaseline = 'middle';
    cx2.fillStyle = '#ffd27a'; cx2.fillText('太阳系', spp[0] + 8, spp[1] - 10);
    cx2.fillStyle = 'rgba(255,235,190,.95)'; cx2.fillText('银心 Sgr A*', c0[0] + 8, c0[1] + 12);
    cx2.fillStyle = 'rgba(160,200,245,.8)'; cx2.font = '11px "Microsoft YaHei",sans-serif';
    cx2.fillText('R₀ = 8.2 kpc', (c0[0] + spp[0]) / 2 - 60, (c0[1] + spp[1]) / 2 - 8);
    cx2.textAlign = 'left'; cx2.textBaseline = 'alphabetic';
    cx2.fillStyle = 'rgba(190,210,240,.9)'; cx2.font = '12px "Microsoft YaHei",sans-serif';
    cx2.fillText('t = ' + GAL.t.toFixed(1) + ' 百万年（Myr） · 已绕银心 ' + (GAL.t / TORB).toFixed(2) + ' 圈 / 周期 ' + TORB + ' Myr', 12, 20);
    cx2.fillStyle = 'rgba(140,165,200,.9)'; cx2.font = '11px "Microsoft YaHei",sans-serif';
    cx2.fillText('太阳系：R₀ ≈ 8.2 kpc（2.67 万光年）· v ≈ 220 km/s · 银河年 ≈ 2.29 亿年', 12, 38);
    cx2.fillText('拖拽 = 旋转（3D）· 滚轮 = 缩放 · 银河模型 2.4 万点 · 轨迹 = 最近 0.22 圈（渐隐）', 12, H2 - 12);
  }

  var lastTs = 0;
  function loop(ts) {
    GAL.raf = requestAnimationFrame(loop);
    if (!GAL.open) return;
    if (GAL.playing) {
      var dt2 = Math.min(60, ts - lastTs) / 1000;
      GAL.t += dt2 * GAL.speed * 1.2;
      drawOrbit();
    }
    lastTs = ts;
  }

  function applyTab() {
    var i = GAL.tab || 0;
    if (i !== 2) xpAutoStop();
    var cols = [document.getElementById('galcol1'), document.getElementById('galcol2'), document.getElementById('galcol3')];
    var tabs = [document.getElementById('galt-1'), document.getElementById('galt-2'), document.getElementById('galt-3')];
    if (!cols[0] || !cols[1]) return;
    for (var t = 0; t < 3; t++) if (cols[t]) cols[t].style.display = (t === i) ? 'flex' : 'none';
    for (t = 0; t < 3; t++) if (tabs[t]) tabs[t].classList.toggle('on', t === i);
    if (i === 0) { if (cv1) { var a = size(cv1); cx1 = a[0]; W1 = a[1]; H1 = a[2]; if (GAL.loaded) drawSky3D(); } }
    else if (i === 1) { if (cv2) { var b = size(cv2); cx2 = b[0]; W2 = b[1]; H2 = b[2]; drawOrbit(); } }
    else { xpEnter(); }
  }
  function openGal() {
    var p = document.getElementById('galpage'); if (!p) return;
    p.hidden = false; GAL.open = true;
    GAL.sx0 = 0; GAL.sy0 = 0; GAL.sz0 = 0; GAL.szoom = 1; GAL.syaw = -0.6; GAL.spitch = 0.35; GAL.sel = -1; GAL.selGaia = -1; GAL.focusName = '太阳';
    var gb0 = document.getElementById('galentry'); if (gb0) gb0.hidden = true;
    if (GAL.tab === undefined) GAL.tab = 0;
    if (!GAL.loaded && !GAL.loading) loadGaia();
    applyTab();
    if (GAL.tab === 0 && GAL.loaded && window.__skyViewInfo) window.__skyViewInfo();
    if (!GAL.raf) { lastTs = performance.now(); GAL.raf = requestAnimationFrame(loop); }
    document.getElementById('gal-play').textContent = GAL.playing ? '⏸ 暂停' : '▶ 播放';
  }
  function closeGal() {
    var p = document.getElementById('galpage'); if (!p) return;
    p.hidden = true; GAL.open = false; GAL.playing = false;
    xpAutoStop();
  }

  function loadGaia() {
    GAL.loading = true;
    setStatus('加载 Gaia DR3 抽样 …');
    fetch('prodata/gaia3d.bin').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then(function (buf) {
        GAL.buf = buf; GAL.n = Math.floor(buf.byteLength / 16); GAL.loaded = true; GAL.loading = false;
        var el = document.getElementById('gal-n'); if (el) el.textContent = GAL.n.toLocaleString('en-US');
        setStatus('Gaia DR3 均匀抽样 ' + GAL.n.toLocaleString('en-US') + ' 颗（全表约 18.1 亿源）· 3D 星图 + 星云星团 ' + DSO2.length + ' 个（OpenNGC）');
        buildSky3D();
      }).catch(function (e) {
        GAL.loading = false; setStatus('Gaia 数据加载失败: ' + e.message);
      });
  }

  function fmtRA(ra) {
    var hh = ra / 15, h = Math.floor(hh), mm = Math.floor((hh - h) * 60), ss = Math.round(((hh - h) * 60 - mm) * 60);
    if (ss === 60) { ss = 0; mm++; } if (mm === 60) { mm = 0; h++; }
    return h + 'h ' + (mm < 10 ? '0' : '') + mm + 'm ' + (ss < 10 ? '0' : '') + ss + 's';
  }
  function fmtDec(dec) {
    var sg = dec < 0 ? '−' : '+', a = Math.abs(dec), dd = Math.floor(a), mm = Math.round((a - dd) * 60);
    if (mm === 60) { mm = 0; dd++; }
    return sg + dd + '° ' + (mm < 10 ? '0' : '') + mm + '′';
  }
  function openEntry(di, doFocus) {
    var o = DSO2[di]; if (!o) return;
    GAL.sel = di; GAL.selGaia = -1;
    if (doFocus) GAL.focusName = o.n;
    if (doFocus && GAL.dso3 && GAL.dso3[di]) { var q3 = GAL.dso3[di]; GAL.sx0 = q3.x; GAL.sy0 = q3.y; GAL.sz0 = q3.z; GAL.szoom = Math.max(GAL.szoom, 30); }
    drawSky3D(); if (window.__skyViewInfo) window.__skyViewInfo();
    var key = o.n.split(' ')[0], info = DESCS[key] || {};
    var g = toGal(o.ra, o.dec);
    var h = '';
    h += '<div class="ge-type">' + (TYPES[o.t] || o.t) + (o.con ? ' · ' + (CON_ZH[o.con] || o.con + '座') : '') + '</div>';
    h += '<h3>' + o.n + '</h3>';
    if (info.zh) h += '<div class="ge-zh">' + info.zh + '</div>';
    if (o.c) h += '<div style="color:#9fb2c8">' + o.c + '</div>';
    h += '<table>';
    h += '<tr><td>赤经 RA</td><td>' + fmtRA(o.ra) + '（' + o.ra.toFixed(2) + '°）</td></tr>';
    h += '<tr><td>赤纬 Dec</td><td>' + fmtDec(o.dec) + '</td></tr>';
    h += '<tr><td>银道</td><td>l = ' + g[0].toFixed(1) + '° · b = ' + g[1].toFixed(1) + '°</td></tr>';
    h += '<tr><td>视星等</td><td>' + (o.v || '—') + '</td></tr>';
    h += '<tr><td>视直径</td><td>' + (o.s ? o.s + '′' : '—') + '</td></tr>';
    var isGal = /^(G|GPair|GTrpl|GGroup)$/.test(o.t);
    if (!isGal && typeof o.d === 'number') h += '<tr><td>距离（估）</td><td>≈ ' + o.d.toFixed(2) + ' kpc（' + (o.d * 3261.6).toFixed(0) + ' 光年）· 由同天区 Gaia 星平均视差估计</td></tr>';
    if (isGal) h += '<tr><td>距离</td><td>河外星系（Mpc 量级；3D 星图里仅按方向示意）</td></tr>';
    h += '<tr><td>类型</td><td>' + (TYPES[o.t] || o.t) + '（' + o.t + '）</td></tr>';
    h += '<tr><td>来源</td><td>OpenNGC · NGC/IC 目录</td></tr>';
    h += '</table>';
    var im = (window.DSOIMG && window.DSOIMG[key]) ? window.DSOIMG[key] : null;
    if (im && im.img) h += '<img class="ge-img" src="' + im.img + '" alt="' + key + '">';
    if (info.d) h += '<div class="ge-desc">' + info.d + '</div>';
    else h += '<div class="ge-desc" style="color:#8fa5c8">暂无词条 · 编号 <b style="color:#cfe0f5">' + o.n + '</b>' + (o.c ? '（' + o.c + '）' : '') + '</div>';
    var wl = im ? im.wiki : (/^M\d+/.test(key) ? 'https://en.wikipedia.org/wiki/Messier_' + key.slice(1) : '');
    var sl = im ? im.simbad : 'https://simbad.u-strasbg.fr/simbad/sim-id?Ident=' + encodeURIComponent(key);
    h += '<div class="ge-links">资料：' + (wl ? '<a href="' + wl + '" target="_blank" rel="noopener">Wikipedia ↗</a> · ' : '') + '<a href="' + sl + '" target="_blank" rel="noopener">SIMBAD ↗</a></div>';
    if (im && im.img) h += '<div style="font-size:11px;color:#7f95b8">图像：CDS hips2fits · DSS2 color（640×640）</div>';
    var el = document.getElementById('galentry-body'); if (el) el.innerHTML = h;
    var box = document.getElementById('galentry'); if (box) box.hidden = false;
  }

  var SPCLS = {
    O: ['O 型星', '≥ 30,000 K', '最炽热、蓝白色的恒星，寿命短而稀有'],
    B: ['B 型星', '10,000–30,000 K', '蓝白色高温星（如参宿七、角宿一）'],
    A: ['A 型星', '7,500–10,000 K', '白色恒星，氢吸收线最强（如天狼星、织女星）'],
    F: ['F 型星', '6,000–7,500 K', '黄白色恒星（如南河三、北极星）'],
    G: ['G 型星', '5,200–6,000 K', '黄色恒星，太阳就是 G2V 型'],
    K: ['K 型星', '3,700–5,200 K', '橙色恒星（如大角星、天仓五）'],
    M: ['M 型星', '2,400–3,700 K', '红色冷星，数量最多（如比邻星、巴纳德星）'],
    L: ['L 型', '1,300–2,400 K', '褐矮星，暗红 / 红外'],
    T: ['T 型', '700–1,300 K', '褐矮星，红外'],
    Y: ['Y 型', '< 700 K', '最冷的褐矮星']
  };
  function wl2rgb(w) {
    var r = 0, g = 0, b = 0;
    if (w >= 380 && w < 440) { r = -(w - 440) / 60; b = 1; }
    else if (w < 490) { g = (w - 440) / 50; b = 1; }
    else if (w < 510) { g = 1; b = -(w - 510) / 20; }
    else if (w < 580) { r = (w - 510) / 70; g = 1; }
    else if (w < 645) { r = 1; g = -(w - 645) / 65; }
    else if (w <= 780) { r = 1; }
    var f = 1;
    if (w >= 380 && w < 420) f = 0.3 + 0.7 * (w - 380) / 40;
    else if (w > 700) f = 0.3 + 0.7 * (780 - w) / 80;
    var q = function (x) { return Math.round(255 * Math.pow(Math.max(0, Math.min(1, x)) * f, 0.8)); };
    return q(r) + ',' + q(g) + ',' + q(b);
  }
  function planck(lam, T) {
    if (!T || T <= 0) return 0;
    var x = 1.4388e7 / (lam * T);
    return 1 / (Math.pow(lam, 5) * (Math.exp(Math.min(700, x)) - 1));
  }
  function specColor(w) {
    if (w >= 380 && w <= 780) return wl2rgb(w);
    if (w < 380) return '76,52,150';
    return '120,32,26';
  }
  function xpBlock(cls, Tk, xp) {
    var info = SPCLS[cls] || ['恒星', '', '恒星光谱'];
    var Wd = 360, n = xp.flux.length, i;
    var bars = '', pts = [], mx = 0;
    for (i = 0; i < n; i++) {
      var w0 = 336 + 2 * i;
      bars += '<rect x="' + (i * Wd / n).toFixed(1) + '" y="62" width="' + (Wd / n + 0.4).toFixed(1) + '" height="14" fill="rgb(' + specColor(w0) + ')" opacity=".8"/>';
      if (xp.flux[i] > mx) mx = xp.flux[i];
    }
    for (i = 0; i < n; i++) pts.push((i * Wd / (n - 1)).toFixed(1) + ',' + (56 - 48 * xp.flux[i] / mx).toFixed(1));
    var out = '<div class="ge-spec"><div class="ge-spechead">光谱词条 · ' + info[0] + ' · 实测 Gaia DR3 XP 光谱</div>';
    out += '<svg class="ge-specsvg" viewBox="0 0 360 84" preserveAspectRatio="none">' + bars + '<polyline fill="none" stroke="#eaf3ff" stroke-width="1.4" points="' + pts.join(' ') + '"/></svg>';
    out += '<div class="ge-specwk"><span>336 nm</span><span>Gaia XP 平均光谱 · 343 点 · 每 2 nm</span><span>1020 nm</span></div>';
    out += '<div class="ge-desc"><b>' + info[0] + '</b>：' + info[2] + '。上方为 Gaia DR3/SP 实测 BP/RP 平均光谱（按峰值归一化，336–1020 nm）。' + (Tk ? '有效温度 ≈ ' + Tk + ' K。' : '') + '</div>';
    out += '<div class="ge-links">资料：<a href="https://en.wikipedia.org/wiki/Stellar_classification" target="_blank" rel="noopener">Wikipedia · 恒星光谱分类 ↗</a> · <a href="https://www.cosmos.esa.int/web/gaia/dr3-xp-spectra" target="_blank" rel="noopener">Gaia DR3 XP 光谱 ↗</a></div>';
    out += '<div style="font-size:11px;color:#7f95b8">实测光谱：Gaia DR3/SP XPSD 数据库（343 点 8-bit 采样，336 + 2i nm）· 视星等 G ' + (xp.mag !== undefined ? (+xp.mag).toFixed(2) : '—') + '</div>';
    out += '</div>';
    return out;
  }
  function specBlock(cls, Tk, spc, xp) {
    if (xp && xp.flux && xp.flux.length) return xpBlock(cls, Tk, xp);
    var info = SPCLS[cls] || ['恒星', '', '恒星光谱'];
    var Wd = 360, n = 72, i;
    var bars = '', pts = [], mx = 0, vals = [];
    for (i = 0; i < n; i++) {
      var wl = 380 + 400 * (i + 0.5) / n;
      bars += '<rect x="' + (i * Wd / n).toFixed(1) + '" y="62" width="' + (Wd / n + 0.5).toFixed(1) + '" height="14" fill="rgb(' + wl2rgb(wl) + ')" opacity=".85"/>';
    }
    for (i = 0; i <= n; i++) { var lam = 380 + 400 * i / n; var v = planck(lam, Tk || 5800); vals.push(v); if (v > mx) mx = v; }
    for (i = 0; i <= n; i++) pts.push((i * Wd / n).toFixed(1) + ',' + (56 - 48 * vals[i] / mx).toFixed(1));
    var wmax = Tk ? Math.round(2.89777e6 / Tk) : 0;
    var out = '<div class="ge-spec"><div class="ge-spechead">光谱词条 · ' + info[0] + (info[1] ? ' · ' + info[1] : '') + '</div>';
    out += '<svg class="ge-specsvg" viewBox="0 0 360 84" preserveAspectRatio="none">' + bars + '<polyline fill="none" stroke="#eaf3ff" stroke-width="1.6" points="' + pts.join(' ') + '"/></svg>';
    out += '<div class="ge-specwk"><span>380 nm</span><span>可见光 · 黑体谱' + (Tk ? '（' + Tk + ' K）' : '') + '</span><span>780 nm</span></div>';
    out += '<div class="ge-desc"><b>' + info[0] + '</b>：' + info[2] + '。' + (Tk ? '按 ' + Tk + ' K 的普朗克黑体谱绘制上方曲线（归一化），峰值波长约 ' + wmax + ' nm。' : '') + '</div>';
    out += '<div class="ge-links">资料：<a href="https://en.wikipedia.org/wiki/Stellar_classification" target="_blank" rel="noopener">Wikipedia · 恒星光谱分类 ↗</a> · <a href="https://www.cosmos.esa.int/web/gaia/dr3-xp-spectra" target="_blank" rel="noopener">Gaia DR3 XP 光谱 ↗</a></div>';
    if (spc && spc.sid && spc.teff) out += '<div style="font-size:11px;color:#7f95b8">Gaia DR3 source_id ' + spc.sid + ' · 有效温度 / log g / 金属丰度来自 Gaia DR3 GSP-Phot</div>';
    out += '</div>';
    return out;
  }

  function openStarEntry(si, doFocus) {
    var o = STARSN[si]; if (!o) return;
    GAL.sel = -(si + 1); GAL.selGaia = -1;
    if (doFocus) { GAL.focusName = (o.zh ? o.zh + ' ' : '') + o.n; GAL.sx0 = o.x; GAL.sy0 = o.y; GAL.sz0 = o.z; GAL.szoom = Math.max(GAL.szoom, 40); }
    drawSky3D(); if (window.__skyViewInfo) window.__skyViewInfo();
    var h = '';
    h += '<div class="ge-type">恒星 · ' + (CON_ZH[o.con] || (o.con ? o.con + '座' : '')) + '</div>';
    h += '<h3>' + (o.zh ? o.zh + ' ' : '') + o.n + '</h3>';
    h += '<table>';
    h += '<tr><td>距离</td><td>' + o.d + ' pc（' + (o.d * 3.2616).toFixed(1) + ' 光年）</td></tr>';
    h += '<tr><td>视星等</td><td>' + o.mg + '</td></tr>';
    if (o.sp) h += '<tr><td>光谱型</td><td>' + o.sp + '</td></tr>';
    if (o.ci !== null && o.ci !== undefined) h += '<tr><td>色指数</td><td>B−V ' + o.ci + '</td></tr>';
    h += '<tr><td>赤经/赤纬</td><td>' + fmtRA(o.ra) + ' · ' + fmtDec(o.dec) + '</td></tr>';
    h += '<tr><td>类型</td><td>恒星（HYG 星表 · 25 pc 内）</td></tr>';
    var spc = (window.STARSPEC && STARSPEC[o.n]) || null;
    var cls = (o.sp || '').trim().charAt(0).toUpperCase();
    var Tk = (spc && spc.teff) ? Math.round(spc.teff) : ((o.ci !== null && o.ci !== undefined) ? Math.round(4600 * (1 / (0.92 * o.ci + 1.7) + 1 / (0.92 * o.ci + 0.62))) : 0);
    if (Tk) h += '<tr><td>有效温度</td><td>≈ ' + Tk + ' K' + (spc && spc.teff ? '（Gaia DR3 GSP-Phot）' : '（由 B−V 估算）') + '</td></tr>';
    if (spc && spc.logg) h += '<tr><td>表面重力</td><td>log g = ' + (+spc.logg).toFixed(2) + '</td></tr>';
    if (spc && spc.mh !== null && spc.mh !== undefined) h += '<tr><td>金属丰度</td><td>[M/H] = ' + (+spc.mh).toFixed(2) + '</td></tr>';
    h += '</table>';
    if (o.img) h += '<img class="ge-img" src="' + o.img + '" alt="' + o.n + '">';
    if (o.desc) h += '<div class="ge-desc">' + o.desc + '</div>';
    else h += '<div class="ge-desc" style="color:#8fa5c8">暂无词条 · 编号 <b style="color:#cfe0f5">' + o.n + '</b></div>';
    h += '<div class="ge-links">资料：<a href="' + o.wiki + '" target="_blank" rel="noopener">Wikipedia ↗</a> · <a href="' + o.simbad + '" target="_blank" rel="noopener">SIMBAD ↗</a></div>';
    if (o.img) h += '<div style="font-size:11px;color:#7f95b8">图像：CDS hips2fits · DSS2 color（640×640）</div>';
    h += specBlock(cls, Tk, spc, (window.STARXP && STARXP[o.n]) || null);
    var el = document.getElementById('galentry-body'); if (el) el.innerHTML = h;
    var box = document.getElementById('galentry'); if (box) box.hidden = false;
  }

  // ================= Gaia XP 光谱馆（全量 34,468,373 条 · 分块读取） =================
  var XP = { info: null, infoP: null, cache: {}, cacheCi: -1, last: -1, inited: false, lastRec: null, pin: null, xmap: null, xmapP: null, req: 0, hist: [], auto: 0, _autoCall: false };
  function xpInfo(cb) {
    if (XP.info) { cb(XP.info); return; }
    if (!XP.infoP) XP.infoP = fetch('prodata/gaiaxps/gaiaxp.json').then(function (r) { if (!r.ok) throw new Error('gaiaxp ' + r.status); return r.json(); }).then(function (j) { XP.info = j; return j; });
    XP.infoP.then(function (j) { cb(j); }).catch(function (e) { var c = document.getElementById('xp-card'); if (c) c.innerHTML = '<span style="color:#ff9a8a">光谱数据加载失败：' + e + '</span>'; });
  }
  function xpDecode(ab, off) {
    var dv = new DataView(ab), b = off * 367;
    return { ra: dv.getFloat32(b, true), dec: dv.getFloat32(b + 4, true), magG: dv.getFloat32(b + 8, true),
             parx: dv.getFloat32(b + 12, true), magBP: dv.getFloat32(b + 16, true), magRP: dv.getFloat32(b + 20, true),
             flux: new Uint8Array(ab, b + 24, 343) };
  }
  function xpLoad(idx, cb) {
    xpInfo(function (info) {
      var C = info.chunk, ci = Math.floor(idx / C), off = idx % C;
      if (XP.cacheCi === ci && XP.cache[ci]) { cb(xpDecode(XP.cache[ci], off)); return; }
      fetch('prodata/gaiaxps/chunk_' + String(ci).padStart(4, '0') + '.bin').then(function (r) { if (!r.ok) throw new Error('chunk ' + r.status); return r.arrayBuffer(); })
        .then(function (ab) { XP.cache = {}; XP.cache[ci] = ab; XP.cacheCi = ci; cb(xpDecode(ab, off)); })
        .catch(function (e) { cb(null, e); });
    });
  }
  function xpSvg(flux, cls, vw, vh) {
    vw = vw || 360; vh = vh || 84;
    var n = flux.length, i, mx = 0, bars = '', pts = [];
    for (i = 0; i < n; i++) if (flux[i] > mx) mx = flux[i];
    var barY = vh - 20, barH = 13, top = 8, bot = vh - 26;
    for (i = 0; i < n; i++) {
      var w0 = 336 + 2 * i;
      bars += '<rect x="' + (i * vw / n).toFixed(1) + '" y="' + barY + '" width="' + (vw / n + 0.4).toFixed(1) + '" height="' + barH + '" fill="rgb(' + specColor(w0) + ')" opacity=".8"/>';
    }
    for (i = 0; i < n; i++) pts.push((i * vw / (n - 1)).toFixed(1) + ',' + (bot - (bot - top) * flux[i] / (mx || 1)).toFixed(1));
    return '<svg class="' + (cls || 'ge-specsvg') + '" viewBox="0 0 ' + vw + ' ' + vh + '" preserveAspectRatio="none">' + bars + '<polyline fill="none" stroke="#eaf3ff" stroke-width="1.3" points="' + pts.join(' ') + '"/></svg>';
  }
  function xpColorName(bv) {
    return bv < 0 ? '蓝白（很热）' : bv < 0.6 ? '蓝白' : bv < 0.9 ? '白' : bv < 1.2 ? '黄白' : bv < 1.6 ? '橙' : '红（冷）';
  }
  function xpSmooth(fl) {   // 7 点滑动平均（镜像补边）；返回新数组（不改原 flux）
    var n = fl.length, out = new Float32Array(n), i, k, j, sm;
    for (i = 0; i < n; i++) {
      sm = 0;
      for (k = -3; k <= 3; k++) { j = i + k; if (j < 0) j = -j; if (j >= n) j = 2 * n - 2 - j; sm += fl[j]; }
      out[i] = sm / 7;
    }
    return out;
  }
  function xpPeak(flux) {   // 观测谱峰（7 点平滑后），nm
    var sm = xpSmooth(flux), pk = 0;
    for (var i = 1; i < sm.length; i++) if (sm[i] > sm[pk]) pk = i;
    return 336 + 2 * pk;
  }
  var XP_LINES = [['Hα', 656.3], ['Hβ', 486.1], ['Hγ', 434.0], ['Hδ', 410.2], ['Ca II K', 393.4], ['Ca II H', 396.8], ['Mg b', 517.5], ['Na D', 589.3], ['Ca I', 422.7], ['G band', 430.8], ['He I', 447.1], ['Ca II 854', 854.2]];
  function xpDips(flux) {   // 候选吸收线：对 12 条已知线各找 ±4nm 内最深点；连续谱 = 两侧 14–34 nm 中位数（取较矮一侧，避免斜坡假谷）
    var sm = xpSmooth(flux), n = sm.length, i, k;
    var mx = 0; for (i = 0; i < n; i++) if (sm[i] > mx) mx = sm[i];
    var out = [];
    for (var li = 0; li < XP_LINES.length; li++) {
      var wl = XP_LINES[li][1], c = Math.round((wl - 336) / 2);
      var lo = Math.max(8, c - 2), hi = Math.min(n - 9, c + 2);
      var mi = -1;
      for (i = lo; i <= hi; i++) if (mi < 0 || sm[i] < sm[mi]) mi = i;
      if (mi < 0) continue;
      var L = [], R = [];
      for (k = 7; k <= 17; k++) { if (mi - k >= 0) L.push(sm[mi - k]); if (mi + k < n) R.push(sm[mi + k]); }
      if (L.length < 5 || R.length < 5) continue;
      L.sort(function (a, b) { return a - b; }); R.sort(function (a, b) { return a - b; });
      var cont = Math.min(L[L.length >> 1], R[R.length >> 1]);
      if (!(cont > 0.08 * mx)) continue;
      var dep = (cont - sm[mi]) / cont;
      if (dep < 0.03) continue;
      out.push({ nm: 336 + 2 * mi, dep: dep, name: XP_LINES[li][0] });
    }
    out.sort(function (a, b) { return b.dep - a.dep; });
    return out.slice(0, 3);
  }
  function xpRenderHist() {
    var el = document.getElementById('xp-hist'); if (!el) return;
    var hh = '<span style="font-size:11px;color:#8fa5c8">最近浏览：</span>';
    var hs = XP.hist || [];
    for (var i = 0; i < hs.length; i++) hh += '<button class="chip" data-xphist="' + hs[i] + '" style="font-size:11px;padding:1px 6px;margin:1px">#' + (hs[i] + 1) + '</button>';
    if (!hs.length) hh += '<span style="font-size:11px;color:#5f7390">（暂无）</span>';
    el.innerHTML = hh;
  }
  function xpAutoBtn() { var b = document.getElementById('xp-auto'); if (b) b.textContent = XP.auto ? '⏸ 停止随机' : '▶ 自动随机'; }
  function xpAutoStop() { if (XP.auto) { clearInterval(XP.auto); XP.auto = 0; xpAutoBtn(); } }
  function xpAutoToggle() {
    if (XP.auto) { xpAutoStop(); return; }
    XP.auto = setInterval(function () {
      if ((GAL.tab || 0) !== 2 || !GAL.open) { xpAutoStop(); return; }
      var ae = document.activeElement;
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT')) return;   // 正在输入 → 这拍跳过
      XP._autoCall = true; xpRandom();
    }, 3500);
    xpAutoBtn(); XP._autoCall = true; xpRandom();
  }
  function xpBindHover(svg, rec, pin) {   // 鼠标十字线读数：λ / B flux /（A flux · Δ）
    svg.style.cursor = 'crosshair';
    svg.addEventListener('pointermove', function (e) {
      var r = svg.getBoundingClientRect(); if (!r.width) return;
      var t = (e.clientX - r.left) / r.width; if (t < 0) t = 0; if (t > 1) t = 1;
      var i = Math.round(t * (rec.flux.length - 1));
      var out = 'λ = ' + (336 + 2 * i) + ' nm · B flux ' + (rec.flux[i] / 255).toFixed(3) + '（' + rec.flux[i] + '/255）';
      if (pin) out += ' · A ' + (pin.flux[i] / 255).toFixed(3) + ' · Δ(B−A) ' + ((rec.flux[i] - pin.flux[i]) / 255).toFixed(3);
      var el = document.getElementById('xp-read'); if (el) el.textContent = out;
    });
    svg.addEventListener('pointerleave', function () { var el = document.getElementById('xp-read'); if (el) el.textContent = '　（鼠标移到图上可读 λ / flux）'; });
  }
  function xpSvg2(fA, fB, vw, vh) {   // A/B 双光谱叠加（各自归一化到峰值）
    vw = vw || 720; vh = vh || 170;
    var n = fA.length, i, mA = 0, mB = 0, bars = '', pa = [], pb = [];
    for (i = 0; i < n; i++) { if (fA[i] > mA) mA = fA[i]; if (fB[i] > mB) mB = fB[i]; }
    var barY = vh - 20, barH = 13, top = 8, bot = vh - 26;
    for (i = 0; i < n; i++) bars += '<rect x="' + (i * vw / n).toFixed(1) + '" y="' + barY + '" width="' + (vw / n + 0.4).toFixed(1) + '" height="' + barH + '" fill="rgb(' + specColor(336 + 2 * i) + ')" opacity=".55"/>';
    for (i = 0; i < n; i++) {
      var x = (i * vw / (n - 1)).toFixed(1);
      pa.push(x + ',' + (bot - (bot - top) * fA[i] / (mA || 1)).toFixed(1));
      pb.push(x + ',' + (bot - (bot - top) * fB[i] / (mB || 1)).toFixed(1));
    }
    return '<svg class="xpsvg" viewBox="0 0 ' + vw + ' ' + vh + '" preserveAspectRatio="none">' + bars +
      '<polyline fill="none" stroke="#7fc0ff" stroke-width="1.6" points="' + pa.join(' ') + '"/>' +
      '<polyline fill="none" stroke="#ffd27a" stroke-width="1.6" points="' + pb.join(' ') + '"/></svg>';
  }
  function xpMsg(t) {
    var el = document.getElementById('xp-msg'); if (!el) return;
    el.textContent = t || '';
    if (t) setTimeout(function () { if (el.textContent === t) el.textContent = ''; }, 4500);
  }
  function xpUpdateBtns() {
    var pin = document.getElementById('xp-pin'), un = document.getElementById('xp-unpin');
    if (pin) pin.style.display = (XP.pin && XP.pin.idx === XP.last) ? 'none' : '';
    if (un) un.style.display = XP.pin ? '' : 'none';
  }
  function xpShow(idx) {
    var fromAuto = XP._autoCall; XP._autoCall = false;
    if (!fromAuto) xpAutoStop();          // 手动查看 / 翻页 → 自动随机让路
    xpInfo(function (info) {
      idx = Number(idx); if (!isFinite(idx)) return;
      idx = Math.max(0, Math.min(info.n - 1, Math.round(idx))); XP.last = idx;
      var tok = XP.req = (XP.req || 0) + 1;
      var card = document.getElementById('xp-card'); if (!card) return;
      card.innerHTML = '<div style="color:#8fa5c8">加载光谱 #' + (idx + 1) + ' …（读取分块 ' + Math.floor(idx / info.chunk) + ' · 24 MB）</div>';
      xpLoad(idx, function (rec) {
        if (tok !== XP.req) return;            // 过期响应（快速翻页 / 颜色扫描晚到）→ 丢弃
        if (!rec) { card.innerHTML = '<div style="color:#ff9a8a">分块加载失败</div>'; return; }
        rec.idx = idx; XP.lastRec = rec;
        var hasBV = rec.magBP > -1.4 && rec.magRP > -1.4;
        var bv = hasBV ? rec.magBP - rec.magRP : NaN;
        var pk = xpPeak(rec.flux);
        var dips = xpDips(rec.flux);
        var cmp = XP.pin && XP.pin.idx !== idx;
        var h = '<h3>Gaia DR3/SP XP 光谱 · 编号 #' + (idx + 1) + ' <span style="font-size:12px;color:#8fa5c8">（按 G 星等升序）</span></h3>';
        if (cmp) {
          var bvf = function (v) { return (typeof v === 'number' && isFinite(v)) ? v.toFixed(2) : '—'; };
          h += '<div class="xpcmp"><span><i style="background:#7fc0ff"></i>A：#' + (XP.pin.idx + 1) + ' · G ' + XP.pin.magG.toFixed(2) + ' · BP−RP ' + bvf(XP.pin.bv) + '</span>' +
               '<span><i style="background:#ffd27a"></i>B：#' + (idx + 1) + ' · G ' + rec.magG.toFixed(2) + ' · BP−RP ' + bvf(bv) + '</span>' +
               '<span>ΔG ' + (XP.pin.magG - rec.magG).toFixed(2) + ' · Δ(BP−RP) ' + (isFinite(XP.pin.bv) && isFinite(bv) ? bvf(XP.pin.bv - bv) : '—') + '</span>' +
               '<span style="color:#8fa5c8">（A、B 各自按峰值归一化 · 只比谱形）</span></div>';
          h += xpSvg2(XP.pin.flux, rec.flux, 720, 170);
        } else {
          if (XP.pin) h += '<div class="xpcmp"><span><i style="background:#ffd27a"></i>当前即 A（对比基准）· 换一条看对比</span></div>';
          h += xpSvg(rec.flux, 'xpsvg', 720, 170);
        }
        h += '<div class="ge-specwk"><span>336 nm</span><span>Gaia DR3/SP 实测 BP/RP 平均光谱 · 343 点 · 每 2 nm</span><span>1020 nm</span></div>';
        h += '<div id="xp-read" class="xpnote" style="min-height:16px;color:#ffd27a;margin:2px 0 4px">　（鼠标移到图上可读 λ / flux）</div>';
        h += '<table class="xptab">';
        h += '<tr><td>G 星等</td><td>' + rec.magG.toFixed(3) + '</td></tr>';
        h += '<tr><td>BP − RP</td><td>' + (hasBV ? bv.toFixed(2) + '（' + xpColorName(bv) + '）' : '—（缺 BP/RP 测光）') + '</td></tr>';
        h += '<tr><td>峰值波长</td><td>观测谱峰（7 点平滑）≈ ' + pk + ' nm' + ((pk === 336 || pk === 1020) ? '（在覆盖边缘）' : '') + '</td></tr>';
        var dipStr = '—（未检出明显候选）';
        if (dips.length) dipStr = dips.map(function (d) { return d.name + ' ≈' + d.nm + ' nm · 深 ' + Math.round(d.dep * 100) + '%'; }).join(' · ');
        h += '<tr><td>候选吸收线<br><span style="font-size:10px;color:#7f95b8">（自动比对 · 非证认）</span></td><td>' + dipStr + '</td></tr>';
        h += '<tr><td>视差 / 距离</td><td>' + (rec.parx > 0 ? rec.parx.toFixed(3) + ' mas → ' + Math.round(1000 / rec.parx) + ' pc（' + Math.round(1000 / rec.parx * 3.2616) + ' 光年）' : rec.parx.toFixed(3) + ' mas（无可靠距离）') + '</td></tr>';
        h += '<tr><td>赤经 / 赤纬</td><td>' + fmtRA(rec.ra) + ' · ' + fmtDec(rec.dec) + '</td></tr>';
        h += '<tr><td>数据</td><td>Gaia DR3/SP XPSD · 全量 34,468,373 条之一</td></tr>';
        h += '</table>';
        if (XP.xmap && XP.xmap[idx] && XP.xmap[idx].length) {
          var sa = XP.xmap[idx], bh = '';
          for (var q = 0; q < sa.length; q++) bh += '<button class="chip" data-xpstar="' + sa[q] + '" style="margin:2px 4px 0 0">🌟 在星图里看这颗星（Gaia 抽样 #' + (sa[q] + 1) + '）' + (sa.length > 1 ? ' · ' + (q + 1) + '/' + sa.length : '') + '</button>';
          h += '<div style="margin-top:8px">' + bh + '</div>';
        }
        card.innerHTML = h;
        var inp = document.getElementById('xp-idx'); if (inp) inp.value = idx + 1;
        var svg = card.querySelector('svg.xpsvg'); if (svg) xpBindHover(svg, rec, cmp ? XP.pin : null);
        var wrap = document.getElementById('xpwrap'); if (wrap) wrap.scrollTop = 0;
        XP.hist = XP.hist || [];
        var hj = XP.hist.indexOf(idx); if (hj >= 0) XP.hist.splice(hj, 1);
        XP.hist.unshift(idx); if (XP.hist.length > 10) XP.hist.length = 10;
        xpRenderHist();
        xpUpdateBtns();
      });
    });
  }
  function xpPin() {
    var r = XP.lastRec; if (!r || XP.last < 0) return;
    if (r.idx !== XP.last) { xpMsg('正在加载新光谱… 加载完再点「设为 A」'); return; }
    if (XP.pin && XP.pin.idx === XP.last) XP.pin = null;
    else XP.pin = { idx: XP.last, magG: r.magG, bv: (r.magBP > -1.4 && r.magRP > -1.4) ? r.magBP - r.magRP : NaN, flux: new Uint8Array(r.flux) };
    xpMsg(XP.pin ? '已设为 A 对比（#' + (XP.pin.idx + 1) + '）→ 换一条光谱看叠加对比' : '已取消 A 对比');
    xpShow(XP.last);
  }
  function xpUnpin() { if (!XP.pin) return; XP.pin = null; xpMsg('已取消 A 对比'); xpShow(XP.last); }
  // ---- 按 Gaia DR3 source_id 查询（G<10 亮星映射表 prodata/xp_sid.bin：lo,hi,xpIndex × uint32，按 source_id 升序） ----
  var XPSID = { buf: null, arr: null, n: 0, loading: null };
  function xpSidLoad(cb) {
    if (XPSID.arr) { cb(true); return; }
    if (!XPSID.loading) XPSID.loading = fetch('prodata/xp_sid.bin').then(function (r) { if (!r.ok) throw new Error('xp_sid ' + r.status); return r.arrayBuffer(); })
      .then(function (ab) { XPSID.buf = ab; XPSID.arr = new Uint32Array(ab); XPSID.n = (ab.byteLength / 12) | 0; })
      .catch(function () { XPSID.loading = null; });
    XPSID.loading.then(function () { cb(!!XPSID.arr); });
  }
  function xpSidFind(str) {   // 返回 xpIndex，或 -1（用 BigInt 解析 64 位 source_id，避免 Number 精度丢失）
    if (!/^\d{1,19}$/.test(str)) return -1;
    var big; try { big = BigInt(str); } catch (e) { return -1; }
    if (big < 0n || big > 18446744073709551615n) return -1;
    var hi = Number(big >> 32n), lo = Number(big & 0xffffffffn);
    var a = XPSID.arr, L = 0, R = XPSID.n - 1;
    while (L <= R) {
      var mid = (L + R) >> 1, mh = a[mid * 3 + 1], ml = a[mid * 3];
      if (mh < hi || (mh === hi && ml < lo)) L = mid + 1;
      else if (mh > hi || (mh === hi && ml > lo)) R = mid - 1;
      else return a[mid * 3 + 2];
    }
    return -1;
  }
  function xpSidGo() {
    var inp = document.getElementById('xp-sid'); if (!inp) return;
    var str = (inp.value || '').replace(/\s+/g, '');
    if (!str) { xpMsg('请输入 Gaia DR3 source_id'); return; }
    xpMsg('正在查 source_id ' + str + ' …');
    xpSidLoad(function (ok) {
      if (!ok) { xpMsg('xp_sid.bin 加载失败'); return; }
      var ix = xpSidFind(str);
      if (ix < 0) { xpMsg('没找到 ' + str + '：目前只收录 G<10 的亮星（约 42 万颗）的 Gaia DR3 source_id'); return; }
      xpMsg('Gaia DR3 source_id ' + str + ' → XP 编号 #' + (ix + 1));
      xpShow(ix);
    });
  }
  function xpCopyCSV() {
    var r = XP.lastRec; if (!r) return;
    if (r.idx !== XP.last) { xpMsg('正在加载新光谱… 加载完再复制'); return; }
    var lines = ['# gaia_xp_index=' + (XP.last + 1) + ', G=' + r.magG.toFixed(3) + ', BP-RP=' + (r.magBP - r.magRP).toFixed(2) + ', RA_deg=' + r.ra.toFixed(5) + ', Dec_deg=' + r.dec.toFixed(5), 'wavelength_nm,flux_norm'];
    for (var i = 0; i < r.flux.length; i++) lines.push((336 + 2 * i) + ',' + (r.flux[i] / 255).toFixed(4));
    var txt = lines.join('\n');
    var done = function () { xpMsg('已复制 #' + (XP.last + 1) + ' 的 343 点 CSV（' + txt.length + ' 字符）'); };
    function fallbackCopy() {
      try {
        var ta = document.createElement('textarea');
        ta.value = txt; ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
        document.body.appendChild(ta); ta.focus(); ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) { done(); return; }
        showCsvBox();
      } catch (e) { showCsvBox(); }
    }
    function showCsvBox() {
      var oldbox = document.getElementById('xp-csvbox'); if (oldbox) oldbox.remove();
      var d = document.createElement('div'); d.id = 'xp-csvbox';
      d.innerHTML = '<div style="font-size:11px;color:#8fa5c8;margin-top:6px">剪贴板不可用 → 手动复制下面的 CSV：<button class="chip" id="xp-csvsel">全选</button></div><textarea id="xp-csvta" rows="4" readonly style="width:100%;box-sizing:border-box;background:#0d1628;color:#cfe0f5;border:1px solid #2a3c5c;border-radius:6px;font-size:11px"></textarea>';
      d.querySelector('#xp-csvta').value = txt;
      var card = document.getElementById('xp-card'); if (card) card.appendChild(d);
      var sb = d.querySelector('#xp-csvsel'); if (sb) sb.addEventListener('click', function () { var ta = document.getElementById('xp-csvta'); ta.focus(); ta.select(); });
      xpMsg('剪贴板不可用：CSV 已显示在下方，可「全选」后 Ctrl+C');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, fallbackCopy);
    else fallbackCopy();
  }
  function xpRandom() {
    xpInfo(function (info) {
      var sel = document.getElementById('xp-range'); var bi = sel ? +sel.value : 0;
      var bk = info.buckets[bi] || info.buckets[0];
      var colEl = document.getElementById('xp-color'); var col = colEl ? colEl.value : 'all';
      if (col === 'all') { xpShow(bk[1] + Math.floor(Math.random() * Math.max(1, bk[2] - bk[1]))); return; }
      // 颜色筛选：在星等范围内随机挑块 → 扫该块的 BP−RP → 随机取一条符合的
      var C = info.chunk, lo = bk[1], hi = bk[2];
      var c0 = Math.floor(lo / C), c1 = Math.floor((hi - 1) / C);
      var tried = {}, attempts = 0, found = false;
      function attempt() {
        if (found) return;
        if (attempts >= 8) { xpMsg('没找到符合颜色条件的记录（可换范围/颜色再试）'); return; }
        attempts++;
        var ci = -1, a;
        for (a = 0; a < 30; a++) { var cc = c0 + Math.floor(Math.random() * (c1 - c0 + 1)); if (!tried[cc]) { ci = cc; break; } }
        if (ci < 0) { for (var cc0 = c0; cc0 <= c1; cc0++) if (!tried[cc0]) { ci = cc0; break; } }
        if (ci < 0) { xpMsg('该范围内已没有未试过的块了（可换范围/颜色）'); return; }
        tried[ci] = 1;
        function scan(ab) {
          var dv = new DataView(ab), ks = Math.max(0, lo - ci * C), ke = Math.min(C, hi - ci * C), hits = [];
          for (var k = ks; k < ke; k++) {
            var b = k * 367, bp = dv.getFloat32(b + 16, true), rp = dv.getFloat32(b + 20, true), bv = bp - rp;
            if (!(bp > -1.4) || !(rp > -1.4)) continue;   // 缺 BP/RP 测光 → 跳过
            if ((col === 'blue' && bv < 0.6) || (col === 'mid' && bv >= 0.6 && bv < 1.2) || (col === 'red' && bv >= 1.2)) hits.push(k);
          }
          if (!hits.length) { attempt(); return; }
          found = true;
          XP.cache = {}; XP.cache[ci] = ab; XP.cacheCi = ci;
          xpMsg('颜色筛选：' + (col === 'blue' ? '蓝白 BP−RP<0.6' : col === 'mid' ? '黄白 0.6–1.2' : '橙红 ≥1.2') + ' · 第 ' + attempts + ' 块 · 命中 ' + hits.length + ' 条');
          xpShow(ci * C + hits[Math.floor(Math.random() * hits.length)]);
        }
        if (XP.cacheCi === ci && XP.cache[ci]) scan(XP.cache[ci]);
        else fetch('prodata/gaiaxps/chunk_' + String(ci).padStart(4, '0') + '.bin').then(function (r) { if (!r.ok) throw new Error('chunk ' + r.status); return r.arrayBuffer(); }).then(scan).catch(function () { attempt(); });
      }
      attempt();
    });
  }
  function xpEnter() {
    if (XP.inited) return; XP.inited = true;
    xpInfo(function (info) {
      var st = document.getElementById('xp-stat');
      if (st) st.innerHTML = '全量 <b style="color:#ffd27a">' + info.n.toLocaleString('en-US') + '</b> 条 · ' + info.chunks + ' 个分块（每块 ' + info.chunk + ' 条 / 24 MB）· 星等 ' + info.magMin.toFixed(2) + ' … ' + info.magMax.toFixed(2) + ' · 343 点 · 336–1020 nm · 按 G 星等升序编号' + (info.matchCount ? ' · 与 3D 星图匹配 <b style="color:#8fe38f">' + info.matchCount.toLocaleString('en-US') + '</b> 颗' : '');
      var sel = document.getElementById('xp-range');
      if (sel) { var o = ''; for (var i = 0; i < info.buckets.length; i++) o += '<option value="' + i + '">' + info.buckets[i][0] + '</option>'; sel.innerHTML = o; }
      if (!XP.xmapP) XP.xmapP = fetch('prodata/xp_match.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j) return;
        var m = {};
        for (var i = 0; i < j.n; i++) { var xx = j.x[i]; (m[xx] || (m[xx] = [])).push(j.s[i]); }
        XP.xmap = m;
        if ((GAL.tab || 0) === 2 && XP.last >= 0) xpShow(XP.last);   // 晚到 → 重绘补按钮
      }).catch(function () { });
      xpShow(Math.floor(Math.random() * info.n));
    });
  }
  // ---- 3D 星图（10M 抽样）↔ 全量 XP 光谱 的位置匹配 ----
  var XPMAP = null, XPMAP_loading = false, XPMAP_cbs = [];
  function loadXPMatch(cb) {
    if (XPMAP) { cb(); return; }
    XPMAP_cbs.push(cb);
    if (XPMAP_loading) return;
    XPMAP_loading = true;
    fetch('prodata/xp_match.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      XPMAP = {};
      if (j && j.n) for (var i = 0; i < j.n; i++) XPMAP[j.s[i]] = j.x[i];
      XPMAP_loading = false; var q = XPMAP_cbs; XPMAP_cbs = []; q.forEach(function (f) { f(); });
    }).catch(function () { XPMAP = {}; XPMAP_loading = false; var q = XPMAP_cbs; XPMAP_cbs = []; q.forEach(function (f) { f(); }); });
  }
  function xpMiniHTML(idx, rec) {
    var bv = rec.magBP - rec.magRP;
    return '<div class="ge-spec"><div class="ge-spechead">⚡ 实测 Gaia DR3/SP XP 光谱 · 全量光谱库 #' + (idx + 1) + '</div>' + xpSvg(rec.flux, 'ge-specsvg', 360, 84) +
      '<div class="ge-specwk"><span>336 nm</span><span>343 点 · 每 2 nm</span><span>1020 nm</span></div>' +
      '<div class="ge-desc">G = ' + rec.magG.toFixed(2) + ' · BP−RP = ' + bv.toFixed(2) + '（' + xpColorName(bv) + '）' + (rec.parx > 0 ? ' · ' + Math.round(1000 / rec.parx) + ' pc' : '') + '</div>' +
      '<div style="margin-top:4px"><button class="chip" data-xpgoto="' + idx + '">在 XP 光谱馆查看 ↗</button></div></div>';
  }

  function init() {
    cv1 = document.getElementById('galcv1'); cv2 = document.getElementById('galcv2');
    if (!cv1 || !cv2) return;
    document.getElementById('btn-galaxy').addEventListener('click', openGal);
    document.getElementById('gal-close').addEventListener('click', closeGal);
    document.getElementById('gal-play').addEventListener('click', function () { GAL.playing = !GAL.playing; this.textContent = GAL.playing ? '⏸ 暂停' : '▶ 播放'; });
    var _gpos = document.getElementById('gal-pos'); if (_gpos) _gpos.addEventListener('click', function () { homeSky(); });
    var _goh = document.getElementById('gal-orbit-home'); if (_goh) _goh.addEventListener('click', function () { GAL.yaw = 0.6; GAL.pitch = 0.55; GAL.zoom = 1; drawOrbit(); });
    document.getElementById('gal-reset').addEventListener('click', function () { GAL.t = 0; GAL.yaw = 0.6; GAL.pitch = 0.55; GAL.zoom = 1; drawOrbit(); });
    document.getElementById('gal-speed').addEventListener('input', function () { GAL.speed = +this.value; });
    document.addEventListener('keydown', function (e) {
      if (!GAL.open) return;
      var tg = e.target;
      if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable)) return;   // 输入框里 Backspace/Esc 不抢
      if ((GAL.tab || 0) === 2 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        if (!e.repeat && XP.last >= 0) xpShow(XP.last + (e.key === 'ArrowLeft' ? -1 : 1));
        return;
      }
      var focused = (GAL.sx0 || GAL.sy0 || GAL.sz0 || GAL.sel !== -1 || GAL.selGaia >= 0 || GAL.szoom !== 1);
      if (e.key === 'Escape' || e.key === 'Backspace') {
        if (focused) { homeSky(); e.preventDefault(); return; }
        if (e.key === 'Escape') closeGal();
      }
    });
    window.addEventListener('resize', function () {
      if (!GAL.open) return;
      applyTab();
    });
    var gt1 = document.getElementById('galt-1'), gt2 = document.getElementById('galt-2'), gt3 = document.getElementById('galt-3');
    if (gt1) gt1.addEventListener('click', function () { GAL.tab = 0; applyTab(); });
    if (gt2) gt2.addEventListener('click', function () { GAL.tab = 1; applyTab(); });
    if (gt3) gt3.addEventListener('click', function () { GAL.tab = 2; applyTab(); });
    var xr = document.getElementById('xp-random'); if (xr) xr.addEventListener('click', xpRandom);
    var xg = document.getElementById('xp-go'); if (xg) xg.addEventListener('click', function () { var v = parseInt(document.getElementById('xp-idx').value, 10); if (v >= 1) xpShow(v - 1); });
    var xin = document.getElementById('xp-idx'); if (xin) xin.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var v = parseInt(this.value, 10); if (v >= 1) xpShow(v - 1); } });
    var xp_ = document.getElementById('xp-prev'); if (xp_) xp_.addEventListener('click', function () { if (XP.last > 0) xpShow(XP.last - 1); });
    var xn_ = document.getElementById('xp-next'); if (xn_) xn_.addEventListener('click', function () { xpInfo(function (info) { if (XP.last < info.n - 1) xpShow(XP.last + 1); }); });
    document.addEventListener('click', function (e) { var b2 = e.target.closest ? e.target.closest('[data-xpgoto]') : null; if (!b2) return; GAL.tab = 2; applyTab(); xpShow(+b2.getAttribute('data-xpgoto')); });
    var xpin_ = document.getElementById('xp-pin'); if (xpin_) xpin_.addEventListener('click', xpPin);
    var xunpin_ = document.getElementById('xp-unpin'); if (xunpin_) xunpin_.addEventListener('click', xpUnpin);
    var xcopy_ = document.getElementById('xp-copy'); if (xcopy_) xcopy_.addEventListener('click', xpCopyCSV);
    document.addEventListener('click', function (e) { var b3 = e.target.closest ? e.target.closest('[data-xpstar]') : null; if (!b3) return; if (!SX3) { xpMsg('星图数据还在加载（1000 万颗，约几秒），稍后再点'); return; } GAL.tab = 0; applyTab(); showGaiaStar(+b3.getAttribute('data-xpstar'), true); });
    var xauto_ = document.getElementById('xp-auto'); if (xauto_) xauto_.addEventListener('click', xpAutoToggle);
    var xsgo_ = document.getElementById('xp-sid-go'); if (xsgo_) xsgo_.addEventListener('click', xpSidGo);
    var xsin_ = document.getElementById('xp-sid'); if (xsin_) xsin_.addEventListener('keydown', function (e) { if (e.key === 'Enter') xpSidGo(); });
    document.addEventListener('click', function (e) { var b4 = e.target.closest ? e.target.closest('[data-xphist]') : null; if (!b4) return; xpShow(+b4.getAttribute('data-xphist')); });

    // 银河 3D 视图：拖拽旋转 / 滚轮缩放
    var d2 = null;
    cv2.addEventListener('pointerdown', function (e) { d2 = [e.clientX, e.clientY, GAL.yaw, GAL.pitch]; cv2.setPointerCapture(e.pointerId); cv2.style.cursor = 'grabbing'; });
    cv2.addEventListener('pointermove', function (e) {
      if (!d2) return;
      GAL.yaw = d2[2] + (e.clientX - d2[0]) * 0.008;
      GAL.pitch = Math.max(-1.45, Math.min(1.45, d2[3] + (e.clientY - d2[1]) * 0.008));
      drawOrbit();
    });
    cv2.addEventListener('pointerup', function () { d2 = null; cv2.style.cursor = ''; });
    cv2.addEventListener('wheel', function (e) {
      e.preventDefault();
      GAL.zoom = Math.max(0.02, Math.min(100000, GAL.zoom * Math.exp(-e.deltaY * 0.0012)));
      drawOrbit();
    }, { passive: false });

    function skyViewInfo() {
      var el = document.getElementById('gal-viewinfo'); if (!el) return;
      var rk = 3.2 / GAL.szoom;
      var rtxt = rk >= 1 ? rk.toFixed(2) + ' kpc' : (rk * 1000).toFixed(rk < 0.01 ? 2 : 1) + ' pc';
      el.textContent = '缩放 ×' + (GAL.szoom >= 100 ? GAL.szoom.toExponential(1) : GAL.szoom.toFixed(1)) + ' · 视野半径 ' + rtxt + ' · 聚焦: ' + (GAL.focusName || '太阳');
    }
    window.__skyViewInfo = skyViewInfo;
    function focusSky(x, y, z, zz) {
      GAL.sx0 = x; GAL.sy0 = y; GAL.sz0 = z;
      if (zz) GAL.szoom = zz;
      drawSky3D(); skyViewInfo();
    }
    function homeSky() { GAL.sx0 = 0; GAL.sy0 = 0; GAL.sz0 = 0; GAL.szoom = 1; GAL.syaw = -0.6; GAL.spitch = 0.35; GAL.sel = -1; GAL.selGaia = -1; GAL.focusName = '太阳'; var hb = document.getElementById('galentry'); if (hb) hb.hidden = true; drawSky3D(); skyViewInfo(); }
    window.__homeSky = homeSky;
    var _zin = document.getElementById('gal-zin'), _zout = document.getElementById('gal-zout'), _home = document.getElementById('gal-home');
    if (_zin) _zin.addEventListener('click', function () { GAL.szoom = Math.min(1000000000000, GAL.szoom * 2); drawSky3D(); skyViewInfo(); });
    if (_zout) _zout.addEventListener('click', function () { GAL.szoom = Math.max(0.01, GAL.szoom / 2); drawSky3D(); skyViewInfo(); });
    if (_home) _home.addEventListener('click', homeSky);

    // 搜索：星云星团（NGC/IC/M 编号 + 英文常用名 + 中文名 + 星座 + 类型）
    var gs = document.getElementById('gal-search'), gres = document.getElementById('gal-results');
    function normQ(x) { return String(x || '').toLowerCase().replace(/[\s\-_()（）·]/g, '').replace(/([a-z]+)0+(\d)/g, '$1$2'); }
    function searchDSO(q) {
      var qq = normQ(q); if (!qq) return [];
      var hits = [];
      for (var i = 0; i < DSO2.length; i++) {
        var o = DSO2[i], nn = normQ(o.n);
        var k = nn.indexOf(qq), sc = -1;
        if (k >= 0) sc = /[0-9]/.test(nn.charAt(k + qq.length)) ? 1 : 0;
        if (sc < 0) { var hay = normQ(o.n + ' ' + o.c + ' ' + (CON_ZH[o.con] || '') + ' ' + (TYPES[o.t] || '') + ' ' + o.t); if (hay.indexOf(qq) >= 0) sc = 2; }
        if (sc < 0) { var key = o.n.split(' ')[0], dz = DESCS[key]; if (dz && dz.zh && normQ(dz.zh).indexOf(qq) >= 0) sc = 2; }
        if (sc >= 0) hits.push([sc, i]);
      }
      hits.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
      var out = hits.map(function (h) { return h[1]; });
      for (var j = 0; j < STARSN.length; j++) {
        var st = STARSN[j], sn = normQ(st.n), sz = st.zh ? normQ(st.zh) : '';
        if (sn.indexOf(qq) >= 0 || (sz && sz.indexOf(qq) >= 0) || normQ((st.con || '') + ' ' + (st.sp || '')).indexOf(qq) >= 0) out.push(-(j + 1));
      }
      return out;
    }
    function selectDSO(di) { if (di < 0) openStarEntry(-di - 1, true); else openEntry(di, true); }
    function showResults() {
      if (!gs || !gres) return;
      var q = gs.value.trim();
      if (!q) { gres.hidden = true; gres.innerHTML = ''; return; }
      var rr = searchDSO(q), h = '';
      for (var i = 0; i < rr.length && i < 40; i++) {
        if (rr[i] < 0) {
          var st2 = STARSN[-rr[i] - 1];
          h += '<div data-i="' + rr[i] + '"><b>' + (st2.zh ? st2.zh + ' ' : '') + st2.n + '</b> · 恒星 · ' + st2.d + ' pc</div>';
          continue;
        }
        var o = DSO2[rr[i]];
        h += '<div data-i="' + rr[i] + '"><b>' + o.n + '</b> · ' + (TYPES[o.t] || o.t) + (o.c ? ' · ' + o.c : '') + '</div>';
      }
      if (!rr.length) h = '<div style="color:#8fa5c8">没找到…</div>';
      gres.innerHTML = h; gres.hidden = false;
    }
    if (gs) {
      gs.addEventListener('input', showResults);
      gs.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { var rr = searchDSO(gs.value); if (rr.length) { selectDSO(rr[0]); gres.hidden = true; } e.preventDefault(); }
        if (e.key === 'Escape') { gres.hidden = true; gs.blur(); }
      });
      gs.addEventListener('blur', function () { setTimeout(function () { if (gres) gres.hidden = true; }, 220); });
    }
    if (gres) gres.addEventListener('mousedown', function (e) { var d = e.target.closest ? e.target.closest('div[data-i]') : null; if (!d) return; selectDSO(+d.getAttribute('data-i')); gres.hidden = true; e.preventDefault(); });
    var gsBtn = document.getElementById('gal-search-btn');
    if (gsBtn) gsBtn.addEventListener('click', showResults);

    // Gaia 3D 星图：拖拽旋转 / 滚轮缩放
    var d1 = null;
    cv1.addEventListener('pointerdown', function (e) { d1 = { x: e.clientX, y: e.clientY, yaw: GAL.syaw, pitch: GAL.spitch, moved: 0 }; cv1.setPointerCapture(e.pointerId); cv1.style.cursor = 'grabbing'; });
    cv1.addEventListener('pointermove', function (e) {
      if (!d1) return;
      d1.moved = Math.max(d1.moved, Math.hypot(e.clientX - d1.x, e.clientY - d1.y));
      if (d1.moved > 4) {
        GAL.syaw = d1.yaw + (e.clientX - d1.x) * 0.008;
        GAL.spitch = Math.max(-1.45, Math.min(1.45, d1.pitch + (e.clientY - d1.y) * 0.008));
        GAL.dragging = true;
        drawSky3D();
      }
    });
    cv1.addEventListener('pointerup', function () {
      if (d1 && d1.moved > 4) { GAL.suppressClick = true; GAL.dragging = false; d1 = null; cv1.style.cursor = ''; drawSky3D(); return; }
      d1 = null; GAL.dragging = false; cv1.style.cursor = '';
    });
    cv1.addEventListener('wheel', function (e) {
      e.preventDefault();
      var rw = cv1.getBoundingClientRect(), wmx = e.clientX - rw.left, wmy = e.clientY - rw.top;
      var f = Math.exp(-e.deltaY * 0.0022);
      var z2 = Math.max(0.01, Math.min(1000000000000, GAL.szoom * f));
      f = z2 / GAL.szoom;
      if (f !== 1) {
        // 以鼠标为锚点缩放：让鼠标正下方那个点缩放前后停在原地
        var scale0 = Math.min(W1, H1) * 0.42 / 3.2 * GAL.szoom;
        var cyw = Math.cos(GAL.syaw), syw = Math.sin(GAL.syaw), cp = Math.cos(GAL.spitch), sp = Math.sin(GAL.spitch);
        var ua = (wmx - W1 / 2) / scale0, ub = -(wmy - H1 / 2) / scale0;
        var kk = 1 - 1 / f;
        var Au = kk * ua, Bu = kk * ub;
        var mdx = Au * cyw + Bu * syw * cp, mdy = -Au * syw + Bu * cyw * cp, mdz = -Bu * sp;
        // 不做硬限幅：硬限幅会破坏锚点缩放的可逆性（缩小后再放大回不到原处）→ 去掉限幅，缩/放互为逆运算
        GAL.sx0 += mdx; GAL.sy0 += mdy; GAL.sz0 += mdz;
        if (Math.abs(Au) + Math.abs(Bu) > 1e-12) GAL.focusName = (GAL.sx0 === 0 && GAL.sy0 === 0 && GAL.sz0 === 0) ? '太阳' : '自由视角';
        GAL.szoom = z2;
        drawSky3D(); skyViewInfo();
      }
    }, { passive: false });

    // hover tooltip
    cv1.addEventListener('mousemove', function (e) {
      var r = cv1.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      var best = null, bd = 9;
      for (var i = 0; i < markers.length; i++) {
        var d = Math.hypot(markers[i].x - mx, markers[i].y - my);
        if (d < bd) { bd = d; best = markers[i].o; }
      }
      var tip = document.getElementById('gal-tip');
      if (!tip) return;
      if (best) {
        tip.style.display = 'block';
        tip.style.left = Math.min(W1 - 220, mx + 12) + 'px';
        tip.style.top = Math.max(4, my - 44) + 'px';
        tip.innerHTML = '<b>' + best.n + '</b>' + (best.c ? ' · ' + best.c : '') + '<br>' + (TYPES[best.t] || best.t) + (best.v ? ' · V ' + best.v : '') + (best.s ? ' · 视直径 ' + best.s + '′' : '');
      } else {
        var bs = null, bsd = 9;
        for (var i = 0; i < starMk.length; i++) {
          var dsm = Math.hypot(starMk[i].x - mx, starMk[i].y - my);
          if (dsm < bsd) { bsd = dsm; bs = starMk[i].o; }
        }
        if (bs) {
          tip.style.display = 'block';
          tip.style.left = Math.min(W1 - 220, mx + 12) + 'px';
          tip.style.top = Math.max(4, my - 44) + 'px';
          tip.innerHTML = '<b>' + (bs.zh ? bs.zh + ' ' : '') + bs.n + '</b><br>恒星 · ' + bs.d + ' pc（' + (bs.d * 3.2616).toFixed(1) + ' 光年）· V ' + bs.mg + (bs.sp ? ' · ' + bs.sp : '');
        } else tip.style.display = 'none';
      }
    });
    cv1.addEventListener('mouseleave', function () { var tip = document.getElementById('gal-tip'); if (tip) tip.style.display = 'none'; });
    function nearestObj(mx, my) {
      var best = -1, bd = 12, bsi = -1;
      for (var i = 0; i < markers.length; i++) {
        var d = Math.hypot(markers[i].x - mx, markers[i].y - my);
        if (d < bd) { bd = d; best = i; }
      }
      for (var i2 = 0; i2 < starMk.length; i2++) {
        var dsm2 = Math.hypot(starMk[i2].x - mx, starMk[i2].y - my);
        if (dsm2 < bd) { bd = dsm2; best = -1; bsi = starMk[i2].si; }
      }
      if (bsi >= 0) return { k: 'star', si: bsi };
      if (best >= 0) return { k: 'dso', di: markers[best].idx };
      return null;
    }
    function findGaiaAt(mx, my) {
      if (!SX3) return -1;
      var arr2 = SX3.arr, n2 = SX3.n, sc2 = Math.min(W1, H1) * 0.42 / 3.2 * GAL.szoom;
      var cyw2 = Math.cos(GAL.syaw), syw2 = Math.sin(GAL.syaw), cp2 = Math.cos(GAL.spitch), sp2 = Math.sin(GAL.spitch);
      var cxa = W1 / 2, cya = H1 / 2, bi = -1, bdd = 1e9;
      for (var q = 0; q < n2; q++) {
        var j4q = q * 4;
        var wq = arr2[j4q] - GAL.sx0, vq = arr2[j4q + 1] - GAL.sy0, uq = arr2[j4q + 2] - GAL.sz0;
        var a1q = wq * cyw2 - vq * syw2, b1q = wq * syw2 + vq * cyw2;
        var b2q = b1q * cp2 - uq * sp2;
        var pxq = cxa + a1q * sc2, pyq = cya - b2q * sc2;
        if (pxq < mx - 14 || pxq > mx + 14 || pyq < my - 14 || pyq > my + 14) continue;
        var dq = Math.hypot(pxq - mx, pyq - my);
        if (dq > 14) continue;                // 真·圆形 14px 窗口（方形四角最远 19.8px）
        var sq = dq / starW(arr2[j4q + 3]);   // 亮度加权：亮星更容易被点中
        if (sq < bdd) { bdd = sq; bi = q; }
      }
      return bi;
    }
    function showGaiaStar(bi, doFocus) {
      var arr2 = SX3.arr;
      var j4b = bi * 4, gx = arr2[j4b], gy = arr2[j4b + 1], gz = arr2[j4b + 2], gm = arr2[j4b + 3];
      var gd = Math.sqrt(gx * gx + gy * gy + gz * gz);
      var gl = (Math.atan2(gy, gx) * 180 / Math.PI + 360) % 360, gb = Math.asin(gz / (gd || 1)) * 180 / Math.PI;
      if (doFocus) { GAL.sx0 = gx; GAL.sy0 = gy; GAL.sz0 = gz; GAL.szoom = Math.max(GAL.szoom, 30); GAL.focusName = 'Gaia 抽样 #' + (bi + 1); }
      GAL.sel = -1; GAL.selGaia = bi; drawSky3D(); if (window.__skyViewInfo) window.__skyViewInfo();
      var hh = '<div class="ge-type">恒星 · Gaia DR3 抽样</div><h3>编号 #' + (bi + 1) + '</h3>';
      hh += '<div class="ge-desc" style="color:#8fa5c8">暂无词条 · 编号 <b style="color:#cfe0f5">Gaia 抽样 #' + (bi + 1) + '</b></div>';
      hh += '<table><tr><td>距离</td><td>≈ ' + (gd * 1000).toFixed(0) + ' pc（' + (gd * 3261.6).toFixed(0) + ' 光年）</td></tr>';
      hh += '<tr><td>视星等</td><td>' + gm.toFixed(2) + '</td></tr>';
      hh += '<tr><td>银道</td><td>l = ' + gl.toFixed(2) + '° · b = ' + gb.toFixed(2) + '°</td></tr>';
      hh += '<tr><td>3D 坐标</td><td>x ' + gx.toFixed(3) + ' · y ' + gy.toFixed(3) + ' · z ' + gz.toFixed(3) + ' kpc</td></tr>';
      hh += '<tr><td>数据</td><td>Gaia DR3 均匀抽样 1000 万颗（0.55%）</td></tr></table>';
      var elb = document.getElementById('galentry-body'); if (elb) elb.innerHTML = hh + '<div id="gexp"></div>';
      var boxb = document.getElementById('galentry'); if (boxb) boxb.hidden = false;
      loadXPMatch(function () {
        if (GAL.selGaia !== bi) return;   // 期间点了别的星：不要把旧光谱串到新词条
        var xpI = XPMAP && XPMAP[bi];
        if (xpI === undefined) return;
        xpLoad(xpI, function (rec) {
          if (!rec || GAL.selGaia !== bi) return;
          var div = document.getElementById('gexp'); if (div) div.innerHTML = xpMiniHTML(xpI, rec);
        });
      });
    }
    // 单击 = 选中（词条 + 选中框，视角不动）；双击 = 聚焦（居中 + 放大）
    // 双击第二击可能落在刚弹出的词条面板上（盖住 canvas）→ document 级 dblclick + 上次单击缓存（命中对象直接复用）
    var lastClick = null;
    cv1.addEventListener('click', function (e) {
      if (GAL.suppressClick) { GAL.suppressClick = false; return; }
      var r = cv1.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      if (lastClick && Math.abs(mx - lastClick.mx) < 8 && Math.abs(my - lastClick.my) < 8 && (e.detail >= 2 || e.timeStamp - lastClick.t < 600)) return;   // 双击的第二击：交给 dblclick，不再重复扫描
      var hit = nearestObj(mx, my);
      if (hit) {
        lastClick = hit.k === 'star' ? { t: e.timeStamp, mx: mx, my: my, kind: 'star', si: hit.si } : { t: e.timeStamp, mx: mx, my: my, kind: 'dso', di: hit.di };
        if (hit.k === 'star') openStarEntry(hit.si, false); else openEntry(hit.di, false);
        return;
      }
      var bi = findGaiaAt(mx, my);
      if (bi >= 0) { lastClick = { t: e.timeStamp, mx: mx, my: my, kind: 'gaia', bi: bi }; showGaiaStar(bi, false); return; }
      lastClick = null;
      var b = document.getElementById('galentry'); if (b) b.hidden = true; GAL.sel = -1; GAL.selGaia = -1; drawSky3D();
    });
    document.addEventListener('dblclick', function (e) {
      if (!GAL.open || (GAL.tab || 0) !== 0) return;
      var r = cv1.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      var lc = lastClick;
      if (lc && Math.abs(mx - lc.mx) < 16 && Math.abs(my - lc.my) < 16) {
        lastClick = null;
        if (lc.kind === 'star') openStarEntry(lc.si, true);
        else if (lc.kind === 'dso') openEntry(lc.di, true);
        else if (lc.kind === 'gaia') showGaiaStar(lc.bi, true);
        return;
      }
      if (e.target !== cv1) return;       // 在面板 / 按钮上双击：不聚焦
      lastClick = null;
      var hit = nearestObj(mx, my);
      if (hit) { if (hit.k === 'star') openStarEntry(hit.si, true); else openEntry(hit.di, true); return; }
      var bi = findGaiaAt(mx, my);
      if (bi >= 0) showGaiaStar(bi, true);
    });
    // 若浏览器不把「画布点击 → 词条面板点击」当成 dblclick（目标不同），用 document 的 click 兜底：同一位置 700ms 内再次单击 = 双击聚焦
    document.addEventListener('click', function (e) {
      if (e.target === cv1) return;
      if (!GAL.open || (GAL.tab || 0) !== 0) return;
      var lc = lastClick; if (!lc) return;
      var r = cv1.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      var samePt = Math.abs(mx - lc.mx) < 16 && Math.abs(my - lc.my) < 16;
      if (samePt && (e.detail >= 2 || e.timeStamp - lc.t < 800)) {   // 第二击落在面板上：detail=2 或 时间窗内同一点
        lastClick = null;
        if (lc.kind === 'star') openStarEntry(lc.si, true);
        else if (lc.kind === 'dso') openEntry(lc.di, true);
        else if (lc.kind === 'gaia') showGaiaStar(lc.bi, true);
      }
    });

    var gex = document.getElementById('galentry-x');
    if (gex) gex.addEventListener('click', function () { var b = document.getElementById('galentry'); if (b) b.hidden = true; GAL.sel = -1; GAL.selGaia = -1; drawSky3D(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
