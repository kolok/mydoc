import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // App entièrement authentifiée : rendu dynamique, pas de Cache Components.
  serverExternalPackages: ["postgres"],
  // Permet de lancer un second serveur (tests E2E) sans conflit avec le serveur de dev.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
