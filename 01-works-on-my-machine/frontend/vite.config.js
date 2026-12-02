import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Where the Flask API lives. Without Docker it has to already be running on
// localhost:5000; Compose sets API_URL to the backend container instead.
const proxy = { "/api": process.env.API_URL ?? "http://localhost:5000" };

export default defineConfig({
  plugins: [react()],
  server: { port: 8000, proxy },
  preview: { port: 8000, proxy },
});
