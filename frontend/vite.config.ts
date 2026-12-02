import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    // Caminho do site. No Mac fica "/"; na VPS o build usa VITE_BASE=/magic/.
    base: env.VITE_BASE || "/",
    plugins: [react()],
    server: {
      port: 5173,
    },
  };
});
