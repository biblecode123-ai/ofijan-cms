/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  
  // Security headers
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ]
      }
    ]
  },
  
  // API proxy to Laravel backend
  async rewrites() {
    const rawUrl = process.env.NEXT_PUBLIC_API_URL || 'https://ofijan.barakaagroplc.com';
    const backendUrl = rawUrl.replace(/\/api\/?$/, '');
    return [
      {
        source: '/api/v1/:path*',
        destination: `${backendUrl}/api/v1/:path*`,
      },
    ];
  },
  
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
      { protocol: 'http', hostname: '**' },
    ],
    formats: ['image/avif', 'image/webp'],
  },
  
  experimental: {
    optimizePackageImports: ['lucide-react', '@radix-ui/react-*'],
  },
  
  compress: true,
  generateEtags: true,
  poweredByHeader: false,
  
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
  
  // Turbopack empty config to silence the webpack warning
  turbopack: {},
};

module.exports = nextConfig;
