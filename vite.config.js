import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // GitHub Pages publica el proyecto bajo /P.P.S/; en local se usa la raíz.
  base: process.env.GITHUB_ACTIONS ? "/P.P.S/" : "/",
});
