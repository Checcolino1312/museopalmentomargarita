import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Le pagine dell'audioguida leggono il CSV dal disco: quando Next le
  // rigenera sul server, il file deve essere stato incluso nel pacchetto.
  outputFileTracingIncludes: {
    '/\\[pannello\\]': ['./content/audioguida.csv'],
  },
  images: {
    // Le immagini dei contenuti arrivano dalla CDN di Sanity
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
        pathname: "/images/**",
      },
    ],
  },
};

export default nextConfig;
