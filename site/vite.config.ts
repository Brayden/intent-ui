import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
  // The RFC and docs import from the repo root (../docs, and ../src + ../shared for the live
  // component catalog), so the dev server may read it.
  // Port 5175: the Intent UI app uses 5173 and the example host 5174.
  server: { port: 5175, strictPort: true, fs: { allow: [".."] } },
  // Code imported from the repo root must share this app's React and Kumo (one copy of each).
  resolve: { dedupe: ["react", "react-dom", "@cloudflare/kumo", "@phosphor-icons/react", "zod"] },
});
