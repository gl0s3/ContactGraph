
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig(({ mode }) => {
  const backend = loadEnv(
    mode,
    fileURLToPath(new URL("../backend", import.meta.url)),
    "",
  );

  const backendUrl =
    process.env.BACKEND_URL ||
    `http://localhost:${backend.PORT || 3000}`;

  const proxy = {
    "/api": {
      target: backendUrl,
      changeOrigin: true,
      rewrite: (path: string) =>
        path.replace(/^\/api(?=\/|$)/, ""),
    },
  };

  return {
    plugins: [react()],
    resolve: {
      alias: {
        "@": fileURLToPath(
          new URL("./src", import.meta.url),
        ),
      },
    },
    server: { proxy },
    preview: { proxy },
  };
});
