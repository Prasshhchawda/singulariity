import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig(({ mode }) => {
  const { VITE_API_URL } = loadEnv(mode, ".", "VITE_");
  if (mode === "production") {
    if (!VITE_API_URL) {
      throw new Error("VITE_API_URL must be set to the Render API origin for production builds.");
    }

    let apiUrl;
    try {
      apiUrl = new URL(VITE_API_URL);
    } catch {
      throw new Error("VITE_API_URL must be a valid HTTPS Render API origin.");
    }
    if (
      apiUrl.protocol !== "https:" ||
      apiUrl.hostname !== "singulariity.onrender.com" ||
      apiUrl.pathname !== "/" ||
      apiUrl.search ||
      apiUrl.hash
    ) {
      throw new Error("VITE_API_URL must be the existing HTTPS Render API origin.");
    }
  }

  return {
    plugins: [react(), cloudflare()],
    optimizeDeps: {
      entries: ["index.html"],
    },
    server: {
      proxy: {
        "/api": "http://localhost:3001",
        "/chat": "http://localhost:3001",
        "/skills": "http://localhost:3001",
      },
    },
  };
});
