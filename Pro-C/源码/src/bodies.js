/* 太阳系模拟器 · 天体数据表
 * 半径（公里）、质量（千克）、自转周期（小时，负值表示逆行）、轨道倾角（度）、平均温度（开尔文）。
 * 轨道根数在 astro.js；这里的数值用于信息面板和渲染。
 */
(function (root) {
'use strict';

// rot: 自转周期（小时）；tilt: 自转轴对轨道面的倾角；T: 平均温度；moons: 已知卫星数
// H: 绝对星等（用于估算视星等）；phase: 相位函数系数 [a1, a2, a3]（《天文年历》近似式，相位角以度计）
// atmo: 大气边缘辉光颜色与强度；haze: 整体雾霾颜色与浓度；ls: 洛梅尔–塞利格散射占比（无大气天体）
// flat: 扁率；ring: 环的内、外半径（公里）
var B = {
  sun: { zh: '太阳', en: 'Sun', type: '恒星', radius: 695700, mass: 1.9885e30, rot: 609.12, tilt: 7.25, T: 5772, moons: 0, color: '#ffe9a8',
    desc: '太阳系的中心恒星，占太阳系总质量的 99.86%。核心每秒约有 6 亿吨氢通过核聚变转化为氦，光球层温度约 5770 K。' },

  mercury: { zh: '水星', en: 'Mercury', type: '行星', radius: 2439.7, mass: 3.3011e23, rot: 1407.6, tilt: 0.03, T: 440, moons: 0, tex: 'mercury', color: '#b9b3a8',
    H: -0.665, phase: [0.038, -0.000273, 0.000002], ls: 0.6,
    desc: '离太阳最近的行星，也是八大行星中最小的一颗。表面布满陨石坑，昼夜温差超过 600 ℃。它每公转两周恰好自转三周。' },
  venus: { zh: '金星', en: 'Venus', type: '行星', radius: 6051.8, mass: 4.8675e24, rot: -5832.5, tilt: 177.36, T: 737, moons: 0, tex: 'venus', color: '#e8cf96',
    H: -4.33, phase: [0.0009, 0.000239, -0.00000065], atmo: [1.0, 0.88, 0.62, 0.5], haze: [0.96, 0.89, 0.68, 0.66], flat: 0.0,
    desc: '大小与质量最接近地球的行星，被浓密的二氧化碳大气和硫酸云包裹。强烈的温室效应使表面温度高达约 465 ℃，自转方向与公转相反。表面影像来自麦哲伦号雷达测绘。' },
  earth: { zh: '地球', en: 'Earth', type: '行星', radius: 6371.0, mass: 5.9724e24, rot: 23.9345, tilt: 23.44, T: 288, moons: 1, tex: 'earth_day', color: '#6aa8ff',
    H: -3.79, atmo: [0.38, 0.62, 1.0, 0.85], flat: 0.00335, earth: true,
    desc: '目前已知唯一孕育生命的星球。表面约 71% 被海洋覆盖，拥有一颗较大的天然卫星——月球。' },
  mars: { zh: '火星', en: 'Mars', type: '行星', radius: 3389.5, mass: 6.4171e23, rot: 24.6229, tilt: 25.19, T: 210, moons: 2, tex: 'mars', color: '#e0714a',
    H: -1.59, phase: [0.016, 0, 0], atmo: [0.95, 0.62, 0.45, 0.16], flat: 0.00589,
    desc: '表面富含氧化铁而呈红色。拥有太阳系最高的火山奥林帕斯山（高约 21 公里）和巨大的水手号峡谷群，两极有水冰与干冰组成的极冠。' },
  jupiter: { zh: '木星', en: 'Jupiter', type: '行星', radius: 69911, mass: 1.8982e27, rot: 9.925, tilt: 3.13, T: 165, moons: 95, tex: 'jupiter', color: '#e3c79b',
    H: -9.42, phase: [0.005, 0, 0], atmo: [0.9, 0.8, 0.65, 0.1], flat: 0.06487,
    desc: '太阳系最大的行星，质量是其余所有行星总和的 2.5 倍。著名的大红斑是一个持续了至少数百年的巨型风暴。' },
  saturn: { zh: '土星', en: 'Saturn', type: '行星', radius: 58232, mass: 5.6834e26, rot: 10.656, tilt: 26.73, T: 134, moons: 146, tex: 'saturn', color: '#ead9a5',
    H: -8.94, phase: [0.044, 0, 0], atmo: [0.95, 0.88, 0.7, 0.1], flat: 0.09796, ring: [66900, 140400],
    desc: '以壮观的行星环系统闻名，环主要由水冰颗粒组成，宽度超过 28 万公里，厚度却往往只有几十米。平均密度低于水。' },
  uranus: { zh: '天王星', en: 'Uranus', type: '行星', radius: 25362, mass: 8.6810e25, rot: -17.24, tilt: 97.77, T: 76, moons: 28, tex: 'uranus', color: '#9fe3ea',
    H: -7.16, phase: [0.0028, 0.00004, 0], atmo: [0.7, 0.92, 0.96, 0.22], flat: 0.0229,
    desc: '自转轴倾斜约 98°，几乎“躺着”绕太阳公转，季节变化极其极端。拥有 13 条暗淡的环。' },
  neptune: { zh: '海王星', en: 'Neptune', type: '行星', radius: 24622, mass: 1.02413e26, rot: 16.11, tilt: 28.32, T: 72, moons: 16, tex: 'neptune', color: '#5f86ff',
    H: -6.86, phase: [0.0014, 0, 0], atmo: [0.42, 0.58, 1.0, 0.25], flat: 0.0171,
    desc: '太阳系最外侧的行星，拥有太阳系最强的风，风速可超过 2000 公里/小时。它是首颗先通过数学计算预测、后经观测发现的行星。' },

  moon: { zh: '月球', en: 'Moon', type: '卫星', parent: 'earth', radius: 1737.4, mass: 7.346e22, rot: 655.72, tilt: 6.68, T: 250, tex: 'moon', color: '#cfcfcf', ls: 0.85,
    desc: '地球唯一的天然卫星，被潮汐锁定，始终以同一面朝向地球。它的引力主导了地球上的潮汐，并使自转轴倾角保持稳定。' },
  phobos: { zh: '火卫一', en: 'Phobos', type: '卫星', parent: 'mars', radius: 11.27, mass: 1.0659e16, rot: 7.654, tilt: 0, T: 233, tex: 'phobos', color: '#a0917f', ls: 0.7,
    desc: '火星两颗卫星中较大的一颗，距火星表面仅约 6000 公里，公转一圈只要 7 小时 39 分，比火星自转还快，因此在火星上看起来是西升东落。' },
  deimos: { zh: '火卫二', en: 'Deimos', type: '卫星', parent: 'mars', radius: 6.2, mass: 1.4762e15, rot: 30.31, tilt: 0, T: 233, tex: 'deimos', color: '#a89a88', ls: 0.7,
    desc: '火星较小、较远的卫星，形状不规则，公转周期约 30 小时。' },

  io: { zh: '木卫一', en: 'Io', type: '卫星', parent: 'jupiter', radius: 1821.6, mass: 8.9319e22, rot: 42.459, tilt: 0, T: 110, tex: 'io', color: '#e9d36a', ls: 0.3,
    desc: '伽利略卫星中最靠近木星的一颗，受木星与邻近卫星的潮汐加热，是太阳系中火山活动最剧烈的天体，有 400 多座活火山。' },
  europa: { zh: '木卫二', en: 'Europa', type: '卫星', parent: 'jupiter', radius: 1560.8, mass: 4.7998e22, rot: 85.228, tilt: 0.1, T: 102, tex: 'europa', color: '#d9cfc0', ls: 0.4,
    desc: '表面覆盖着年轻而布满裂纹的冰壳，冰下很可能存在全球性液态水海洋，是寻找地外生命的热点。' },
  ganymede: { zh: '木卫三', en: 'Ganymede', type: '卫星', parent: 'jupiter', radius: 2634.1, mass: 1.4819e23, rot: 171.71, tilt: 0.2, T: 110, tex: 'ganymede', color: '#b7aa98', ls: 0.4,
    desc: '太阳系最大的卫星，直径超过水星，也是唯一拥有自身磁场的卫星。' },
  callisto: { zh: '木卫四', en: 'Callisto', type: '卫星', parent: 'jupiter', radius: 2410.3, mass: 1.0759e23, rot: 400.54, tilt: 0.2, T: 134, tex: 'callisto', color: '#8d8478', ls: 0.4,
    desc: '伽利略卫星中最外侧的一颗，表面是太阳系中最古老、陨击坑最密集的地表之一。' },

  mimas: { zh: '土卫一', en: 'Mimas', type: '卫星', parent: 'saturn', radius: 198.2, mass: 3.749e19, rot: 22.618, tilt: 0, T: 64, tex: 'mimas', color: '#d2d2cf', ls: 0.6,
    desc: '以巨大的赫歇尔陨石坑闻名，其直径约为卫星本身的三分之一。' },
  enceladus: { zh: '土卫二', en: 'Enceladus', type: '卫星', parent: 'saturn', radius: 252.1, mass: 1.080e20, rot: 32.885, tilt: 0, T: 75, tex: 'enceladus', color: '#f2f4f6', ls: 0.6,
    desc: '表面覆盖着洁白的新鲜冰层，南极的冰羽喷泉向太空喷射水蒸气和冰晶，补给着土星 E 环。' },
  tethys: { zh: '土卫三', en: 'Tethys', type: '卫星', parent: 'saturn', radius: 531.1, mass: 6.174e20, rot: 45.307, tilt: 0, T: 86, tex: 'tethys', color: '#e2e2de', ls: 0.6,
    desc: '主要由水冰构成，表面有宽达 100 公里、绵延 2000 公里的伊萨卡大峡谷。' },
  dione: { zh: '土卫四', en: 'Dione', type: '卫星', parent: 'saturn', radius: 561.4, mass: 1.095e21, rot: 65.686, tilt: 0, T: 87, tex: 'dione', color: '#d6d6d2', ls: 0.6,
    desc: '冰质卫星，后随半球分布着明亮的冰崖网络。' },
  rhea: { zh: '土卫五', en: 'Rhea', type: '卫星', parent: 'saturn', radius: 763.8, mass: 2.307e21, rot: 108.42, tilt: 0, T: 76, tex: 'rhea', color: '#cfcfca', ls: 0.6,
    desc: '土星第二大卫星，表面布满陨击坑。' },
  titan: { zh: '土卫六', en: 'Titan', type: '卫星', parent: 'saturn', radius: 2574.7, mass: 1.3452e23, rot: 382.69, tilt: 0.3, T: 94, tex: 'titan', color: '#e3a04a',
    atmo: [1.0, 0.62, 0.25, 0.7],
    desc: '太阳系第二大卫星，拥有浓厚的大气层，地表有液态甲烷与乙烷构成的湖泊和河流，是除地球外唯一已知存在稳定地表液体的天体。' },
  iapetus: { zh: '土卫八', en: 'Iapetus', type: '卫星', parent: 'saturn', radius: 734.5, mass: 1.806e21, rot: 1903.7, tilt: 0, T: 110, tex: 'iapetus', color: '#b9ae9c', ls: 0.6,
    desc: '“阴阳脸”卫星：前导半球漆黑如煤，后随半球洁白如雪，赤道上还有一圈高约 20 公里的山脊。' },

  miranda: { zh: '天卫五', en: 'Miranda', type: '卫星', parent: 'uranus', radius: 235.8, mass: 6.4e19, rot: 33.923, tilt: 0, T: 60, tex: 'miranda', color: '#bdbdbd', ls: 0.6,
    desc: '表面有着拼接般的地貌和高达 20 公里的维罗纳断崖，是太阳系中最高的悬崖之一。' },
  ariel: { zh: '天卫一', en: 'Ariel', type: '卫星', parent: 'uranus', radius: 578.9, mass: 1.353e21, rot: 60.489, tilt: 0, T: 60, tex: 'ariel', color: '#b4b4b4', ls: 0.6,
    desc: '天王星卫星中最明亮的一颗，表面有大量断层和峡谷。' },
  umbriel: { zh: '天卫二', en: 'Umbriel', type: '卫星', parent: 'uranus', radius: 584.7, mass: 1.172e21, rot: 99.46, tilt: 0, T: 75, tex: 'umbriel', color: '#6f6f6f', ls: 0.6,
    desc: '天王星卫星中最暗的一颗，表面古老，陨击坑稀少。' },
  titania: { zh: '天卫三', en: 'Titania', type: '卫星', parent: 'uranus', radius: 788.4, mass: 3.40e21, rot: 208.94, tilt: 0, T: 70, tex: 'titania', color: '#a39d98', ls: 0.6,
    desc: '天王星最大的卫星，表面有长达 1500 公里的断层峡谷。' },
  oberon: { zh: '天卫四', en: 'Oberon', type: '卫星', parent: 'uranus', radius: 761.4, mass: 3.076e21, rot: 323.12, tilt: 0, T: 70, tex: 'oberon', color: '#8a8580', ls: 0.6,
    desc: '天王星最外侧的大卫星，表面古老且布满陨击坑。' },

  triton: { zh: '海卫一', en: 'Triton', type: '卫星', parent: 'neptune', radius: 1353.4, mass: 2.14e22, rot: -141.04, tilt: 0, T: 38, tex: 'triton', color: '#d8cdbf', ls: 0.5,
    atmo: [0.75, 0.85, 1.0, 0.08],
    desc: '海王星最大的卫星，逆行公转，被认为是被俘获的柯伊伯带天体，表面有氮气冰火山。' },

  pluto: { zh: '冥王星', en: 'Pluto', type: '矮行星', radius: 1188.3, mass: 1.303e22, rot: -153.29, tilt: 122.53, T: 44, moons: 5, tex: 'pluto', color: '#d9c2a8',
    H: -0.614, phase: [0.04, 0, 0], atmo: [0.6, 0.75, 1.0, 0.06],
    desc: '柯伊伯带中最大的矮行星，轨道偏心率大且倾斜 17°，与最大的卫星冥卫一互相潮汐锁定。' },
  charon: { zh: '冥卫一', en: 'Charon', type: '卫星', parent: 'pluto', radius: 606.0, mass: 1.586e21, rot: 153.29, tilt: 0, T: 53, tex: 'charon', color: '#a9a39c', ls: 0.6,
    desc: '冥王星最大的卫星，直径超过冥王星的一半，两者共同绕位于冥王星地表之外的质心旋转。' },

  ceres: { zh: '谷神星', en: 'Ceres', type: '矮行星', radius: 469.7, mass: 9.3835e20, rot: 9.074, tilt: 4.0, T: 168, tex: 'ceres', color: '#9a968f', ls: 0.7, H: 3.34,
    desc: '位于火星与木星之间小行星带中最大的天体，也是内太阳系唯一的矮行星。' },
  vesta: { zh: '灶神星', en: 'Vesta', type: '小行星', radius: 262.7, mass: 2.5908e20, rot: 5.342, tilt: 29, T: 158, tex: 'vesta', color: '#a8a297', ls: 0.7, H: 3.20,
    desc: '小行星带中质量第二大的天体，南极有一个直径约 500 公里的雷亚希尔维亚陨石坑。' },
  pallas: { zh: '智神星', en: 'Pallas', type: '小行星', radius: 256, mass: 2.04e20, rot: 7.813, tilt: 84, T: 164, tex: 'deimos', color: '#9d9a94', ls: 0.7, H: 4.13,
    desc: '轨道倾角高达 33° 的大型小行星。' },
  eris: { zh: '阋神星', en: 'Eris', type: '矮行星', radius: 1163, mass: 1.6466e22, rot: 25.9, tilt: 78, T: 42, moons: 1, tex: 'charon', color: '#d8d8dc', ls: 0.6, H: -1.2,
    desc: '柯伊伯带外的矮行星，质量比冥王星大约 27%，它的发现促使国际天文学联合会重新定义了“行星”。' },
  makemake: { zh: '鸟神星', en: 'Makemake', type: '矮行星', radius: 715, mass: 3.1e21, rot: 22.83, tilt: 29, T: 40, moons: 1, tex: 'charon', color: '#c9b8a4', ls: 0.6, H: -0.3,
    desc: '柯伊伯带的矮行星，以复活节岛拉帕努伊的创世神命名。' },
  haumea: { zh: '妊神星', en: 'Haumea', type: '矮行星', radius: 780, mass: 4.006e21, rot: 3.915, tilt: 126, T: 50, moons: 2, tex: 'charon', color: '#d6d2cc', ls: 0.6, H: 0.1,
    desc: '形状像橄榄球、自转飞快的矮行星，自转一周不到 4 小时。' },

  halley: { zh: '哈雷彗星', en: '1P/Halley', type: '彗星', radius: 5.5, mass: 2.2e14, rot: 52.8, tilt: 0, color: '#9fd8ff', comet: true,
    desc: '最著名的周期彗星，周期约 75–76 年，上次回归在 1986 年，下次预计在 2061 年 7 月。位置按双天体轨道近似，未计入行星摄动。' },
  halebopp: { zh: '海尔-波普彗星', en: 'C/1995 O1', type: '彗星', radius: 30, mass: 0, rot: 11.4, tilt: 0, color: '#bfe6ff', comet: true,
    desc: '20 世纪最壮观的大彗星之一，1997 年过近日点，周期约 2500 年。位置按双天体轨道近似。' }
};

// 额外的自转参数（IAU 极轴与本初子午线），供 astro.rotationMatrix 使用
root.EXTRA_ROT = {
  ceres: [291.42, 66.76, 170.90, 952.1532], vesta: [309.03, 42.23, 285.39, 1617.3329], pallas: [33, -3, 38.90, 1105.8036],
  eris: [0, 90, 0, 360], makemake: [0, 90, 0, 360], haumea: [0, 90, 0, 360], halley: [0, 90, 0, 100], halebopp: [0, 90, 0, 100]
};

// 左侧列表的分组顺序
// 影像来源与已知局限（信息面板里显示）
var SRC = {
  sun: '程序生成（非真实影像）', mercury: 'MESSENGER 增强彩色全球图（色彩已调淡）', venus: 'Magellan 雷达测绘图（非光学影像）',
  earth: 'Solar System Scope 8K（白天地表 / 夜间灯光 / 云图 / 镜面；基于 NASA）', mars: 'Viking 轨道器全球拼接图', jupiter: 'Cassini 2000 年全球图（拼接缝隙已补）',
  saturn: '程序生成（非真实影像）', uranus: '程序生成（非真实影像）', neptune: '程序生成（非真实影像）', moon: 'LRO 广角相机全球图',
  io: 'Galileo + Voyager 拼接图（两极外推填充）', europa: 'Voyager + Galileo 拼接图，各处分辨率不一', ganymede: 'Voyager + Galileo 拼接图，各处分辨率不一',
  callisto: 'Voyager + Galileo 拼接图，各处分辨率不一', iapetus: 'Cassini 分区图，后随半球比前导半球清晰', triton: 'Voyager 2（只拍到南半球，北半球为填充色）',
  pluto: 'New Horizons（飞掠半球高清，背面低清）', charon: 'New Horizons（飞掠半球高清，背面低清）', ceres: 'Dawn 轨道器全球图',
  vesta: 'Dawn 轨道器 HAMO 全球拼图（60 m/px，北极未成像区已填平）'
};
for (var sid in SRC) B[sid].src = SRC[sid];
['phobos', 'deimos', 'mimas', 'enceladus', 'tethys', 'dione', 'rhea', 'titan', 'miranda', 'ariel', 'umbriel', 'titania', 'oberon'].forEach(function (id) { B[id].src = '程序生成（非真实影像）'; });
['pallas', 'eris', 'makemake', 'haumea'].forEach(function (id) { B[id].src = '暂无真实全图，用小天体纹理示意'; });

root.BODY_GROUPS = [
  { title: '太阳', ids: ['sun'] },
  { title: '行星', ids: ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'] },
  { title: '矮行星与小行星', ids: ['pluto', 'ceres', 'vesta', 'pallas', 'eris', 'makemake', 'haumea'] },
  { title: '彗星', ids: ['halley', 'halebopp'] }
];
root.BODIES = B;
})(window);
