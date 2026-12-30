// Собирает arugamama/web в одну строку HTML для WebView: src/arugamama/webAppHtml.ts
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, "arugamama/web", name), "utf8");
export const buildHtml = () => {
  const parts = {
    CONTENT: read("content.js"),
    STROKES: `const STROKES = ${read("strokes.json").trim()};`,
    GARDEN: read("garden.js"),
    APP: read("app.js"),
  };
  let html = read("index.html");
  for (const [key, code] of Object.entries(parts)) {
    if (/<\/script/iu.test(code)) throw new Error(`${key} must not contain a closing script tag`);
    html = html.replace(`/*__${key}__*/`, () => code);
  }
  return html;
};
const target = path.join(root, "src/arugamama/webAppHtml.ts");
const source = `// Создано scripts/build-arugamama.mjs. Не править руками: npm run build:arugamama\nexport const webAppHtml: string = ${JSON.stringify(buildHtml())};\n`;
if (process.argv.includes("--check")) {
  if (!fs.existsSync(target) || fs.readFileSync(target, "utf8") !== source) {
    console.error("src/arugamama/webAppHtml.ts устарел: npm run build:arugamama");
    process.exit(1);
  }
  console.log("webAppHtml.ts актуален");
} else {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, source);
  fs.mkdirSync(path.join(root, ".cache"), { recursive: true });
  fs.writeFileSync(path.join(root, ".cache/arugamama.html"), buildHtml());
  console.log(`webAppHtml.ts: ${(source.length / 1024).toFixed(0)} КБ`);
}
