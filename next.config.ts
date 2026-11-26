import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Servicios y horarios se mudaron de Ajustes a la Base de conocimiento.
  async redirects() {
    return [
      { source: "/settings/servicios", destination: "/conocimiento/servicios", permanent: false },
      { source: "/settings/horario", destination: "/conocimiento/horario", permanent: false },
    ];
  },
  experimental: {
    // Adjuntos de la bandeja (máximo 4 MB; Vercel corta en 4,5 MB).
    serverActions: { bodySizeLimit: "4.5mb" },
  },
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
