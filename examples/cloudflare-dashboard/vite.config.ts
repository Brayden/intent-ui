import { cloudflare } from "@cloudflare/vite-plugin";
import intentUI from "@intent-ui/build-plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// intentUI() tags your JSX so any element can be right-clicked; cloudflare() runs worker/ in dev
// (with .dev.vars) exactly as it runs when deployed.
export default defineConfig({
  plugins: [intentUI(), react(), tailwindcss(), cloudflare()],
});
