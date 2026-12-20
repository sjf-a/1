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
    var c1 = document.getElementById('galcol1'), c2 = document.getElementById('galcol2');
    var t1 = document.getElementById('galt-1'), t2 = document.getElementById('galt-2');
    if (!c1 || !c2) return;
    c1.style.display = i === 0 ? 'flex' : 'none';
    c2.style.display = i === 1 ? 'flex' : 'none';
    if (t1) t1.classList.toggle('on', i === 0);
    if (t2) t2.classList.toggle('on', i === 1);
    if (i === 0) { if (cv1) { var a = size(cv1); cx1 = a[0]; W1 = a[1]; H1 = a[2]; if (GAL.loaded) drawSky3D(); } }
    else { if (cv2) { var b = size(cv2); cx2 = b[0]; W2 = b[1]; H2 = b[2]; drawOrbit(); } }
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
    var gt1 = document.getElementById('galt-1'), gt2 = document.getElementById('galt-2');
    if (gt1) gt1.addEventListener('click', function () { GAL.tab = 0; applyTab(); });
    if (gt2) gt2.addEventListener('click', function () { GAL.tab = 1; applyTab(); });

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
      GAL.zoom = Math.max(0.45, Math.min(6, GAL.zoom * Math.exp(-e.deltaY * 0.0012)));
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
    if (_zin) _zin.addEventListener('click', function () { GAL.szoom = Math.min(1000000, GAL.szoom * 2); drawSky3D(); skyViewInfo(); });
    if (_zout) _zout.addEventListener('click', function () { GAL.szoom = Math.max(0.25, GAL.szoom / 2); drawSky3D(); skyViewInfo(); });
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
      var z2 = Math.max(0.25, Math.min(1000000, GAL.szoom * f));
      f = z2 / GAL.szoom;
      if (f !== 1) {
        // 以鼠标为锚点缩放：让鼠标正下方那个点缩放前后停在原地
        var scale0 = Math.min(W1, H1) * 0.42 / 3.2 * GAL.szoom;
        var cyw = Math.cos(GAL.syaw), syw = Math.sin(GAL.syaw), cp = Math.cos(GAL.spitch), sp = Math.sin(GAL.spitch);
        var ua = (wmx - W1 / 2) / scale0, ub = -(wmy - H1 / 2) / scale0;
        var kk = 1 - 1 / f;
        var Au = kk * ua, Bu = kk * ub;
        var mdx = Au * cyw + Bu * syw * cp, mdy = -Au * syw + Bu * cyw * cp, mdz = -Bu * sp;
        GAL.sx0 = Math.max(-8, Math.min(8, GAL.sx0 + mdx));
        GAL.sy0 = Math.max(-8, Math.min(8, GAL.sy0 + mdy));
        GAL.sz0 = Math.max(-5, Math.min(5, GAL.sz0 + mdz));   // 中心限幅：数据半径 ~6 kpc，别让锚点缩放把视野甩到数据外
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
      var elb = document.getElementById('galentry-body'); if (elb) elb.innerHTML = hh;
      var boxb = document.getElementById('galentry'); if (boxb) boxb.hidden = false;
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
