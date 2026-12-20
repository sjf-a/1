/* ===== 宇宙画廊（完整版）：多波段 / 多拍摄方式的天体影像 + 全天目录查询 ===== */
(function () {
  'use strict';
  var GP = { data: null, loading: false, cat: '全部', q: '', cur: -1, idx: 0, list: [], tab: 'gallery', alias: {}, catOf: {} };
  var CAT = { ready: false, rows: [], types: [], cons: [], filt: [] };
  var CATV = { q: '', type: '', con: '', mag: '', sort: 'mag', shown: 200 };
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var BASE = 'prodata/gallery/';

  /* ---------- 类型 / 星座中文表（OpenNGC） ---------- */
  var TYPE_ZH = { G: '星系', GPair: '星系对', GTrpl: '三重星系', GGroup: '星系群', OCl: '疏散星团', GCl: '球状星团', PN: '行星状星云', Neb: '星云', HII: 'HII 区', 'Cl+N': '星团+星云', '*Ass': '星协', RfN: '反射星云', SNR: '超新星遗迹', EmN: '发射星云', DrkN: '暗星云', '*': '恒星', '**': '双星' };
  var CON_ZH = { And: '仙女座', Ant: '唧筒座', Aps: '天燕座', Aqr: '宝瓶座', Aql: '天鹰座', Ara: '天坛座', Ari: '白羊座', Aur: '御夫座', Boo: '牧夫座', Cae: '雕具座', Cam: '鹿豹座', Cnc: '巨蟹座', CVn: '猎犬座', CMa: '大犬座', CMi: '小犬座', Cap: '摩羯座', Car: '船底座', Cas: '仙后座', Cen: '半人马座', Cep: '仙王座', Cet: '鲸鱼座', Cha: '蝘蜓座', Cir: '圆规座', Col: '天鸽座', Com: '后发座', CrA: '南冕座', CrB: '北冕座', Crv: '乌鸦座', Crt: '巨爵座', Cru: '南十字座', Cyg: '天鹅座', Del: '海豚座', Dor: '剑鱼座', Dra: '天龙座', Equ: '小马座', Eri: '波江座', For: '天炉座', Gem: '双子座', Gru: '天鹤座', Her: '武仙座', Hor: '时钟座', Hya: '长蛇座', Hyi: '水蛇座', Ind: '印第安座', Lac: '蝎虎座', Leo: '狮子座', LMi: '小狮座', Lep: '天兔座', Lib: '天秤座', Lup: '豺狼座', Lyn: '天猫座', Lyr: '天琴座', Men: '山案座', Mic: '显微镜座', Mon: '麒麟座', Mus: '苍蝇座', Nor: '矩尺座', Oct: '南极座', Oph: '蛇夫座', Ori: '猎户座', Pav: '孔雀座', Peg: '飞马座', Per: '英仙座', Phe: '凤凰座', Pic: '绘架座', Psc: '双鱼座', PsA: '南鱼座', Pup: '船尾座', Pyx: '罗盘座', Ret: '网罟座', Sge: '天箭座', Sgr: '人马座', Sco: '天蝎座', Scl: '玉夫座', Sct: '盾牌座', Ser: '巨蛇座', Sex: '六分仪座', Tau: '金牛座', Tel: '望远镜座', Tri: '三角座', TrA: '南三角座', Tuc: '杜鹃座', UMa: '大熊座', UMi: '小熊座', Vel: '船帆座', Vir: '室女座', Vol: '飞鱼座', Vul: '狐狸座' };

  function normKey(s) { return String(s || '').toLowerCase().replace(/[\s()·,]/g, ''); }
  function prettyName(n) {
    var s = String(n || '');
    s = s.replace(/\s*\(([^)]+)\)\s*/, function (_, a) { return ' · ' + a.replace(/^(NGC|IC)0*(\d+)$/, '$1 $2'); });
    s = s.replace(/^(NGC|IC)0*(\d+)$/, '$1 $2');
    return s;
  }

  /* ---------- 目录索引（OpenNGC 12950 条，window.DSO2 由 build 内嵌） ---------- */
  function ensureCat() {
    if (CAT.ready) return;
    CAT.ready = true;
    var src = window.DSO2 || [];
    var tseen = {}, cseen = {};
    for (var i = 0; i < src.length; i++) {
      var d = src[i], n = d.n || '';
      var keys = [];
      n.split(/[\s()]+/).forEach(function (p) { if (p) { var k = normKey(p); if (k) keys.push(k); var z = k.replace(/^(ngc|ic)0+(\d+)$/, '$1$2'); if (z !== k) keys.push(z); } });
      keys.push(normKey(n));
      var tz = TYPE_ZH[d.t] || d.t || '其它';
      var conz = CON_ZH[d.con] || d.con || '';
      var r = { n: n, pretty: prettyName(n), t: d.t, tz: tz, con: d.con || '', conz: conz, v: (d.v === '' || d.v == null) ? null : +d.v, s: (d.s === '' || d.s == null) ? null : +d.s, ra: d.ra, dec: d.dec, c: d.c || '', keys: keys, gal: -1, hay: '' };
      r.hay = (n + ' ' + keys.join(' ') + ' ' + tz + ' ' + conz + ' ' + r.c).toLowerCase();
      CAT.rows.push(r);
      tseen[tz] = 1; cseen[conz] = 1;
    }
    CAT.types = Object.keys(tseen).sort();
    CAT.cons = Object.keys(cseen).sort();
    // 填下拉
    var ts = $('cattype'), cs = $('catcon');
    if (ts) { var h = '<option value="">全部类型</option>'; CAT.types.forEach(function (x) { h += '<option value="' + esc(x) + '">' + esc(x) + '</option>'; }); ts.innerHTML = h; }
    if (cs) { var h2 = '<option value="">全部星座</option>'; CAT.cons.forEach(function (x) { h2 += '<option value="' + esc(x) + '">' + esc(x) + '</option>'; }); cs.innerHTML = h2; }
  }
  function normKeysOfGallery(o) {
    var ks = [normKey(o.id)];
    var m = String(o.name || '').match(/^M\s*\d+/i); if (m) ks.push(normKey(m[0]));
    var m2 = String(o.name || '').match(/NGC\s*\d+/i); if (m2) ks.push(normKey(m2[0]));
    return ks;
  }
  // 画廊 ↔ 目录 交叉索引（别名搜索 + 目录行「影像」按钮）
  function linkCatalog() {
    ensureCat();
    if (GP.linked) return;
    GP.linked = true;
    var kmap = {};
    CAT.rows.forEach(function (r, i) { r.keys.forEach(function (k) { if (kmap[k] === undefined) kmap[k] = i; }); });
    for (var gi = 0; gi < GP.data.length; gi++) {
      var o = GP.data[gi], ks = normKeysOfGallery(o), hit = -1;
      for (var j = 0; j < ks.length; j++) { if (kmap[ks[j]] !== undefined) { hit = kmap[ks[j]]; break; } }
      if (hit >= 0) {
        var r = CAT.rows[hit];
        if (r.gal < 0) r.gal = gi;
        GP.alias[gi] = [r.pretty, r.n, r.tz, r.conz, r.c].join(' ');
        GP.catOf[gi] = r;
        r.hay += ' ' + (o.name + ' ' + (o.en || '') + ' ' + (o.cat || '') + ' ' + (o.con || '') + ' ' + (o.desc || '')).toLowerCase();
      }
    }
  }

  function skyUrl(r) { return 'https://skyview.gsfc.nasa.gov/current/cgi/runquery.pl?position=' + r.ra.toFixed(3) + ',' + r.dec.toFixed(3) + '&survey=DSS2R&return=jpg&size=0.3&pixels=800'; }
  function legacyUrl(r) { return 'https://www.legacysurvey.org/viewer/jpeg-cutout?ra=' + r.ra.toFixed(3) + '&dec=' + r.dec.toFixed(3) + '&layer=ls-dr10&size=800'; }
  function bingImg(q) { return 'https://www.bing.com/images/search?q=' + encodeURIComponent(q); }

  /* ---------- 画廊网格 ---------- */
  function openGallery() {
    var pg = $('gallerypage'); if (!pg) return;
    pg.hidden = false; pg.scrollTop = 0;
    load();
  }
  function closeGallery() {
    var pg = $('gallerypage'); if (pg) pg.hidden = true;
    var d = $('galdetail'); if (d) d.hidden = true;
  }
  function load() {
    if (GP.data || GP.loading) return;
    GP.loading = true;
    fetch('prodata/gallery/gallery.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        GP.data = (j.objects || []).filter(function (o) { return o && o.images && o.images.length; });
        GP.loading = false;
        linkCatalog();
        setMeta();
        buildChips(); renderGrid();
      })
      .catch(function (e) {
        GP.loading = false;
        var g = $('galgrid'); if (g) g.innerHTML = '<p class="gal-note">画廊数据加载失败：' + esc(e.message) + '</p>';
      });
  }
  function setMeta() {
    var c = $('gal-meta'); if (!c || !GP.data) return;
    var nimg = GP.data.reduce(function (s, o) { return s + o.images.length; }, 0);
    var ncat = (window.DSO2 || []).length;
    c.textContent = GP.data.length + ' 个天体 · ' + nimg + ' 张影像 · 多波段 / 多拍摄方式 · 目录查询 ' + ncat + ' 条';
  }
  function bigCat(c) {
    c = c || '';
    if (c.indexOf('系外行星') >= 0) return '系外行星';
    if (c.indexOf('星云') >= 0) return '星云';
    if (c.indexOf('星系') >= 0) return '星系';
    if (c.indexOf('星团') >= 0) return '星团';
    if (c.indexOf('卫星') >= 0 || c.indexOf('行星') >= 0 || c.indexOf('小行星') >= 0 || c.indexOf('彗星') >= 0 || c.indexOf('太阳') >= 0 || c.indexOf('行星环') >= 0) return '太阳系';
    if (c.indexOf('恒星') >= 0 || c.indexOf('黑洞') >= 0 || c.indexOf('中子星') >= 0 || c.indexOf('致密天体') >= 0 || c.indexOf('超新星') >= 0 || c.indexOf('伽马') >= 0 || c.indexOf('双星') >= 0) return '恒星·致密天体';
    if (c.indexOf('宇宙学') >= 0 || c.indexOf('引力波') >= 0 || c.indexOf('深空') >= 0 || c.indexOf('天文现象') >= 0) return '宇宙学·深空';
    return '其他';
  }
  function cats() {
    var m = {}; GP.data.forEach(function (o) { var c = bigCat(o.cat || ''); m[c] = (m[c] || 0) + 1; });
    return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }).map(function (k) { return [k, m[k]]; });
  }
  function buildChips() {
    var el = $('galchips'); if (!el) return;
    var cs = cats();
    var h = '<button class="galchip' + (GP.cat === '全部' ? ' on' : '') + '" data-cat="全部">全部 ' + GP.data.length + '</button>';
    cs.slice(0, 16).forEach(function (x) {
      h += '<button class="galchip' + (GP.cat === x[0] ? ' on' : '') + '" data-cat="' + esc(x[0]) + '">' + esc(x[0]) + ' ' + x[1] + '</button>';
    });
    el.innerHTML = h;
  }
  function matches(o, gi) {
    if (GP.cat !== '全部' && bigCat(o.cat || '') !== GP.cat) return false;
    if (!GP.q) return true;
    var q = GP.q.toLowerCase();
    var hay = (o.name + ' ' + (o.en || '') + ' ' + (o.cat || '') + ' ' + (o.con || '') + ' ' + (o.desc || '') + ' ' + (GP.alias[gi] || '')).toLowerCase();
    return hay.indexOf(q) >= 0;
  }
  function renderGrid() {
    var g = $('galgrid'); if (!g || !GP.data) return;
    GP.list = [];
    var h = '';
    for (var i = 0; i < GP.data.length; i++) {
      var o = GP.data[i]; if (!matches(o, i)) continue;
      GP.list.push(i);
      var im = o.images[0];
      h += '<div class="galcard" data-gi="' + i + '"><img loading="lazy" src="' + BASE + esc(im.file) + '" alt="' + esc(o.name) + '" onerror="this.style.opacity=0.15"><span class="gc-b">' + o.images.length + ' 张</span><div class="gc-n">' + esc(o.name) + '<div class="gc-c">' + esc(o.cat || '') + (o.en ? ' · ' + esc(o.en) : '') + '</div></div></div>';
    }
    g.innerHTML = h || '<p class="gal-note">没有匹配的天体 —— 换个关键词或分类试试（也可试试「全天目录查询」）。</p>';
  }

  /* ---------- 详情 ---------- */
  function setImg(k) {
    var o = GP.data[GP.cur]; if (!o) return;
    var im = o.images;
    if (k < 0) k = im.length - 1; if (k >= im.length) k = 0;
    GP.idx = k;
    var el = $('gd-main'); if (el) { el.src = BASE + im[k].file; el.alt = o.name + ' · ' + (im[k].band || ''); }
    var cap = $('gd-cap');
    if (cap) {
      var bits = [];
      if (im[k].band) bits.push('<b style="color:#ffd27a">' + esc(im[k].band) + '</b>');
      if (im[k].method) bits.push(esc(im[k].method));
      var h = bits.join(' · ');
      if (im[k].credit) h += ' <span style="color:#8fa5c8">· 影像：' + esc(im[k].credit) + '</span>';
      if (im[k].cap) h += '<br>' + esc(im[k].cap);
      h += '<br><span style="color:#6f84a3">第 ' + (k + 1) + ' / ' + im.length + ' 张</span>';
      cap.innerHTML = h;
    }
    var ths = document.querySelectorAll('#gd-thumbs .gd-th');
    for (var i = 0; i < ths.length; i++) ths[i].classList.toggle('on', i === k);
  }
  function openDetail(gi) {
    var o = GP.data[gi]; if (!o) return;
    GP.cur = gi; GP.idx = 0;
    var im = o.images, k;
    var h = '<div id="gd-top"><button class="chip" id="gd-back">← 返回</button><span class="gd-name">' + esc(o.name) + '</span><span class="gd-en">' + esc(o.en || '') + '</span><span style="flex:1"></span><button class="chip" id="gd-prev">‹ 上一个</button><button class="chip" id="gd-next">下一个 ›</button></div>';
    h += '<div id="gd-body"><div id="gd-left"><img id="gd-main" src="' + BASE + esc(im[0].file) + '" alt=""><div id="gd-cap"></div><div id="gd-thumbs">';
    for (k = 0; k < im.length; k++) h += '<button class="gd-th' + (k === 0 ? ' on' : '') + '" data-ti="' + k + '"><img src="' + BASE + esc(im[k].file) + '" alt=""><span>' + esc(im[k].band || ('影像 ' + (k + 1))) + '</span></button>';
    h += '</div></div><div id="gd-right"><h2>' + esc(o.name) + '</h2>';
    var tags = [];
    if (o.cat) tags.push(o.cat); if (o.con) tags.push(o.con); if (o.en) tags.push(o.en);
    h += '<div class="gd-tags">' + tags.map(function (t) { return '<span class="gd-tag">' + esc(t) + '</span>'; }).join('') + (GP.alias[gi] ? '<span class="gd-tag" style="border-color:#6b5a2a;color:#ffd27a" title="OpenNGC 目录别名">' + esc(GP.alias[gi].split(' ').slice(0, 4).join(' ')) + '</span>' : '') + '</div>';
    var rows = [['类型', o.cat], ['所属', o.con], ['距离', o.dist], ['大小', o.size], ['视星等', o.mag], ['发现', o.disc]];
    var tr = '';
    rows.forEach(function (r) { if (r[1]) tr += '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>'; });
    if (tr) h += '<table class="gd-tab">' + tr + '</table>';
    if (o.desc) h += '<p class="gd-desc">' + esc(o.desc) + '</p>';
    if (o.facts && o.facts.length) h += '<ul class="gd-facts">' + o.facts.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>';
    var extraLinks = '';
    var cr = GP.catOf ? GP.catOf[gi] : null;
    if (cr) {
      extraLinks += '<a href="https://simbad.u-strasbg.fr/simbad/sim-id?Ident=' + encodeURIComponent(cr.pretty.split(' · ')[0]) + '" target="_blank" rel="noopener">SIMBAD ↗</a>';
      extraLinks += '<a href="https://ned.ipac.caltech.edu/byname?objname=' + encodeURIComponent(cr.pretty.split(' · ')[0]) + '" target="_blank" rel="noopener">NED ↗</a>';
      extraLinks += '<a href="' + skyUrl(cr) + '" target="_blank" rel="noopener">DSS 巡天图 ↗</a>';
      if (cr.dec > -20) extraLinks += '<a href="' + legacyUrl(cr) + '" target="_blank" rel="noopener">Legacy 彩图 ↗</a>';
    }
    extraLinks += '<a href="' + bingImg(o.name + ' ' + (o.en || '')) + '" target="_blank" rel="noopener">搜更多影像 ↗</a>';
    if (o.links && o.links.length) h += '<div class="gd-links">' + o.links.map(function (l) { return '<a href="' + esc(l.u || l.url || '#') + '" target="_blank" rel="noopener">' + esc(l.t || l.label || '资料') + ' ↗</a>'; }).join('') + '</div>';
    h += '<div class="gd-links" style="margin-top:8px;border-top:1px dashed #1c2c46;padding-top:8px">' + extraLinks + '</div>';
    h += '</div></div>';
    var d = $('galdetail'); if (!d) return;
    d.innerHTML = h; d.hidden = false;
    setImg(0);
    var pg = $('gallerypage'); if (pg) pg.scrollTop = 0;
    d.scrollTop = 0;
  }
  function stepObj(dir) {
    if (GP.cur < 0 || !GP.list.length) return;
    var pos = GP.list.indexOf(GP.cur); if (pos < 0) pos = 0;
    pos = (pos + dir + GP.list.length) % GP.list.length;
    openDetail(GP.list[pos]);
  }

  /* ---------- 全天目录查询 ---------- */
  function setTab(tab) {
    GP.tab = tab;
    var tbs = document.querySelectorAll('.galtab');
    for (var i = 0; i < tbs.length; i++) tbs[i].classList.toggle('on', tbs[i].getAttribute('data-tab') === tab);
    var head = $('galhead'), grid = $('galgrid'), cat = $('galcat'), note = $('galnote');
    if (head) head.hidden = tab !== 'gallery';
    if (grid) grid.hidden = tab !== 'gallery';
    if (note) note.hidden = tab !== 'gallery';
    if (cat) cat.hidden = tab !== 'catalog';
    if (tab === 'catalog') {
      ensureCat(); linkCatalog();
      GP.list = GP.data ? GP.data.map(function (_, i) { return i; }) : [];
      if (!CAT.filt.length) catApply();
    }
  }
  function catApply() {
    var ts = (CATV.q || '').toLowerCase().split(/\s+/).filter(Boolean);
    var out = [];
    for (var i = 0; i < CAT.rows.length; i++) {
      var r = CAT.rows[i];
      if (CATV.type && r.tz !== CATV.type) continue;
      if (CATV.con && r.conz !== CATV.con) continue;
      if (CATV.mag !== '') { var lim = +CATV.mag; if (isFinite(lim) && (r.v == null || r.v > lim)) continue; }
      if (ts.length) { var ok = true; for (var j = 0; j < ts.length; j++) { if (r.hay.indexOf(ts[j]) < 0) { ok = false; break; } } if (!ok) continue; }
      out.push(r);
    }
    if (CATV.sort === 'name') out.sort(function (a, b) { return a.n < b.n ? -1 : a.n > b.n ? 1 : 0; });
    else out.sort(function (a, b) { var av = a.v == null ? 1e9 : a.v, bv = b.v == null ? 1e9 : b.v; return av - bv || (a.n < b.n ? -1 : 1); });
    CAT.filt = out; CATV.shown = 200;
    renderCat();
  }
  function catRow(r) {
    var wl = 'https://zh.wikipedia.org/w/index.php?search=' + encodeURIComponent(r.pretty);
    var sl = 'https://simbad.u-strasbg.fr/simbad/sim-id?Ident=' + encodeURIComponent(r.pretty.split(' · ')[0]);
    return '<div class="catrow">' +
      '<span class="cn">' + esc(r.pretty) + '</span>' +
      '<span class="ct">' + esc(r.tz) + '</span>' +
      '<span class="cc">' + esc(r.conz || r.con) + '</span>' +
      '<span class="cm">' + (r.v == null ? '—' : r.v.toFixed(1)) + '</span>' +
      '<span class="cs">' + (r.s == null ? '—' : (r.s >= 60 ? (r.s / 60).toFixed(2) + '°' : r.s.toFixed(1) + '′')) + '</span>' +
      '<span class="cp">' + (r.ra == null ? '' : r.ra.toFixed(1) + '°, ' + r.dec.toFixed(1) + '°') + '</span>' +
      '<span class="cb">' + (r.gal >= 0 ? '<button class="catimg" data-gi="' + r.gal + '">影像</button> ' : '') + '<a class="catlk" href="' + wl + '" target="_blank" rel="noopener">维基</a> <a class="catlk" href="' + sl + '" target="_blank" rel="noopener">SIMBAD</a> <a class="catlk" href="' + skyUrl(r) + '" target="_blank" rel="noopener" title="SkyView · DSS2 巡天切图（任意天体都能看）">巡天</a>' + (r.dec > -20 ? ' <a class="catlk" href="' + legacyUrl(r) + '" target="_blank" rel="noopener" title="Legacy Survey DR10 彩色巡天">彩图</a>' : '') + '</span>' +
      '</div>';
  }
  function renderCat() {
    var list = $('catlist'); if (!list) return;
    var arr = CAT.filt, n = Math.min(CATV.shown, arr.length);
    var h = '';
    for (var i = 0; i < n; i++) h += catRow(arr[i]);
    list.innerHTML = h || '<p class="gal-note">没有匹配的目录条目 —— 换个关键词 / 放宽筛选。</p>';
    var mc = $('catmeta'); if (mc) mc.textContent = '匹配 ' + arr.length + ' / ' + CAT.rows.length + ' 条' + (arr.length > n ? ' · 已显示 ' + n + ' 条' : '');
    var mb = $('catmore'); if (mb) { mb.hidden = arr.length <= n; mb.textContent = '显示更多（还有 ' + (arr.length - n) + ' 条）'; }
  }

  /* ---------- 键盘 ---------- */
  function onKey(e) {
    var pg = $('gallerypage'); if (!pg || pg.hidden) return;
    var d = $('galdetail'); var inDetail = d && !d.hidden;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (inDetail) d.hidden = true; else closeGallery(); return; }
    if (inDetail) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); setImg(GP.idx - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); setImg(GP.idx + 1); }
    }
  }

  function init() {
    var pg = $('gallerypage'); if (!pg) return;
    var b = $('btn-gallery'); if (b) b.addEventListener('click', openGallery);
    var c = $('gallery-close'); if (c) c.addEventListener('click', closeGallery);
    var tbs = document.querySelectorAll('.galtab');
    for (var i = 0; i < tbs.length; i++) tbs[i].addEventListener('click', function () { setTab(this.getAttribute('data-tab')); });
    var chips = $('galchips');
    if (chips) chips.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('.galchip') : null; if (!t) return;
      GP.cat = t.getAttribute('data-cat') || '全部';
      buildChips(); renderGrid();
    });
    var s = $('galsearch');
    if (s) s.addEventListener('input', function () { GP.q = (this.value || '').trim(); renderGrid(); });
    var grid = $('galgrid');
    if (grid) grid.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('.galcard') : null; if (!t) return;
      openDetail(+t.getAttribute('data-gi'));
    });
    var det = $('galdetail');
    if (det) det.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('button') : null; if (!t) return;
      var id = t.id;
      if (id === 'gd-back') { det.hidden = true; return; }
      if (id === 'gd-prev') { stepObj(-1); return; }
      if (id === 'gd-next') { stepObj(1); return; }
      if (t.hasAttribute('data-ti')) { setImg(+t.getAttribute('data-ti')); return; }
    });
    // 目录查询控件
    var cq = $('catq');
    if (cq) cq.addEventListener('input', function () { CATV.q = this.value; catApply(); });
    var ct = $('cattype'); if (ct) ct.addEventListener('change', function () { CATV.type = this.value; catApply(); });
    var cc = $('catcon'); if (cc) cc.addEventListener('change', function () { CATV.con = this.value; catApply(); });
    var cm = $('catmag'); if (cm) cm.addEventListener('input', function () { CATV.mag = this.value; catApply(); });
    var so = $('catsort'); if (so) so.addEventListener('change', function () { CATV.sort = this.value; catApply(); });
    var mb = $('catmore'); if (mb) mb.addEventListener('click', function () { CATV.shown += 200; renderCat(); });
    var cl = $('catlist');
    if (cl) cl.addEventListener('click', function (e) {
      var tb = e.target.closest ? e.target.closest('.catimg') : null;
      if (tb) { e.preventDefault(); openDetail(+tb.getAttribute('data-gi')); }
    });
    document.addEventListener('keydown', onKey, true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.__gallery = { state: GP, cat: CAT, catv: CATV, open: openGallery, close: closeGallery, detail: openDetail, load: load, tab: setTab, apply: catApply };
})();
