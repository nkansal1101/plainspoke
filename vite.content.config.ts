import { defineConfig } from "vite";
import { resolve } from "node:path";

// Content script (LinkedIn page ke andar chalne wali script) ka alag build.
// Chrome content script mein "import" nahi chalta, isliye sab kuch EK file (content.js) mein
// band karna padta hai (IIFE format). Ye main build ke BAAD chalta hai aur dist/ ko saaf nahi karta.
export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: false,
    lib: {
      entry: resolve(import.meta.dirname, "src/content/index.ts"),
      name: "LinkedInAssistant",
      formats: ["iife"],
      fileName: () => "content.js",
    },
  },
});
