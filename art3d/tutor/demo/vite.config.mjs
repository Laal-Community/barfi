// Builds the avatar preview page alone: npx vite build -c art3d/tutor/demo/vite.config.mjs && npx vite preview -c ...
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
const here = fileURLToPath(new URL(".", import.meta.url));
export default defineConfig({
  root: here,
  base: "/",
  publicDir: fileURLToPath(new URL("../../../public", import.meta.url)),
  plugins: [react()],
  build: { outDir: "/tmp/tutor-demo-dist", emptyOutDir: true },
  preview: { port: 4178, host: "127.0.0.1" },
});
