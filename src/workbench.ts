import { slots, labels, names, weights, type Gear, type Slot } from "./match";
import {
  choices,
  description,
  digits,
  inventory,
  origin,
  palettes,
  stamp,
  type Profile,
  type Design,
} from "./workshop";
const paths: Record<string, string> = {
  gat: "M2 9h6v-3h12v2h6v1h17v2H26v2h19v2H26v2h17v2H26v1h-6v2H8v-3H2z M33 7h3v14h-3z",
  rail: "M1 10h6V7h15v2h22v3H23v4h21v3H17v2H5v-3H1z M12 5h8v2h-8z",
  shot: "M1 11h6l3-3h12v2h22v3H23v2h21v3H21l-3 4h-6l1-4H1z",
  shield: "M11 5l12-3 12 3v9l-4 7-8 5-8-5-4-7z M15 8v6l3 5 5 3 5-3 3-5V8l-8-2z",
  blade: "M2 22l10-6-2-3 2-1 3 2L44 3l-8 8-19 7v4l-2 1-2-4-9 6z",
  spring: "M15 2h14v6l-4 5 5 7 6 2v3H18v-5l-5-7 4-6z M18 11v5h5v-5z",
  tank: "M8 8h29l7 6-4 8H6l-5-8z M8 12v6h6v-6z M19 12v6h6v-6z M30 12v6h6v-6z",
  jet: "M8 5l7-3 5 2v14H7z M25 4l6-2 7 3 1 13H25z M9 20h9l-5 6z M27 20h10l-4 6z",
  pod: "M6 6l4-3h26l4 3v15l-4 3H10l-4-3z M11 8v4h5V8z M20 8v4h5V8z M29 8v4h5V8z M11 15v4h5v-4z M20 15v4h5v-4z M29 15v4h5v-4z",
};
const glyph = (g: Gear) =>
  '<svg aria-hidden="true" class="glyph" viewBox="0 0 46 28"><path fill="currentColor" fill-rule="evenodd" d="' +
  paths[g] +
  '"/></svg>';
const benchButton = (
  action: string,
  label: string,
  selected = false,
  title = "",
) =>
  '<button data-do="' +
  action +
  '" aria-pressed="' +
  selected +
  '" ' +
  (title ? 'aria-label="' + title + '"' : "") +
  ">" +
  label +
  "</button>";

export class Bench {
  tab = 0;
  slot: Slot = "right";
  page = 0;
  filter = "all";
  notice = "";
  history: Design[] = [];
  render(o: Profile) {
    const sh = o.shop,
      d = sh.designs[sh.active],
      stats = inventory(d),
      s = this.slot;
    const slotRow = this.slotButtons(d, s);
    const tabs = ["装配", "涂装", "仓库 " + sh.parts.length, "档案", "机身"]
      .map((v, i) => benchButton("tab-" + i, v, i === this.tab))
      .join("");
    let body = "";
    if (!this.tab) {
      body = this.equipment(d, s, slotRow);
    } else if (this.tab === 1) {
      body = this.paint(d);
    } else if (this.tab === 2) {
      body = this.storage(sh, d);
    } else if (this.tab === 4) {
      body = this.appearance(d);
    } else {
      body = this.collection(o, sh);
    }
    return (
      '<div class="bench-head"><div><small>ASSEMBLY　/　M-07</small><h2>机甲工坊</h2></div><button aria-label="关闭" class="close" data-do="back"><i data-icon="X"></i></button></div><div class="plans">' +
      ["方案 01", "方案 02", "方案 03"]
        .map((v, i) => benchButton("preset-" + i, v, sh.active === i))
        .join("") +
      '</div><div class="tabs">' +
      tabs +
      '</div><div class="bench-body">' +
      body +
      '</div><div class="readout"><div><em>战斗重量</em>' +
      stats.mass +
      " t</div><div><em>移动速度</em>" +
      stats.speed +
      " m/s</div><div><em>背部技能</em>" +
      (stats.jet ? "推进" : "导弹") +
      '</div></div><div class="changes"><span role="status">' +
      (this.notice || "自动应用到出击与重生") +
      '</span><button data-do="undo" ' +
      (!this.history.length ? "disabled" : "") +
      '>撤销</button><button data-do="reset-design">重置</button></div><div class="sortie"><button class="secondary" data-do="practice">靶场试射</button><button class="primary deploy" data-do="play">驾驶此机出击 <i data-icon="ChevronsRight"></i></button></div>'
    );
  }

  private storagePages(max: number) {
    let body = "";
    if (max)
      body +=
        '<div class="pages">' +
        benchButton("older", "‹") +
        (this.page + 1) +
        " / " +
        (max + 1) +
        benchButton("newer", "›") +
        "</div>";
    return body;
  }

  private slotButtons(d: Design, s: "right" | "left" | "back" | "legs") {
    const slotRow = slots
      .map((k) => {
        const g = d.kit[k],
          t = d.serial[k];
        return (
          '<div class="station" data-slot="' +
          k +
          '">' +
          benchButton(
            "prev-" + k,
            '<i data-icon="ChevronLeft"></i>',
            false,
            "上一个" + labels[k],
          ) +
          benchButton(
            "station-" + k,
            glyph(g) +
              "<span><em>" +
              labels[k] +
              (t ? "　#" + digits(t) : "") +
              "</em>" +
              names[g] +
              "</span><b>" +
              weights[g] +
              " t</b>",
            s === k && this.tab === 0,
          ) +
          benchButton(
            "next-" + k,
            '<i data-icon="ChevronRight"></i>',
            false,
            "下一个" + labels[k],
          ) +
          "</div>"
        );
      })
      .join("");

    return slotRow;
  }

  private equipment(
    d: Design,
    s: "right" | "left" | "back" | "legs",
    slotRow: string,
  ) {
    let body = "";
    const g = d.kit[s];
    body =
      slotRow +
      '<div class="subhead">' +
      labels[s] +
      '　/　标准部件</div><div class="stock">' +
      choices[s]
        .map((k) =>
          benchButton(
            "stock-" + k,
            glyph(k) + names[k],
            g === k && !d.serial[s],
          ),
        )
        .join("") +
      "</div><p>" +
      description[g] +
      (d.serial[s] ? "　·　已装战利品 #" + digits(d.serial[s]!) : "") +
      "</p>";
    if (d.kit.left === "shield" && d.kit.right === "shield")
      body += "<p>双盾配置使用左键应急脉冲，右键防御。</p>";
    return body;
  }

  private paint(d: Design) {
    let body = "";
    body =
      '<div class="subhead">配色方案</div><div class="swatches">' +
      palettes
        .map(([title, main, trim, light], i) =>
          benchButton(
            "scheme-" + i,
            '<i style="background:linear-gradient(118deg,' +
              main +
              " 57%," +
              trim +
              " 57% 85%," +
              light +
              ' 85%)"></i>' +
              title,
            main === d.paint.main &&
              trim === d.paint.trim &&
              light === d.paint.light,
          ),
        )
        .join("") +
      '</div><div class="dyes">' +
      (["main", "trim", "light"] as const)
        .map(
          (k, i) =>
            "<label>" +
            ["主装甲", "副装甲", "光学件"][i] +
            '<input aria-label="' +
            ["主装甲", "副装甲", "光学件"][i] +
            '" type="color" value="' +
            d.paint[k] +
            '" data-dye="' +
            k +
            '"></label>',
        )
        .join("") +
      '</div><div class="pair">' +
      benchButton("wear", "战损漆面", !d.paint.clean) +
      benchButton("clean", "出厂新漆", d.paint.clean) +
      "</div><p>点击色块可自定义颜色。仓库中安装的战利品会保留原机涂装。</p>";
    return body;
  }

  private storage(sh: Profile["shop"], d: Design) {
    let body = "";
    const list = sh.parts
      .filter(
        (t) =>
          this.filter === "all" ||
          choices[this.filter as Slot].includes(t.gear),
      )
      .reverse();
    const max = Math.max(0, Math.ceil(list.length / 5) - 1);
    this.page = Math.min(max, Math.max(0, this.page));
    body =
      '<div class="filters">' +
      ["全部", "双臂", "背部", "底盘"]
        .map((v, i) =>
          benchButton(
            "filter-" + i,
            v,
            this.filter === ["all", "right", "back", "legs"][i],
          ),
        )
        .join("") +
      "</div>";
    if (!list.length)
      body +=
        '<div class="emptybin">' +
        glyph("rail") +
        "<strong>等待回收</strong><p>战斗中靠近地面装备或被打落的零件，按 E 或 C 安装。拾取即入库，即使战败也能保留。</p></div>";
    for (const t of list.slice(this.page * 5, this.page * 5 + 5)) {
      const buttons = slots
        .filter((k) => choices[k].includes(t.gear))
        .map((k) =>
          benchButton(
            "mount-" + t.id + "-" + k,
            labels[k],
            d.serial[k] === t.id,
          ),
        )
        .join("");
      body +=
        '<div class="cargo">' +
        glyph(t.gear) +
        "<div><strong>" +
        names[t.gear] +
        "　#" +
        digits(t.id) +
        "</strong><em>" +
        origin(t) +
        " · " +
        (t.source === -2 ? "旧版迁入" : stamp(t)) +
        "</em></div>" +
        buttons +
        "</div>";
    }
    body += this.storagePages(max);
    return body;
  }

  private appearance(d: Design) {
    let body = "";
    body =
      '<div class="subhead">传感器头部</div><div class="pair">' +
      ["浪涌", "独眼", "游骑兵"]
        .map((v, i) => benchButton("helmet-" + i, v, d.helmet === i))
        .join("") +
      '</div><div class="subhead">肩甲结构</div><div class="pair">' +
      ["标准型", "堡垒型", "飞翼型"]
        .map((v, i) => benchButton("shoulder-" + i, v, d.shoulder === i))
        .join("") +
      '</div><div class="subhead">机体识别号</div><div class="pair IDplate">' +
      benchButton("number-down", "−") +
      "<strong>" +
      String(d.number).padStart(2, "0") +
      "</strong>" +
      benchButton("number-up", "＋") +
      "</div><p>外观件不改变命中区域与战斗属性。每套方案可使用独立编号。</p>";
    return body;
  }

  private collection(o: Profile, sh: Profile["shop"]) {
    let body = "";
    body =
      '<div class="subhead">回收图鉴　' +
      o.collections.length +
      ' / 9</div><div class="codex">' +
      [...choices.right, ...choices.back, ...choices.legs]
        .map(
          (g) =>
            '<div class="' +
            (o.collections.includes(g) ? "found" : "") +
            '">' +
            glyph(g) +
            names[g] +
            " × " +
            sh.parts.filter((t) => t.gear === g).length +
            "</div>",
        )
        .join("") +
      "</div><p>参战 " +
      o.games +
      "　　胜利 " +
      o.wins +
      "　　已回收 " +
      sh.parts.length +
      ' 件</p><div class="pair">' +
      benchButton("export", "导出存档") +
      benchButton("import", "导入存档") +
      "</div><p>进度存储在当前浏览器。更换设备、网址或清理数据前请先导出备份。</p>";
    return body;
  }
}
