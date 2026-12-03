import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

// Side panel (React) aur background service worker ek saath build hote hain.
// Content script (LinkedIn page wala) Step 5 mein alag setting se banega,
// kyunki Chrome mein wo ek hi file honi chahiye (imports nahi chalte).
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        sidepanel: resolve(import.meta.dirname, "sidepanel.html"),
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
