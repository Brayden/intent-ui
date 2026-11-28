/**
 * Builds @intent-ui/react: one ES module (the renderer and generated-page experience it uses
 * from this repo are bundled in; React, Kumo, Phosphor, JSONata, Zod and ECharts stay external), type
 * declarations, and `styles.css` with every class it uses (Kumo tokens + Tailwind utilities, and
 * Tailwind's reset), all scoped to Intent UI's own elements, so hosts without Tailwind get styled
 * UI and nothing of it touches the host's page (ADR 0023). Run with Bun: `bun packages/react/scripts/build.ts`.
 */
import { $ } from "bun";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { compile } from "tailwindcss";
import { GUARD_CSS, RESET_LAYER, scopeCss, TOKENS_LAYER } from "./scopeCss";

const pkg = resolve(dirname(new URL(import.meta.url).pathname), "..");
const root = resolve(pkg, "../..");
const modules = `${root}/node_modules`;

// React's production JSX runtime: hosts in production don't ship the development one (jsxDEV).
if (process.env.NODE_ENV !== "production") {
  console.error("Run with NODE_ENV=production (npm run sdk:build sets it).");
  process.exit(1);
}

await $`rm -rf ${pkg}/dist`;
const result = await Bun.build({
  // index: the SDK; catalog: defineCatalog/defineComponentType, with no React (Workers import it too).
  entrypoints: [`${pkg}/src/index.ts`, `${pkg}/src/catalog.ts`],
  outdir: `${pkg}/dist`,
  target: "browser",
  format: "esm",
  external: ["react", "react-dom", "react/*", "react-dom/*", "@cloudflare/kumo", "@cloudflare/kumo/*", "@phosphor-icons/react", "jsonata", "zod", "echarts", "echarts/*"],
  // Charts load on first use, as their own chunk: hosts without charts never load ECharts.
  splitting: true,
  define: { "import.meta.env.DEV": "false" },
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}
const bundles = await Promise.all(result.outputs.filter((output) => output.path.endsWith(".js")).map((output) => Bun.file(output.path).text()));
if (bundles.some((code) => code.includes("react/jsx-dev-runtime"))) {
  console.error("The bundle uses React's development JSX runtime; build with NODE_ENV=production.");
  process.exit(1);
}

// CSS: compile exactly the classes the bundle and Kumo's components can use.
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.(m?js)$/.test(name) ? [path] : [];
  });
const candidates = new Set<string>();
for (const file of [...files(`${pkg}/dist`), ...files(`${modules}/@cloudflare/kumo/dist`)]) {
  // Not split on single quotes: classes contain them (e.g. Kumo's `[&>*:not([aria-hidden='true'])]:border-l`).
  // Single-quoted strings are added without their quotes too.
  for (const token of readFileSync(file, "utf8").split(/[\s"`]+/)) {
    if (!token || token.length >= 200) continue;
    candidates.add(token);
    const unquoted = token.replace(/^'+|'+[,;)\]]*$/g, "");
    if (unquoted !== token) candidates.add(unquoted);
  }
}
// Utilities are unlayered (unlayered host CSS would beat any layer) and, like everything else,
// scoped to Intent UI's elements by scopeCss; the reset (Tailwind's preflight) is scoped too.
const input = `
@import "@cloudflare/kumo/styles/tailwind";
@import "tailwindcss/theme.css" layer(theme);
@import "tailwindcss/preflight.css" layer(${RESET_LAYER});
@import "tailwindcss/utilities.css";
`;
const stylesheet = (id: string, base: string) => {
  if (id.startsWith(".")) return resolve(base, id);
  if (id === "@cloudflare/kumo/styles/tailwind") return `${modules}/@cloudflare/kumo/dist/styles/kumo.css`;
  if (id.startsWith("@cloudflare/kumo/styles/")) return `${modules}/@cloudflare/kumo/dist/styles/${id.split("/").pop()}.css`;
  return `${modules}/${id}`;
};
const compiler = await compile(input, {
  base: pkg,
  loadStylesheet: async (id, base) => {
    const path = stylesheet(id, base);
    return { path, base: dirname(path), content: readFileSync(path, "utf8") };
  },
});
// The reset's and the tokens' layers are declared first, so they're the weakest (later layers win).
await Bun.write(`${pkg}/dist/styles.css`, `@layer ${RESET_LAYER}, ${TOKENS_LAYER};\n${GUARD_CSS}${scopeCss(compiler.build([...candidates]))}`);

await $`${root}/node_modules/.bin/tsc -p ${pkg}/tsconfig.build.json`.cwd(root);

// React 18's types reject components whose return type is React 19's wider ReactNode (bigint,
// Promise, …). Exported components must declare a JSX return type so the types work with both.
for (const file of new Bun.Glob("**/*.d.ts").scanSync(`${pkg}/dist/types/packages/react/src`)) {
  const text = readFileSync(`${pkg}/dist/types/packages/react/src/${file}`, "utf8");
  for (const [line] of text.matchAll(/^export declare function [A-Z].*$/gm)) {
    if (/\bbigint\b|Promise</.test(line)) throw new Error(`${file}: a component returns ReactNode, which React 18 can't use as JSX. Declare a ReactElement return type:\n${line.slice(0, 200)}`);
  }
}
// One types entry at the package root (tsc mirrors the repo's folders under dist/types).
await Bun.write(`${pkg}/dist/index.d.ts`, `export * from "./types/packages/react/src/index";\n`);
await Bun.write(`${pkg}/dist/catalog.d.ts`, `export * from "./types/packages/react/src/catalog";\n`);
// A client-only module for React Server Components hosts (Next.js app router).
const entry = `${pkg}/dist/index.js`;
await Bun.write(entry, `"use client";\n${await Bun.file(entry).text()}`);

console.log(`built ${result.outputs.map((o) => o.path.slice(root.length + 1)).join(", ")}, styles.css + types`);
