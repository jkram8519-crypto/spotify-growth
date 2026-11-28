import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Le binaire ffmpeg n'est appelé que par son chemin : on l'ajoute à la fonction de rendu des vidéos Spotlift FM.
  outputFileTracingIncludes: {
    '/api/fm/admin/render': ['./node_modules/ffmpeg-static/ffmpeg'],
    '/api/fm/admin/compile': ['./node_modules/ffmpeg-static/ffmpeg'],
  },
  async redirects() {
    return [
      // Les cas d'étude ont été retirés en attendant de vrais témoignages vérifiables.
      { source: '/case-studies', destination: '/', permanent: false },
    ];
  },
};

export default nextConfig;
