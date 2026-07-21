import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/rain-not-stopped-site/",
  plugins: [react()],
});
