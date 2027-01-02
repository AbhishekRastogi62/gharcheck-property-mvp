import { defineConfig, type Connect } from "vite";
import react from "@vitejs/plugin-react";
import { search } from "../../registry/search.mjs";
const registry: Connect.NextHandleFunction = async (req, res, next) => {
  if (!req.url?.startsWith("/.netlify/functions/registry")) return next();
  try {
    const result = await search(new URL(req.url, "http://localhost").searchParams);
    res.setHeader("Content-Type", "application/json");
    res.statusCode = result.error ? 400 : 200;
    res.end(JSON.stringify(result));
  } catch (err) {
    next(err);
  }
};
export default defineConfig({
  plugins: [
    react(),
    {
      name: "registry",
      configureServer(server) {
        server.middlewares.use(registry);
      },
      configurePreviewServer(server) {
        server.middlewares.use(registry);
      },
    },
  ],
  server: { proxy: { "/api": "http://127.0.0.1:4000" } },
});
