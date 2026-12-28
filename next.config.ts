import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fully authenticated app: dynamic rendering, no Cache Components.
  // `yjs` must be loaded once per process: pages and server actions would each bundle a copy.
  serverExternalPackages: ["postgres", "yjs"],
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
