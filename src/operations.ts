export const fields = [
  {
    name: "潮汐拆船厂",
    code: "TIDAL DOCKS",
    tag: "均衡",
    brief: "利用集装箱绕后，争夺两侧的架空狙击位。",
    color: "#59d8ff",
  },
  {
    name: "白夜观测站",
    code: "POLAR RELAY",
    tag: "垂直机动",
    brief: "穿越冰川雷达阵列。踩上蓝色弹射台，越过中央防线。",
    color: "#96eeff",
  },
  {
    name: "烬海熔炉",
    code: "CINDER WORKS",
    tag: "近距突袭",
    brief: "熔铸区交错封路。警戒圈变红后立即撤出，避开喷发。",
    color: "#ff873c",
  },
  {
    name: "霓虹天际线",
    code: "NEON DIVIDE",
    tag: "快速转场",
    brief: "高楼之间争夺长廊。紫色充能台可快速补充推进能源。",
    color: "#ef8bff",
  },
];
export const rules = [
  {
    name: "能源争夺",
    code: "CORE",
    target: 3,
    duration: 480,
    action: "送回",
    hint: "按 E 夺取中央核心，送回蓝色基地",
    detail: "携核时喷射背包离线，护送队友或拦截携核者。",
  },
  {
    name: "钢铁歼灭",
    code: "CLASH",
    target: 18,
    duration: 300,
    action: "助攻",
    hint: "每击毁一台敌机得 1 分",
    detail: "持续交火，队友合击计助攻。抢走掉落重炮压制对方。",
  },
  {
    name: "移动阵线",
    code: "CONTROL",
    target: 60,
    duration: 300,
    action: "控场",
    hint: "独占光圈每秒得 1 分，双方在圈内时暂停计分",
    detail: "阵地每 25 秒迁移。守住当前区域，提前抢占下一处。",
  },
  {
    name: "赏金回收",
    code: "SALVAGE",
    target: 10,
    duration: 300,
    action: "回收",
    hint: "接近金色芯片得分，回收蓝色芯片阻止对方得分",
    detail: "击毁只掉落芯片。要冒险冲入火线带走赏金，芯片 24 秒后消失。",
  },
  {
    name: "巨像围猎",
    code: "COLOSSUS",
    target: 1,
    duration: 210,
    action: "破甲",
    hint: "摧毁重装巨像，避开地面标记的轨道轰炸",
    detail: "三人协同拆除巨像炮臂。两台护卫会重生，倒计时结束前击破巨像。",
  },
];
export const teamLabel = (mode: number) => (mode === 4 ? "3 人围猎" : "3 V 3");
export const scoreHint = (mode: number) =>
  mode === 4 ? "限时击破巨像" : "先得 " + rules[mode].target + " 分";
