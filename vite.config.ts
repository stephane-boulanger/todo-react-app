import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

async function listFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const path = join(dir, entry.name);
      return entry.isDirectory() ? listFiles(path) : [path];
    }),
  );
  return nested.flat().sort();
}

/**
 * Writes dist/sw.js after the build: the list of built files and a hash of
 * their content, followed by src/sw.js. A new build changes the hash, so
 * the browser installs the new worker and its new cache.
 */
function serviceWorker(): Plugin {
  let outDir = "dist";
  return {
    name: "todo-service-worker",
    apply: "build",
    configResolved(config) {
      outDir = join(config.root, config.build.outDir);
    },
    async closeBundle() {
      const paths = (await listFiles(outDir)).filter((path) => relative(outDir, path) !== "sw.js");
      const hash = createHash("sha256");
      const files: string[] = [];
      for (const path of paths) {
        const name = relative(outDir, path).split(sep).join("/");
        hash.update(name).update(await readFile(path));
        // The page is requested as the folder URL, not as index.html.
        files.push(name === "index.html" ? "./" : name);
      }
      const header =
        `const VERSION = ${JSON.stringify(hash.digest("hex").slice(0, 12))};\n` +
        `const FILES = ${JSON.stringify(files)};\n\n`;
      await writeFile(join(outDir, "sw.js"), header + (await readFile("src/sw.js", "utf8")));
    },
  };
}

export default defineConfig({
  // Relative URLs: the same build works at a domain root and under /todo-react-app/ on GitHub Pages.
  base: "./",
  plugins: [react(), serviceWorker()],
  test: {
    include: ["src/**/*.test.ts"],
  },
});
