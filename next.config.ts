import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'vzvaycgbtlgavrguepok.supabase.co',
        port: '',
        pathname: '/storage/v1/object/public/**',
      },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'cdn03.carsforsale.com' },
      { protocol: 'https', hostname: 'cdn05.carsforsale.com' },
      { protocol: 'https', hostname: 'bdn03.carsforsale.com' },
      { protocol: 'https', hostname: 'bdn05.carsforsale.com' },
      { protocol: 'https', hostname: 'bdn07.carsforsale.com' },
      { protocol: 'https', hostname: 'bdn09.carsforsale.com' },
      { protocol: 'https', hostname: 'static.cargurus.com' },
    ],
  },
};

export default nextConfig;
