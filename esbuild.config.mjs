import esbuild from "esbuild";
import { builtinModules } from "node:module";
import { copyFileSync, mkdirSync } from "node:fs";

const dev = process.argv.includes("--dev");

mkdirSync("dist", { recursive: true });
await esbuild.build({
  entryPoints: ["src/main.ts"],
  bundle: true,
  format: "cjs",
  target: "es2020",
  platform: "node",
  external: ["obsidian", "electron", "@codemirror/*", "@lezer/*", ...builtinModules],
  outfile: "dist/main.js",
  // Release builds ship no sourcemap; dev builds keep an inline one for debugging.
  sourcemap: dev ? "inline" : false,
  logLevel: "info",
});
copyFileSync("manifest.json", "dist/manifest.json");
copyFileSync("styles.css", "dist/styles.css");
