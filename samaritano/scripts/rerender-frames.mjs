// Re-render a list of frames as PNG stills (one browser, one tab at a time) to patch a finished video.
// usage: node scripts/rerender-frames.mjs <frames.json> <outdir>
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition, openBrowser } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";

const [, , listFile, outDir] = process.argv;
const frames = JSON.parse(fs.readFileSync(listFile, "utf8"));
fs.mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const browser = await openBrowser("chrome", {
  browserExecutable: "/opt/pw-browsers/chromium",
  chromiumOptions: { gl: "angle" },
});
const composition = await selectComposition({ serveUrl, id: process.env.COMP || "Samaritan", puppeteerInstance: browser });
let n = 0;
for (const frame of frames) {
  const output = path.join(outDir, `f${String(frame).padStart(4, "0")}.png`);
  if (fs.existsSync(output)) { n++; continue; }
  await renderStill({ serveUrl, composition, frame, output, puppeteerInstance: browser, timeoutInMilliseconds: 300000, chromiumOptions: { gl: "angle" } });
  console.log(`${++n}/${frames.length} frame ${frame}`);
}
await browser.close({ silent: true });
console.log("DONE");
