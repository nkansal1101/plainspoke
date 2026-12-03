import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// ONNX Runtime (jo embedding model chalata hai) ki 2 files.
// Library inhe by default internet (CDN) se laati hai, lekin Chrome extension
// bahar ka code nahi chala sakti. Isliye inhe dist/ort/ mein copy karte hain
// aur offscreen page library ko yahi local raasta batata hai.
const ORT_FILES = ["ort-wasm-simd-threaded.asyncify.mjs", "ort-wasm-simd-threaded.asyncify.wasm"];

function copyOrtFiles(): Plugin {
  return {
    name: "copy-ort-files",
    generateBundle(_options, bundle) {
      // Vite bhi apne aap ek copy assets/ mein daal deta hai (27 MB). Wo use nahi hoti,
      // kyunki offscreen page ort/ wali batata hai, isliye hata do.
      for (const name of Object.keys(bundle)) {
        if (/^assets\/ort-wasm-.*\.wasm$/.test(name)) delete bundle[name];
      }
      for (const file of ORT_FILES) {
        this.emitFile({
          type: "asset",
          fileName: `ort/${file}`,
          source: readFileSync(resolve(import.meta.dirname, "node_modules/onnxruntime-web/dist", file)),
        });
      }
    },
  };
}

// Side panel (React), background service worker aur offscreen page (model) ek saath build hote hain.
// Content script (LinkedIn page wala) alag setting se banta hai: vite.content.config.ts,
// kyunki Chrome mein wo ek hi file honi chahiye (imports nahi chalte).
export default defineConfig({
  plugins: [react(), copyOrtFiles()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        sidepanel: resolve(import.meta.dirname, "sidepanel.html"),
        offscreen: resolve(import.meta.dirname, "offscreen.html"),
        background: resolve(import.meta.dirname, "src/background/index.ts"),
      },
      output: {
        // Fixed naam, kyunki manifest.json mein "background.js" likha hai
        entryFileNames: "[name].js",
        chunkFileNames: "chunks/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
});
