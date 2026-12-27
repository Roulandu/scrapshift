import { migrate, profile, type Profile } from "./workshop";
// Keep v1 DB so existing offline users keep their profile. A stale window must never roll back loot.
export class Vault {
  db?: IDBDatabase;
  revision = 0;
  usable = false;
  fallback = false;
  conflict = false;
  queue = Promise.resolve();
  constructor(public warn: (msg: string) => void) {}
  async open() {
    try {
      const request = indexedDB.open("scrapshift", 1);
      this.db = await new Promise<IDBDatabase>((resolve, reject) => {
        request.onupgradeneeded = () =>
          request.result.createObjectStore("profile");
        request.onsuccess = () => resolve(request.result);
        request.onerror = request.onblocked = () => reject();
      });
      this.db.onversionchange = () => {
        this.db?.close();
        this.usable = false;
        this.warn("存档版本已更新，请导出当前方案或刷新页面");
      };
      const q = this.db
        .transaction("profile")
        .objectStore("profile")
        .get("settings");
      const data = await new Promise<any>((res, rej) => {
        q.onsuccess = () => res(q.result);
        q.onerror = () => rej();
      });
      this.revision = data?.revision ?? 0;
      const p = migrate(data);
      if (data && !data.driveVersion) {
        const tx = this.db.transaction("profile", "readwrite");
        tx
          .objectStore("profile")
          .add(data, "before-drive-" + this.revision).onerror = (e) => {
          e.preventDefault();
          e.stopPropagation();
        };
      }
      this.usable = true;
      return p;
    } catch {
      if (!this.db)
        try {
          const item = JSON.parse(
            localStorage.getItem("scrapshift.backup") ?? "null",
          );
          const p = migrate(item);
          if (item && !item.driveVersion)
            localStorage.setItem(
              "scrapshift.before-drive",
              JSON.stringify(item),
            );
          this.revision = item?.revision ?? 0;
          this.fallback = this.usable = true;
          this.warn("主存档不可用，临时使用本机备用存档，请在工坊导出备份");
          return p;
        } catch {}
      this.warn("无法读取存档，原数据保留。当前进度请在工坊导出");
      return profile();
    }
  }
  // Only one commit can be in flight. Coalesce subsequent edits into a complete
  // profile so changing a paint slider cannot queue hundreds of stale writes.
  private latest?: Profile;
  private writing = false;
  write(p: Profile) {
    if (!this.usable || this.conflict) return;
    this.latest = p;
    if (this.writing) return;
    this.writing = true;
    this.queue = this.flush();
  }
  private async flush() {
    try {
      while (this.latest && !this.conflict) {
        const next = { ...this.latest, revision: this.revision + 1 };
        this.latest = undefined;
        await this.commit(next);
        this.revision++;
      }
    } catch {
      this.warn(
        this.conflict
          ? "另一窗口已更新存档。为保护进度，当前窗口只读，请导出或刷新。"
          : "保存失败，请在机甲工坊导出备份",
      );
    } finally {
      this.writing = false;
    }
  }
  private async commit(next: Profile & { revision: number }) {
    if (this.fallback) {
      const current = JSON.parse(
        localStorage.getItem("scrapshift.backup") ?? "null",
      );
      if ((current?.revision ?? 0) !== this.revision) {
        this.conflict = true;
        throw Error();
      }
      localStorage.setItem("scrapshift.backup", JSON.stringify(next));
    } else
      await new Promise<void>((resolve, reject) => {
        const tx = this.db!.transaction("profile", "readwrite");
        tx.oncomplete = () => resolve();
        tx.onabort = tx.onerror = () => reject();
        const store = tx.objectStore("profile"),
          q = store.get("settings");
        q.onsuccess = () => {
          if ((q.result?.revision ?? 0) !== this.revision) {
            this.conflict = true;
            tx.abort();
            return;
          }
          store.put(next, "settings");
        };
      });
  }
}
