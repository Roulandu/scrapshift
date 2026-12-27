import { build } from "vite";
import { readFileSync, writeFileSync } from "node:fs";
const { output } = await build({
  logLevel: "error",
  build: {
    write: false,
    assetsInlineLimit: 5_000_000,
    cssCodeSplit: false,
    modulePreload: false,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
const chunks = output.filter((x) => x.type === "chunk");
if (chunks.length !== 1) throw new Error("Unexpected secondary script");
const inline = (path, mime) =>
  "data:" +
  mime +
  ";base64," +
  readFileSync("public/" + path).toString("base64");
const js = chunks[0].code.replaceAll(/<\/script/gi, "<\\/script");
const css = output
  .find((x) => x.fileName.endsWith(".css"))
  .source.replaceAll("/dock.webp", inline("dock.webp", "image/webp"))
  .replaceAll("/wear.svg", inline("wear.svg", "image/svg+xml"));
const notices = readFileSync("public/THIRD-PARTY-NOTICES.txt", "utf8")
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;");
const html = readFileSync("index.html", "utf8")
  .replaceAll("/badge.svg", inline("badge.svg", "image/svg+xml"))
  .replaceAll("/dock.webp", inline("dock.webp", "image/webp"))
  .replace(
    "</body>",
    () => '<pre hidden id="third-party-notices">' + notices + "</pre></body>",
  )
  .replace("</head>", () => "<style>" + css + "</style></head>")
  .replace(
    /<script type="module" src="\/src\/main.ts"><\/script>/,
    () => '<script type="module">' + js + "</script>",
  );
if (html.includes("/assets/") || html.includes("/src/main.ts"))
  throw new Error("Unresolved asset");
writeFileSync("SCRAPSHIFT.html", html);
console.log("Offline build ready", Math.round(html.length / 1024) + " KiB");
