// Localized at the presentation boundary. Match events, item IDs and saved data stay language-neutral.
const catalog: Record<string, string> = {
  工坊试射: "Test range",
  靶场试射: "Test range",
  移动靶: "Moving",
  固定靶: "Static",
  不计战绩与回收: "No stats or loot",
  伤害: "Damage",
  命中: "Hits",
  切换靶机: "Toggle movement",
  重置试射: "Reset range",
  返回工坊: "Workshop",
  驾驶员: "Pilot",
  多人联机: "Multiplayer",
  返回房间: "Return to room",
  联机对局仍在进行: "Match in progress",
  先锋: "Vanguard",
  开始战斗: "Deploy",
  地图与玩法: "Maps & modes",
  机甲工坊: "Workshop",
  操作指南: "Controls",
  游戏设置: "Settings",
  切换音效: "Toggle audio",
  全屏: "Fullscreen",
  关闭: "Close",
  正在部署机甲: "Deploying mech",
  战术部署: "Battle setup",
  随机组合: "Randomize",
  部署至: "Deploy to ",
  潮汐拆船厂: "Tidal Docks",
  白夜观测站: "Polar Relay",
  烬海熔炉: "Cinder Works",
  霓虹天际线: "Neon Divide",
  能源争夺: "Core Run",
  钢铁歼灭: "Clash",
  移动阵线: "Control",
  赏金回收: "Salvage",
  巨像围猎: "Colossus",
  "3 人围猎": "3 vs Boss",
  限时击破巨像: "Beat the clock",
  "先得 ": "First to ",
  " 分": " min",
  " 秒": " s",
  均衡: "Balanced",
  垂直机动: "Vertical",
  近距突袭: "Close quarters",
  快速转场: "High speed",
  "利用集装箱绕后，争夺两侧的架空狙击位。":
    "Flank through the cargo lanes and fight for the elevated sniper platforms.",
  "穿越冰川雷达阵列。踩上蓝色弹射台，越过中央防线。":
    "Use blue launch pads to jump the central defenses at the glacial radar station.",
  "熔铸区交错封路。警戒圈变红后立即撤出，避开喷发。":
    "Thread the foundry lanes. Clear the vents before the warning circles turn red.",
  "高楼之间争夺长廊。紫色充能台可快速补充推进能源。":
    "Fight across rooftop corridors. Violet pads refill energy and reset dash.",
  "按 E 夺取中央核心，送回蓝色基地":
    "Press E to grab the core and return to blue base",
  "携核时喷射背包离线，护送队友或拦截携核者。":
    "Carrying the core disables your jets. Protect your runner or cut off the enemy.",
  "每击毁一台敌机得 1 分": "One point per enemy destroyed",
  "持续交火，队友合击计助攻。抢走掉落重炮压制对方。":
    "Team kills grant assists. Recover heavy weapons to keep up the pressure.",
  "独占光圈每秒得 1 分，双方在圈内时暂停计分":
    "Hold the zone for 1 point per second. Contested zones stop scoring.",
  "阵地每 25 秒迁移。守住当前区域，提前抢占下一处。":
    "The zone moves every 25 seconds. Hold it or rotate early.",
  "接近金色芯片得分，回收蓝色芯片阻止对方得分":
    "Collect gold chips to score or blue chips to deny points",
  "击毁只掉落芯片。要冒险冲入火线带走赏金，芯片 24 秒后消失。":
    "Go into the line of fire to confirm each kill. Chips expire after 24 seconds.",
  "摧毁重装巨像，避开地面标记的轨道轰炸":
    "Destroy the Colossus. Evade marked orbital strikes.",
  "三人协同拆除巨像炮臂。两台护卫会重生，倒计时结束前击破巨像。":
    "Disarm the boss together and take it down before time runs out. Its two guards respawn.",
  送回: "Runs",
  助攻: "Assists",
  控场: "Hold",
  回收: "Tags",
  破甲: "Breaks",
  鼠标灵敏度: "Look sensitivity",
  精瞄灵敏度: "Aim sensitivity",
  镜头后坐: "Camera recoil",
  镜头震动: "Camera shake",
  音效音量: "Effects volume",
  画面质量: "Graphics",
  流畅: "Low",
  自适应: "Adaptive",
  高清: "High",
  渲染器: "Renderer",
  "WebGPU 优先": "Prefer WebGPU",
  "画质即时生效。更换渲染器后，请刷新页面。WebGPU 不可用时将尝试 WebGL 2。":
    "Quality changes immediately. Reload after switching renderer. WebGL 2 is the fallback if WebGPU is unavailable.",
  完成: "Done",
  战斗暂停: "Paused",
  继续战斗: "Resume",
  返回主菜单: "Main menu",
  战斗失利: "Defeat",
  战斗胜利: "Victory",
  被击毁: "Deaths",
  安装模块: "Swaps",
  本局入库: "Recovered",
  件: "parts",
  前往机甲工坊: "Open workshop",
  主菜单: "Main menu",
  更换战场: "Change map",
  再来一局: "Replay",
  "无法启动 3D 战场": "Unable to start 3D rendering",
  "请启用浏览器硬件加速，并检查 WebGL 2 支持。":
    "Enable hardware acceleration and check WebGL 2 support.",
  返回: "Back",
  鼠标: "Mouse",
  移动: "Move",
  转向与瞄准: "Look and aim",
  "中键 / 左 Ctrl": "MMB / L Ctrl",
  按住精瞄: "Hold to focus",
  左键: "LMB",
  右键: "RMB",
  右臂开火: "Fire right arm",
  "左臂武器 / 持盾": "Left arm / shield",
  喷射冲刺: "Jet dash",
  空格: "Space",
  "跳跃 / 长按飞行": "Jump / hold to fly",
  "夺核 / 右臂换装": "Take core / fit right",
  安装到左臂: "Fit left",
  "垂直喷射 / 导弹": "Boost / missiles",
  近战撞击: "Ram",
  强制散热: "Vent",
  战况与耐久: "Score & damage",
  "暂停 / 设置": "Pause / settings",
  "瞄准敌方四肢或背部拆下装备。靠近掉落物，按 E 拾取，背包与底盘会自动匹配部位。双臂失效时用左键发射脉冲。":
    "Shoot limbs or packs to detach them. Press E nearby to recover a part. Packs and legs fit automatically. When disarmed, use LMB for the pulse gun.",
  装配: "Gear",
  涂装: "Paint",
  仓库: "Vault",
  档案: "Profile",
  机身: "Frame",
  方案: "Build",
  右臂: "Right",
  左臂: "Left",
  背部: "Back",
  腿部: "Legs",
  底盘: "Base",
  标准部件: "Standard parts",
  "双盾配置使用左键应急脉冲，右键防御。":
    "Dual shields use LMB for pulse and RMB to block.",
  已装战利品: "Recovered",
  加特林: "Gatling",
  电磁炮: "Railgun",
  霰弹炮: "Scatter",
  激光刀: "Blade",
  能量盾: "Shield",
  喷射背包: "Jets",
  导弹舱: "Missiles",
  重装履带: "Tracks",
  弹射机械腿: "Striders",
  脉冲枪: "Pulse",
  已损毁: "Broken",
  "六管旋转 · 持续压制": "Six barrels · Sustained fire",
  "近距散射 · 爆发破甲": "Close range · Burst damage",
  "蓄能穿击 · 远距拆卸": "Charge and fire · Long range",
  "正面减伤 · 持续耗能": "Frontal block · Drains energy",
  "近身斩击 · 快速突袭": "Close combat · Quick strike",
  "冲刺和空中推进 · Q 弹升": "Dash and fly · Q to launch",
  "Q 发射导弹 · 无法冲刺": "Q for missiles · Dash unavailable",
  "轻量化 · 高跳跃": "Lightweight · High jump",
  "低重心 · 散布降低 30%": "Low profile · 30% less spread",
  战斗重量: "Mass",
  移动速度: "Speed",
  背部技能: "Back unit",
  推进: "Boost",
  导弹: "Rockets",
  自动应用到出击与重生: "Applies on spawn",
  撤销: "Undo",
  重置: "Reset",
  驾驶此机出击: "Deploy this build",
  "拖动环视　滚轮缩放": "Drag to orbit · Scroll to zoom",
  正面: "Front",
  特写: "Detail",
  环视: "Orbit",
  上一个: "Previous ",
  下一个: "Next ",
  传感器头部: "Sensor head",
  肩甲结构: "Shoulder rig",
  机体识别号: "Unit number",
  浪涌: "Surge",
  独眼: "Cyclops",
  游骑兵: "Ranger",
  标准型: "Standard",
  堡垒型: "Bulwark",
  飞翼型: "Aero",
  "外观件不改变命中区域与战斗属性。每套方案可使用独立编号。":
    "Frame options are cosmetic. Each build can use a different unit number.",
  配色方案: "Paint schemes",
  船厂橙: "Harbor",
  极地白: "Polar",
  深潜蓝: "Abyss",
  钛黑金: "Onyx",
  赤焰红: "Ember",
  救援黄: "Rescue",
  林地绿: "Forest",
  星云紫: "Nebula",
  主装甲: "Main",
  副装甲: "Trim",
  光学件: "Optics",
  战损漆面: "Weathered",
  出厂新漆: "Factory",
  "点击色块可自定义颜色。仓库中安装的战利品会保留原机涂装。":
    "Select a color to customize it. Recovered parts retain their source colors.",
  全部: "All",
  双臂: "Arms",
  等待回收: "No parts yet",
  "战斗中靠近地面装备或被打落的零件，按 E 或 C 安装。拾取即入库，即使战败也能保留。":
    "Use E or C near a pickup or a detached part. Salvage enters the vault immediately, even on defeat.",
  旧版收藏: "Legacy",
  旧版迁入: "Migrated",
  战场补给: "Supply",
  回收图鉴: "Collection",
  参战: "Played",
  胜利: "Wins",
  已回收: "Salvaged",
  导出存档: "Export save",
  导入存档: "Import save",
  "进度存储在当前浏览器。更换设备、网址或清理数据前请先导出备份。":
    "Progress is local to this browser. Back up before switching devices or clearing data.",

  恢复存档: "Restore save",
  备份含: "This backup contains",
  "局战绩、": "matches and ",
  "件战利品和 3 套方案。恢复后会替换当前本机进度与设置。建议先导出现有存档。":
    "parts across 3 builds. This replaces your progress and settings. Export a backup first.",
  导出现有存档: "Back up current save",
  确认替换本机存档: "Replace local save",
  取消: "Cancel",
  "备份无效，已保留当前进度": "Invalid file. Save unchanged.",
  自定义涂装已应用: "Custom paint applied",
  方案已应用: "Build applied",
  涂装已应用: "Paint applied",
  机身已更新: "Frame updated",
  备份已恢复: "Save restored",
  已启用: "active",
  已撤销: "Undone",
  "本方案已重置，可撤销": "Build reset. Undo available.",
  已安装: " fitted",
  已入库: "Salvaged",
  阵地转移: "New zone",
  阵地: "Zone",
  下一处: "Next",
  赏金: "Claim",
  拒收: "Deny",
  巨像: "Boss",
  送回基地: "Return to base",
  截击: "Intercept",
  护送: "Escort",
  能源核心: "Core",
  机体: "Hull",
  加时: "Overtime",
  焚城者: "Scorcher",
  过载: "Overdrive",
  重装: "Heavy",
  无人占领: "Free",
  我方控制: "Friendly",
  敌方控制: "Hostile",
  争夺中: "Contested",
  " 秒后转移": "s to move",
  轨道轰炸: "Strike",
  离开红圈: "Get clear",
  "熔流警报 · 离开喷口": "Heat warning · Leave the vents",
  能源: "EN",
  夺取能源核心: "Take core",
  装到左臂: "Fit left",
  "携核中 · 推进器离线 · 返回蓝色基地": "Jets offline · Return to blue base",
  核心重启: "Core reset",
  机甲损毁: "Mech destroyed",
  重新部署: "Respawn in",
  定位: "Role",
  击毁: "Kills",
  拆除: "Disarmed",
  阵亡: "Deaths",
  拆装: "Swaps",
  首领: "Boss",
  中键: "MMB",
  精瞄: "Focus",
  冲刺: "Dash",
  撞击: "Ram",
  散热: "Vent",
  战况: "Score",
  暂停: "Pause",
  你: "You",
  磐石: "Granite",
  疾风: "Gale",
  猎隼: "Falcon",
  拾荒者: "Scrapper",
  铁卫: "Ironclad",
  突击: "Striker",
  狙击: "Sniper",
  掠夺: "Raider",
  护卫: "Guard",
  夺取了能源核心: "took the core",
  的: "lost ",
  被击落: "",
  能源核心已掉落: "Core dropped",
  被熔流击毁: "hit a thermal vent",
  击毁了: "destroyed",
  "过热 · 冷却中": " overheated",
  推进能源已充满: "Jets recharged",
  回收赏金: "claimed a chip",
  销毁了己方芯片: "denied a chip",
  "巨像过载 · 躲避密集轰炸": "Overdrive · Incoming strikes",
  "轨道轰炸 · 撤离红圈": "Orbital strike · Get clear",
  "加时 · 下一分定胜负": "Overtime · Next point wins",
  我方: "Allies",
  敌方: "Enemies",
  成功送回核心: " scored",
  核心已重置: "Core reset",
  "存档版本已更新，请导出当前方案或刷新页面":
    "Profile version changed. Export or reload.",
  "主存档不可用，临时使用本机备用存档，请在工坊导出备份":
    "Using fallback storage. Export your save in the workshop.",
  "无法读取存档，原数据保留。当前进度请在工坊导出":
    "Cannot read the original save. Export your progress in the workshop.",
  "另一窗口已更新存档。为保护进度，当前窗口只读，请导出或刷新。":
    "Another window updated your save. Read-only mode. Export or reload.",
  "保存失败，请在机甲工坊导出备份":
    "Save failed. Export a backup in the workshop.",
};
const pattern = new RegExp(
  Object.keys(catalog)
    .sort((a, b) => b.length - a.length)
    .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|"),
  "g",
);
export let english = false;
const cache = new Map<string, string>();
export function tr(s: string) {
  if (!english || !/[\u3400-\u9fff]/.test(s)) return s;
  const cached = cache.get(s);
  if (cached) return cached;
  const val = s
    .replace(/先得 (\d+) 分/g, "First to $1")
    .replace(pattern, (word) => catalog[word])
    .replaceAll("　", "  ");
  if (cache.size > 800) cache.clear();
  cache.set(s, val);
  return val;
}
export function localize(root: HTMLElement) {
  if (!english) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let next = w.nextNode(); next; next = w.nextNode())
    next.nodeValue = tr(next.nodeValue ?? "");
  for (const el of root.querySelectorAll("[title],[aria-label]"))
    for (const name of ["title", "aria-label"])
      if (el.hasAttribute(name))
        el.setAttribute(name, tr(el.getAttribute(name)!));
}
export function language(on: boolean) {
  english = on;
  if (on) {
    document.documentElement.lang = "en";
    document.title = "SCRAPSHIFT";
    document.querySelector("h1")!.textContent = "SCRAPSHIFT";
    document.querySelector(".sub")!.innerHTML =
      "<span></span>MECH ARENA<span></span>";
    document.querySelector("[data-do=language]")!.textContent = "中文";
    localize(document.getElementById("home")!);
    localize(document.getElementById("load")!);
  }
}
