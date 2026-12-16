import { build } from "vite";
import { readFile, mkdir, writeFile } from "node:fs/promises";

// One offline document. WebView never has to request a module, font or stylesheet.
const { output } = await build({
  publicDir: false,
  build: {
    write: false,
    target: "chrome80",
    modulePreload: false,
    assetsInlineLimit: 1024 * 1024,
    cssCodeSplit: false,
    rollupOptions: {
      input: "src/main.tsx",
      output: { format: "iife", inlineDynamicImports: true },
    },
  },
});
const script = output.find((file) => file.type === "chunk");
const style = output.find((file) => file.fileName.endsWith(".css"));
if (output.length !== 2 || !script || !style)
  throw Error("Unexpected Android assets");
const logo = (await readFile("public/mark.svg")).toString("base64");
const js = script.code
  .replaceAll("./mark.svg", "data:image/svg+xml;base64," + logo)
  .replace(/<\/script/gi, "<\\/script");
const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>DrawAsPro</title>
<style>body,main{height:100vh}${style.source}</style>
</head><body>
<div id="root"></div>
<script>${await readFile("android/startup.js", "utf8")}</script>
<script>${js}</script>
</body></html>`;
await mkdir(".qa/web", { recursive: true });
await writeFile(".qa/web/index.html", html);
