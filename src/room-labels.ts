import { english } from "./language";

export const say = (zh: string, en: string) => (english ? en : zh);
export const button = (id: string, label: string, main = false) =>
  '<button data-net="' +
  id +
  '" class="' +
  (main ? "primary" : "secondary") +
  '">' +
  label +
  "</button>";
export const messages: Record<string, [string, string]> = {
  missing: ["房间不存在或已关闭", "Room not found or closed"],
  full: [
    "房间已满，等待其他玩家离开后再试",
    "Room full. Try again after someone leaves.",
  ],
  expired: [
    "重连保留时间已过，请重新加入",
    "Seat expired. Join the room again.",
  ],
  duplicate: ["已有同名驾驶员，请更换昵称", "Callsign in use. Choose another."],
  name: ["请输入有效昵称", "Enter a valid callsign"],
  busy: ["服务器已满，请稍后再试", "Server full. Try again later."],
  coop: [
    "围猎限三人合作，请先移至第一队",
    "Move all pilots to Alpha for co-op.",
  ],
  occupied: ["该席位已有驾驶员", "Seat already occupied"],
  version: ["客户端需要更新，请刷新", "Update required. Reload the page."],
  offline: [
    "无法连接房间服务。请确认主机已启动，并检查网络。",
    "Room service unreachable. Check your network and the host.",
  ],
  host: ["只有房主能操作", "Only the host can do that"],
};
