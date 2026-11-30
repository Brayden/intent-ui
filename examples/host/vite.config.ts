import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import intentUI from "../../packages/build-plugin/src/vite";
import { cloudflareTools } from "./cloudflare/vitePlugin";

/*
 * A stand-in for an existing product (think a cloud dashboard) that adopts Intent UI through the
 * SDK. It talks to the Intent UI Worker from this repo: run `npm run dev` (port 5173) first;
 * /api is proxied there.
 */
export default defineConfig({
  // cloudflareTools: the site's server side for its Cloudflare tools (cloudflare/), local only.
  plugins: [intentUI(), react(), tailwindcss(), cloudflareTools()],
  server: {
    port: 5174,
    proxy: {
      "/api": {
        target: "http://localhost:5173",
        // The Worker refuses cross-site writes (CSRF); through this proxy the host is same-site.
        configure: (proxy) => proxy.on("proxyReq", (request) => request.setHeader("origin", "http://localhost:5173")),
      },
    },
    // The SDK imports the renderer from this repo's src/ (scaffold), outside this folder.
    fs: { allow: ["../.."] },
  },
});
