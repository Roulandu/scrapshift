import { build } from "vite";
export async function bundleScene(input) {
  const out = await build({
    logLevel: "error",
    build: {
      write: false,
      assetsInlineLimit: 5000000,
      modulePreload: false,
      rolldownOptions: {
        input,
        output: { codeSplitting: false },
      },
    },
  });
  return out.output.find((x) => x.type === "chunk").code;
}
