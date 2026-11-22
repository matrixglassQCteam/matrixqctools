import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { readFile } from "node:fs/promises";
import { defineConfig } from "vite";

function pwaPlugin() {
  let base = "/";

  return {
    name: "matrix-qc-pwa",
    apply: "build",
    configResolved(config) {
      base = config.base;
    },
    async generateBundle(...hookArgs) {
      const bundle = hookArgs[1];
      const basePath = base.endsWith("/") ? base : `${base}/`;
      const bundleAssets = Object.entries(bundle)
        .filter(([fileName, output]) => {
          if (output.type === "chunk") return true;
          return (
            output.type === "asset" &&
            (fileName.endsWith(".html") ||
              fileName.endsWith(".css") ||
              /\.(svg|png|jpe?g|webp|woff2?)$/i.test(fileName))
          );
        })
        .map(([fileName]) => `${basePath}${fileName}`);
      const publicAssets = [
        "manifest.webmanifest",
        "favicon.svg",
        "pwa-icon.svg",
      ].map((fileName) => `${basePath}${fileName}`);
      const precacheUrls = [
        basePath,
        `${basePath}index.html`,
        ...bundleAssets,
        ...publicAssets,
      ];
      const serviceWorker = await readFile(
        new URL("./src/service-worker.js", import.meta.url),
        "utf8",
      );

      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: serviceWorker
          .replace(
            '"__CACHE_NAME__"',
            JSON.stringify(`matrix-qc-pwa-${Date.now()}`),
          )
          .replace(
            '"__PRECACHE_URLS__"',
            JSON.stringify([...new Set(precacheUrls)]),
          ),
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset()] }), pwaPlugin()],
  server: {
    host: true,
  },
});
