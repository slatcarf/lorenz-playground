import { defineConfig } from "vite";

export default defineConfig({
  base: process.env.GITHUB_ACTIONS === "true" ? "/lorenz-playground" : "/",
  root: "src",
  build: {
    outDir: "../dist",
  },
});
