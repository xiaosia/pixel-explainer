import { copyFileSync, cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const distDir = path.join(root, "dist");
const stageOutDir = path.join(distDir, "stage");

mkdirSync(stageOutDir, { recursive: true });

const aliasPlugin = {
  name: "foundation-alias",
  setup(build) {
    build.onResolve({ filter: /^@foundation\/contracts$/ }, () => ({
      path: path.join(root, "src", "contracts", "index.ts"),
    }));
    build.onResolve({ filter: /^@foundation\/pixel-explainer$/ }, () => ({
      path: path.join(root, "src", "engine", "index.ts"),
    }));
  },
};

// 1. 打包浏览器端像素舞台
await esbuild.build({
  entryPoints: [path.join(root, "src", "stage", "stage-entry.ts")],
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  outfile: path.join(stageOutDir, "stage-entry.js"),
  external: ["./fonts/*"],
  plugins: [aliasPlugin],
  sourcemap: false,
});

// 写入极简 pixel-stage.html
writeFileSync(
  path.join(stageOutDir, "pixel-stage.html"),
  `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <title>Pixel Stage</title>
    <link rel="stylesheet" href="./stage-entry.css" />
    <style>html, body { margin: 0; background: #000; } canvas { image-rendering: pixelated; }</style>
  </head>
  <body>
    <canvas id="stage"></canvas>
    <script type="module" src="./stage-entry.js"></script>
  </body>
</html>
`,
  "utf8",
);

// 复制字体到 dist/stage/fonts
const fontsSrc = path.join(root, "public", "fonts");
const fontsDst = path.join(stageOutDir, "fonts");
if (existsSync(fontsSrc)) {
  cpSync(fontsSrc, fontsDst, { recursive: true });
}

// 2. 打包 Node 端 CLI
await esbuild.build({
  entryPoints: [path.join(root, "src", "cli", "index.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  target: "node20",
  outfile: path.join(distDir, "cli.mjs"),
  external: ["playwright-core"],
  plugins: [aliasPlugin],
  sourcemap: false,
});

console.log("Build completed: dist/cli.mjs & dist/stage/");
