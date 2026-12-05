import { defineConfig } from "vite";

// Đường dẫn tương đối để chạy được trong app Capacitor.
export default defineConfig({
  base: "./",
  worker: { format: "es" },
});
