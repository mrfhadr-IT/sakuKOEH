/** @type {import('next').NextConfig} */
const nextConfig = {
  // firebase-admin harus dijalankan sebagai native Node.js module,
  // bukan di-bundle webpack — ini fix untuk ESM/CJS conflict
  serverExternalPackages: ['firebase-admin'],

  experimental: {
    serverActions: {
      allowedOrigins: ['localhost:3000'],
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'firebasestorage.googleapis.com',
      },
    ],
  },
};

module.exports = nextConfig;
