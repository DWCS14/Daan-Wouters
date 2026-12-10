import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// base: "./" zorgt dat de site werkt op GitHub Pages (https://<naam>.github.io/<repo>/)
// zonder dat we de repo-naam hoeven in te vullen.
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
});
