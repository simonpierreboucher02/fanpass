/** @type {import('next').NextConfig} */

// Where the API actually runs. On the deploy node this is localhost:8001;
// override via API_PROXY_TARGET if it lives elsewhere.
const API_TARGET = process.env.API_PROXY_TARGET ?? 'http://localhost:8001';

const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        // Same-origin API: www.fanpass.dev/api/* -> API server /api/*
        source: '/api/:path*',
        destination: `${API_TARGET}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
